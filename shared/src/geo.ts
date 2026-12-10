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
