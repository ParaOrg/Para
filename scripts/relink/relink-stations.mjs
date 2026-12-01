// The one-off relink of ADR 0010: the station links a road route is owed under the rule it now
// follows (servedBy: a road route stops at a train's or the Carousel's station it passes, never a
// ferry's), written as SQL for the owner to run (relink.mjs has how).
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/relink/relink-stations.mjs
//                                    dry run: reads, prints what it would add, writes nothing
//   ... scripts/relink/relink-stations.mjs --write
//                                    also writes supabase/apply/20261127120000_relink_stations_*.sql
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { passIndex } from '../../src/features/routes/geo/pass.ts';
import { polygonToRing } from '../../src/features/routes/geo/ring.ts';
import { planRelink as plan, relinkSql as sql, runRelink } from './relink.mjs';

const FILE = '20261127120000_relink_stations';
const ABOUT = {
  name: 'station',
  script: 'scripts/relink/relink-stations.mjs',
  adr: 'ADR 0010',
  readme: 'The station relink',
};

/**
 * A missing link is this relink's when its hintuan is a station the line passes (the 5 m rule):
 * one it only runs beside is the beside relink's (relink-beside.mjs).
 */
const owns = (stop, line) => !!stop.line && passIndex(line, polygonToRing(stop.area)) >= 0;

/** The station relink planned from the rows the publish reads: what to add, and what else differs. */
export const planRelink = (rows) => plan(rows, owns);

/** The three files: the read-only check, the apply and the revert. */
export const relinkSql = (add) => sql(add, ABOUT);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await runRelink({ file: FILE, owns, about: ABOUT });
