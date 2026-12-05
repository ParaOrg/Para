// A small Mapbox Vector Tile (MVT 2.1) codec for the tiles build: reads a tile's layers, features
// and their properties, and writes a tile back. A feature's geometry is kept as its raw bytes and
// never decoded, so whatever a filter keeps is drawn exactly as before. Plain Node, no packages.

/** Reads a varint at `pos.at`, moving it on. Exact up to 2^53; `asBigInt` for int64 values. */
function readVarint(buf, pos, asBigInt = false) {
  let result = 0n;
  let shift = 0n;
  for (;;) {
    const byte = buf[pos.at++];
    if (byte === undefined) throw new Error('truncated varint');
    result |= BigInt(byte & 0x7f) << shift;
    if (byte < 0x80) return asBigInt ? result : Number(result);
    shift += 7n;
  }
}

/** Yields `[field, wireType, value]`: a BigInt for a varint, a Buffer for anything else. */
function* fields(buf) {
  const pos = { at: 0 };
  while (pos.at < buf.length) {
    const key = readVarint(buf, pos);
    const field = Math.floor(key / 8);
    const wire = key % 8;
    if (wire === 0) yield [field, wire, readVarint(buf, pos, true)];
    else if (wire === 2) {
      const length = readVarint(buf, pos);
      yield [field, wire, buf.subarray(pos.at, (pos.at += length))];
    } else if (wire === 5) yield [field, wire, buf.subarray(pos.at, (pos.at += 4))];
    else if (wire === 1) yield [field, wire, buf.subarray(pos.at, (pos.at += 8))];
    else throw new Error(`unsupported wire type ${wire}`);
  }
}

function packedVarints(buf) {
  const pos = { at: 0 };
  const out = [];
  while (pos.at < buf.length) out.push(readVarint(buf, pos));
  return out;
}

/** A property value as a JS value, from its `Value` message. */
function decodeValue(buf) {
  for (const [field, , value] of fields(buf)) {
    if (field === 1) return value.toString('utf8');
    if (field === 2) return value.readFloatLE(0);
    if (field === 3) return value.readDoubleLE(0);
    if (field === 4) return Number(BigInt.asIntN(64, value));
    if (field === 5) return Number(value);
    if (field === 6) return Number((value >> 1n) ^ -(value & 1n));
    if (field === 7) return value !== 0n;
  }
  return null;
}

/**
 * The tile's layers: `{ name, version, extent, features }`, each feature
 * `{ id, type, geometry, properties }` where `properties` maps a key to `{ value, raw }` (`raw` is
 * the value's original bytes, written back unchanged) and `geometry` is the raw packed bytes.
 */
export function decodeTile(buf) {
  const layers = [];
  for (const [field, , layerBuf] of fields(buf)) {
    if (field !== 3) continue;
    const layer = { name: '', version: 2, extent: 4096, features: [] };
    const keys = [];
    const values = [];
    const rawFeatures = [];
    for (const [f, , v] of fields(layerBuf)) {
      if (f === 1) layer.name = v.toString('utf8');
      else if (f === 15) layer.version = Number(v);
      else if (f === 5) layer.extent = Number(v);
      else if (f === 3) keys.push(v.toString('utf8'));
      else if (f === 4) values.push({ value: decodeValue(v), raw: v });
      else if (f === 2) rawFeatures.push(v);
    }
    for (const featureBuf of rawFeatures) {
      const feature = { id: undefined, type: 0, geometry: Buffer.alloc(0), properties: new Map() };
      for (const [f, , v] of fields(featureBuf)) {
        if (f === 1) feature.id = Number(v);
        else if (f === 3) feature.type = Number(v);
        else if (f === 4) feature.geometry = v;
        else if (f === 2) {
          const tags = packedVarints(v);
          for (let i = 0; i + 1 < tags.length; i += 2) {
            feature.properties.set(keys[tags[i]], values[tags[i + 1]]);
          }
        }
      }
      layer.features.push(feature);
    }
    layers.push(layer);
  }
  return layers;
}

function varint(n) {
  const bytes = [];
  let rest = n;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
  return Buffer.from(bytes);
}

const tag = (field, wire) => varint(field * 8 + wire);
const varintField = (field, n) => Buffer.concat([tag(field, 0), varint(n)]);
const bytesField = (field, buf) => Buffer.concat([tag(field, 2), varint(buf.length), buf]);

/** Writes the layers back as one tile. A layer with no features is left out. */
export function encodeTile(layers) {
  const out = [];
  for (const layer of layers) {
    if (layer.features.length === 0) continue;
    const keyIndex = new Map();
    const valueIndex = new Map();
    const values = [];
    const features = layer.features.map((feature) => {
      const tags = [];
      for (const [key, value] of feature.properties) {
        if (!keyIndex.has(key)) keyIndex.set(key, keyIndex.size);
        const rawKey = value.raw.toString('base64');
        if (!valueIndex.has(rawKey)) {
          valueIndex.set(rawKey, values.length);
          values.push(value.raw);
        }
        tags.push(keyIndex.get(key), valueIndex.get(rawKey));
      }
      const parts = [];
      if (feature.id !== undefined) parts.push(varintField(1, feature.id));
      if (tags.length > 0) parts.push(bytesField(2, Buffer.concat(tags.map(varint))));
      parts.push(varintField(3, feature.type), bytesField(4, feature.geometry));
      return bytesField(2, Buffer.concat(parts));
    });
    const parts = [varintField(15, layer.version), bytesField(1, Buffer.from(layer.name))];
    parts.push(...features);
    for (const key of keyIndex.keys()) parts.push(bytesField(3, Buffer.from(key)));
    for (const raw of values) parts.push(bytesField(4, raw));
    parts.push(varintField(5, layer.extent));
    out.push(bytesField(3, Buffer.concat(parts)));
  }
  return Buffer.concat(out);
}
