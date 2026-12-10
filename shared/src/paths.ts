import { distance, lerpPoint, type LatLng } from './geo';

/**
 * Public, walkable ways. Treasure and Vaults only spawn on these, so nobody has to walk into
 * a yard, a building or onto a fast road to reach them.
 *
 * Source: the OpenMapTiles "transportation" layer of the same OpenFreeMap tiles the map draws
 * (OpenStreetMap data). Kept: footpaths, park paths, pedestrian streets, tracks, quiet streets.
 * Dropped: private / no-access / no-foot ways, driveways and parking aisles, tunnels, indoor
 * corridors, and fast roads (motorway, trunk, primary, secondary are not in the class list).
 */
const WALKABLE_CLASSES = new Set(['path', 'pedestrian', 'track', 'service', 'minor', 'tertiary']);
const BLOCKED_SERVICE = new Set(['driveway', 'parking_aisle']);

export const PATH_SEARCH_RADIUS_M = 480; // covers the largest arena (450 m) so size changes need no refetch

export function isWalkableWay(props: Record<string, unknown>): boolean {
  if (!WALKABLE_CLASSES.has(String(props.class))) return false;
  if (props.access === 'no' || props.access === 'private' || props.foot === 'no') return false;
  if (BLOCKED_SERVICE.has(String(props.service))) return false;
  if (props.brunnel === 'tunnel') return false;
  if (props.indoor === 1 || props.indoor === true) return false;
  return true;
}

/**
 * Candidate spawn points: one every `stepM` metres along each line, inside `radiusM` of the
 * centre, thinned to one per ~8 m grid cell, capped at `max` with even thinning.
 */
export function pointsAlongLines(
  lines: LatLng[][],
  center: LatLng,
  radiusM = PATH_SEARCH_RADIUS_M,
  stepM = 12,
  max = 2500,
): LatLng[] {
  const seen = new Set<string>();
  const out: LatLng[] = [];
  const cell = 8 / 111_320; // ~8 m in degrees
  const push = (p: LatLng) => {
    if (distance(center, p) > radiusM) return;
    const key = `${Math.round(p.lat / cell)}:${Math.round(p.lng / cell)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) });
  };
  for (const g of lines) {
    if (g.length < 2) continue;
    for (let i = 0; i < g.length - 1; i++) {
      const len = distance(g[i], g[i + 1]);
      const n = Math.max(1, Math.floor(len / stepM));
      for (let k = 0; k < n; k++) push(lerpPoint(g[i], g[i + 1], k / n));
    }
    push(g[g.length - 1]);
  }
  if (out.length <= max) return out;
  const stride = out.length / max;
  return Array.from({ length: max }, (_, i) => out[Math.floor(i * stride)]);
}
