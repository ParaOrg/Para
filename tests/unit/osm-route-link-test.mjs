// Which OSM relation a Para route was drawn from (src/features/studio/data/osm-route-links.ts,
// .scratch/osm-routes-page/issues/06-in-para-links.md): the row sent to `osm_route_link` in the
// table's own names, sent so a link already there is left alone (the table takes no updates, so a
// re-save must not be refused on its key), never naming who linked it (the server stamps that),
// what was asked checked before anything is sent, and a refusal thrown, never swallowed. And the
// read the OSM routes page makes: each relation's Para routes, only those on the map, named as
// the studio names them.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs --test tests/unit/osm-route-link-test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakeSupabase } from './fixtures/fake-supabase.mjs';
import { setSupabase } from '../../src/features/studio/data/supabase.ts';
import { linkOsmRoute } from '../../src/features/studio/data/osm-route-links.ts';
import { fetchDrawnRoutes } from '../../src/features/studio/data/osm-route-links-read.ts';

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

test('the page reads each relation’s Para routes: only approved ones, named as the studio names them', async () => {
  const OUT = '11111111-1111-4111-8111-111111111111';
  const BACK = '22222222-2222-4222-8222-222222222222';
  const IKOT = '33333333-3333-4333-8333-333333333333';
  const DRAFT_ONLY = '44444444-4444-4444-8444-444444444444';
  const links = [
    { osm_relation_id: 5, route_id: OUT },
    { osm_relation_id: 6, route_id: BACK },
    { osm_relation_id: 5, route_id: BACK },
    { osm_relation_id: 7, route_id: IKOT },
    { osm_relation_id: 8, route_id: DRAFT_ONLY },
  ];
  const routes = [
    {
      id: OUT,
      signboard: 'Cubao',
      via: null,
      is_loop: false,
      head_stop_id: 'h',
      tail_stop_id: 't',
    },
    {
      id: BACK,
      signboard: 'Cubao',
      via: 'Aurora',
      is_loop: false,
      head_stop_id: 't',
      tail_stop_id: 'h',
    },
    {
      id: IKOT,
      signboard: 'UP – Ikot',
      via: null,
      is_loop: true,
      head_stop_id: null,
      tail_stop_id: null,
    },
  ];
  const fake = fakeSupabase((q) => {
    if (q.table === 'osm_route_link') return { data: links, count: links.length };
    if (q.table === 'route') {
      assert.deepEqual(q.filters[0], ['eq', 'status', 'approved'], 'only routes on the map');
      const [, , ids] = q.filters.find((f) => f[0] === 'in');
      return { data: routes.filter((r) => ids.includes(r.id)) };
    }
    if (q.table === 'stop')
      return {
        data: [
          { id: 'h', name: 'Philcoa' },
          { id: 't', name: 'Cubao' },
        ],
      };
    throw new Error(`unexpected ${q.op} on ${q.table}`);
  });
  setSupabase(fake.client);
  const drawn = await fetchDrawnRoutes();
  assert.deepEqual(drawn.get(5), [
    { routeId: OUT, name: 'Philcoa – Cubao' },
    { routeId: BACK, name: 'Cubao – Philcoa via Aurora' },
  ]);
  assert.deepEqual(drawn.get(6), [{ routeId: BACK, name: 'Cubao – Philcoa via Aurora' }]);
  assert.deepEqual(drawn.get(7), [{ routeId: IKOT, name: 'UP – Ikot' }]);
  assert.equal(drawn.has(8), false, 'a link to a route not on the map is not In Para');
});

test('no links: no route or hotspot is asked for; a failed read throws', async () => {
  const fake = fakeSupabase((q) =>
    q.table === 'osm_route_link' ? { data: [], count: 0 } : assert.fail(`asked ${q.table}`),
  );
  setSupabase(fake.client);
  assert.equal((await fetchDrawnRoutes()).size, 0);
  setSupabase(fakeSupabase(() => ({ error: { message: 'permission denied' } })).client);
  await assert.rejects(fetchDrawnRoutes(), /permission denied/);
});

test('more than 100 linked routes are read 100 at a time, every one of them named', async () => {
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const links = Array.from({ length: 250 }, (_, n) => ({
    osm_relation_id: n + 1,
    route_id: id(n),
  }));
  const asked = [];
  const fake = fakeSupabase((q) => {
    if (q.table === 'osm_route_link') return { data: links, count: links.length };
    const [, , ids] = q.filters.find((f) => f[0] === 'in');
    asked.push(`${q.table} ${ids.length}`);
    if (q.table === 'route')
      return {
        data: ids.map((routeId) => ({
          id: routeId,
          signboard: null,
          via: null,
          is_loop: false,
          head_stop_id: 'h',
          tail_stop_id: 't',
        })),
      };
    return {
      data: [
        { id: 'h', name: 'Philcoa' },
        { id: 't', name: 'Cubao' },
      ],
    };
  });
  setSupabase(fake.client);
  const drawn = await fetchDrawnRoutes();
  assert.deepEqual(asked, ['route 100', 'route 100', 'route 50', 'stop 2']);
  assert.equal(drawn.size, 250);
  assert.deepEqual(drawn.get(250), [{ routeId: id(249), name: 'Philcoa – Cubao' }]);
});
