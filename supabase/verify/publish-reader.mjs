// The publisher's own reads and its own check of its login (scripts/publish/read-postgres.mjs), for
// close-map-reads.sh to run through psql.
//
//   node supabase/verify/publish-reader.mjs reads            the SQL the publisher sends
//   node supabase/verify/publish-reader.mjs rights-sql       the SQL it asks its rights with, one JSON
//   node supabase/verify/publish-reader.mjs rights < answer  exits 1 unless the login may read exactly
//                                                            the columns the publisher asks for
import { readFileSync } from 'node:fs';
import { MAP_COLUMNS } from '../../scripts/publish/map-columns.mjs';
import {
  READER_ROLE,
  READER_SQL,
  RIGHTS_SQL,
  readerLeaks,
} from '../../scripts/publish/read-postgres.mjs';

const [what] = process.argv.slice(2);
if (what === 'reads') {
  console.log(
    Object.values(READER_SQL)
      .map((sql) => `${sql};`)
      .join('\n'),
  );
} else if (what === 'rights-sql') {
  console.log(`select json_agg(t) from (${RIGHTS_SQL}) t;`);
} else {
  const rights = JSON.parse(readFileSync(0, 'utf8'));
  const has = new Set(rights.map(({ name, column }) => `${name}.${column}`));
  const lacks = Object.entries(MAP_COLUMNS)
    .flatMap(([table, columns]) => columns.map((column) => `public.${table}.${column}`))
    .filter((column) => !has.has(column));
  const wrong = [
    ...readerLeaks({ who: { name: READER_ROLE, sees_all: false }, rights }),
    ...lacks.map(
      (column) => `${column}: ${READER_ROLE} may not read it, and the publish asks for it`,
    ),
  ];
  if (wrong.length) {
    console.error(wrong.join('\n'));
    process.exit(1);
  }
}
