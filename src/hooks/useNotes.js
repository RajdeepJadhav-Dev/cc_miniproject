import { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, query, orderBy, where } from 'firebase/firestore';
import { db, auth } from '../firebase/config';
import { onAuthStateChanged } from 'firebase/auth';

export function useNotes() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setUserId(user ? user.uid : null);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!userId) {
      setNotes([]);
      setLoading(false);
      return;
    }

    if (db) {
      const q = query(collection(db, 'notes'), where('userId', '==', userId), orderBy('updatedAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const notesData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setNotes(notesData);
        setLoading(false);
      }, (error) => {
        console.error("Firebase fetch error:", error);
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      // Local storage logic might need adjustment for multi-user
      setLoading(false);
    }
  }, [userId]);

  const addNote = async () => {
    if (!userId) return;
    const newNote = {
      title: 'Untitled Note',
      content: '',
      updatedAt: serverTimestamp(),
      userId: userId,
    };

    if (db) {
      try {
        const docRef = await addDoc(collection(db, 'notes'), newNote);
        return docRef.id;
      } catch (error) {
        console.error("Error adding doc:", error);
      }
    }
  };

  const updateNote = async (id, updates) => {
    if (!userId) return;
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
    }
  };

  const deleteNote = async (id) => {
    if (!userId) return;
    if (db) {
      try {
        await deleteDoc(doc(db, 'notes', id));
      } catch (error) {
        console.error("Error deleting doc:", error);
      }
    }
  };

  return { notes, loading, addNote, updateNote, deleteNote };
}

    // Fallback
    const updatedNotes = notes.filter(note => note.id !== id);
    saveLocalNotes(updatedNotes);
  };

  return { notes, loading, addNote, updateNote, deleteNote };
}
