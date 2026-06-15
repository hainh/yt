import express, { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import archiver from "archiver";
import {
  getPlaylist,
  addToPlaylist,
  removeFromPlaylist,
  reorderPlaylist,
  clearPlaylist,
  extractVideoId,
} from "./playlist";

import { downloadVideo } from "./download_video";

const app = express();
const PORT = process.env.PORT ?? 9080;

type RequestWithSid = Request & { sid: string };

function sessionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const cookieHeader = req.headers.cookie ?? "";
  const match = cookieHeader.match(/\bsid=([^;\s]+)/);
  let sid = match ? match[1].trim() : null;
  if (!sid) {
    sid = randomUUID();
    res.setHeader("Set-Cookie", `sid=${sid}; Path=/; HttpOnly; Max-Age=31536000; SameSite=Lax`);
  }
  (req as RequestWithSid).sid = sid;
  next();
}

app.use(express.json());

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (_req.method === "OPTIONS") {
    res.status(204).send();
    return;
  }
  next();
});

app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/playlist", sessionMiddleware, (req: Request, res: Response) => {
  res.json({ items: getPlaylist() });
});

app.post("/api/playlist", sessionMiddleware, async (req: Request, res: Response) => {
  const { url, priority, afterAddedAt } = req.body as {
    url?: string;
    priority?: boolean;
    afterAddedAt?: number;
  };
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url required" });
    return;
  }
  const videoId = extractVideoId(url);
  if (!videoId) {
    res.status(400).json({ error: "invalid YouTube URL" });
    return;
  }
  try {
    var info = await downloadVideo(videoId);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
    return;
  }
  const item = addToPlaylist(videoId, {
    priority: Boolean(priority),
    afterAddedAt:
      typeof afterAddedAt === "number" ? afterAddedAt : undefined,
    video: info,
  });
  res.status(201).json(item);
});

app.delete("/api/playlist/:id", sessionMiddleware, (req: Request, res: Response) => {
  const result = removeFromPlaylist(req.params.id);
  if (result === "not_found") {
    res.status(404).json({ error: "not found" });
    return;
  }
  res.status(204).send();
});

app.put("/api/playlist/reorder", sessionMiddleware, (req: Request, res: Response) => {
  const { ids } = req.body as { ids?: string[] };
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "ids array required" });
    return;
  }
  reorderPlaylist(ids);
  res.json({ items: getPlaylist() });
});

app.delete("/api/playlist", sessionMiddleware, (_req: Request, res: Response) => {
  clearPlaylist();
  res.status(204).send();
});

app.get("/api/extension", (_req: Request, res: Response) => {
  const extDir = path.join(__dirname, "..", "ext");
  if (!fs.existsSync(extDir)) {
    res.status(404).json({ error: "extension directory not found" });
    return;
  }
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", "attachment; filename=\"yt-extension.zip\"");
  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.on("error", (_err: Error) => {
    res.status(500).end();
  });
  archive.pipe(res);

  function walkDir(dir: string, prefix: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const archivePath = prefix ? path.join(prefix, entry.name) : entry.name;
      if (entry.isDirectory()) {
        walkDir(fullPath, archivePath);
      } else {
        archive.file(fullPath, { name: archivePath });
      }
    }
  }

  walkDir(extDir, "yt-playlist-ext");
  archive.finalize();
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
