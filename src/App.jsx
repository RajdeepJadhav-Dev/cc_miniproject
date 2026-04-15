import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import NoteEditor from './components/NoteEditor';
import SignIn from './components/SignIn';
import SignUp from './components/SignUp';
import AuthDetails from './components/AuthDetails';
import { useNotes } from './hooks/useNotes';
import { db, auth } from './firebase/config';
import { onAuthStateChanged } from 'firebase/auth';
import './index.css';

function App() {
  const { notes, loading, addNote, updateNote, deleteNote } = useNotes();
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
        if (['/signin', '/signup'].includes(location.pathname)) {
          navigate('/');
        }
      } else {
        setUser(null);
        navigate('/signin');
      }
    });
    return () => unsubscribe();
  }, [navigate, location.pathname]);

  // If active note is deleted, clear selection
  useEffect(() => {
    if (activeNoteId && !notes.find(n => n.id === activeNoteId)) {
      setActiveNoteId(null);
    }
  }, [notes, activeNoteId]);

  const handleCreateNote = async () => {
    const newId = await addNote();
    setActiveNoteId(newId);
  };

  const handleSelectNote = (id) => {
    setActiveNoteId(id);
  };

  const activeNote = notes.find(n => n.id === activeNoteId);

  return (
    <div className="layout">
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/" element={
          user ? (
            <>
              <Sidebar 
                notes={notes} 
                activeNoteId={activeNoteId}
                onSelectNote={handleSelectNote}
                onAddNote={handleCreateNote}
                onDeleteNote={deleteNote}
              />
              <NoteEditor 
                note={activeNote} 
                onUpdateNote={updateNote}
                dbConnected={!!db}
              />
              <div style={{ position: 'absolute', top: 10, right: 10 }}>
                <AuthDetails />
              </div>
            </>
          ) : loading ? (
            <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ color: 'var(--text-secondary)' }}>Loading your workspace...</div>
            </div>
          ) : null
        } />
      </Routes>
    </div>
  );
}

export default App;
