import { useState, useEffect, useRef } from 'react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase/config';

// Small IndexedDB-backed KV store for queue persistence
const DB_NAME = 'notes-sync-db-v1';
const STORE = 'kv';
const QUEUE_KEY = 'note_sync_queue_v1';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function idbGet(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const r = store.get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function idbSet(key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const r = store.put(value, key);
    r.onsuccess = () => resolve(true);
    r.onerror = () => reject(r.error);
  });
}

export function useNotes({ userId } = {}) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const queueRef = useRef([]);
  const drainingRef = useRef(false);
  const onlineRef = useRef(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const backoffRef = useRef(1000);

  // Load queue from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const q = (await idbGet(QUEUE_KEY)) || [];
        queueRef.current = q;
      } catch (err) {
        console.warn('Failed to load queue from IndexedDB, falling back to empty queue', err);
        queueRef.current = [];
      }
      if (mounted && onlineRef.current) drainQueue();
    })();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to canonical notes collection
  useEffect(() => {
    const q = query(collection(db, 'notes'), orderBy('updatedAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs.map(d => {
        const data = d.data();
        const updatedAtRaw = data.updatedAt;
        const updatedAt = (updatedAtRaw && typeof updatedAtRaw.toDate === 'function')
          ? updatedAtRaw.toDate().getTime()
          : (typeof updatedAtRaw === 'number' ? updatedAtRaw : Date.now());
        return { id: d.id, ...data, updatedAt };
      });
      // If any server note contains clientLocalId, remove local placeholders
      const serverLocalIds = new Set(arr.map(n => n.clientLocalId).filter(Boolean));
      if (serverLocalIds.size > 0) {
        const filteredLocal = notes.filter(n => !serverLocalIds.has(n.id));
        // merge server notes and remaining local placeholders
        setNotes([...arr, ...filteredLocal.filter(l => !arr.find(s => s.id === l.id))].sort((a, b) => b.updatedAt - a.updatedAt));
      } else {
        setNotes(arr);
      }
      setLoading(false);
    }, (err) => {
      console.error('notes subscription error', err);
      setLoading(false);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Connectivity listeners
  useEffect(() => {
    const onOnline = () => { onlineRef.current = true; drainQueue(); };
    const onOffline = () => { onlineRef.current = false; };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist queue to IndexedDB
  async function persistQueue() {
    try {
      await idbSet(QUEUE_KEY, queueRef.current || []);
    } catch (err) {
      console.warn('Failed to persist queue', err);
    }
  }

  const enqueue = (change) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    const entry = { id, attempts: 0, ...change };
    queueRef.current = [...(queueRef.current || []), entry];
    persistQueue();
    optimisticApply(change);
    if (onlineRef.current) drainQueue();
  };

  const removeFromQueue = (id) => {
    queueRef.current = (queueRef.current || []).filter(x => x.id !== id);
    persistQueue();
  };

  const optimisticApply = (change) => {
    if (change.type === 'create') {
      const localId = change.localId;
      const newNote = {
        id: localId,
        title: change.payload.title,
        content: change.payload.content,
        updatedAt: change.clientTs
      };
      setNotes(prev => [newNote, ...prev.filter(p => p.id !== localId)].sort((a,b) => b.updatedAt - a.updatedAt));
    } else if (change.type === 'update') {
      setNotes(prev => prev.map(n => n.id === change.noteId ? { ...n, ...change.payload, updatedAt: change.clientTs } : n));
    } else if (change.type === 'delete') {
      setNotes(prev => prev.filter(n => n.id !== change.noteId));
    }
  };

  // Drain queue: send entries to note_changes collection
  const drainQueue = async () => {
    if (drainingRef.current) return;
    drainingRef.current = true;
    const q = [...(queueRef.current || [])];
    for (const entry of q) {
      try {
        await addDoc(collection(db, 'note_changes'), {
          changeType: entry.type,
          noteId: entry.noteId || null,
          payload: entry.payload || null,
          localId: entry.localId || null,
          clientId: userId || null,
          clientTs: entry.clientTs,
          baseUpdatedAt: entry.baseUpdatedAt || null,
          createdAt: serverTimestamp()
        });
        removeFromQueue(entry.id);
        backoffRef.current = 1000;
      } catch (err) {
        console.error('Error sending change to server', err);
        // increment attempt count
        entry.attempts = (entry.attempts || 0) + 1;
        // persist updated attempts
        await persistQueue();
        // backoff and stop processing for now
        const wait = Math.min(backoffRef.current * 2, 30000);
        await new Promise(r => setTimeout(r, wait));
        backoffRef.current = wait;
        break;
      }
    }
    drainingRef.current = false;
  };

  // Public API
  const addNote = async () => {
    const localId = `local_${Date.now()}`;
    const now = Date.now();
    const change = {
      type: 'create',
      localId,
      payload: { title: 'Untitled Note', content: '' },
      clientTs: now
    };
    enqueue(change);
    return localId;
  };

  const updateNote = (noteId, updates) => {
    const now = Date.now();
    const current = notes.find(n => n.id === noteId);
    const baseUpdatedAt = current ? current.updatedAt : null;
    const change = {
      type: 'update',
      noteId,
      payload: updates,
      baseUpdatedAt,
      baseContent: current ? current.content : null,
      clientTs: now
    };
    enqueue(change);
  };

  const deleteNote = (noteId) => {
    const now = Date.now();
    const change = {
      type: 'delete',
      noteId,
      clientTs: now
    };
    enqueue(change);
  };

  // periodic drain when online
  useEffect(() => {
    const id = setInterval(() => { if (onlineRef.current) drainQueue(); }, 5000);
    return () => clearInterval(id);
  }, []);

  return { notes, loading, addNote, updateNote, deleteNote };
}
