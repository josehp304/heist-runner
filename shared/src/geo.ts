export interface LatLng {
  lat: number;
  lng: number;
}

const R_EARTH = 6371000;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres (haversine). */
export function distance(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Move a point by metres east (dx) and north (dy). Accurate for game-sized distances. */
export function offset(p: LatLng, dx: number, dy: number): LatLng {
  const lat = p.lat + toDeg(dy / R_EARTH);
  const lng = p.lng + toDeg(dx / (R_EARTH * Math.cos(toRad(p.lat))));
  return { lat, lng };
}

/** Bearing from a to b in degrees, 0 = north, clockwise. */
export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Uniform random point within `radius` metres of `center`. */
export function randomPointInCircle(center: LatLng, radius: number, rng: () => number): LatLng {
  const r = radius * Math.sqrt(rng());
  const th = rng() * Math.PI * 2;
  return offset(center, r * Math.cos(th), r * Math.sin(th));
}

/** Move `from` toward `to` by at most `meters`. */
export function moveToward(from: LatLng, to: LatLng, meters: number): LatLng {
  const d = distance(from, to);
  if (d <= meters || d === 0) return { ...to };
  const f = meters / d;
  return { lat: from.lat + (to.lat - from.lat) * f, lng: from.lng + (to.lng - from.lng) * f };
}

export function lerpPoint(a: LatLng, b: LatLng, f: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
}

/** `p` in metres east (x) / north (y) of `origin`. Accurate for game-sized distances. */
export function toLocal(origin: LatLng, p: LatLng): { x: number; y: number } {
  return {
    x: toRad(p.lng - origin.lng) * R_EARTH * Math.cos(toRad(origin.lat)),
    y: toRad(p.lat - origin.lat) * R_EARTH,
  };
}

/** Shortest distance in metres from `p` to the segment a–b. */
export function distanceToSegment(p: LatLng, a: LatLng, b: LatLng): number {
  const B = toLocal(a, b);
  const P = toLocal(a, p);
  const len2 = B.x * B.x + B.y * B.y;
  const t = len2 ? Math.max(0, Math.min(1, (P.x * B.x + P.y * B.y) / len2)) : 0;
  return Math.hypot(P.x - t * B.x, P.y - t * B.y);
}

/** Signed perpendicular distance (m) of `p` from the infinite line a→b: positive on the left. */
export function sideOfLine(p: LatLng, a: LatLng, b: LatLng): number {
  const B = toLocal(a, b);
  const P = toLocal(a, p);
  const len = Math.hypot(B.x, B.y) || 1;
  return (B.x * P.y - B.y * P.x) / len;
}

/** Whether segment p1–p2 intersects segment a–b. */
export function segmentsCross(p1: LatLng, p2: LatLng, a: LatLng, b: LatLng): boolean {
  const o = a;
  const A = { x: 0, y: 0 };
  const B = toLocal(o, b);
  const P = toLocal(o, p1);
  const Q = toLocal(o, p2);
  const cross = (u: { x: number; y: number }, v: { x: number; y: number }, w: { x: number; y: number }) =>
    (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
  const d1 = cross(A, B, P);
  const d2 = cross(A, B, Q);
  const d3 = cross(P, Q, A);
  const d4 = cross(P, Q, B);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Deterministic PRNG for tests and reproducible matches. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
