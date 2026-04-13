import { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, query, orderBy } from 'firebase/firestore'; // Intended to be replaced

// We'll mock Firebase behavior with LocalStorage if `db` is unavailable
import { db } from '../firebase/config';

export function useNotes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load from local storage or firebase
  useEffect(() => {
    if (db) {
      // Setup Firebase real-time listener real
      const q = query(collection(db, 'notes'), orderBy('updatedAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const notesData = snapshot.docs.map(doc => {
          const data = doc.data();
          let time = Date.now();
          if (data.updatedAt && typeof data.updatedAt.toDate === 'function') {
            time = data.updatedAt.toDate().getTime();
          } else if (typeof data.updatedAt === 'number') {
            time = data.updatedAt;
          }
          return {
            id: doc.id,
            ...data,
            updatedAt: time
          };
        });
        setNotes(notesData);
        setLoading(false);
      }, (error) => {
        console.error("Firebase fetch error:", error);
        loadLocalNotes(); // fallback
      });
      return () => unsubscribe();
    } else {
      loadLocalNotes();
    }
  }, []);

  const loadLocalNotes = () => {
    const saved = localStorage.getItem('local_notes');
    if (saved) {
      setNotes(JSON.parse(saved).sort((a,b) => b.updatedAt - a.updatedAt));
    }
    setLoading(false);
  };

  const saveLocalNotes = (newNotes) => {
    setNotes(newNotes);
    localStorage.setItem('local_notes', JSON.stringify(newNotes));
  };

  const addNote = async () => {
    const newNote = {
      title: 'Untitled Note',
      content: '',
      updatedAt: Date.now(),
    };

    if (db) {
      try {
        newNote.updatedAt = serverTimestamp();
        const docRef = await addDoc(collection(db, 'notes'), newNote);
        return docRef.id;
      } catch (error) {
        console.error("Error adding doc:", error);
      }
    } 
    
    // Fallback
    const localId = Date.now().toString();
    newNote.id = localId;
    saveLocalNotes([newNote, ...notes]);
    return localId;
  };

  const updateNote = async (id, updates) => {
    if (db) {
      try {
        const noteRef = doc(db, 'notes', id);
        await updateDoc(noteRef, {
          ...updates,
          updatedAt: serverTimestamp()
        });
      } catch (error) {
        console.error("Error updating doc:", error);
      }
      return;
    }

    // Fallback
    const updatedNotes = notes.map(note => 
      note.id === id ? { ...note, ...updates, updatedAt: Date.now() } : note
    );
    saveLocalNotes(updatedNotes.sort((a, b) => b.updatedAt - a.updatedAt));
  };

  const deleteNote = async (id) => {
    if (db) {
      try {
        await deleteDoc(doc(db, 'notes', id));
      } catch (error) {
        console.error("Error deleting doc:", error);
      }
      return;
    }

    // Fallback
    const updatedNotes = notes.filter(note => note.id !== id);
    saveLocalNotes(updatedNotes);
  };

  return { notes, loading, addNote, updateNote, deleteNote };
}
