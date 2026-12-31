// The upload's packing (src/features/contribute/uploads/packing/pack-recording.ts): a saved
// recording in the database's shape, with the points the database would refuse
// dropped beforehand, so a real ride is never refused whole for one bad fix.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/pack-recording-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { VEHICLE_OF } from '../../src/features/contribute/api/contribution-vehicles.ts';
import { packRecording } from '../../src/features/contribute/uploads/packing/pack-recording.ts';
import { RIDE_KINDS } from '../../src/features/contribute/storage/recording-schema.ts';
import { UPLOAD_LIMITS } from '../../src/features/contribute/recorder/recording-limits.ts';
import { marksOf } from '../../src/features/studio/data/contribution-events.ts';
import { contributionPayloadSchema } from '../../src/features/contribute/api/contribution-payload-schema.ts';

import { T0, rideFixes, rideRecording } from './fixtures/contribution-ride.mjs';

const ID = '11111111-0000-0000-0000-000000000001';
const SENT = T0 + 3_600_000;

function packed(fixes = rideFixes(), recording = rideRecording(ID, fixes)) {
  const result = packRecording(recording, fixes, 1, SENT);
  assert.equal(result.ok, true);
  return result;
}

/** Every point back in absolute millionths, as the database adds the batches up. */
function absolutePoints(payload) {
  return payload.batches.flatMap((b) => {
    let time = Date.parse(b.first_at);
    let lat = b.first_lat;
    let lng = b.first_lng;
    return b.dt_ms.map((dt, i) => {
      if (i > 0) {
        time += dt;
        lat += b.dlat[i];
        lng += b.dlng[i];
      }
      return { time, lat, lng };
    });
  });
}

test('a ride packs into batches of at most 600 that add back up to its points', () => {
  const { payload, droppedPoints } = packed();
  assert.equal(payload.batches.length, 3);
  assert.deepEqual(
    payload.batches.map((b) => b.point_count),
    [600, 600, 100],
  );
  assert.deepEqual(
    payload.batches.map((b) => b.seq),
    [0, 1, 2],
  );
  assert.equal(payload.point_count, 1300);
  assert.equal(droppedPoints, 3);
  const points = absolutePoints(payload);
  assert.equal(points.length, 1300);
  assert.equal(points[0].lat, 14_700_000);
  for (const b of payload.batches) assert.deepEqual([b.dt_ms[0], b.dlat[0], b.dlng[0]], [0, 0, 0]);
});

test('what reaches the database is in the Philippines, in time order, and never faster than the limit', () => {
  const { payload } = packed();
  const points = absolutePoints(payload);
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    assert.ok(b.time > a.time, `point ${i} after the one before`);
    assert.ok(
      b.lat >= 4_000_000 && b.lat <= 22_000_000 && b.lng >= 116_000_000 && b.lng <= 127_000_000,
    );
    const cos = Math.cos((b.lat / 1e6) * (Math.PI / 180));
    const metres = 0.11132 * Math.hypot(b.lat - a.lat, (b.lng - a.lng) * cos);
    assert.ok(metres / ((b.time - a.time) / 1000) <= 150 / 3.6, `point ${i} under 150 km/h`);
  }
});

test('the details go in the database names and limits; the stand is a hinto', () => {
  const { payload } = packed();
  assert.equal(payload.id, ID);
  assert.equal(payload.vehicle, 'jeep');
  assert.equal(payload.start_name, 'Fairview');
  assert.equal(payload.started_at, new Date(T0).toISOString());
  assert.equal(payload.sent_at, new Date(SENT).toISOString());
  assert.deepEqual(payload.events.slice(0, 3), [
    { kind: 'start', at: new Date(T0).toISOString() },
    { kind: 'mode', at: new Date(T0).toISOString(), to: 'walk' },
    { kind: 'mode', at: new Date(T0 + 60_000).toISOString(), to: 'ride' },
  ]);
  assert.deepEqual(
    payload.events.slice(3).map((e) => e.kind),
    ['stop', 'save'],
  );
  assert.equal(payload.format_version, 2);
  assert.equal(payload.rules_version, 3);
  assert.equal(payload.hintos.length, 1);
  assert.ok(payload.hintos[0].seconds >= 100 && payload.hintos[0].seconds <= 130);
  assert.equal(payload.line.type, 'LineString');
  assert.ok(payload.line.coordinates.length < 100, 'a straight street thins to a few points');
  assert.ok(payload.south <= payload.north && payload.west <= payload.east);
  assert.ok(contributionPayloadSchema.safeParse(payload).success);
});

test('long names are cut to the database limits rather than refused', () => {
  const fixes = rideFixes(20);
  const recording = {
    ...rideRecording(ID, fixes),
    endPointName: 'x'.repeat(200),
    description: 'y'.repeat(2000),
  };
  const { payload } = packed(fixes, recording);
  assert.equal(payload.end_name.length, UPLOAD_LIMITS.nameLength);
  assert.equal(payload.description.length, UPLOAD_LIMITS.descriptionLength);
});

test('packing again packs the same contribution: a retry sends what the first try sent', () => {
  const fixes = rideFixes();
  const recording = rideRecording(ID, fixes);
  const first = packRecording(recording, fixes, 1, SENT);
  const again = packRecording(recording, fixes, 1, SENT + 60_000);
  assert.deepEqual({ ...first.payload, sent_at: null }, { ...again.payload, sent_at: null });
});

test('a recording of exactly 24 hours packs, and one millisecond more is refused', () => {
  const fixes = rideFixes(20);
  const day = { ...rideRecording(ID, fixes), stoppedAt: T0 + 24 * 3_600_000 };
  assert.equal(packRecording(day, fixes, 1, SENT).ok, true);
  const long = { ...day, stoppedAt: day.stoppedAt + 1 };
  assert.deepEqual(packRecording(long, fixes, 1, SENT), { ok: false, reason: 'too-long' });
});

test('a five-hour ride, more fixes than the database keeps, goes up thinned evenly to the limit', () => {
  const fixes = rideFixes(5 * 3600);
  const recording = rideRecording(ID, fixes);
  const { payload } = packed(fixes, recording);
  assert.equal(contributionPayloadSchema.safeParse(payload).success, true);
  assert.equal(payload.point_count, UPLOAD_LIMITS.points);
  const points = absolutePoints(payload);
  assert.equal(points.length, UPLOAD_LIMITS.points);
  // The ride's first and last fixes are both kept.
  assert.equal(points[0].time, fixes[0].time);
  assert.equal(points[points.length - 1].time, fixes[fixes.length - 1].time);
  // Evenly: one fix a second thinned to 14,400 of 18,000 leaves one or two seconds between each.
  for (let i = 1; i < points.length; i++) {
    const dt = points[i].time - points[i - 1].time;
    assert.ok(dt >= 1000 && dt <= 2000, `${dt} ms between points ${i - 1} and ${i}`);
    const metres = 0.11132 * Math.abs(points[i].lat - points[i - 1].lat);
    assert.ok(metres / (dt / 1000) <= UPLOAD_LIMITS.speedKmh / 3.6, `too fast at ${i}`);
  }
  // The totals still come from every fix: 8 m a second for all but the two minutes standing.
  const rideM = 8 * (5 * 3600 - 1 - 120);
  assert.ok(Math.abs(payload.distance_m - rideM) < rideM / 100, `${payload.distance_m} m`);
});

test('a recording with no fixes packs with no points and no line', () => {
  const recording = rideRecording(ID, [{ time: T0 + 5000 }]);
  const result = packRecording(recording, [], 1, SENT);
  assert.equal(result.ok, true);
  assert.equal(result.payload.point_count, 0);
  assert.equal(result.payload.line, null);
  assert.equal(result.payload.west, null);
  assert.ok(Date.parse(result.payload.ended_at) > Date.parse(result.payload.started_at));
});

test('marks go up as mark events among the modes, in time order', () => {
  const fixes = rideFixes(20);
  const recording = {
    ...rideRecording(ID, fixes),
    modes: [
      { time: T0, to: 'walk' },
      { time: T0 + 10_000, to: 'ride' },
    ],
    marks: [{ time: T0 + 15_000 }, { time: T0 + 5_000 }],
  };
  const { payload } = packed(fixes, recording);
  assert.deepEqual(payload.events.slice(1, -2), [
    { kind: 'mode', at: new Date(T0).toISOString(), to: 'walk' },
    { kind: 'mark', at: new Date(T0 + 5_000).toISOString() },
    { kind: 'mode', at: new Date(T0 + 10_000).toISOString(), to: 'ride' },
    { kind: 'mark', at: new Date(T0 + 15_000).toISOString() },
  ]);
  assert.ok(contributionPayloadSchema.safeParse(payload).success);
});

test("a flag's note goes up on its mark event", () => {
  const fixes = rideFixes(20);
  const recording = {
    ...rideRecording(ID, fixes),
    marks: [{ time: T0 + 5_000, note: 'Under the footbridge' }, { time: T0 + 9_000 }],
  };
  const { payload } = packed(fixes, recording);
  const marks = payload.events.filter((event) => event.kind === 'mark');
  assert.deepEqual(marks, [
    { kind: 'mark', at: new Date(T0 + 5_000).toISOString(), note: 'Under the footbridge' },
    { kind: 'mark', at: new Date(T0 + 9_000).toISOString() },
  ]);
  assert.ok(contributionPayloadSchema.safeParse(payload).success);
});

test('a name Para filled in says so in an event at the end, and the name goes up as any other', () => {
  const fixes = rideFixes();
  const recording = rideRecording(ID, fixes);
  const { payload } = packed(fixes, {
    ...recording,
    startPointName: 'Cubao',
    filledNames: ['start'],
  });
  assert.equal(payload.start_name, 'Cubao');
  assert.deepEqual(
    payload.events.filter((event) => event.kind === 'filled-name'),
    [{ kind: 'filled-name', at: new Date(recording.stoppedAt).toISOString(), to: 'start' }],
  );
  assert.equal(contributionPayloadSchema.safeParse(payload).success, true);
  // The studio's reader takes the flags and the modes, and passes by an event it does not know.
  assert.deepEqual(marksOf(payload.events), marksOf(packed(fixes, recording).payload.events));
  // Typed, or none found: nothing new is said.
  assert.deepEqual(
    packed(fixes, recording).payload.events.filter((e) => e.to === 'start'),
    [],
  );
});

test('too many marks give way to the start, stop and save, and the events stay within the limit', () => {
  const fixes = rideFixes(20);
  const modes = Array.from({ length: 100 }, (_, i) => ({
    time: T0 + i * 100,
    to: i % 2 === 0 ? 'walk' : 'ride',
  }));
  const marks = Array.from({ length: 600 }, (_, i) => ({ time: T0 + 100_000 + i }));
  const { payload } = packed(fixes, { ...rideRecording(ID, fixes), modes, marks });
  assert.equal(payload.events.length, UPLOAD_LIMITS.listEntries);
  assert.equal(payload.events[0].kind, 'start');
  assert.deepEqual(
    payload.events.slice(-2).map((e) => e.kind),
    ['stop', 'save'],
  );
  assert.equal(payload.events.filter((e) => e.kind === 'mode').length, 100);
  assert.equal(payload.events.filter((e) => e.kind === 'mark').length, 500 - 3 - 100);
});

test('more mode switches than the events hold keep the start, stop and save, and the earliest switches', () => {
  const fixes = rideFixes(20);
  const modes = Array.from({ length: 600 }, (_, i) => ({
    time: T0 + i * 100,
    to: i % 2 === 0 ? 'walk' : 'ride',
  }));
  const { payload } = packed(fixes, { ...rideRecording(ID, fixes), modes, marks: [] });
  assert.equal(payload.events.length, UPLOAD_LIMITS.listEntries);
  assert.equal(payload.events[0].kind, 'start');
  assert.deepEqual(
    payload.events.slice(-2).map((e) => e.kind),
    ['stop', 'save'],
  );
  const kept = payload.events.filter((e) => e.kind === 'mode');
  assert.equal(kept.length, UPLOAD_LIMITS.listEntries - 3);
  assert.equal(kept[0].at, new Date(T0).toISOString());
  assert.ok(contributionPayloadSchema.safeParse(payload).success);
});

test('a recording made before marks packs with none', () => {
  const { payload } = packed();
  assert.equal(payload.events.filter((e) => e.kind === 'mark').length, 0);
});

test('a recording made before modes packs with no mode events, which reads as all ride', () => {
  const fixes = rideFixes();
  const { payload } = packed(fixes, { ...rideRecording(ID, fixes), modes: [] });
  assert.equal(payload.events.filter((e) => e.kind === 'mode').length, 0);
  assert.equal(payload.hintos.length, 1);
});

test('a stand while on Lakad is no hinto; the distance still counts the walk', () => {
  const fixes = rideFixes();
  const onSakay = packed(fixes).payload;
  // On Lakad until after the two-minute stand: the stand was on foot.
  const walked = packed(fixes, {
    ...rideRecording(ID, fixes),
    modes: [
      { time: T0, to: 'walk' },
      { time: T0 + 800_000, to: 'ride' },
    ],
  }).payload;
  assert.equal(walked.hintos.length, 0);
  assert.equal(walked.distance_m, onSakay.distance_m);
  assert.equal(walked.moving_s, onSakay.moving_s);
});

test('every vehicle the phone offers packs as a value the database takes, and none as no vehicle', () => {
  // The contribution table's vehicle check (migrations: contribution_fare).
  const DATABASE_VEHICLES = [
    'jeep',
    'e_jeep',
    'uv_express',
    'bus',
    'train',
    'ferry',
    'tricycle',
    'other',
  ];
  assert.deepEqual(Object.keys(VEHICLE_OF).sort(), [...RIDE_KINDS].sort());
  for (const kind of RIDE_KINDS) {
    const fixes = rideFixes();
    const { payload } = packed(fixes, { ...rideRecording(ID, fixes), rideKind: kind });
    assert.ok(DATABASE_VEHICLES.includes(payload.vehicle), `${kind} → ${payload.vehicle}`);
  }
  assert.equal(packed(rideFixes()).payload.vehicle, 'jeep');
  const fixes = rideFixes();
  assert.equal(
    packed(fixes, { ...rideRecording(ID, fixes), rideKind: 'E-Jeep' }).payload.vehicle,
    'e_jeep',
  );
  assert.equal(
    packed(fixes, { ...rideRecording(ID, fixes), rideKind: 'UV Express' }).payload.vehicle,
    'uv_express',
  );
  assert.equal(
    packed(fixes, { ...rideRecording(ID, fixes), rideKind: null }).payload.vehicle,
    null,
  );
});
