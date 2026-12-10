import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { offset, type LatLng } from '../../shared/src/geo';
import { isWalkableWay, pointsAlongLines, PATH_SEARCH_RADIUS_M } from '../../shared/src/paths';

const TILEJSON = 'https://tiles.openfreemap.org/planet';
const Z = 14; // highest zoom OpenFreeMap serves; footpaths and tracks only appear here

let template: { url: string; at: number } | null = null;

/** The current tile URL template (OpenFreeMap versions its tile paths). Cached for an hour. */
async function tileTemplate(signal: AbortSignal): Promise<string> {
  if (template && Date.now() - template.at < 3_600_000) return template.url;
  const r = await fetch(TILEJSON, { signal });
  if (!r.ok) throw new Error(`tilejson HTTP ${r.status}`);
  const j = (await r.json()) as { tiles?: string[] };
  const url = j.tiles?.[0];
  if (!url) throw new Error('tilejson has no tiles');
  template = { url, at: Date.now() };
  return url;
}

const lng2x = (lng: number) => Math.floor(((lng + 180) / 360) * 2 ** Z);
const lat2y = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z);
};

/**
 * Walkable public points around `center`, read from the same vector tiles the map draws.
 * One to four z14 tiles cover the search circle.
 */
export async function fetchPathPoints(center: LatLng, timeoutMs = 12_000): Promise<LatLng[]> {
  const signal = AbortSignal.timeout(timeoutMs);
  const url = await tileTemplate(signal);
  const sw = offset(center, -PATH_SEARCH_RADIUS_M, -PATH_SEARCH_RADIUS_M);
  const ne = offset(center, PATH_SEARCH_RADIUS_M, PATH_SEARCH_RADIUS_M);
  const tiles: [number, number][] = [];
  for (let x = lng2x(sw.lng); x <= lng2x(ne.lng); x++) for (let y = lat2y(ne.lat); y <= lat2y(sw.lat); y++) tiles.push([x, y]);

  const lines: LatLng[][] = [];
  await Promise.all(
    tiles.map(async ([x, y]) => {
      const r = await fetch(url.replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y)), { signal });
      if (r.status === 204 || r.status === 404) return; // empty tile (sea, desert)
      if (!r.ok) throw new Error(`tile HTTP ${r.status}`);
      const layer = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer()))).layers.transportation;
      if (!layer) return;
      for (let i = 0; i < layer.length; i++) {
        const f = layer.feature(i);
        if (!isWalkableWay(f.properties)) continue;
        const g = f.toGeoJSON(x, y, Z).geometry;
        const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
        for (const part of parts) lines.push(part.map(([lng, lat]) => ({ lat, lng })));
      }
    }),
  );
  return pointsAlongLines(lines, center);
}
