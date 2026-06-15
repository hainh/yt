# yt - YouTube Playlist Server

Express.js + TypeScript app for collaborative YouTube playlist playback.

## Stack
- **Backend**: Express.js, TypeScript, `yt-dlp` for video download
- **Frontend**: Vanilla JS, self-contained in `public/index.html` + `public/style.css`

## Features
- Add YouTube videos by URL, auto-download to `public/videos/` (max 10min, 360p)
- Collaborative playlist — all users share the same queue, anyone can add/delete/reorder
- Drag-and-drop reorder in queue
- Click any item to jump to that position, playback follows playlist order
- Loop toggle (default on) — last video wraps back to first
- Polling every 3s for sync across clients
- Auto-cleanup: deletes oldest orphaned videos when >20 files not in playlist
- Duplicate prevention: same video cannot be added twice
- Error overlay with "Clear" button to reset entire playlist
- Session via cookie (no auth), Inline SVG favicon

## API
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/playlist | List all items |
| POST | /api/playlist | Add video |
| DELETE | /api/playlist/:id | Remove item |
| DELETE | /api/playlist | Clear all |
| PUT | /api/playlist/reorder | Reorder by ID array |
| GET | /health | Health check |

## Commands
```
npm run build   # tsc
npm run start   # node dist/index.js
npm run dev     # ts-node-dev (hot reload)
```

## Deployment
```bash
./setup-service.sh   # creates & enables systemd service on Ubuntu
```

## Files
- `src/index.ts` — Express server + routes
- `src/playlist.ts` — Playlist state + persistence (`playlist.json`)
- `src/download_video.ts` — yt-dlp wrapper
- `public/` — Static frontend
- `public/videos/` — Downloaded video files
