import fs from 'fs';

export interface HostEntry {
  sid: string;
  ip: string;
  joinedAt: number;
}

const hosts: HostEntry[] = [];
function saveHosts() {
  fs.writeFileSync('hosts.json', JSON.stringify({ host: getHosts()[0] }, null, 2));
}
function loadHosts() {
  try {
    const data = fs.readFileSync('hosts.json', 'utf8');
    const { host } = JSON.parse(data);
    if (host) {
      hosts.push(host);
    }
  } catch (_) {
  }
}
loadHosts();
export function getHosts(): HostEntry[] {
  return [...hosts].sort((a, b) => a.joinedAt - b.joinedAt);
}

export function joinHost(sid: string, ip: string): HostEntry[] {
  if (hosts.some((h) => h.sid === sid)) return getHosts();
  hosts.push({ sid, ip, joinedAt: Date.now() });
  saveHosts();
  return getHosts();
}

export function leaveHost(sid: string): HostEntry[] {
  const idx = hosts.findIndex((h) => h.sid === sid);
  if (idx !== -1) hosts.splice(idx, 1);
  saveHosts();
  return getHosts();
}

export function isPrimaryHost(sid: string): boolean {
  const sorted = getHosts();
  return sorted.length > 0 && sorted[0].sid === sid;
}

export function isHost(sid: string): boolean {
  return hosts.some((h) => h.sid === sid);
}
