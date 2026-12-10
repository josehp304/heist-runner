import type { ClientMsg, ServerMsg } from '@shared/types';

/** Where the game server lives. Override at build time with VITE_SERVER_URL. */
// In production the same Worker serves the app and the API, so the origin is the server.
export const SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ??
  (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:8787` : location.origin);

export async function createRoom(): Promise<string> {
  const r = await fetch(`${SERVER_URL}/api/new`);
  if (!r.ok) throw new Error('Could not create a room');
  const { code } = (await r.json()) as { code: string };
  return code;
}

export async function roomExists(code: string): Promise<boolean> {
  try {
    const r = await fetch(`${SERVER_URL}/api/room/${code}`);
    const j = (await r.json()) as { exists: boolean };
    return j.exists;
  } catch {
    return false;
  }
}

type Listener = (msg: ServerMsg) => void;

/** One WebSocket to a room, with automatic reconnect and server-clock sync. */
export class GameSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private closed = false;
  private retry = 0;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  clockOffset = 0; // serverTime ≈ Date.now() + clockOffset
  private bestRtt = Infinity;
  status: 'connecting' | 'open' | 'reconnecting' | 'closed' = 'connecting';
  onStatus?: (s: GameSocket['status']) => void;

  private code: string;
  private join: Extract<ClientMsg, { t: 'join' }>;

  constructor(code: string, join: Extract<ClientMsg, { t: 'join' }>) {
    this.code = code;
    this.join = join;
    this.open();
  }

  private open() {
    const url = `${SERVER_URL.replace(/^http/, 'ws')}/ws/${this.code}`;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.setStatus('open');
      this.send(this.join);
      this.sync();
      if (this.syncTimer) clearInterval(this.syncTimer);
      this.syncTimer = setInterval(() => this.sync(), 10000);
    };
    ws.onmessage = (ev) => {
      let msg: ServerMsg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.t === 'sync') {
        const now = Date.now();
        const rtt = now - msg.clientTs;
        if (rtt <= this.bestRtt * 1.5 || rtt < 150) {
          this.bestRtt = Math.min(this.bestRtt, rtt);
          this.clockOffset = msg.serverTs + rtt / 2 - now;
        }
        return;
      }
      this.listeners.forEach((l) => l(msg));
    };
    ws.onclose = (ev) => {
      if (this.syncTimer) clearInterval(this.syncTimer);
      if (this.closed || ev.code === 4004 || ev.code === 4000) {
        this.setStatus('closed');
        return;
      }
      this.setStatus('reconnecting');
      const delay = Math.min(5000, 400 * 2 ** this.retry++);
      setTimeout(() => !this.closed && this.open(), delay);
    };
  }

  private setStatus(s: GameSocket['status']) {
    this.status = s;
    this.onStatus?.(s);
  }

  private sync() {
    this.send({ t: 'sync', clientTs: Date.now() });
  }

  serverNow() {
    return Date.now() + this.clockOffset;
  }

  send(msg: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  on(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  close() {
    this.closed = true;
    if (this.syncTimer) clearInterval(this.syncTimer);
    this.ws?.close(1000, 'bye');
  }
}
