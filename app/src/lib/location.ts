import { moveToward, offset, distance, type LatLng } from '@shared/geo';

export interface Fix {
  pos: LatLng;
  acc: number;
  at: number;
}

export const DEFAULT_START: LatLng = { lat: 12.9763, lng: 77.5929 }; // an open park; used only when GPS is unavailable
const PRACTICE_SPEED = 4.5; // m/s, a jog

type Cb = (f: Fix) => void;

/**
 * One source of player position. 'gps' smooths real fixes; 'practice' moves a virtual
 * player with the arrow keys / WASD or by tapping a point on the map.
 */
export class LocationSource {
  mode: 'gps' | 'practice';
  private cb: Cb;
  private watchId: number | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private keys = new Set<string>();
  private target: LatLng | null = null;
  current: Fix | null = null;
  error: string | null = null;

  constructor(mode: 'gps' | 'practice', cb: Cb, start?: LatLng | null) {
    this.mode = mode;
    this.cb = cb;
    if (mode === 'gps') this.startGps();
    else this.startPractice(start ?? DEFAULT_START);
  }

  private startGps() {
    if (!('geolocation' in navigator)) {
      this.error = 'This browser has no location support';
      return;
    }
    this.watchId = navigator.geolocation.watchPosition(
      (p) => {
        const acc = p.coords.accuracy;
        if (acc > 60) return; // too vague to use
        const raw = { lat: p.coords.latitude, lng: p.coords.longitude };
        let pos = raw;
        if (this.current) {
          // weight new fixes by how much better their accuracy is; snap if the jump is large
          const d = distance(this.current.pos, raw);
          const w = d > 40 ? 1 : Math.min(1, Math.max(0.35, this.current.acc / (acc + this.current.acc)));
          pos = { lat: this.current.pos.lat + (raw.lat - this.current.pos.lat) * w, lng: this.current.pos.lng + (raw.lng - this.current.pos.lng) * w };
        }
        this.error = null;
        this.emit({ pos, acc, at: Date.now() });
      },
      (err) => {
        this.error = err.code === err.PERMISSION_DENIED ? 'Location permission denied' : 'Waiting for GPS…';
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 },
    );
  }

  private onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (!['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    e.preventDefault();
    if (e.type === 'keydown') {
      this.keys.add(k);
      this.target = null;
    } else this.keys.delete(k);
  };

  private startPractice(start: LatLng) {
    this.emit({ pos: start, acc: 5, at: Date.now() });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    let last = performance.now();
    this.timer = setInterval(() => {
      const t = performance.now();
      const dt = Math.min(0.5, (t - last) / 1000);
      last = t;
      if (!this.current) return;
      let pos = this.current.pos;
      let dx = 0;
      let dy = 0;
      if (this.keys.has('arrowup') || this.keys.has('w')) dy += 1;
      if (this.keys.has('arrowdown') || this.keys.has('s')) dy -= 1;
      if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
      if (this.keys.has('arrowleft') || this.keys.has('a')) dx -= 1;
      if (dx || dy) {
        const len = Math.hypot(dx, dy);
        pos = offset(pos, (dx / len) * PRACTICE_SPEED * dt, (dy / len) * PRACTICE_SPEED * dt);
      } else if (this.target) {
        pos = moveToward(pos, this.target, PRACTICE_SPEED * dt);
        if (distance(pos, this.target) < 0.5) this.target = null;
      } else return;
      this.emit({ pos, acc: 5, at: Date.now() });
    }, 100);
  }

  /** Practice mode: walk toward a tapped map point. */
  walkTo(p: LatLng) {
    if (this.mode === 'practice') this.target = p;
  }

  private emit(f: Fix) {
    this.current = f;
    this.cb(f);
  }

  stop() {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    if (this.timer) clearInterval(this.timer);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
  }
}

/** One-shot location for picking a practice start point. */
export function getOnce(timeoutMs = 4000): Promise<LatLng | null> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve(null);
    const t = setTimeout(() => resolve(null), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(t);
        resolve({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 },
    );
  });
}
