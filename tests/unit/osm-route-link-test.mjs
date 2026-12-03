// Which OSM relation a Para route was drawn from (src/features/studio/data/osm-route-links.ts,
// .scratch/osm-routes-page/issues/06-in-para-links.md): the row sent to `osm_route_link` in the
// table's own names, sent so a link already there is left alone (the table takes no updates, so a
// re-save must not be refused on its key), never naming who linked it (the server stamps that),
// what was asked checked before anything is sent, and a refusal thrown, never swallowed.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/osm-route-link-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakeSupabase } from './fixtures/fake-supabase.mjs';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { linkOsmRoute } from '../../src/features/studio/data/osm-route-links.ts';

const ROUTE_ID = '0b8f6a7e-3c1d-4f2a-9b5e-6d7c8e9f0a1b';
const LINK = { osmRelationId: 999001, routeId: ROUTE_ID, osmVersion: 4 };

test('a link is upserted in the table’s names, a duplicate ignored, who linked it left to the server', async () => {
  const fake = fakeSupabase(() => ({}));
  setSupabase(fake.client);
  await linkOsmRoute(LINK);
  assert.equal(fake.log.length, 1);
  const [q] = fake.log;
  assert.equal(q.table, 'osm_route_link');
  assert.equal(q.op, 'upsert');
  assert.deepEqual(q.payload, { osm_relation_id: 999001, route_id: ROUTE_ID, osm_version: 4 });
  assert.deepEqual(q.upsertOptions, {
    onConflict: 'osm_relation_id,route_id',
    ignoreDuplicates: true,
  });
});

test('a refused link throws why in the editor’s words, not the database’s', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    setSupabase(
      fakeSupabase(() => ({
        error: {
          code: '42501',
          message: 'new row violates row-level security policy for table "osm_route_link"',
        },
      })).client,
    );
    await assert.rejects(linkOsmRoute(LINK), { message: 'this account may not record links' });
    setSupabase(
      fakeSupabase(() => ({ error: { code: '08006', message: 'connection failure' } })).client,
    );
    await assert.rejects(linkOsmRoute(LINK), { message: 'the database did not take it' });
  } finally {
    console.warn = warn;
  }
});

test('a link that is not whole is refused before anything is sent', async () => {
  const fake = fakeSupabase(() => ({}));
  setSupabase(fake.client);
  for (const bad of [
    { ...LINK, routeId: 'not-a-route' },
    { ...LINK, osmRelationId: 0 },
    { ...LINK, osmRelationId: 1.5 },
    { ...LINK, osmVersion: -1 },
  ])
    await assert.rejects(linkOsmRoute(bad), {
      message: 'the route or the OSM relation was not whole',
    });
  assert.equal(fake.log.length, 0);
});
