const functions = require('firebase-functions');
const admin = require('firebase-admin');
const diff3 = require('diff3');
admin.initializeApp();
const db = admin.firestore();

// This file mirrors the Cloud Function intended for deployment. Move into a functions/ folder
// and run `npm install` with firebase-admin/firebase-functions/diff3 before deploying.

exports.onNoteChangeCreated = functions.firestore
  .document('note_changes/{changeId}')
  .onCreate(async (snap, ctx) => {
    const change = snap.data();
    if (!change) return null;

    try {
      if (change.changeType === 'create') {
        const payload = change.payload || {};
        const docRef = await db.collection('notes').add({
          title: payload.title || 'Untitled Note',
          content: payload.content || '',
          clientLocalId: change.localId || null,
          createdBy: change.clientId || null,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        await db.collection('notes_history').doc(docRef.id).collection('versions').add({
          type: 'created', by: change.clientId || null, payload, createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
      } else if (change.changeType === 'update') {
        const noteId = change.noteId;
        const noteRef = db.collection('notes').doc(noteId);
        const noteSnap = await noteRef.get();
        if (!noteSnap.exists) {
          const payload = change.payload || {};
          await noteRef.set({
            title: payload.title || '',
            content: payload.content || '',
            createdBy: change.clientId || null,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
          await db.collection('notes_history').doc(noteId).collection('versions').add({
            type: 'recreated', by: change.clientId || null, payload, createdAt: admin.firestore.FieldValue.serverTimestamp()
          });
        } else {
          const serverData = noteSnap.data();
          const serverUpdatedAt = serverData.updatedAt && serverData.updatedAt.toMillis ? serverData.updatedAt.toMillis() : (serverData.updatedAt || null);
          const base = change.baseUpdatedAt || null;

          if (!base || base === serverUpdatedAt) {
            const updatePayload = { ...change.payload, updatedAt: admin.firestore.FieldValue.serverTimestamp() };
            await noteRef.update(updatePayload);
            await db.collection('notes_history').doc(noteId).collection('versions').add({
              type: 'applied', by: change.clientId || null, payload: change.payload, createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
          } else {
            const baseText = change.baseContent || '';
            const serverText = serverData.content || '';
            const clientText = (change.payload && change.payload.content) || '';

            let mergedText = serverText;
            try {
              const res = diff3.merge(clientText.split('\n'), baseText.split('\n'), serverText.split('\n'));
              mergedText = (res && res.result) ? res.result.join('\n') : serverText;
            } catch (err) {
              mergedText = serverText + '\n\n<<<<<<< CLIENT_CHANGE\n' + clientText + '\n>>>>>>>';
            }

            const mergedTitle = (change.clientTs && (!serverUpdatedAt || change.clientTs > serverUpdatedAt)) ? (change.payload.title || serverData.title) : serverData.title;

            await noteRef.update({ title: mergedTitle, content: mergedText, updatedAt: admin.firestore.FieldValue.serverTimestamp() });

            await db.collection('notes_history').doc(noteId).collection('versions').add({
              type: 'merged', by: change.clientId || null, clientPayload: change.payload, serverPayload: { title: serverData.title, content: serverText }, merged: { title: mergedTitle, content: mergedText }, createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
          }
        }
      } else if (change.changeType === 'delete') {
        const noteRef = db.collection('notes').doc(change.noteId);
        const noteSnap = await noteRef.get();
        if (noteSnap.exists) {
          await noteRef.delete();
          await db.collection('notes_history').doc(change.noteId).collection('versions').add({ type: 'deleted', by: change.clientId || null, createdAt: admin.firestore.FieldValue.serverTimestamp() });
        }
      }

      // remove processed change
      await snap.ref.delete();
      return null;
    } catch (err) {
      console.error('onNoteChangeCreated error', err);
      await snap.ref.update({ processed: false, lastError: String(err), processedAt: admin.firestore.FieldValue.serverTimestamp() });
      return null;
    }
  });
