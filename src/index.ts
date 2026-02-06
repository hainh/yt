import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { randomUUID } from "crypto";
import {
  getPlaylist,
  addToPlaylist,
  removeFromPlaylist,
  extractVideoId,
} from "./playlist";
import { getHosts, joinHost, leaveHost, isPrimaryHost, isHost } from "./hosts";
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

function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0].trim();
  return req.socket?.remoteAddress ?? "unknown";
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/playlist", sessionMiddleware, (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
  const items = getPlaylist().map((item) => ({
    ...item,
    canDelete: item.ownerId === sid,
  }));
  res.json({ items });
});

app.post("/api/playlist", sessionMiddleware, async (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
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
    ownerId: sid,
    priority: Boolean(priority),
    afterAddedAt:
      typeof afterAddedAt === "number" ? afterAddedAt : undefined,
    video: info,
  });
  res.status(201).json(item);
});

app.delete("/api/playlist/:id", sessionMiddleware, (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
  const result = removeFromPlaylist(req.params.id, sid, isPrimaryHost(sid));
  if (result === "not_found") {
    res.status(404).json({ error: "not found" });
    return;
  }
  if (result === "forbidden") {
    res.status(403).json({ error: "Chỉ người thêm hoặc host chính mới có thể xóa." });
    return;
  }
  res.status(204).send();
});

app.get("/api/host", sessionMiddleware, (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
  const list = getHosts().map((h, i) => ({ ip: h.ip, primary: i === 0 }));
  res.json({ hosts: list, amPrimaryHost: isPrimaryHost(sid), amHost: isHost(sid) });
});

app.post("/api/host/join", sessionMiddleware, (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
  const ip = getClientIp(req);
  joinHost(sid, ip);
  const list = getHosts().map((h, i) => ({ ip: h.ip, primary: i === 0 }));
  res.json({ hosts: list, amPrimaryHost: isPrimaryHost(sid), amHost: isHost(sid) });
});

app.post("/api/host/leave", sessionMiddleware, (req: Request, res: Response) => {
  const sid = (req as RequestWithSid).sid;
  leaveHost(sid);
  const list = getHosts().map((h, i) => ({ ip: h.ip, primary: i === 0 }));
  res.json({ hosts: list, amPrimaryHost: isPrimaryHost(sid), amHost: isHost(sid) });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
