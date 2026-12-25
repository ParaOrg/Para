// The studio's database in memory, for the suites that need an editor reading
// and writing: PostgREST's filters (eq, in, is, not.is, gte, lte, or), the embeds
// the studio asks for (`route:route(*)`, `route_variant(…)`, `contribution_use(…)`), inserts, patches,
// deletes, an upsert that ignores duplicates, a HEAD count, and the two phone
// block functions. A table the suite does not seed is empty; the signboard
// library's are not there at all (fake-signboards.mjs). Every request to
// /rest/v1/ lands here, so no suite reaches the live project. Any other
// function fails the run with "unknown rpc <name>", rather than being
// answered as something it is not.
//
//   const db = await fakeStudioDb(page, { contribution: [...], hinto: [...], stop: [...] });
//   await fakeStudioDb(secondPage, {}, db);   a second editor's page on the same rows
//   db.log           every request: { method, table, query, body }
//   db.tables        the rows, by table name
//   db.fault         (method, table, url) → bool: the next match is refused once with a 500
//   db.meanwhile     { when(method, table, url) → bool, run() }: run() changes the
//                    tables once, just before the first matching request is served
//   db.notEditors    a Set of account ids am_i_editor answers no for; every other
//                    signed-in caller is an editor
//
// The review workflow's calls are answered as the database answers them,
// enough for two editors to meet over one draft: claim_draft (one draft per
// route or hotspot, stamped with the caller's id from the request's token),
// save_draft (the maker's own, at the revision read), discard_draft, and a
// draft's revision rising with every change. publish_draft, and the old
// submit_draft with approve_reviewed_draft (or approve_draft), apply a draft
// as private.apply_draft does, refusing as it does (subject_exists,
// subject_gone, conflict); a link written bumps its route's and hotspot's
// revisions. A hotspot's bound and entry points go with it, a key left out of
// the payload leaving what is stored. unpublish takes a row down and leaves a draft of it (or keeps,
// rebased, the one there); take_down and put_back flip a row's status.
// db.approve(id) applies a draft without the calls or the checks, for a
// suite that needs the map to move on before its next step. A direct update
// of a draft changes it only for its maker, as draft_update does (RLS hides
// the row, so the update matches none).
import { isDeepStrictEqual } from 'node:util';

import { saveSignboard, SIGNBOARD_TABLES, tableNotThere } from './fake-signboards.mjs';

const TABLES = [
  'contribution',
  'point_batch',
  'hinto',
  'contributor',
  'contribution_use',
  'route',
  'route_variant',
  'route_stop',
  'stop',
  'stop_entry_point',
  'draft',
  'editor_name',
];
const SKIPPED = ['select', 'order', 'offset', 'limit', 'columns', 'on_conflict'];
const now = '2026-10-22T00:00:00+00:00';

/** The time a draft or a use is stamped with: later each time, as the database's clock is. */
let ticks = 0;
const nextMoment = () => new Date(Date.parse(now) + ++ticks).toISOString().replace('Z', '+00:00');

/** Split a select on its top-level commas: `id,route_variant(id,reversed)`. */
const splitTop = (s) => {
  const out = [];
  let depth = 0;
  let cur = '';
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

/** The account a request is made as: the `sub` of its bearer token, or null for the anon key. */
const callerOf = (req) => {
  const token = (req.headers().authorization ?? '').replace(/^Bearer /, '');
  try {
    return JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()).sub ?? null;
  } catch {
    return null;
  }
};

export async function fakeStudioDb(page, seed = {}, shared = null) {
  const db = shared ?? {
    tables: Object.fromEntries(
      [...TABLES, ...SIGNBOARD_TABLES.filter((t) => seed[t])].map((t) => [t, [...(seed[t] ?? [])]]),
    ),
    log: [],
    fault: null,
    seq: 0,
    notEditors: new Set(),
  };
  const { tables } = db;
  const newId = () => `00000000-0000-4000-8000-${String(++db.seq).padStart(12, '0')}`;

  const recordingOf = (use) => tables.contribution.find((c) => c.id === use.contribution_id);

  const shape = (table, row, select) => {
    if (!select || select === '*') return { ...row };
    const out = {};
    for (const item of splitTop(select)) {
      if (item === '*') {
        Object.assign(out, row);
        continue;
      }
      const emb = item.match(/^(?:(\w+):)?(\w+)(?:!inner)?\((.*)\)$/);
      if (!emb) {
        if (item in row) out[item] = row[item];
        continue;
      }
      const [, alias, rel, inner] = emb;
      if (table === 'route_variant' && rel === 'route') {
        const r = tables.route.find((x) => x.id === row.route_id);
        out[alias ?? rel] = r ? shape('route', r, inner) : null;
      } else if (table === 'route' && rel === 'route_variant') {
        out[alias ?? rel] = tables.route_variant
          .filter((v) => v.route_id === row.id)
          .map((v) => shape('route_variant', v, inner));
      } else if (table === 'stop' && rel === 'stop_entry_point') {
        out[alias ?? rel] = tables.stop_entry_point
          .filter((e) => e.stop_id === row.id)
          .map((e) => shape('stop_entry_point', e, inner));
      } else if (table === 'contribution' && rel === 'contribution_use') {
        out[alias ?? rel] = tables.contribution_use
          .filter((use) => use.contribution_id === row.id)
          .map((use) => shape('contribution_use', use, inner));
      } else if (table === 'contribution_use' && item.startsWith('contribution!inner(')) {
        out.contribution = shape('contribution', recordingOf(row), item.slice(19, -1));
      }
    }
    return out;
  };

  const compare = (val, op, arg) => {
    const [a, b] = typeof val === 'number' ? [val, Number(arg)] : [String(val), arg];
    return op === 'gte' ? a >= b : op === 'lte' ? a <= b : op === 'gt' ? a > b : a < b;
  };
  /** `(and(a.eq.1,b.eq.2),and(…))`: any of the groups, each of whose filters holds. */
  const anyOf = (row, groups) =>
    splitTop(groups.slice(1, -1)).some((group) => {
      const filters = splitTop(group.replace(/^and\((.*)\)$/, '$1'));
      return matches(
        row,
        filters.map((f) => [f.slice(0, f.indexOf('.')), f.slice(f.indexOf('.') + 1)]),
      );
    });
  const matches = (row, params) => {
    for (const [k, v] of params) {
      if (SKIPPED.includes(k)) continue;
      if (k === 'or') {
        if (!anyOf(row, v)) return false;
        continue;
      }
      // Of an inner embed, a use's recording: one deleted took its uses with it.
      const embedded = k.startsWith('contribution.');
      if (embedded && !recordingOf(row)) return false;
      const val = embedded ? recordingOf(row)[k.slice('contribution.'.length)] : row[k];
      const op = v.slice(0, v.indexOf('.'));
      const arg = v.slice(v.indexOf('.') + 1);
      if (op === 'eq') {
        if (String(val) !== arg) return false;
      } else if (v === 'is.null') {
        if (val !== null && val !== undefined) return false;
      } else if (v === 'not.is.null') {
        if (val === null || val === undefined) return false;
      } else if (op === 'in') {
        if (
          !arg
            .slice(1, -1)
            .split(',')
            .map((s) => s.replace(/^"(.*)"$/, '$1'))
            .includes(String(val))
        )
          return false;
      } else if (['gte', 'lte', 'gt', 'lt'].includes(op)) {
        if (!compare(val, op, arg)) return false;
      } else throw new Error(`the stand-in does not know the filter ${k}=${v}`);
    }
    return true;
  };
  const sorted = (rows, order) => {
    if (!order) return rows;
    const keys = order.split(',').map((o) => o.split('.'));
    return [...rows].sort((x, y) => {
      for (const [col, dir] of keys) {
        const c = x[col] < y[col] ? -1 : x[col] > y[col] ? 1 : 0;
        if (c) return dir === 'desc' ? -c : c;
      }
      return 0;
    });
  };
  const fill = (table, r) => {
    const base = { id: newId(), owner_id: 'owner', created_at: now };
    if (table === 'route')
      return {
        ...base,
        signboard: null,
        route_code: null,
        short_name: null,
        long_name: null,
        mode: 'jeepney',
        fare_note: null,
        fare_as_of: null,
        via: null,
        is_loop: false,
        updated_at: now,
        ...r,
      };
    if (table === 'route_variant')
      return {
        ...base,
        direction_name: null,
        origin_terminal: null,
        destination_terminal: null,
        confidence: 'drawn',
        overview: null,
        borrowed_from: null,
        borrowed_part: null,
        borrowed_m: null,
        signboards: [],
        updated_at: now,
        ...r,
      };
    if (table === 'contribution_use') return { ...base, created_at: nextMoment(), ...r };
    if (table === 'stop') return { ...base, informal: null, aliases: [], note: null, ...r };
    return { ...base, ...r };
  };

  const drafts = draftWorkflow(tables, { newId, fill, now });
  db.approve = (draftId) => {
    const kept = tables.draft.find((d) => d.id === draftId);
    if (!kept) throw new Error(`no draft ${draftId}`);
    drafts.approve(kept);
  };

  const rpc = (name, body, caller) => {
    // 20261030090000: about the caller alone; no account, no.
    if (name === 'am_i_editor')
      return { status: 200, body: caller !== null && !db.notEditors.has(caller) };
    if (name === 'save_signboard') return saveSignboard(tables, body, { newId, now });
    const answered = drafts.rpc(name, body, caller);
    if (answered) return answered;
    if (name !== 'block_contributor' && name !== 'unblock_contributor')
      throw new Error(`unknown rpc ${name}`);
    const phone = tables.contributor.find((c) => c.id === body.target);
    if (!phone) return { status: 404, body: { code: 'P0002', message: 'no_contributor' } };
    if (name === 'block_contributor') {
      phone.blocked_at = now;
      phone.block_note = body.note ?? null;
    } else {
      phone.blocked_at = null;
      phone.block_note = null;
    }
    return { status: 200, body: null };
  };

  const serve = (req) => {
    const u = new URL(req.url());
    const path = u.pathname.split('/rest/v1/')[1];
    const method = req.method();
    const text = req.postData();
    const body = text ? JSON.parse(text) : null;
    const table = path.replace(/^rpc\//, '');
    db.log.push({ method, table, query: decodeURIComponent(u.search), body });
    // Another editor's change landing just before this request, once.
    if (db.meanwhile?.when(method, table, u)) {
      const { run } = db.meanwhile;
      db.meanwhile = null;
      run();
    }
    if (db.fault?.(method, table, u)) {
      db.fault = null;
      return { status: 500, body: { code: 'XX000', message: 'refused on purpose' } };
    }
    if (path.startsWith('rpc/')) return rpc(table, body, callerOf(req));
    const params = [...u.searchParams];
    const select = u.searchParams.get('select');
    const prefer = req.headers().prefer ?? '';
    const one = /vnd\.pgrst\.object/.test(req.headers().accept ?? '');
    const answer = (out) => {
      const rows = out.map((r) => shape(table, r, select));
      if (one)
        return rows.length === 1
          ? { status: 200, body: rows[0] }
          : {
              status: 406,
              body: {
                code: 'PGRST116',
                message: 'JSON object requested, multiple (or no) rows returned',
              },
            };
      return { status: method === 'POST' ? 201 : 200, body: rows };
    };
    if (!tables[table] && SIGNBOARD_TABLES.includes(table)) return tableNotThere(table);
    const all = tables[table].filter((r) => matches(r, params));
    if (method === 'GET' || method === 'HEAD') {
      const rows = sorted(all, u.searchParams.get('order'));
      const offset = Number(u.searchParams.get('offset') ?? 0);
      const limit = Number(u.searchParams.get('limit') ?? 1000);
      const page = rows.slice(offset, offset + Math.min(limit, 1000));
      const range = page.length
        ? `${offset}-${offset + page.length - 1}/${rows.length}`
        : `*/${rows.length}`;
      return method === 'HEAD' ? { status: 200, body: null, range } : { ...answer(page), range };
    }
    if (method === 'DELETE') {
      tables[table] = tables[table].filter((r) => !all.includes(r));
      return { status: 200, body: all.map((r) => shape(table, r, select)) };
    }
    if (method === 'PATCH') {
      // draft_update (20261026090000): a draft is changed by its maker, or by anyone once the maker is gone.
      const mine = (r) => table !== 'draft' || r.editor_id == null || r.editor_id === callerOf(req);
      const changed = all.filter(mine);
      for (const r of changed)
        Object.assign(r, body, table === 'draft' ? { revision: r.revision + 1 } : {});
      return answer(changed);
    }
    const made = [];
    for (const r of Array.isArray(body) ? body : [body]) {
      const row = fill(table, r);
      if (table === 'contribution_use' && /ignore-duplicates/.test(prefer)) {
        const same = (x) =>
          x.contribution_id === row.contribution_id &&
          x.kind === row.kind &&
          x.subject_id === row.subject_id;
        if (tables[table].some(same)) continue;
      }
      // 20261223090000's contribution_use_not_withdrawn: left out for a hintuan, else refused.
      if (table === 'contribution_use' && recordingOf(row)?.consent_withdrawn_at) {
        if (row.kind === 'hintuan') continue;
        return { status: 400, body: { code: 'P0001', message: 'ride_withdrawn: nothing new' } };
      }
      tables[table].push(row);
      made.push(row);
    }
    return answer(made);
  };

  await page.route(/\/rest\/v1\//, async (route) => {
    const out = serve(route.request());
    const headers = {
      'access-control-expose-headers': 'content-range',
      'access-control-allow-origin': '*',
    };
    if (out.range) headers['content-range'] = out.range;
    await route.fulfill({
      status: out.status,
      contentType: 'application/json',
      headers,
      body: out.body === null ? '' : JSON.stringify(out.body),
    });
  });
  return db;
}

/** The bounds each line's entry points may have (private.entry_bound_fits). */
const ENTRY_BOUNDS = {
  'LRT-1': ['Northbound', 'Southbound', 'Both'],
  'MRT-3': ['Northbound', 'Southbound', 'Both'],
  'LRT-2': ['Eastbound', 'Westbound', 'Both'],
  PRFS: ['Both'],
};

/**
 * The review workflow's calls, answered as 0022 answers them, over `tables`
 * (route, route_variant, stop, stop_entry_point, route_stop, draft): claim_draft, discard_draft,
 * submit_draft, approve_reviewed_draft (or approve_draft), take_down and
 * put_back. `approve(draft)` applies a draft without the calls or the checks.
 * Shared by fakeStudioDb and the save suites' own stand-in (save-studio.mjs).
 *
 *   const drafts = draftWorkflow(tables, { newId, fill, now });
 *   drafts.rpc(name, body, caller)   { status, body }, or null for a call it does not know
 */
export function draftWorkflow(tables, { newId, fill, now }) {
  tables.stop_entry_point ??= [];
  /**
   * A draft approved as approve_draft applies it (0022): the subject's row,
   * each direction of a route with its whole link set, or a hotspot with its
   * links; a route left with no drawn line comes down. The draft goes.
   */
  const apply = (d) => {
    const bump = (row) =>
      Object.assign(row, { status: 'approved', revision: (row.revision ?? 0) + 1 });
    // A link written or removed bumps both its route and its hotspot (0022's link_bumps_subjects).
    const routeOfDirection = (id) =>
      tables.route.find((r) => r.id === tables.route_variant.find((v) => v.id === id)?.route_id);
    const bumpLinked = (links) => {
      const routes = new Set(links.map((l) => routeOfDirection(l.route_variant_id)));
      const stops = new Set(links.map((l) => tables.stop.find((x) => x.id === l.stop_id)));
      for (const row of [...routes, ...stops])
        if (row && row.id !== d.subject_id) row.revision = (row.revision ?? 0) + 1;
    };
    if (d.kind === 'route') {
      const { route: r, directions } = d.payload;
      const row = tables.route.find((x) => x.id === d.subject_id);
      const columns = {
        ...r,
        head_stop_id: r.is_loop ? null : r.head_stop_id,
        tail_stop_id: r.is_loop ? null : r.tail_stop_id,
      };
      if (row) bump(Object.assign(row, columns));
      else
        tables.route.push(
          fill('route', { id: d.subject_id, ...columns, status: 'approved', revision: 1 }),
        );
      for (const { links, ...dir } of directions) {
        const v = tables.route_variant.find((x) => x.id === dir.id);
        if (v) Object.assign(v, dir);
        else tables.route_variant.push(fill('route_variant', { ...dir, route_id: d.subject_id }));
        const fresh = links.map((l) => ({ route_variant_id: dir.id, ...l }));
        bumpLinked([...tables.route_stop.filter((l) => l.route_variant_id === dir.id), ...fresh]);
        tables.route_stop = tables.route_stop
          .filter((l) => l.route_variant_id !== dir.id)
          .concat(fresh);
        if (dir.shape === null)
          for (const o of tables.route_variant)
            if (o.borrowed_from === dir.id)
              Object.assign(o, { borrowed_from: null, borrowed_part: null, borrowed_m: null });
      }
      const drawn = tables.route_variant.some((v) => v.route_id === d.subject_id && v.shape);
      if (!drawn) tables.route.find((x) => x.id === d.subject_id).status = 'taken_down';
    } else {
      const { stop, links, entry_points: points } = d.payload;
      const row = tables.stop.find((x) => x.id === d.subject_id);
      // A column the payload leaves out is cleared; only the bound stays.
      const columns = { line: null, note: null, informal: null, area: null, ...stop };
      if (row) bump(Object.assign(row, columns));
      else
        tables.stop.push(
          fill('stop', { id: d.subject_id, ...columns, status: 'approved', revision: 1 }),
        );
      // 20261223100000: left out, they stay, as a bound left out of `stop` does above.
      if (points)
        tables.stop_entry_point = tables.stop_entry_point
          .filter((e) => e.stop_id !== d.subject_id)
          .concat(points.map((e, i) => ({ stop_id: d.subject_id, position: i + 1, ...e })));
      const fresh = links.map((l) => ({ ...l, stop_id: d.subject_id }));
      bumpLinked([...tables.route_stop.filter((l) => l.stop_id === d.subject_id), ...fresh]);
      tables.route_stop = tables.route_stop.filter((l) => l.stop_id !== d.subject_id).concat(fresh);
    }
    tables.draft = tables.draft.filter((x) => x !== d);
  };

  /** A station's stored entry points, in order. */
  const entryPointsOf = (stopId) =>
    tables.stop_entry_point
      .filter((e) => e.stop_id === stopId)
      .sort((a, b) => a.position - b.position);

  /**
   * Whether applying a hotspot's draft would break one of 20261223100000's rules, which the
   * database answers `refused`: a train's or the ferry's station takes no bound, and an entry
   * point's bound is one its line has.
   */
  const isRefused = ({ kind, subject_id: id, payload }) => {
    if (kind !== 'hotspot') return false;
    const { stop, entry_points: points } = payload;
    const live = tables.stop.find((x) => x.id === id);
    const line = stop.line ?? null;
    const bound = 'bound' in stop ? stop.bound : live?.bound;
    if (bound && line !== null && line !== 'EDSA-C') return true;
    const fits = ENTRY_BOUNDS[line] ?? [];
    return (points ?? entryPointsOf(id)).some((e) => !fits.includes(e.bound));
  };

  /** Whether a route's draft would leave it with two directions the one way (route_variant_one_per_direction). */
  const isClash = ({ kind, subject_id: id, payload }) => {
    if (kind !== 'route') return false;
    const drafted = new Map(payload.directions.map((d) => [d.id, d.reversed]));
    const live = tables.route_variant.filter((v) => v.route_id === id && !drafted.has(v.id));
    const ways = [...drafted.values(), ...live.map((v) => v.reversed)];
    return new Set(ways).size < ways.length;
  };

  /**
   * The links Keep my draft leaves a hotspot's draft with (20261223100000's refresh_draft_base):
   * the box's as they are now where its outline, line and bound are the draft's too, a terminal's
   * ticks staying the draft's own; else the draft's.
   */
  const keptLinksOf = ({ payload: { stop, links } }, live) => {
    const isSame =
      isDeepStrictEqual(stop.area ?? null, live.area ?? null) &&
      (stop.line ?? null) === (live.line ?? null) &&
      (!('bound' in stop) || (stop.bound ?? null) === (live.bound ?? null));
    if (!isSame) return links;
    const isIkot = ({ route_variant_id: id }) => {
      const direction = tables.route_variant.find((v) => v.id === id);
      return tables.route.find((r) => r.id === direction?.route_id)?.is_loop === true;
    };
    const now = tables.route_stop
      .filter((l) => l.stop_id === live.id)
      .map(({ route_variant_id, stop_sequence }) => ({ route_variant_id, stop_sequence }));
    if (stop.kind !== 'terminal') return now;
    return [...links.filter((l) => !isIkot(l)), ...now.filter(isIkot)];
  };

  /** A row's whole state as a draft's payload v1, as draft_published's private.payload_of builds it. */
  const payloadOf = (kind, row) => {
    if (kind === 'route') {
      const directions = tables.route_variant
        .filter((v) => v.route_id === row.id)
        .map(({ route_id: _route, owner_id: _owner, created_at: _c, updated_at: _u, ...v }) => ({
          ...v,
          links: tables.route_stop
            .filter((l) => l.route_variant_id === v.id)
            .map(({ stop_id, stop_sequence }) => ({ stop_id, stop_sequence })),
        }));
      const { signboard, mode, fare_note, via, head_stop_id, tail_stop_id, is_loop } = row;
      return {
        version: 1,
        route: { signboard, mode, fare_note, via, head_stop_id, tail_stop_id, is_loop },
        route_code: row.route_code ?? null,
        directions,
      };
    }
    const { name: stopName, informal, aliases, kind: stopKind, note, area, point } = row;
    return {
      version: 1,
      stop: {
        name: stopName,
        informal,
        aliases,
        kind: stopKind,
        note,
        area,
        point,
        line: row.line ?? null,
        bound: row.bound ?? null,
      },
      entry_points: entryPointsOf(row.id).map(({ bound, point: at }) => ({ bound, point: at })),
      links: tables.route_stop
        .filter((l) => l.stop_id === row.id)
        .map(({ route_variant_id, stop_sequence }) => ({ route_variant_id, stop_sequence })),
    };
  };

  const rpc = (name, body, caller) => {
    if (name === 'claim_draft') {
      const same = (d) => d.kind === body.p_kind && d.subject_id === body.p_subject_id;
      const kept = tables.draft.find(same);
      if (kept) return { status: 200, body: { code: 'ok', created: false, draft: kept } };
      const draft = {
        id: newId(),
        kind: body.p_kind,
        subject_id: body.p_subject_id,
        is_new: body.p_is_new,
        base_revision: body.p_base_revision,
        revision: 1,
        status: 'draft',
        payload: body.p_payload,
        note: body.p_note ?? null,
        editor_id: caller,
        created_at: nextMoment(),
        updated_at: new Date().toISOString(),
        submitted_at: null,
      };
      tables.draft.push(draft);
      return { status: 200, body: { code: 'ok', created: true, draft } };
    }
    if (name === 'discard_draft') {
      const kept = tables.draft.find((d) => d.id === body.p_draft);
      if (!kept) return { status: 200, body: { code: 'no_draft' } };
      // 20261128090000_discard_stale_draft: another editor's draft only once it has gone 7 days
      // without a change; a maker-less draft is anyone's.
      if (kept.editor_id != null && kept.editor_id !== caller) {
        const lastChange = Math.max(Date.parse(kept.updated_at), Date.parse(kept.created_at));
        const from = lastChange + 7 * 24 * 60 * 60 * 1000;
        if (from > Date.now())
          return {
            status: 200,
            body: { code: 'draft_too_recent', discardable_from: new Date(from).toISOString() },
          };
      }
      if (body.p_revision !== null && body.p_revision !== kept.revision)
        return {
          status: 200,
          body: { code: 'revision_mismatch', current_revision: kept.revision },
        };
      tables.draft = tables.draft.filter((d) => d !== kept);
      return { status: 200, body: { code: 'discarded' } };
    }
    if (name === 'refresh_draft_base') {
      // 20261128120000_refresh_draft_base_maker: the maker's draft (or a maker-less one) only,
      // checked before the revision so another editor is never told it.
      const kept = tables.draft.find((d) => d.id === body.p_draft);
      if (!kept) return { status: 200, body: { code: 'no_draft' } };
      if (kept.editor_id != null && kept.editor_id !== caller)
        return { status: 200, body: { code: 'not_your_draft' } };
      if (kept.revision !== body.p_revision)
        return {
          status: 200,
          body: { code: 'revision_mismatch', current_revision: kept.revision },
        };
      if (kept.is_new) return { status: 200, body: { code: 'subject_exists' } };
      const live = (kept.kind === 'route' ? tables.route : tables.stop).find(
        (x) => x.id === kept.subject_id,
      );
      if (!live) return { status: 200, body: { code: 'subject_gone' } };
      if (live.revision !== body.p_base_revision)
        return { status: 200, body: { code: 'conflict', current_revision: live.revision } };
      if (kept.kind === 'hotspot')
        kept.payload = { ...kept.payload, links: keptLinksOf(kept, live) };
      Object.assign(kept, {
        base_revision: body.p_base_revision,
        revision: kept.revision + 1,
        updated_at: new Date().toISOString(),
      });
      return { status: 200, body: { code: 'ok', draft: kept } };
    }
    if (name === 'submit_draft') {
      const kept = tables.draft.find((d) => d.id === body.p_draft);
      if (!kept) return { status: 200, body: { code: 'no_draft' } };
      if (kept.revision !== body.p_revision)
        return {
          status: 200,
          body: { code: 'revision_mismatch', current_revision: kept.revision },
        };
      if (kept.status !== 'draft') return { status: 200, body: { code: 'already_pending' } };
      Object.assign(kept, { status: 'pending', submitted_at: now, revision: kept.revision + 1 });
      return { status: 200, body: { code: 'submitted', draft: kept } };
    }
    if (name === 'save_draft') {
      // draft_published's save_draft: the maker's draft (or a maker-less one), at the revision read.
      const kept = tables.draft.find((d) => d.id === body.p_draft);
      if (!kept) return { status: 200, body: { code: 'no_draft' } };
      if (kept.editor_id != null && kept.editor_id !== caller)
        return { status: 200, body: { code: 'not_your_draft' } };
      if (kept.revision !== body.p_revision)
        return {
          status: 200,
          body: { code: 'revision_mismatch', current_revision: kept.revision },
        };
      Object.assign(kept, {
        payload: body.p_payload,
        status: 'draft',
        submitted_at: null,
        last_saved_by: caller,
        revision: kept.revision + 1,
        // The draft_revision trigger: the server's clock, on every update.
        updated_at: new Date().toISOString(),
      });
      return { status: 200, body: { code: 'ok', created: false, draft: kept } };
    }
    if (name === 'publish_draft' || name === 'approve_reviewed_draft' || name === 'approve_draft') {
      const kept = tables.draft.find((d) => d.id === body.p_draft);
      if (!kept) return { status: 200, body: { code: 'no_draft' } };
      if (name !== 'approve_draft' && kept.revision !== body.p_revision)
        return {
          status: 200,
          body: { code: 'revision_mismatch', current_revision: kept.revision },
        };
      // publish_draft needs no submit; the old approvals still do.
      if (name !== 'publish_draft' && kept.status !== 'pending')
        return { status: 200, body: { code: 'not_pending' } };
      // 0022's checks before it applies: the subject is there or not as the
      // draft says, and nobody changed it since the draft's base was read.
      const live = (kept.kind === 'route' ? tables.route : tables.stop).find(
        (x) => x.id === kept.subject_id,
      );
      if (kept.is_new && live) return { status: 200, body: { code: 'subject_exists' } };
      if (!kept.is_new && !live) return { status: 200, body: { code: 'subject_gone' } };
      if (!kept.is_new && live.revision !== kept.base_revision)
        return { status: 200, body: { code: 'conflict', current_revision: live.revision } };
      if (isRefused(kept)) return { status: 200, body: { code: 'refused' } };
      if (isClash(kept)) return { status: 200, body: { code: 'direction_clash' } };
      apply(kept);
      return { status: 200, body: { code: 'approved' } };
    }
    if (name === 'unpublish') {
      // draft_published's unpublish: take_down, then a draft of the row as it stands (or the one kept, rebased).
      const isRoute = body.p_kind === 'route';
      const row = (isRoute ? tables.route : tables.stop).find((x) => x.id === body.p_subject_id);
      const isEnd = (r) =>
        r.status !== 'taken_down' &&
        (r.head_stop_id === body.p_subject_id || r.tail_stop_id === body.p_subject_id);
      if (!isRoute && tables.route.some(isEnd)) return { status: 200, body: { code: 'blocked' } };
      if (row?.status !== 'approved') return { status: 200, body: { code: 'not_published' } };
      const before = row.revision ?? 0;
      Object.assign(row, { status: 'taken_down', revision: before + 1 });
      let kept = tables.draft.find((d) => d.kind === body.p_kind && d.subject_id === row.id);
      if (kept && kept.base_revision === before)
        Object.assign(kept, { base_revision: row.revision, revision: kept.revision + 1 });
      if (!kept) {
        kept = {
          id: newId(),
          kind: body.p_kind,
          subject_id: row.id,
          is_new: false,
          base_revision: row.revision,
          revision: 1,
          status: 'draft',
          payload: payloadOf(body.p_kind, row),
          note: null,
          editor_id: caller,
          created_at: nextMoment(),
          updated_at: now,
          submitted_at: null,
        };
        tables.draft.push(kept);
      }
      return { status: 200, body: { code: 'unpublished', draft: kept } };
    }
    if (name === 'take_down' || name === 'put_back') {
      const [from, to] =
        name === 'take_down' ? ['approved', 'taken_down'] : ['taken_down', 'approved'];
      const row = (body.p_kind === 'route' ? tables.route : tables.stop).find(
        (x) => x.id === body.p_subject_id,
      );
      // A hotspot an approved route still ends at cannot come down.
      const isEnd = (r) =>
        r.status !== 'taken_down' &&
        (r.head_stop_id === body.p_subject_id || r.tail_stop_id === body.p_subject_id);
      if (name === 'take_down' && body.p_kind === 'hotspot' && tables.route.some(isEnd))
        return { status: 200, body: { code: 'blocked' } };
      if (row?.status !== from)
        return {
          status: 200,
          body: { code: name === 'take_down' ? 'not_approved' : 'not_taken_down' },
        };
      // 0018's bump_revision: every update of a route or stop moves its revision on.
      Object.assign(row, { status: to, revision: (row.revision ?? 0) + 1 });
      return { status: 200, body: { code: name === 'take_down' ? 'taken_down' : 'put_back' } };
    }
    return null;
  };
  return { approve: apply, rpc };
}
