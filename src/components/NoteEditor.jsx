import React, { useEffect, useState, useRef } from 'react';
import { Save, Clock, Cloud } from 'lucide-react';

export default function NoteEditor({ note, onUpdateNote, dbConnected }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef(null);
  const latestDataRef = useRef({ title: '', content: '' });

  // Sync state when note props change
  useEffect(() => {
    if (note) {
      setTitle(note.title || '');
      setContent(note.content || '');
      latestDataRef.current = { title: note.title || '', content: note.content || '' };
    }
  }, [note?.id]);

  // Debounced auto-save
  const handleChange = (field, value) => {
    if (field === 'title') setTitle(value);
    if (field === 'content') setContent(value);

    // Update ref immediately so timeout always has the absolute latest keystrokes
    latestDataRef.current = {
      ...latestDataRef.current,
      [field]: value
    };

    setIsSaving(true);

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      onUpdateNote(note.id, {
        title: latestDataRef.current.title,
        content: latestDataRef.current.content
      });
      setIsSaving(false);
    }, 1000); // Save after 1 second of inactivity
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    // Firestore timestamps can be objects, so we need to convert them
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString([], {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };
//ok
  if (!note) {
    return (
      <div className="empty-state">
        <Cloud size={64} />
        <h2>Your Cloud Notes</h2>
        <p>Select a note from the sidebar to view and edit, or create a new one to get started capturing your thoughts.</p>
        {!dbConnected && (
           <p style={{ marginTop: '16px', color: '#fbbf24', fontSize: '0.9rem', backgroundColor: 'rgba(251, 191, 36, 0.1)', padding: '12px', borderRadius: '8px' }}>
             Warning: Firebase config not found. Running in Local Storage Mock Mode.
           </p>
        )}
      </div>
    );
  }

  return (
    <div className="editor-container">
      <div className="editor-header">
        <div style={{ flex: 1 }}>
           <input 
            type="text" 
            className="editor-title-input" 
            placeholder="Note Title"
            value={title}
            onChange={(e) => handleChange('title', e.target.value)}
          />
        </div>
        <div className="editor-meta">
          {isSaving ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent)' }}>
              <Save size={14} /> Saving...
            </span>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={14} /> Last edited {formatDate(note.updatedAt)}
            </span>
          )}
        </div>
      </div>
      
      <div className="editor-body">
        <textarea 
          className="editor-textarea"
          placeholder="Start typing your note here..."
          value={content}
          onChange={(e) => handleChange('content', e.target.value)}
        />
      </div>
    </div>
  );
}
