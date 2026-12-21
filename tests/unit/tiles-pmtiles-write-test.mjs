// The PMTiles writer the far-out tiles' lightening uses (scripts/tiles/pmtiles-write.mjs), read back
// with the build's own reader: tiles, shared bytes, runs and leaf directories.
//
//   node --test tests/unit/tiles-pmtiles-write-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { PmtilesFile, zxyToTileId } from '../../scripts/tiles/pmtiles.mjs';
import { writePmtiles } from '../../scripts/tiles/pmtiles-write.mjs';

/** A source as PmtilesFile is, over `tiles` ([z, x, y, body]). */
function fakeSource(tiles) {
  const header = Buffer.alloc(127);
  header.write('PMTiles', 0, 'latin1');
  header[7] = 3;
  header[97] = 2;
  header[98] = 2;
  header[101] = 14;
  const sorted = tiles
    .map(([z, x, y, body]) => ({ tileId: zxyToTileId(z, x, y), bytes: Buffer.from(body) }))
    .sort((a, b) => a.tileId - b.tileId);
  return {
    header: { internalCompression: 2 },
    rawHeader: () => header,
    rawMetadata: () => gzipSync(JSON.stringify({ version: '2026-12-05' })),
    tiles: () => sorted.values(),
  };
}

test('a written file reads back tile for tile, with identical tiles stored once', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'lighten-')), 'out.pmtiles');
  const tiles = [
    [0, 0, 0, 'world'],
    [1, 0, 0, 'sea'],
    [1, 1, 0, 'sea'],
    [1, 0, 1, 'land'],
  ];
  writePmtiles(path, fakeSource(tiles), (tileId, bytes) => bytes);
  const file = new PmtilesFile(path);
  for (const [z, x, y, body] of tiles) assert.equal(String(file.tile(z, x, y)), body);
  assert.equal(file.header.addressedTiles, 4);
  assert.deepEqual(file.metadata(), { version: '2026-12-05' });
  assert.equal(file.bytes, file.header.dataOffset + 'worldsealand'.length);
  file.close();
});

test('a file too big for one root directory gets leaf directories', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'lighten-')), 'big.pmtiles');
  const tiles = [];
  // Bodies of scattered lengths, so the directory does not compress into the root's 16 kB.
  let seed = 1;
  for (let x = 0; x < 256; x += 1) {
    for (let y = 0; y < 256; y += 1) {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      tiles.push([8, x, y, `${x}/${y}`.padEnd(8 + (seed % 200), '.')]);
    }
  }
  writePmtiles(path, fakeSource(tiles), (tileId, bytes) => bytes);
  const file = new PmtilesFile(path);
  assert.ok(file.header.dataOffset > file.header.leafOffset, 'has leaves');
  for (const [z, x, y, body] of [tiles[0], tiles[40_000], tiles.at(-1)]) {
    assert.equal(String(file.tile(z, x, y)), body);
  }
  assert.equal([...file.entries()].length, tiles.length);
  file.close();
});
