import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
type GeoJSONSource = maplibregl.GeoJSONSource;
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

maplibregl.setWorkerUrl(workerUrl);
import { offset, type LatLng } from '@shared/geo';
import type { Snapshot } from '@shared/types';

const STYLE_DARK = 'https://tiles.openfreemap.org/styles/dark';
const STYLE_FALLBACK = 'https://tiles.openfreemap.org/styles/positron';

type Poly = GeoJSON.Feature<GeoJSON.Polygon>;
const ll = (p: LatLng): [number, number] => [p.lng, p.lat];

function ring(center: LatLng, radius: number, steps = 72): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const th = (i / steps) * Math.PI * 2;
    pts.push(ll(offset(center, Math.cos(th) * radius, Math.sin(th) * radius)));
  }
  return pts;
}
const circle = (c: LatLng, r: number, props: Record<string, unknown> = {}): Poly => ({
  type: 'Feature',
  properties: props,
  geometry: { type: 'Polygon', coordinates: [ring(c, r)] },
});
const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });

interface Props {
  snap: Snapshot | null;
  myPos: LatLng | null;
  myColor: string;
  onTap?: (p: LatLng) => void;
  follow: boolean;
  onUserPan?: () => void;
  fitZone?: boolean;
}

const TREASURE_ICON: Record<string, string> = { bronze: '●', silver: '◆', gold: '👑', mystery: '?' };

export function GameMap({ snap, myPos, myColor, onTap, follow, onUserPan, fitZone }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const ready = useRef(false);
  const markers = useRef(new Map<string, { m: maplibregl.Marker; key: string }>());
  const latest = useRef<Props>({ snap, myPos, myColor, onTap, follow, onUserPan, fitZone });
  latest.current = { snap, myPos, myColor, onTap, follow, onUserPan, fitZone };
  const lastFit = useRef('');

  useEffect(() => {
    if (!el.current) return;
    const start = myPos ?? { lat: 12.9763, lng: 77.5929 };
    const m = new maplibregl.Map({
      container: el.current,
      style: STYLE_DARK,
      center: ll(start),
      zoom: 16.4,
      pitch: 35,
      attributionControl: { compact: true },
      dragRotate: false,
    });
    map.current = m;
    let triedFallback = false;
    m.on('error', (e) => {
      // if the dark style is unavailable, fall back once
      // only when the style document itself failed (a single tile error must not swap styles)
      if (!ready.current && !triedFallback && !m.isStyleLoaded() && String(e.error?.message ?? '').includes('styles/dark')) {
        triedFallback = true;
        m.setStyle(STYLE_FALLBACK);
      }
    });
    m.on('load', () => {
      // quieter base map so game layers pop
      for (const layer of m.getStyle().layers ?? []) {
        if (layer.type === 'symbol' && /poi|housenum/i.test(layer.id)) m.setLayoutProperty(layer.id, 'visibility', 'none');
      }
      m.addSource('outside', { type: 'geojson', data: fc([]) });
      m.addSource('zone', { type: 'geojson', data: fc([]) });
      m.addSource('next', { type: 'geojson', data: fc([]) });
      m.addSource('red', { type: 'geojson', data: fc([]) });
      m.addSource('pickup', { type: 'geojson', data: fc([]) });
      m.addSource('vaults', { type: 'geojson', data: fc([]) });
      m.addLayer({ id: 'outside', type: 'fill', source: 'outside', paint: { 'fill-color': '#020617', 'fill-opacity': 0.55 } });
      m.addLayer({ id: 'zone-line', type: 'line', source: 'zone', paint: { 'line-color': '#38bdf8', 'line-width': 3, 'line-opacity': 0.9, 'line-blur': 0.5 } });
      m.addLayer({ id: 'zone-glow', type: 'line', source: 'zone', paint: { 'line-color': '#38bdf8', 'line-width': 14, 'line-opacity': 0.18, 'line-blur': 8 } });
      m.addLayer({ id: 'next-line', type: 'line', source: 'next', paint: { 'line-color': '#ffffff', 'line-width': 2.5, 'line-dasharray': [2, 2], 'line-opacity': 0.9 } });
      m.addLayer({ id: 'vault-fill', type: 'fill', source: 'vaults', paint: { 'fill-color': ['case', ['get', 'open'], '#10b981', '#64748b'], 'fill-opacity': 0.16 } });
      m.addLayer({ id: 'vault-line', type: 'line', source: 'vaults', paint: { 'line-color': ['case', ['get', 'open'], '#34d399', '#64748b'], 'line-width': 2, 'line-dasharray': [1, 1.5] } });
      m.addLayer({ id: 'red-fill', type: 'fill', source: 'red', paint: { 'fill-color': '#f43f5e', 'fill-opacity': 0.22 } });
      m.addLayer({ id: 'red-line', type: 'line', source: 'red', paint: { 'line-color': '#f43f5e', 'line-width': 2.5, 'line-opacity': 0.9 } });
      m.addLayer({ id: 'pickup', type: 'fill', source: 'pickup', paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.08 } });
      m.addLayer({ id: 'pickup-line', type: 'line', source: 'pickup', paint: { 'line-color': '#38bdf8', 'line-width': 1, 'line-opacity': 0.4 } });
      ready.current = true;
      render();
    });
    m.on('click', (e) => latest.current.onTap?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    m.on('dragstart', () => latest.current.onUserPan?.());
    return () => {
      m.remove();
      map.current = null;
      ready.current = false;
      markers.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    render();
  });

  function setData(id: string, data: GeoJSON.FeatureCollection) {
    (map.current?.getSource(id) as GeoJSONSource | undefined)?.setData(data);
  }

  /** Create/update/remove DOM markers by id; rebuild the element only when its look changes. */
  function syncMarkers(want: { id: string; pos: LatLng; key: string; build: () => HTMLElement; z?: number }[]) {
    const m = map.current!;
    const seen = new Set<string>();
    for (const w of want) {
      seen.add(w.id);
      const cur = markers.current.get(w.id);
      if (cur && cur.key === w.key) {
        cur.m.setLngLat(ll(w.pos));
        continue;
      }
      cur?.m.remove();
      const elem = w.build();
      if (w.z) elem.style.zIndex = String(w.z);
      const marker = new maplibregl.Marker({ element: elem }).setLngLat(ll(w.pos)).addTo(m);
      markers.current.set(w.id, { m: marker, key: w.key });
    }
    for (const [id, v] of markers.current) {
      if (!seen.has(id)) {
        v.m.remove();
        markers.current.delete(id);
      }
    }
  }

  function render() {
    const m = map.current;
    if (!m || !ready.current) return;
    const { snap: s, myPos: me, myColor } = latest.current;
    const isHunter = s?.me?.role === 'hunter';

    if (s?.zone) {
      const world: [number, number][] = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
      setData('outside', fc([{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ring(s.zone.center, s.zone.radius).reverse()] } }]));
      setData('zone', fc([circle(s.zone.center, s.zone.radius)]));
    } else {
      setData('outside', fc([]));
      setData('zone', fc([]));
    }
    setData('next', fc(s?.nextZone ? [circle(s.nextZone.center, s.nextZone.radius)] : []));
    setData('red', fc((s?.redCircles ?? []).map((r) => circle(r.center, r.radius))));
    setData('vaults', fc((s?.vaults ?? []).map((v) => circle(v.pos, 20, { open: v.open }))));
    setData('pickup', fc(me && s?.me && !isHunter && s.phase === 'playing' ? [circle(me, s.me.pickupRadius)] : []));

    const want: Parameters<typeof syncMarkers>[0] = [];
    for (const t of s?.treasures ?? []) {
      want.push({
        id: t.id,
        pos: t.pos,
        key: t.kind,
        build: () => {
          const d = document.createElement('div');
          d.className = `mk-t ${t.kind}`;
          d.textContent = TREASURE_ICON[t.kind] ?? '●';
          return d;
        },
      });
    }
    if (s?.publicTreasure?.pos) {
      want.push({
        id: 'public-' + s.publicTreasure.id,
        pos: s.publicTreasure.pos,
        key: 'p',
        z: 3,
        build: () => {
          const d = document.createElement('div');
          d.className = 'mk mk-public';
          d.textContent = '💎';
          return d;
        },
      });
    }
    for (const v of s?.vaults ?? []) {
      want.push({
        id: v.id,
        pos: v.pos,
        key: v.open ? 'o' : 'c',
        build: () => {
          const d = document.createElement('div');
          d.className = `mk-vault ${v.open ? '' : 'closed'}`;
          d.textContent = '🏦';
          return d;
        },
      });
    }
    if (s?.ping) {
      for (const p of s.ping.positions) {
        if (p.id === s.me?.id) continue;
        const pl = s.players.find((x) => x.id === p.id);
        want.push({
          id: `ping-${s.ping.at}-${p.id}`,
          pos: p.pos,
          key: 'ping',
          z: 2,
          build: () => {
            const d = document.createElement('div');
            d.className = 'mk mk-ping';
            d.style.background = pl?.color ?? '#fff';
            d.style.color = pl?.color ?? '#fff';
            d.innerHTML = `${p.leader ? '<span class="crown">👑</span>' : ''}<span class="nm"></span>`;
            (d.querySelector('.nm') as HTMLElement).textContent = pl?.name ?? '';
            return d;
          },
        });
      }
    }
    for (const r of s?.outsideRunners ?? []) {
      want.push({
        id: 'out-' + r.id,
        pos: r.pos,
        key: 'o',
        build: () => {
          const d = document.createElement('div');
          d.className = 'mk-outside';
          return d;
        },
      });
    }
    for (const h of s?.huntersExact ?? []) {
      if (h.id === s?.me?.id) continue;
      want.push({
        id: 'hunter-' + h.id,
        pos: h.pos,
        key: 'h',
        z: 4,
        build: () => {
          const d = document.createElement('div');
          d.className = 'mk-hunter';
          d.textContent = '👹';
          return d;
        },
      });
    }
    if (me) {
      want.push({
        id: 'me',
        pos: me,
        key: `me-${isHunter}-${myColor}`,
        z: 5,
        build: () => {
          const d = document.createElement('div');
          d.className = `mk mk-me ${isHunter ? 'hunter' : ''}`;
          d.style.background = isHunter ? '#F43F5E' : myColor;
          return d;
        },
      });
    }
    syncMarkers(want);

    if (latest.current.fitZone && s?.zone) {
      const key = `${Math.round(s.zone.radius / 10)}-${s.zone.center.lat.toFixed(4)}`;
      if (key !== lastFit.current) {
        lastFit.current = key;
        const r = s.zone.radius;
        const sw = offset(s.zone.center, -r, -r);
        const ne = offset(s.zone.center, r, r);
        m.fitBounds([ll(sw), ll(ne)], { padding: 48, duration: 900, pitch: 30 });
      }
    }
    if (latest.current.follow && me) {
      const c = m.getCenter();
      const dist = Math.hypot((c.lng - me.lng) * 111000 * Math.cos((me.lat * Math.PI) / 180), (c.lat - me.lat) * 111000);
      if (dist > 8) m.easeTo({ center: ll(me), duration: dist > 300 ? 0 : 700 });
    }
  }

  return <div ref={el} className="map" />;
}
