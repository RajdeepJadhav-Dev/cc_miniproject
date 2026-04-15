# Cloud Notes App (React + Vite + Firebase)

This project is a modern note-taking web app built with React and Vite.

It supports:

- creating, editing, searching, and deleting notes
- automatic saving while typing (debounced)
- real-time sync with Firebase Firestore (when configured)
- automatic fallback to browser localStorage when Firebase is unavailable

## What This Codebase Does

At a high level, the app has two main UI areas:

- Sidebar: note list, search, note selection, create/delete actions
- Editor: title and content editing with auto-save and last-edited metadata

Data handling is implemented through a custom hook:

- `src/hooks/useNotes.js`
	- listens to Firestore in real time via `onSnapshot` when Firebase is configured
	- writes updates to Firestore with `addDoc`, `updateDoc`, and `deleteDoc`
	- falls back to `localStorage` using the `local_notes` key if Firebase fails or is not configured

Firebase bootstrapping lives in:

- `src/firebase/config.js`
	- reads `VITE_FIREBASE_*` variables from environment
	- initializes Firebase app and Firestore

Main app composition:

- `src/App.jsx` connects `Sidebar` and `NoteEditor` to the `useNotes` hook
- `src/components/Sidebar.jsx` handles search, listing, selection, and deletion
- `src/components/NoteEditor.jsx` handles editing and debounced auto-save

## Tech Stack

- React 19
- Vite 8
- Firebase 12 (Firestore)
- Lucide React (icons)
- ESLint 9

## Basic Setup

### 1. Prerequisites

- Node.js 18+ (recommended)
- npm

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file at the project root and add:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

If these are missing or invalid, the app can still run using localStorage fallback mode.

### 4. Run the app locally

```bash
npm run dev
```

Vite will print a local URL (usually `http://localhost:5173`).

## Available Scripts

- `npm run dev` - start development server
- `npm run build` - create production build
- `npm run preview` - preview production build locally
- `npm run lint` - run ESLint

## Firebase Notes

For Firestore mode to work correctly, ensure:

- Firestore is enabled in your Firebase project
- your Firestore security rules permit the read/write operations used by this app
- collection name is `notes` (as used in `useNotes`)

## Project Structure

```text
src/
	components/
		NoteEditor.jsx
		Sidebar.jsx
	firebase/
		config.js
	hooks/
		useNotes.js
	App.jsx
	index.css
	main.jsx
```

## Current Behavior Summary

- New note defaults to title `Untitled Note`
- Editor saves changes after 1 second of inactivity
- Notes are ordered by most recently updated
- Search matches title and content
- Deleting an active note clears the current editor selection

## Future Improvements (Optional)

- add authentication per user
- add note pinning/tags
- add markdown support
- add unit and integration tests
