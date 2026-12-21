// Writes a PMTiles v3 file from an existing one with some tiles' bytes replaced: the same header
// fields, metadata and tile order, new directories and offsets. Identical tiles share their bytes,
// as Planetiler's do. Used by lighten.mjs; no dependencies.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const HEADER_BYTES = 127;
const ROOT_LIMIT = 16_384 - HEADER_BYTES;
const COMPRESSION_GZIP = 2;

function varint(n) {
  const bytes = [];
  let rest = n;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
  return bytes;
}

/** A directory as the spec lays it out: ids as deltas, then run lengths, lengths and offsets. */
function serializeDirectory(entries, compression) {
  const out = [...varint(entries.length)];
  let lastId = 0;
  for (const e of entries) {
    out.push(...varint(e.tileId - lastId));
    lastId = e.tileId;
  }
  for (const e of entries) out.push(...varint(e.runLength));
  for (const e of entries) out.push(...varint(e.length));
  entries.forEach((e, i) => {
    const follows = i > 0 && e.offset === entries[i - 1].offset + entries[i - 1].length;
    out.push(...varint(follows ? 0 : e.offset + 1));
  });
  const raw = Buffer.from(out);
  return compression === COMPRESSION_GZIP ? gzipSync(raw, { level: 9 }) : raw;
}

/** The root directory and the leaf directories it points to, the root within its 16 kB. */
function buildDirectories(entries, compression) {
  const root = serializeDirectory(entries, compression);
  if (root.length <= ROOT_LIMIT) return { root, leaves: Buffer.alloc(0) };
  for (let leafSize = 4096; ; leafSize = Math.ceil(leafSize * 1.2)) {
    const rootEntries = [];
    const leaves = [];
    let offset = 0;
    for (let i = 0; i < entries.length; i += leafSize) {
      const leaf = serializeDirectory(entries.slice(i, i + leafSize), compression);
      rootEntries.push({ tileId: entries[i].tileId, offset, length: leaf.length, runLength: 0 });
      leaves.push(leaf);
      offset += leaf.length;
    }
    const rootDir = serializeDirectory(rootEntries, compression);
    if (rootDir.length <= ROOT_LIMIT) return { root: rootDir, leaves: Buffer.concat(leaves) };
  }
}

/**
 * Writes `path` from `source` (a PmtilesFile) with each tile's bytes from `bytesOf(tileId, bytes)`.
 * Tiles stay in tile-id order, so the file stays clustered.
 */
export function writePmtiles(path, source, bytesOf) {
  const { internalCompression } = source.header;
  const chunks = [];
  const offsets = new Map();
  const entries = [];
  let dataLength = 0;
  let addressed = 0;
  for (const { tileId, bytes } of source.tiles()) {
    const tile = bytesOf(tileId, bytes);
    const hash = createHash('sha256').update(tile).digest('base64');
    if (!offsets.has(hash)) {
      offsets.set(hash, dataLength);
      chunks.push(tile);
      dataLength += tile.length;
    }
    const offset = offsets.get(hash);
    addressed += 1;
    const last = entries.at(-1);
    if (last && last.offset === offset && last.tileId + last.runLength === tileId)
      last.runLength += 1;
    else entries.push({ tileId, offset, length: tile.length, runLength: 1 });
  }

  const { root, leaves } = buildDirectories(entries, internalCompression);
  const metadata = source.rawMetadata();
  const header = Buffer.from(source.rawHeader());
  const sections = [root, metadata, leaves];
  let at = HEADER_BYTES;
  for (const [index, section] of sections.entries()) {
    header.writeBigUInt64LE(BigInt(at), 8 + index * 16);
    header.writeBigUInt64LE(BigInt(section.length), 16 + index * 16);
    at += section.length;
  }
  header.writeBigUInt64LE(BigInt(at), 56);
  header.writeBigUInt64LE(BigInt(dataLength), 64);
  header.writeBigUInt64LE(BigInt(addressed), 72);
  header.writeBigUInt64LE(BigInt(entries.length), 80);
  header.writeBigUInt64LE(BigInt(chunks.length), 88);
  header[96] = 1;
  writeFileSync(path, Buffer.concat([header, ...sections, ...chunks]));
}
