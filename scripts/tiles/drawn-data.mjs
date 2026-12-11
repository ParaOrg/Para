// What the basemap's styles can draw from the tiles: for each tile layer (`source-layer`), the
// filters of the style layers that read it and the properties any of them reads. The low-zoom
// lightening (lighten.mjs) keeps a feature only if one of those filters can pass it at some zoom,
// and only the properties some layer reads. MapLibre's own filter code decides, so a feature is
// kept exactly when the map could draw it.
import { createHash } from 'node:crypto';

import { featureFilter } from '@maplibre/maplibre-gl-style-spec';

const SOURCE = 'openmaptiles';
/** Every quarter zoom the map can show, for the few filters that read the zoom. */
const ZOOMS = Array.from({ length: 97 }, (_, i) => i / 4);
const LEGACY_COMPARISONS = new Set(['==', '!=', 'in', '!in', '<', '>', '<=', '>=', 'has', '!has']);

/** Adds to `reads` every feature property `value` (a filter, layout or paint value) reads. */
function collectReads(value, reads) {
  if (typeof value === 'string') {
    for (const [, token] of value.matchAll(/\{([^}]+)\}/g)) reads.add(token);
    return;
  }
  if (!Array.isArray(value)) {
    if (!value || typeof value !== 'object') return;
    // An old-style property function: `{ property: 'class', stops: [...] }`.
    if (typeof value.property === 'string') reads.add(value.property);
    for (const v of Object.values(value)) collectReads(v, reads);
    return;
  }
  const [op, key] = value;
  if (op === 'properties') reads.add('*');
  if ((op === 'get' || op === 'has' || op === '!has') && value.length === 2) {
    // A key worked out as the map runs could be any property: keep them all.
    reads.add(typeof key === 'string' ? key : '*');
  }
  if (LEGACY_COMPARISONS.has(op) && typeof key === 'string' && !key.startsWith('$')) reads.add(key);
  for (const item of value) collectReads(item, reads);
}

/** One style layer's filter as a test of a decoded feature at any zoom. */
function drawTest(layer, where) {
  const compiled = featureFilter(layer.filter, `${where}.filter`);
  const readsZoom = JSON.stringify(layer.filter ?? null).includes('"zoom"');
  const zooms = readsZoom ? ZOOMS : [0];
  return (feature) =>
    zooms.some((zoom) => {
      try {
        return compiled.filter({ zoom }, feature);
      } catch {
        // A filter MapLibre could not settle here: keep the feature rather than guess.
        return true;
      }
    });
}

/**
 * Per tile layer: `{ tests, reads }`, from every layer of `styles` (an object of name → style)
 * that draws from the OpenMapTiles source. Layer zoom ranges are ignored on purpose: a tile can
 * be shown above or below its own zoom while its neighbours load.
 */
export function drawnData(styles) {
  const byLayer = new Map();
  for (const [name, style] of Object.entries(styles)) {
    for (const [index, layer] of style.layers.entries()) {
      if (layer.source !== SOURCE) continue;
      const sourceLayer = layer['source-layer'];
      if (!byLayer.has(sourceLayer)) byLayer.set(sourceLayer, { tests: [], reads: new Set() });
      const entry = byLayer.get(sourceLayer);
      entry.tests.push(drawTest(layer, `${name}.layers[${index}]`));
      for (const part of [layer.filter, layer.layout, layer.paint]) collectReads(part, entry.reads);
    }
  }
  return byLayer;
}

/**
 * A short fingerprint of what `styles` can draw, per tile layer: its layers' filters and the
 * properties they read. drawn-signature.mjs keeps it in step with the app's own style code.
 */
export function drawnSignature(styles) {
  const byLayer = new Map();
  for (const style of Object.values(styles)) {
    for (const layer of style.layers) {
      if (layer.source !== SOURCE) continue;
      const sourceLayer = layer['source-layer'];
      if (!byLayer.has(sourceLayer))
        byLayer.set(sourceLayer, { filters: new Set(), reads: new Set() });
      const entry = byLayer.get(sourceLayer);
      entry.filters.add(JSON.stringify(layer.filter ?? true));
      for (const part of [layer.filter, layer.layout, layer.paint]) collectReads(part, entry.reads);
    }
  }
  const signature = {};
  for (const sourceLayer of [...byLayer.keys()].sort()) {
    const { filters, reads } = byLayer.get(sourceLayer);
    const text = JSON.stringify([[...filters].sort(), [...reads].sort()]);
    signature[sourceLayer] = createHash('sha256').update(text).digest('hex').slice(0, 16);
  }
  return signature;
}
