// Two copies of the published map, in one shape: the index and its line files.
//
// `frozenMap` is one publish kept beside the suites (frozen-map.json.gz, the owner's own routes as
// the public map carries them, nothing from the database). A check that names a route or a place,
// or clicks where the router's answers were recorded, reads this one: the owner publishes a new map
// into staging at any hour, and a route redrawn or taken down there is not a fault of the change
// being tested. scripts/research/freeze-published-map.mjs moves it to a newer map.
//
// `publishedMap` is the map in public/data/ today, for a check of every route on it.
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const FROZEN = new URL('./frozen-map.json.gz', import.meta.url);
const DATA = new URL('../../../public/data/', import.meta.url);

const json = (url) => JSON.parse(readFileSync(url, 'utf8'));

/** The kept map: `index` as index.v6.json, `lines` the line files. */
export const frozenMap = () => JSON.parse(gunzipSync(readFileSync(FROZEN)).toString('utf8'));

/** Today's published map, in the same shape. */
export const publishedMap = () => ({
  index: json(new URL('index.v6.json', DATA)),
  lines: readdirSync(new URL('lines/', DATA))
    .filter((file) => file.endsWith('.json'))
    .map((file) => json(new URL(`lines/${file}`, DATA))),
});
