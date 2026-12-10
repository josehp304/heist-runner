import type * as maplibregl from 'maplibre-gl';

/**
 * The game's light, flat map look: one palette shared by the base map, the game layers and the CSS
 * (keep in sync with the tokens at the top of styles.css).
 */
export const MAP = {
  land: '#F3F7EC',
  landuse: '#ECF2E2',
  grass: '#CDEFA6',
  wood: '#B9E58C',
  water: '#A5DDFB',
  sand: '#FFF0C2',
  building: '#E2E8D9',
  buildingLine: '#D2DAC6',
  road: '#FFFFFF',
  roadCasing: '#D8DFCC',
  path: '#FFFFFF',
  rail: '#C9D0BF',
  label: '#7A8670',
  labelHalo: '#FFFFFF',
  // game layers
  zone: '#58CC02',
  outside: '#4B4B4B',
  next: '#4B4B4B',
  hunter: '#FF4B4B',
  vault: '#58CC02',
  closed: '#AFAFAF',
  bank: '#FFC800',
  alert: '#CE82FF',
  pickup: '#1CB0F6',
  mine: '#FFC800',
  barricade: '#FF9600',
} as const;

/** Light base style (OpenFreeMap "bright": separate grass, park, water, path and building layers). */
export const STYLE_LIGHT = 'https://tiles.openfreemap.org/styles/bright';
export const STYLE_FALLBACK = 'https://tiles.openfreemap.org/styles/positron';

type Paint = Record<string, unknown>;
/** First match wins: layer id pattern → paint overrides (fill/line/text keys are only applied to that type). */
const RULES_BY_ID: [RegExp, Paint][] = [
  [/^background$/, { 'background-color': MAP.land }],
  [/park|grass|wood|cemetery|pitch|golf|garden/, { 'fill-color': MAP.grass, 'fill-opacity': 1, 'fill-outline-color': MAP.grass }],
  [/water(?!way).*|ocean|ice/, { 'fill-color': MAP.water, 'fill-outline-color': MAP.water }],
  [/waterway/, { 'line-color': MAP.water }],
  [/sand|beach/, { 'fill-color': MAP.sand }],
  [/landuse|landcover|aeroway-area|aeroway_fill/, { 'fill-color': MAP.landuse, 'fill-outline-color': MAP.landuse }],
  [/building/, { 'fill-color': MAP.building, 'fill-outline-color': MAP.buildingLine, 'fill-extrusion-color': MAP.building, 'fill-translate': [0, 0] }],
  [/rail|cablecar/, { 'line-color': MAP.rail }],
  [/casing/, { 'line-color': MAP.roadCasing }],
  [/path|pedestrian|track/, { 'line-color': MAP.path, 'line-dasharray': [1, 0] }],
  [/highway|road|bridge|tunnel|street|link|minor|primary|secondary|tertiary|trunk|motorway|service|pier|runway|taxiway/, { 'line-color': MAP.road, 'fill-color': MAP.road }],
];
const HIDE = /poi|housenum|shield|oneway|one_way|boundary|airport|label_country|label_state/;

/** Recolour a loaded OpenFreeMap style into the game's flat light palette. Safe to call on any style. */
export function applyMapTheme(m: maplibregl.Map) {
  for (const layer of m.getStyle().layers ?? []) {
    const id = layer.id;
    try {
      if (HIDE.test(id)) {
        m.setLayoutProperty(id, 'visibility', 'none');
        continue;
      }
      if (layer.type === 'symbol') {
        m.setPaintProperty(id, 'text-color', MAP.label);
        m.setPaintProperty(id, 'text-halo-color', MAP.labelHalo);
        m.setPaintProperty(id, 'text-halo-width', 1.6);
        continue;
      }
      if (layer.type === 'raster') {
        m.setLayoutProperty(id, 'visibility', 'none');
        continue;
      }
      const rule = RULES_BY_ID.find(([re]) => re.test(id));
      if (!rule) continue;
      const prefix = layer.type === 'fill-extrusion' ? 'fill-extrusion-' : layer.type + '-';
      for (const [k, v] of Object.entries(rule[1])) {
        if (!k.startsWith(prefix) || (layer.type === 'fill' && k.startsWith('fill-extrusion'))) continue;
        (m.setPaintProperty as (layer: string, name: string, value: unknown) => void).call(m, id, k, v);
      }
    } catch {
      /* a property this layer does not support: leave it */
    }
  }
}
