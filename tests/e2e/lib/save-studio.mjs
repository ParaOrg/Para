// What the save suites share: today's published map and 500 far-off hintuans
// in a stand-in for the database, answered the way PostgREST answers (the
// filters the studio sends, its unique indexes, foreign keys and cascades),
// the review workflow's calls as 0022 answers them (draftWorkflow, from
// fake-studio-db.mjs), the signboards bucket, a faked stored session, and the
// studio opened on it, signed in, at /studio/. Every save is a draft; a suite
// approves with approveAll, as an editor's Approve would, and the studio reads
// the map again. The basemap is a flat grey and the router has no
// roads, so every line is freehand and nothing needs the network, an account
// or the router. Nothing reaches the live tables.
//
// Importing it opens the page: save-test, save-ikot-test, save-edit-test and
// studio-osm-start-test each start from it, then draw their own ground on it.
import { basename } from 'node:path';

import { chromium } from 'playwright';
import { answerQuestion } from './answer-question.mjs';
import { readPublished } from './big-map.mjs';
import { BASE, bareStyle, harness, waitFor } from './harness.mjs';
import { fakeTurnstile } from './fake-turnstile.mjs';
import { draftWorkflow } from './fake-studio-db.mjs';
import { SIGNBOARD_TABLES, tableNotThere } from './fake-signboards.mjs';

/** The project ref in VITE_SUPABASE_URL, which names the storage key. */
const PROJECT_REF = 'smzwbqxttdyvohuizynl';
/** A request line past this is trouble at the gateway; the link sync once sent 19 kB. */
export const URL_LIMIT = 2000;

const counted = harness();
export const { tally } = counted;
let hasFailed = false;
/** The harness's check, noting a failure so `finish` keeps the trace. */
export const check = (name, ok, detail = '') => {
  if (!ok) hasFailed = true;
  counted.check(name, ok, detail);
};

// ------------------------------------------------------------- the tables
const m = readPublished();
const now = '2026-09-25T12:00:00+00:00';
const OWNER = '11111111-1111-4111-8111-111111111111';
/** The published map's routes, by id: the ones no part drew. */
export const publishedRoutes = new Map();
for (const v of m.variants) {
  publishedRoutes.set(v.route.id, {
    id: v.route.id,
    owner_id: OWNER,
    signboard: v.route.signboard ?? null,
    route_code: null,
    short_name: null,
    long_name: v.route.long_name ?? null,
    mode: v.route.mode,
    fare_note: v.route.fare_note ?? null,
    fare_as_of: null,
    // A loop's ends are left out of the published file: null in the table.
    head_stop_id: v.route.head_stop_id ?? null,
    tail_stop_id: v.route.tail_stop_id ?? null,
    via: v.route.via ?? null,
    is_loop: v.route.is_loop === true,
    status: 'approved',
    revision: 1,
    created_at: now,
    updated_at: now,
  });
}
export const tables = {
  route: [...publishedRoutes.values()],
  route_variant: m.variants.map((v) => ({
    id: v.id,
    route_id: v.route_id,
    owner_id: OWNER,
    direction_name: null,
    origin_terminal: null,
    destination_terminal: null,
    shape: v.shape,
    // 0009's overview: the published map's line is thinned already, and serves.
    overview: v.shape,
    control_points: v.shape ? [v.shape.coordinates[0], v.shape.coordinates.at(-1)] : [],
    segments: v.shape ? [{ snap: 'snapped', coordinates: v.shape.coordinates, streets: [] }] : [],
    reversed: v.reversed,
    confidence: v.confidence ?? 'drawn',
    borrowed_from: null,
    borrowed_part: null,
    borrowed_m: null,
    signboards: [],
    created_at: now,
    updated_at: now,
  })),
  stop: m.stops.map((s) => ({
    ...s,
    owner_id: OWNER,
    status: 'approved',
    revision: 1,
    created_at: now,
  })),
  route_stop: m.links.map((l) => ({
    route_variant_id: l.route_variant_id,
    stop_id: l.stop_id,
    stop_sequence: l.stop_sequence,
  })),
  stop_entry_point: [],
  draft: [],
  editor_name: [],
  // Read by the studio only with uploads on (VITE_CONTRIBUTIONS=1, as profile-test runs the dev
  // server). These suites are written for uploads off, as CI runs them; served empty, a run with
  // uploads on reaches the check that says so rather than crashing in the stand-in.
  contribution: [],
  contribution_use: [],
  // Which OSM relation a route was drawn from (ticket 06): insert and delete only, no update.
  osm_route_link: [],
};

// Everything is placed from the data's own box: the empty ground east of it,
// where the suite draws, and the 500 extra hintuans further east still.
const all = m.variants.flatMap((v) => v.shape?.coordinates ?? []);
const east = Math.max(...all.map((c) => c[0]));
const south = Math.min(...all.map((c) => c[1]));
const north = Math.max(...all.map((c) => c[1]));
const A = [east + 0.03, (south + north) / 2];
export const at = (dx, dy) => [A[0] + dx, A[1] + dy];
const square = ([x, y], r) => ({
  type: 'Polygon',
  coordinates: [
    [
      [x - r, y - r],
      [x + r, y - r],
      [x + r, y + r],
      [x - r, y + r],
      [x - r, y - r],
    ],
  ],
});
/** An approved hintuan's row: a square box of half-side `r` degrees round `c`. */
const hintuanRow = (id, name, c, r) => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: c },
  area: square(c, r),
  note: null,
  owner_id: OWNER,
  status: 'approved',
  revision: 1,
  created_at: now,
});
for (let i = 0; i < 500; i++) {
  const c = [east + 0.2 + (i % 25) * 0.004, south + Math.floor(i / 25) * 0.004];
  tables.stop.push(
    hintuanRow(
      `far-${String(i).padStart(3, '0')}-0000-4000-8000-000000000000`,
      `Far ${i}`,
      c,
      0.0003,
    ),
  );
}
/**
 * Two hintuans about 40 m across (under the studio's 60 m, MAX_CENTRED_M in
 * src/features/studio/drawing/tap-point.ts), 200 m apart, between the suite's
 * ground and the 500 far ones and clear of every other box: save-test taps
 * inside them for the box's centre, whatever today's map holds.
 */
export const TAP_HINTUANS = [0, 1].map((i) =>
  hintuanRow(
    `tap-00${i}-0000-4000-8000-000000000000`,
    `Stand-in Tap ${i + 1}`,
    [east + 0.15 + i * 0.002, A[1]],
    0.00018,
  ),
);
tables.stop.push(...TAP_HINTUANS);

// ---------------------------------------------------------- the stand-in
/** Split a select on its top-level commas: `id,route_variant(id,reversed)`. */
const splitTop = (s) => {
  const out = [];
  let depth = 0,
    cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
};
/** A row as a select asks for it, embedding `route:route(*)`, `route_variant(…)` and `stop_entry_point(…)`. */
const shapeRow = (table, row, select) => {
  if (!select || select === '*') return { ...row };
  const out = {};
  for (const item of splitTop(select)) {
    if (item === '*') {
      Object.assign(out, row);
      continue;
    }
    const emb = item.match(/^(?:(\w+):)?(\w+)\((.*)\)$/);
    if (!emb) {
      if (item in row) out[item] = row[item];
      continue;
    }
    const [, alias, rel, inner] = emb;
    if (table === 'route_variant' && rel === 'route') {
      const r = tables.route.find((x) => x.id === row.route_id);
      out[alias ?? rel] = r ? shapeRow('route', r, inner) : null;
    } else if (table === 'route' && rel === 'route_variant') {
      out[alias ?? rel] = tables.route_variant
        .filter((v) => v.route_id === row.id)
        .map((v) => shapeRow('route_variant', v, inner));
    } else if (table === 'stop' && rel === 'stop_entry_point') {
      out[alias ?? rel] = tables.stop_entry_point
        .filter((e) => e.stop_id === row.id)
        .map((e) => shapeRow('stop_entry_point', e, inner));
    }
  }
  return out;
};
const unquote = (s) => s.replace(/^"(.*)"$/, '$1');
/** The filters the studio sends: eq, is.null, not.is.null, in.(…). */
const matches = (row, params) => {
  for (const [k, v] of params) {
    if (['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'].includes(k)) continue;
    const val = row[k];
    if (v.startsWith('eq.')) {
      if (String(val) !== v.slice(3)) return false;
    } else if (v === 'is.null') {
      if (val !== null && val !== undefined) return false;
    } else if (v === 'not.is.null') {
      if (val === null || val === undefined) return false;
    } else if (v.startsWith('in.(')) {
      if (!v.slice(4, -1).split(',').map(unquote).includes(String(val))) return false;
    } else throw new Error(`the stand-in does not know the filter ${k}=${v}`);
  }
  return true;
};
/** Refusals, as Postgres words them: the unique indexes and foreign keys the studio meets. */
const refuse = (code, message) => ({
  status: 409,
  body: { code, message, details: null, hint: null },
});
/** A check or trigger refusing a row (23514), as Postgres words it. */
const refuseCheck = (message) => ({
  status: 400,
  body: { code: '23514', message, details: null, hint: null },
});
/** route_loop_unique's fold (0021): case and the spaces at either end, no via being the empty one. */
const loopKey = (r) =>
  `${(r.signboard ?? '').trim().toLowerCase()}\u0000${(r.via ?? '').trim().toLowerCase()}`;
const conflictOf = (table, row, except = null) => {
  const others = tables[table].filter((r) => r !== except);
  // 0021's triggers run first, then its checks, then the unique indexes.
  if (table === 'route' && except && (except.is_loop === true) !== (row.is_loop === true))
    return refuseCheck('A route is made a loop or not, and stays so.');
  if (
    table === 'route_variant' &&
    row.reversed &&
    tables.route.some((r) => r.id === row.route_id && r.is_loop === true)
  )
    return refuseCheck('A loop has one direction: it has no way back.');
  if (table === 'route') {
    const noEnds = row.head_stop_id == null && row.tail_stop_id == null;
    const bothEnds = row.head_stop_id != null && row.tail_stop_id != null;
    if (row.is_loop === true ? !noEnds : !bothEnds)
      return refuseCheck(
        'new row for relation "route" violates check constraint "route_loop_ends"',
      );
    if (row.is_loop === true && (row.signboard ?? '').trim() === '')
      return refuseCheck(
        'new row for relation "route" violates check constraint "route_loop_signboard"',
      );
  }
  // Null ends never collide, so an ikot's do not (route_ends_unique, 0006).
  if (
    table === 'route' &&
    row.head_stop_id != null &&
    row.tail_stop_id != null &&
    others.some(
      (r) =>
        r.head_stop_id === row.head_stop_id &&
        r.tail_stop_id === row.tail_stop_id &&
        (r.via ?? '') === (row.via ?? ''),
    )
  )
    return refuse('23505', 'duplicate key value violates unique constraint "route_ends_unique"');
  if (
    table === 'route' &&
    row.is_loop === true &&
    others.some((r) => r.is_loop === true && loopKey(r) === loopKey(row))
  )
    return refuse('23505', 'duplicate key value violates unique constraint "route_loop_unique"');
  if (
    table === 'route_variant' &&
    others.some((r) => r.route_id === row.route_id && r.reversed === row.reversed)
  )
    return refuse(
      '23505',
      'duplicate key value violates unique constraint "route_variant_one_per_direction"',
    );
  if (
    table === 'route_stop' &&
    others.some((r) => r.route_variant_id === row.route_variant_id && r.stop_id === row.stop_id)
  )
    return refuse('23505', 'duplicate key value violates unique constraint "route_stop_pkey"');
  if (
    table === 'osm_route_link' &&
    others.some((r) => r.osm_relation_id === row.osm_relation_id && r.route_id === row.route_id)
  )
    return refuse('23505', 'duplicate key value violates unique constraint "osm_route_link_pkey"');
  return null;
};
/** Deletes, with the schema's cascades (0001, 0006, 0008). */
export const remove = (table, rows) => {
  if (
    table === 'stop' &&
    rows.some((s) => tables.route.some((r) => r.head_stop_id === s.id || r.tail_stop_id === s.id))
  )
    return refuse(
      '23503',
      'update or delete on table "stop" violates foreign key constraint "route_head_stop_id_fkey" on table "route"',
    );
  const gone = new Set(rows);
  tables[table] = tables[table].filter((r) => !gone.has(r));
  if (table === 'route')
    remove(
      'route_variant',
      tables.route_variant.filter((v) => rows.some((r) => r.id === v.route_id)),
    );
  if (table === 'route_variant') {
    const ids = new Set(rows.map((r) => r.id));
    tables.route_stop = tables.route_stop.filter((l) => !ids.has(l.route_variant_id));
    for (const v of tables.route_variant) if (ids.has(v.borrowed_from)) v.borrowed_from = null;
  }
  if (table === 'stop') {
    const ids = new Set(rows.map((r) => r.id));
    tables.route_stop = tables.route_stop.filter((l) => !ids.has(l.stop_id));
    tables.stop_entry_point = tables.stop_entry_point.filter((e) => !ids.has(e.stop_id));
  }
  return null;
};
let seq = 0;
const newId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
const fill = (table, r) =>
  table === 'route'
    ? {
        id: newId(),
        owner_id: OWNER,
        signboard: null,
        route_code: null,
        short_name: null,
        long_name: null,
        mode: 'jeepney',
        fare_note: null,
        fare_as_of: null,
        via: null,
        is_loop: false,
        created_at: now,
        updated_at: now,
        ...r,
      }
    : table === 'route_variant'
      ? {
          id: newId(),
          owner_id: OWNER,
          direction_name: null,
          origin_terminal: null,
          destination_terminal: null,
          confidence: 'drawn',
          overview: null,
          borrowed_from: null,
          borrowed_part: null,
          borrowed_m: null,
          signboards: [],
          created_at: now,
          updated_at: now,
          ...r,
        }
      : table === 'stop'
        ? {
            id: newId(),
            owner_id: OWNER,
            informal: null,
            aliases: [],
            note: null,
            created_at: now,
            ...r,
          }
        : table === 'osm_route_link'
          ? { linked_by: OWNER, linked_at: now, ...r }
          : { ...r };

const drafts = draftWorkflow(tables, { newId, fill, now });

/** Every request the page sent to the tables, in order. */
export const log = [];
/** `stub.fault`: the next request it matches is refused with a 500, once. */
export const stub = { fault: null };
/** Requests matching `when` wait until `release()` is called: `{ when, release }`. */
let hold = null;
export const holdRequests = (when) => {
  let release = () => {};
  const gate = new Promise((resolve) => (release = resolve));
  hold = { when, gate };
  return () => {
    hold = null;
    release();
  };
};

/**
 * Answers matching `when` are worked out as the request arrives, from the
 * tables as they stand then, and handed back only once `release()` is
 * called: a read that answers late, with what it read, as a slow network
 * delivers it. `when(method, table, url)` may keep count, to hold one only.
 */
let late = null;
export const holdAnswers = (when) => {
  let release = () => {};
  const gate = new Promise((resolve) => (release = resolve));
  late = { when, gate };
  return () => {
    late = null;
    release();
  };
};

const serve = async (req) => {
  const u = new URL(req.url());
  const table = u.pathname.split('/rest/v1/')[1];
  const method = req.method();
  const body = req.postData() ? JSON.parse(req.postData()) : null;
  log.push({ method, table, url: req.url(), query: decodeURIComponent(u.search), body });
  if (hold?.when(method, table, u)) await hold.gate;
  if (stub.fault && stub.fault(method, table, u)) {
    stub.fault = null;
    return {
      status: 500,
      body: {
        code: 'XX000',
        message: 'the stand-in refused this one, on purpose',
        details: null,
        hint: null,
      },
    };
  }
  // 20261030090000: the studio asks at sign-in; this stand-in's session is an editor's.
  if (table === 'rpc/am_i_editor') return { status: 200, body: true };
  if (table.startsWith('rpc/')) {
    const answered = drafts.rpc(table.slice(4), body, OWNER);
    if (!answered) throw new Error(`unknown rpc ${table}`);
    return answered;
  }
  const params = [...u.searchParams];
  const select = u.searchParams.get('select');
  const one = /vnd\.pgrst\.object/.test(req.headers().accept ?? '');
  const prefer = req.headers().prefer ?? '';
  // No library here: these suites keep to the signboards of a database without one.
  if (SIGNBOARD_TABLES.includes(table)) return tableNotThere(table);
  if (!Object.hasOwn(tables, table)) throw new Error(`the stand-in has no table ${table}`);
  const rows = tables[table].filter((r) => matches(r, params));
  const answer = (out) => {
    const shaped = out.map((r) => shapeRow(table, r, select));
    if (one)
      return shaped.length === 1
        ? { status: 200, body: shaped[0] }
        : {
            status: 406,
            body: {
              code: 'PGRST116',
              message: 'JSON object requested, multiple (or no) rows returned',
              details: `The result contains ${shaped.length} rows`,
              hint: null,
            },
          };
    return { status: method === 'POST' ? 201 : 200, body: shaped };
  };
  if (method === 'GET' || method === 'HEAD') {
    const offset = Number(u.searchParams.get('offset') ?? 0);
    const limit = Number(u.searchParams.get('limit') ?? 1000);
    const page = rows.slice(offset, offset + Math.min(limit, 1000));
    const range = page.length
      ? `${offset}-${offset + page.length - 1}/${rows.length}`
      : `*/${rows.length}`;
    if (method === 'HEAD') return { status: 200, body: null, range };
    return { ...answer(page), range };
  }
  if (method === 'DELETE') {
    const no = remove(table, rows);
    if (no) return no;
    // A delete that asks for its rows back (`.select()`, Prefer:
    // return=representation) gets them, as PostgREST answers; the studio reads
    // none as nothing deleted.
    return /return=representation/.test(prefer) ? answer(rows) : { status: 204, body: null };
  }
  if (method === 'PATCH') {
    for (const r of rows) {
      const next = { ...r, ...body };
      const no = conflictOf(table, next, r);
      if (no) return no;
      // A draft's revision moves with every change (0022), as its update reads it back.
      if (table === 'draft') Object.assign(r, body, { revision: r.revision + 1 });
      else Object.assign(r, body, table === 'stop' ? {} : { updated_at: now });
    }
    return answer(rows);
  }
  // POST: an insert, or an upsert when it says so.
  const list = Array.isArray(body) ? body : [body];
  const merge = /resolution=merge-duplicates/.test(prefer);
  // ON CONFLICT DO NOTHING: a row already there is left as it is, and not returned.
  const ignore = /resolution=ignore-duplicates/.test(prefer);
  const made = [];
  for (const r of list) {
    const row = fill(table, r);
    const no = conflictOf(table, row);
    if (no && merge && table === 'route_stop') {
      Object.assign(
        tables.route_stop.find(
          (l) => l.route_variant_id === row.route_variant_id && l.stop_id === row.stop_id,
        ),
        row,
      );
      continue;
    }
    if (no && ignore && no.body.code === '23505') continue;
    if (no) {
      for (const x of made) tables[table].splice(tables[table].indexOf(x), 1);
      return no;
    }
    tables[table].push(row);
    made.push(row);
  }
  return answer(made);
};

// The signboards bucket (0010), as Storage answers: an upload (the file in a
// form), the public read, and a delete by names.
export const bucket = new Map();
const storage = async (r) => {
  const req = r.request();
  const u = new URL(req.url());
  const name = decodeURIComponent(u.pathname.split('/').pop());
  log.push({
    method: req.method(),
    table: 'storage',
    url: req.url(),
    query: u.pathname,
    body: null,
  });
  if (req.method() === 'GET' && u.pathname.includes('/object/public/signboards/')) {
    return bucket.has(name)
      ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: bucket.get(name) })
      : r.fulfill({ status: 400, body: '{"error":"not_found"}' });
  }
  if (req.method() === 'DELETE') {
    for (const n of JSON.parse(req.postData() ?? '{}').prefixes ?? []) bucket.delete(n);
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  }
  const svg = (req.postDataBuffer()?.toString('utf8') ?? '').match(/<svg[\s\S]*<\/svg>/)?.[0] ?? '';
  bucket.set(name, svg);
  return r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ Key: `signboards/${name}`, Id: name }),
  });
};

// ------------------------------------------------------------ the session
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 6 * 3600;
const user = {
  id: OWNER,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'owner@example.com',
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: now,
  updated_at: now,
};
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: OWNER, aud: 'authenticated', role: 'authenticated', email: user.email, exp, iat: exp - 3600, session_id: 'standin' })}.standin`;
const session = {
  access_token: jwt,
  refresh_token: 'standin',
  token_type: 'bearer',
  expires_in: 6 * 3600,
  expires_at: exp,
  user,
};

// ------------------------------------------------------------ the browser
const b = await chromium.launch();
const warnings = [];
/** A page on the stand-in; `signedIn` stores the faked session before the app starts. */
export async function open(signedIn, path, phone = false) {
  const context = await b.newContext(
    phone
      ? {
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        }
      : { viewport: { width: 1280, height: 800 } },
  );
  const page = await context.newPage();
  // An iPhone's notch and home bar, as env(safe-area-inset-*) reads them.
  if (phone)
    await (
      await context.newCDPSession(page)
    ).send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top: 47, bottom: 34, left: 0, right: 0 },
    });
  page.on('pageerror', (e) => warnings.push('pageerror: ' + String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Warning|key/.test(msg.text()))
      warnings.push(msg.text().slice(0, 160));
  });
  await bareStyle(page, '#e8e8e8');
  await page.route(/\/rest\/v1\//, async (r) => {
    const out = await serve(r.request());
    const u = new URL(r.request().url());
    const table = u.pathname.split('/rest/v1/')[1];
    if (late?.when(r.request().method(), table, u)) await late.gate;
    const headers = {
      'access-control-expose-headers': 'content-range',
      'access-control-allow-origin': '*',
    };
    if (out.range) headers['content-range'] = out.range;
    await r.fulfill({
      status: out.status,
      contentType: 'application/json',
      headers,
      body: out.body === null ? '' : JSON.stringify(out.body),
    });
  });
  await page.route(/\/storage\/v1\/object\//, storage);
  await page.route(/\/auth\/v1\/user/, (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) }),
  );
  await page.route(/\/auth\/v1\//, (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...session, user }),
    }),
  );
  await fakeTurnstile(page);
  await page.route(/router\.project-osrm\.org|routing\.openstreetmap\.de/, (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'NoRoute', routes: [] }),
    }),
  );
  await page.addInitScript(
    ({ key, s }) => {
      window.__src = async (id) => {
        const src = window.__map?.getSource(id);
        return src ? await src.getData() : null;
      };
      if (s && !localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(s));
    },
    { key: `sb-${PROJECT_REF}-auth-token`, s: signedIn ? session : null },
  );
  await page.goto(`${BASE}${path}`, { waitUntil: 'load' });
  await mapLoaded(page);
  return page;
}

/** The map loaded and the saved routes drawn on it. */
async function mapLoaded(page) {
  await page.waitForFunction(() => window.__map && window.__map.loaded(), null, { timeout: 30000 });
  for (
    let i = 0;
    i < 100 &&
    (await page.evaluate(
      async () => (await window.__src('saved-routes'))?.features?.length ?? 0,
    )) === 0;
    i++
  )
    await page.waitForTimeout(100);
  await page.waitForTimeout(500);
}

export const page = await open(true, '/studio/');

// A failed run keeps what CI's artifact needs to say why: the trace of every
// step (the page as each action found it) and the screen as it stopped, named
// for the suite. A passing run keeps neither.
const SUITE = basename(process.argv[1] ?? 'save-studio', '.mjs');
await page.context().tracing.start({ snapshots: true, screenshots: true });
async function keepTheFailure() {
  await page.screenshot({ path: `${SUITE}-failure.png` });
  await page.context().tracing.stop({ path: `${SUITE}-trace.zip` });
  console.log(`Kept ${SUITE}-failure.png and ${SUITE}-trace.zip (npx playwright show-trace).`);
}
// A step that throws (a click that times out) ends the suite here, not at finish.
process.on('uncaughtException', (error) => {
  console.error(error);
  keepTheFailure()
    .catch((keepError) => console.error('The failure could not be kept:', keepError))
    .finally(() => process.exit(1));
});
export const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
/**
 * The account menu's words (who is signed in, and the routes and hotspots counted), read by
 * opening it from the Studio bar and closed again by its button, so no Escape reaches the page.
 */
export async function accountMenuText() {
  const account = page.getByRole('button', { name: /^Account, / });
  await account.click();
  const menu = page.getByRole('menu');
  const text = (await menu.innerText()).replace(/\s+/g, ' ');
  await account.click();
  await menu.waitFor({ state: 'detached' });
  return text;
}
export const since = (n) => log.slice(n);
export const writesSince = (n) => since(n).filter((w) => w.method !== 'GET' && w.method !== 'HEAD');
export const said = (ws) =>
  ws.map((w) => `${w.method} ${w.table}${w.query.slice(0, 70)}`).join(' · ');
/** Put the map on a place, at a zoom, and give back where a [lng, lat] lands on the page. */
export const go = async (c, zoom) => {
  await page.evaluate(
    ([c, z]) => {
      const map = window.__map;
      map.jumpTo({ center: c, zoom: z });
      // In the middle of what a drawing's panel leaves of the map.
      const room = parseFloat(
        getComputedStyle(map.getContainer()).getPropertyValue('--panel-room'),
      );
      if (room) map.panBy([-room / 2, 0], { animate: false });
    },
    [c, zoom],
  );
  await page.waitForTimeout(400);
};
export const box = await page.locator('canvas.maplibregl-canvas').boundingBox();
/**
 * Where a [lng, lat] lands on the page once the camera is at rest: it glides
 * with the cards, as on the public map, since 2026-10-01 (the trip opening on
 * its whole route), and a point read mid-glide is clicked where it no longer is.
 */
export const px = async (ll) => {
  await page
    .waitForFunction(() => !window.__map.isMoving(), null, { timeout: 3000 })
    .catch(() => {});
  // Measured each time: on a computer a hotspot's form opens left of the map and moves it.
  const live = await page.locator('canvas.maplibregl-canvas').boundingBox();
  const p = await page.evaluate((ll) => {
    const q = window.__map.project(ll);
    return [q.x, q.y];
  }, ll);
  return [live.x + p[0], live.y + p[1]];
};
export const clickAt = async (ll, wait = 250) => {
  const [x, y] = await px(ll);
  await page.mouse.click(x, y);
  await page.waitForTimeout(wait);
};
export const idle = () =>
  page
    .waitForFunction(() => !document.body.innerText.includes('snapping…'), null, { timeout: 15000 })
    .catch(() => {});
// The drawing's count: the toolbar's "3 points", or beside the map Line detail's Points (or a
// hotspot's Corners); never the sidebar's "Add at least 2 points" while a save waits.
const countIn = (text) => {
  const toolbar = text.match(/(?<!at least )(\d+) (?:points?|corners?)\b/);
  const detail = text.match(/\b(?:Points|Corners)\s+(\d+)/);
  return Number(detail?.[1] ?? toolbar?.[1] ?? 0);
};
export const pointsShown = async () => countIn(await body());
/**
 * On to what is saved: a route's panel stands over the map from the first point, and its Next goes
 * to the route's details; a hotspot's sidebar already stands beside a computer's map, whose saves
 * are Done; elsewhere the toolbar's Done opens the form.
 */
export const done = async () => {
  await idle();
  const next = page.getByRole('button', { name: 'Next: details' });
  if (await next.isVisible()) await next.click();
  else if (!(await page.getByTestId('sidebar').isVisible()))
    await page.getByRole('button', { name: /Done/ }).click();
  await page.waitForTimeout(600);
};
export const routePanel = () => page.getByTestId('route-panel');
/** Back to the line from a route's details, or to the map from a form that covers it. */
export const backToMap = async () => {
  const back = page.getByRole('button', { name: /^Back to (map|the line)$/ });
  if (await back.isVisible()) await back.click();
};
// The sidebar's save: Save as draft, the footer's last button.
export const saveButton = () => page.getByRole('button', { name: 'Save as draft', exact: true });
export const dismissToasts = async () => {
  for (const d of await page.getByRole('button', { name: 'Dismiss' }).all())
    await d.click().catch(() => {});
  await page.waitForTimeout(200);
};
export const directionsOf = (routeId) => tables.route_variant.filter((v) => v.route_id === routeId);

/** What a save says once its draft is stored. */
export const DRAFTED = 'Saved as a draft. The map changes once it is approved.';
/** Waits for a save's draft to be stored, as the page says. */
export const drafted = () => waitFor(async () => (await body()).includes(DRAFTED));
/**
 * Whether the drawing kept on the device (para.draft.v1) is still there the instant a save's toast
 * is drawn: started before the save, awaited after it.
 */
export const keptAtToast = () =>
  page.evaluate(
    (text) =>
      new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (!document.body.textContent?.includes(text)) return;
          observer.disconnect();
          resolve(localStorage.getItem('para.draft.v1') !== null);
        });
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
      }),
    DRAFTED,
  );
/** The draft of a route or hotspot, if one is kept. */
export const draftOf = (kind, subjectId) =>
  tables.draft.find((d) => d.kind === kind && d.subject_id === subjectId);
/** The tables a draft never writes: only approval does. */
const APPROVED_TABLES = ['route', 'route_variant', 'stop', 'route_stop'];
export const approvedWrites = (ws) => ws.filter((w) => APPROVED_TABLES.includes(w.table));
/**
 * The stand-in approves every draft, as an editor's Approve would, and the
 * studio is opened again on the map as approval left it.
 */
export async function approveAll() {
  for (const d of [...tables.draft]) drafts.approve(d);
  await page.goto(`${BASE}/studio/`, { waitUntil: 'load' });
  await mapLoaded(page);
}

// The ground the suite draws on, at street level: two hintuans 900 m apart,
// a route between them, its return trip by another street.
export const P1 = at(-0.004, 0),
  P2 = at(0.004, 0);
export const OUT = [P1, at(0, 0.0012), P2];
export const BACK = [P2, at(0, -0.0015), P1];
export const VIA = [P1, at(0, 0.003), P2];
export const R = 0.0004;

/** A hintuan traced round `c` and saved as `name`; the writes it sent. */
export async function hintuan(c, name) {
  await go(c, 17);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /Hintuan/ }).click();
  await page.waitForTimeout(200);
  for (const [dx, dy] of [
    [-R, -R],
    [R, -R],
    [R, R],
    [-R, R],
  ])
    await clickAt([c[0] + dx, c[1] + dy], 150);
  await done();
  await page.getByPlaceholder('SM Fairview Ilalim').fill(name);
  const n = log.length;
  await page.getByRole('button', { name: 'Save as draft', exact: true }).click();
  await waitFor(
    async () =>
      (await page.getByRole('button', { name: 'Save as draft', exact: true }).count()) === 0,
  );
  await page.waitForTimeout(500);
  await dismissToasts();
  return writesSince(n);
}

/**
 * A new route through `points`, its save panel open. `onRoutes` runs once the
 * Routes tool is picked, before the first point.
 */
export async function drawLine(points, onRoutes = async () => {}) {
  await go(at(0, 0), 15);
  await page.getByRole('button', { name: 'New route, terminal or hintuan' }).click();
  await page.getByRole('menuitem', { name: /^Route(?! from)/ }).click();
  await page.waitForTimeout(200);
  await onRoutes();
  for (const p of points) await clickAt(p, 300);
  await done();
}

export const metresBetween = ([lng1, lat1], [lng2, lat2]) => {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
};
export const drawnPoints = async () =>
  (await page.evaluate(() => window.__src('draw-points')))?.features.map(
    (f) => f.geometry.coordinates,
  ) ?? [];
/** The toolbar's Close the loop, which is gone: a check that it stays gone. */
export const closeLoop = () => page.getByTestId('close-loop');
/**
 * Closes the line as the editor does: a click by the connect badge at the
 * point it closes on, a return trip's outbound start or the line's own first
 * point (use-connect-hint.ts).
 */
export const closeByBadge = async () => {
  const outbound = (await page.evaluate(() => window.__src('draw-outbound')))?.features?.find(
    (f) => f.properties.role === 'start',
  )?.geometry.coordinates;
  const points = (await page.evaluate(() => window.__src('draw-points')))?.features ?? [];
  const target = outbound ?? points[0]?.geometry.coordinates;
  const [x, y] = await px(target);
  await page.mouse.move(x + 4, y + 4, { steps: 3 });
  await page.waitForTimeout(150);
  await page.mouse.click(x + 4, y + 4);
};

/** Taps `ll` from the suite's ground at zoom 15; the camera as it was before the tap. */
export async function openCard(ll) {
  await go(at(0, 0), 15);
  const before = await page.evaluate(() => {
    const m = window.__map;
    const c = m.getCenter();
    return { lng: c.lng, lat: c.lat, zoom: m.getZoom() };
  });
  await clickAt(ll, 700);
  return before;
}

/**
 * The open trip's way back, an undrawn slot, begun: "+ Add route" on a computer's route line
 * detail, the trip card's SWITCH on a phone.
 */
export async function addReturnTrip() {
  const add = page.getByTestId('route-line-detail').getByRole('button', { name: '+ Add route' });
  if (await add.count()) {
    // A menu of how to add it: drawn by hand here.
    await add.click();
    await page.getByRole('menuitem', { name: 'Draw it' }).click();
  } else await page.getByTestId('trip-ends-switch').click();
}

/**
 * The open trip's Delete, and its question's yes: in the ⋮ menu on a computer's route line detail,
 * on a phone's card. Gives back what it asked.
 */
export async function pressDelete() {
  const more = page.getByTestId('route-line-detail').getByRole('button', { name: 'More' });
  if (await more.count()) {
    await more.click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
  } else await page.getByRole('button', { name: 'Delete' }).click();
  return answerQuestion(page, 'Delete');
}

/**
 * The ground the parts after save-test start from, made as save-test makes it
 * and with no checks: the two hintuans, and the route between them drawn both
 * ways, its return trip begun from the card's SWITCH and closed on papunta's
 * start, each save a draft approved before the next. Its outbound is `outV`.
 */
export async function drawTheRoute() {
  await hintuan(P1, 'Stand-in Head');
  await hintuan(P2, 'Stand-in Tail');
  await approveAll();
  const head = tables.stop.find((s) => s.name === 'Stand-in Head');
  const tail = tables.stop.find((s) => s.name === 'Stand-in Tail');
  await drawLine(OUT);
  await saveButton().click();
  await drafted();
  await approveAll();
  await openCard(OUT[1]);
  await addReturnTrip();
  await page.waitForTimeout(400);
  // The return trip starts with no point: its first tap, on where papunta ended.
  await clickAt(BACK[0], 300);
  await clickAt(BACK[1], 300);
  await clickAt(at(-0.002, -0.0015), 300);
  await closeByBadge();
  await idle();
  await page.waitForTimeout(400);
  await done();
  await saveButton().click();
  await drafted();
  await approveAll();
  const outRoute = tables.route.find(
    (r) => r.head_stop_id === head?.id && r.tail_stop_id === tail?.id,
  );
  const outV = outRoute && directionsOf(outRoute.id).find((v) => v.reversed === false);
  if (!outV?.shape || directionsOf(outRoute.id).some((v) => !v.shape))
    throw new Error('drawTheRoute: the route is not drawn both ways');
  return { outRoute, outV };
}

/** The last check every part makes, then its screenshot, and its count. */
export async function finish(screenshot) {
  check(
    'no page errors or React warnings (the duplicate key)',
    warnings.length === 0,
    warnings.slice(0, 3).join(' | '),
  );
  await page.screenshot({ path: screenshot });
  if (hasFailed) await keepTheFailure();
  else await page.context().tracing.stop();
  await b.close();
  tally();
}
