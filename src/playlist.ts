import fs from 'fs';
import { readdir, stat, unlink } from 'fs/promises';
import { downloadVideoById } from './download_video';

export interface PlaylistItem {
  id: string;
  videoId: string;
  addedAt: number;
  video: any;
}

const items: PlaylistItem[] = [];

export function extractVideoId(url: string): string | null {
  const trimmed = url.trim();
  const beMatch = trimmed.match(/(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (beMatch) return beMatch[1];
  const vMatch = trimmed.match(/(?:v=)([a-zA-Z0-9_-]{11})/);
  if (vMatch) return vMatch[1];
  const shortsMatch = trimmed.match(/(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (shortsMatch) return shortsMatch[1];
  const embedMatch = trimmed.match(/(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  if (embedMatch) return embedMatch[1];
  return null;
}

export function getPlaylist(): PlaylistItem[] {
  return [...items].sort((a, b) => a.addedAt - b.addedAt);
}

export function addToPlaylist(
  videoId: string,
  options: {
    priority?: boolean;
    afterAddedAt?: number;
    video: any;
  }
): PlaylistItem {
  const existing = items.find((i) => i.videoId === videoId);
  if (existing) return existing;

  console.log('addToPlaylist', options.video);
  const addedAt =
    options.priority && options.afterAddedAt != null
      ? options.afterAddedAt + 1
      : Date.now();
  const id = `${addedAt}-${videoId}`;
  const item: PlaylistItem = { id, videoId, addedAt, video: options.video };
  items.push(item);
  savePlaylist();
  cleanupOrphanedVideos();
  return item;
}

function savePlaylist() {
  fs.writeFileSync('playlist.json', JSON.stringify({ items }, null, 2));
}
async function loadPlaylist() {
  try {
    const data = fs.readFileSync('playlist.json', 'utf8');
    const { items: itemsFromDisk } = JSON.parse(data);
    items.push(...itemsFromDisk);
    for (const item of items) {
      await downloadVideoById(item.videoId);
    }
  } catch (_) {
  }
}
loadPlaylist();

export type RemoveResult = "ok" | "not_found";

export function removeFromPlaylist(id: string): RemoveResult {
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return "not_found";
  items.splice(idx, 1);
  savePlaylist();
  cleanupOrphanedVideos();
  return "ok";
}

export function clearPlaylist(): void {
  items.length = 0;
  savePlaylist();
  cleanupOrphanedVideos();
}

export function reorderPlaylist(ids: string[]): void {
  const base = Date.now();
  for (let i = 0; i < ids.length; i++) {
    const item = items.find((item) => item.id === ids[i]);
    if (!item) continue;
    item.addedAt = base + i;
    item.id = `${item.addedAt}-${item.videoId}`;
  }
  savePlaylist();
}

const ORPHAN_LIMIT = 20;

async function cleanupOrphanedVideos(): Promise<void> {
  const activeIds = new Set(items.map((i) => i.videoId));
  let files: string[];
  try {
    files = await readdir('public/videos');
  } catch {
    return;
  }

  const orphaned: { name: string; mtime: number }[] = [];
  for (const file of files) {
    const videoId = file.split('.')[0];
    if (!activeIds.has(videoId)) {
      try {
        const s = await stat(`public/videos/${file}`);
        orphaned.push({ name: file, mtime: s.mtimeMs });
      } catch {
        continue;
      }
    }
  }

  if (orphaned.length <= ORPHAN_LIMIT) return;

  orphaned.sort((a, b) => a.mtime - b.mtime);
  const toDelete = orphaned.slice(0, orphaned.length - ORPHAN_LIMIT);
  for (const f of toDelete) {
    try {
      await unlink(`public/videos/${f.name}`);
      console.log('cleaned orphaned video:', f.name);
    } catch {
      //
    }
  }
}
