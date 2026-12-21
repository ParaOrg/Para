// One tile, lightened: the features no style can draw and the properties no style reads are left
// out. Everything kept is written back with its geometry's bytes untouched (mvt.mjs).
import { gunzipSync, gzipSync } from 'node:zlib';

import { decodeTile, encodeTile } from './mvt.mjs';

/** Decoded properties as MapLibre's filters see them. */
function asFeature(feature) {
  const properties = {};
  for (const [key, { value }] of feature.properties) properties[key] = value;
  return { type: feature.type, id: feature.id, properties };
}

/**
 * The tile's bytes with only what `drawn` (drawn-data.mjs) says a style can use, and counts of what
 * went. A tile layer no style reads goes whole. `isGzip`: the bytes are gzipped, and so is the answer.
 */
export function lightenTile(bytes, drawn, isGzip) {
  const layers = decodeTile(isGzip ? gunzipSync(bytes) : bytes);
  let featuresDropped = 0;
  let propertiesDropped = 0;
  for (const layer of layers) {
    const entry = drawn.get(layer.name);
    const before = layer.features.length;
    layer.features = entry
      ? layer.features.filter((feature) => {
          const evaluated = asFeature(feature);
          return entry.tests.some((test) => test(evaluated));
        })
      : [];
    featuresDropped += before - layer.features.length;
    if (!entry || entry.reads.has('*')) continue;
    for (const feature of layer.features) {
      for (const key of [...feature.properties.keys()]) {
        if (entry.reads.has(key)) continue;
        feature.properties.delete(key);
        propertiesDropped += 1;
      }
    }
  }
  const encoded = encodeTile(layers);
  return {
    bytes: isGzip ? gzipSync(encoded, { level: 9 }) : encoded,
    featuresDropped,
    propertiesDropped,
  };
}
