import React, { useState } from 'react';
import { Plus, Search, Trash2, FileText } from 'lucide-react';

export default function Sidebar({ notes, activeNoteId, onSelectNote, onAddNote, onDeleteNote }) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    note.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h1>
          <FileText size={24} color="var(--accent)" />
          Notes
        </h1>
        <button onClick={onAddNote} className="btn-icon" title="New Note">
          <Plus size={20} />
        </button>
      </div>
      
      <div className="search-container">
        <input 
          type="text" 
          placeholder="Search notes..." 
          className="search-input"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="notes-list">
        {filteredNotes.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {searchTerm ? 'No matching notes found.' : 'You have no notes. Create one to get started!'}
          </div>
        ) : (
          filteredNotes.map(note => (
            <div 
              key={note.id} 
              className={`note-item ${activeNoteId === note.id ? 'active' : ''}`}
              onClick={() => onSelectNote(note.id)}
            >
              <div className="note-item-title">{note.title || 'Untitled Note'}</div>
              <div className="note-item-preview">
                {note.content ? note.content.substring(0, 50) + '...' : 'No additional text'}
              </div>
              <span className="note-item-date">{formatDate(note.updatedAt)}</span>
              
              <button 
                className="delete-btn" 
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteNote(note.id);
                }}
                title="Delete note"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
      
      <div style={{ padding: '16px' }}>
        <button className="btn-primary" onClick={onAddNote}>
          <Plus size={18} /> Add New Note
        </button>
      </div>
    </div>
  );
}
