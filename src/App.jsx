import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import NoteEditor from './components/NoteEditor';
import { useNotes } from './hooks/useNotes';
import { db } from './firebase/config';
import './index.css';

function App() {
  const { notes, loading, addNote, updateNote, deleteNote } = useNotes();
  const [activeNoteId, setActiveNoteId] = useState(null);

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
      {loading ? (
        <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ color: 'var(--text-secondary)' }}>Loading your workspace...</div>
        </div>
      ) : (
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
        </>
      )}
    </div>
  );
}

export default App;
