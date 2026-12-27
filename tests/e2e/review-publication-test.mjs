// Real SQL/API publication checks on disposable data only; no browser or Supabase.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { previewToken } from '../../scripts/preview/review-fixture.mjs';
import { indexSchema } from '../../src/features/routes/published/index-schema.ts';
import { waitingForPublication } from '../../src/features/studio/data/publication.ts';
const BASE = 'http://127.0.0.1:4180';
const api = async (path, body) => {
  const response = await fetch(`${BASE}/api/rest/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${previewToken()}`, 'content-type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.ok(response.ok, `${path}: ${response.status}`);
  return response.json();
};
const id = crypto.randomUUID();
const payload = {
  version: 1,
  stop: {
    name: 'Publication verification sample',
    informal: null,
    aliases: [],
    kind: 'hintuan',
    note: 'Version 1',
    line: null,
    area: null,
    point: { type: 'Point', coordinates: [121.06, 14.65] },
  },
  links: [],
};
const claim = await api('rpc/claim_draft', {
  p_kind: 'hotspot',
  p_subject_id: id,
  p_is_new: true,
  p_base_revision: null,
  p_payload: payload,
});
assert.equal(
  (await api('rpc/publish_draft', { p_draft: claim.draft.id, p_revision: claim.draft.revision }))
    .code,
  'approved',
);
const publish = async () =>
  assert.ok((await fetch(`${BASE}/preview-admin/publish`, { method: 'POST' })).ok);
const snapshot = async () =>
  indexSchema.parse(await (await fetch(`${BASE}/data/index.v6.json`)).json());
const subject = async () => {
  const [row] = await api(`stop?id=eq.${id}`);
  return {
    id: row.id,
    kind: 'hotspot',
    label: row.name,
    status: row.status,
    revision: row.revision,
    updatedAt: row.updated_at,
    statusAt: row.status_at,
  };
};
assert.equal(waitingForPublication([await subject()], await snapshot()).length, 1);
await publish();
assert.equal(
  waitingForPublication([await subject()], await snapshot()).length,
  0,
  'snapshot carries the exact approved version',
);
const current = await subject();
const next = await api('rpc/claim_draft', {
  p_kind: 'hotspot',
  p_subject_id: id,
  p_is_new: false,
  p_base_revision: current.revision,
  p_payload: payload,
});
await api('rpc/publish_draft', { p_draft: next.draft.id, p_revision: next.draft.revision });
assert.equal(
  waitingForPublication([await subject()], await snapshot()).length,
  1,
  'approval after snapshot stays waiting',
);
await publish();
assert.equal(
  waitingForPublication([await subject()], await snapshot()).length,
  0,
  'even an identical-content approval is accounted for',
);
assert.equal(
  (await api('rpc/take_down', { p_kind: 'hotspot', p_subject_id: id })).code,
  'taken_down',
);
await publish();
assert.ok(
  !(await snapshot()).hotspots.some((place) => place.id === id),
  'published takedown removes the place',
);
assert.equal((await api('rpc/put_back', { p_kind: 'hotspot', p_subject_id: id })).code, 'put_back');
await publish();
assert.ok(
  (await snapshot()).hotspots.some((place) => place.id === id),
  'publication restores the place',
);
console.log(
  'PASS: exact publication versions, late approval, identical-content approval, take-down publication and put-back publication',
);

// The two ways the publisher reads the map, over the whole sample map. The preview is closed to the
// publishable key, as live is once close_map_reads is applied, and publishes as publish_reader.
const TABLES = ['route', 'route_variant', 'stop', 'route_stop', 'stop_entry_point', 'takedown'];
const FILES = '/tmp/para-review-publish/public/data';
const files = () =>
  Object.fromEntries(
    readdirSync(FILES, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((path) => [path, readFileSync(path).toString('base64')]),
  );
const run = (sql) =>
  execFileSync(
    'docker',
    'exec -i para-review-db psql -U postgres -d para_preview -v ON_ERROR_STOP=1 -q'.split(' '),
    { input: sql, stdio: 'pipe' },
  );
const runFile = (name) =>
  run(readFileSync(new URL(`../../supabase/${name}`, import.meta.url), 'utf8'));
const publishAsAnon = async () =>
  (await fetch(`${BASE}/preview-admin/publish?as=anon`, { method: 'POST' })).ok;
const readAs = async (token, table) => {
  const response = await fetch(`${BASE}/api/rest/v1/${table}?select=*&limit=5`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { status: response.status, body: await response.json() };
};

// The sample map has no station with entrances.
run(`insert into public.stop_entry_point (stop_id, position, bound, point)
  select id, 1, 'Both', point from public.stop where line is not null and status = 'approved'
  order by id limit 3 on conflict do nothing`);
await publish();
assert.equal((await snapshot()).hotspots.filter((h) => h.entryPoints?.length).length, 3);
const asReader = files();
assert.equal(await publishAsAnon(), false, 'closed, the publishable key publishes nothing');
assert.deepEqual(files(), asReader, 'and a refused publish touches no file');
for (const table of TABLES) {
  const anon = await readAs(previewToken('anon'), table);
  assert.deepEqual([anon.status, anon.body.code], [401, '42501'], `anon reads ${table}`);
  const stranger = await readAs(previewToken('authenticated', crypto.randomUUID()), table);
  assert.deepEqual(stranger, { status: 200, body: [] }, `someone signed in reads ${table}`);
  assert.ok((await readAs(previewToken(), table)).body.length > 0, `an editor reads ${table}`);
}

runFile('apply/20261224090100_close_map_reads_revert.sql');
try {
  assert.equal(await publishAsAnon(), true, 'open again, the publishable key publishes');
  assert.deepEqual(files(), asReader, 'the same files, byte for byte, published_at too');
  await publish();
  assert.deepEqual(files(), asReader, 'and so does publish_reader');
} finally {
  runFile('migrations/20261224090100_close_map_reads.sql');
}
assert.equal(await publishAsAnon(), false, 'closed again');
console.log(
  `PASS: ${Object.keys(asReader).length} files the same read as publish_reader and with the publishable key; ` +
    'closed, the key and a stranger read none of the six tables, an editor does',
);
