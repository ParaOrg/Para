// The one-off relink of ADR 0013: the links a road route is owed to the hintuans beside its line
// (src/features/routes/model/stops-along.ts), written as SQL for the owner to run (relink.mjs has
// how). A missing link is this relink's when the 5 m rule does not pass the box: the stop is beside.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs scripts/relink/relink-beside.mjs
//                                    dry run: reads, prints what it would add, writes nothing
//   ... scripts/relink/relink-beside.mjs --write
//                                    also writes supabase/apply/20261201090000_relink_beside_*.sql
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { passIndex } from '../../src/features/routes/geo/pass.ts';
import { polygonToRing } from '../../src/features/routes/geo/ring.ts';
import { planRelink as plan, relinkSql as sql, runRelink } from './relink.mjs';

const FILE = '20261201090000_relink_beside';
const ABOUT = {
  name: 'beside',
  script: 'scripts/relink/relink-beside.mjs',
  adr: 'ADR 0013',
  readme: 'The beside relink',
};

/** A missing link is this relink's when the line does not pass the box, only runs beside it. */
const owns = (stop, line) => passIndex(line, polygonToRing(stop.area)) < 0;

/** The beside relink planned from the rows the publish reads: what to add, and what else differs. */
export const planRelink = (rows) => plan(rows, owns);

/** The three files: the read-only check, the apply and the revert. */
export const relinkSql = (add) => sql(add, ABOUT);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await runRelink({ file: FILE, owns, about: ABOUT });
