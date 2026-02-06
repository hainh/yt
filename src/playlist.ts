import fs from 'fs';
import { downloadVideoById } from './download_video';

export interface PlaylistItem {
  id: string;
  videoId: string;
  addedAt: number;
  ownerId: string;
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
    ownerId: string;
    priority?: boolean;
    afterAddedAt?: number;
    video: any;
  }
): PlaylistItem {
  console.log('addToPlaylist', options.video);
  const addedAt =
    options.priority && options.afterAddedAt != null
      ? options.afterAddedAt + 1
      : Date.now();
  const id = `${addedAt}-${videoId}`;
  const item: PlaylistItem = { id, videoId, addedAt, ownerId: options.ownerId, video: options.video };
  items.push(item);
  savePlaylist();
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

export type RemoveResult = "ok" | "not_found" | "forbidden";

/** Remove by id. Head (video đã phát) chỉ host chính xóa được; item khác chỉ owner xóa được. */
export function removeFromPlaylist(
  id: string,
  ownerId: string,
  isPrimaryHost: boolean
): RemoveResult {
  const sorted = [...items].sort((a, b) => a.addedAt - b.addedAt);
  const head = sorted[0];
  const isHead = head && head.id === id;
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return "not_found";
  if (isHead) {
    if (!isPrimaryHost) return "forbidden";
    items.splice(idx, 1);
    return "ok";
  }
  if (items[idx].ownerId !== ownerId) return "forbidden";
  items.splice(idx, 1);
  savePlaylist();
  return "ok";
}
