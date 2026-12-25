// The recorder's steps on a recording (src/features/contribute/recorder/recording-transitions.ts) and its
// live totals (recording-figures.ts): Start, Stop with the fixes the phone could not keep, Resume
// after a pause or a reload, a switch of mode, Save with or without details, and the time and
// distance the stats strip shows. And its limit (ride-limit.ts): six hours, as the database's.
//
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs tests/unit/recording-transitions-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  liveFigures,
  summaryEnd,
} from '../../src/features/contribute/recorder/recording-figures.ts';
import {
  newRecording,
  reopenPoint,
  resumedRecording,
  savedRecording,
  stoppedRecording,
  switchedMode,
} from '../../src/features/contribute/recorder/recording-transitions.ts';
import {
  fixesWithinRideLimit,
  isStoppedAtLimit,
  rideLimitStage,
} from '../../src/features/contribute/recorder/ride-limit.ts';

const STARTED = 1_000_000;
const HOUR = 3_600_000;
const running = () => newRecording('ride-1', STARTED, 4);
const stoppedAt = (at) => stoppedRecording(running(), at, 0, []);

test('a new recording is running from its start on Lakad, empty, under the terms its account agreed to', () => {
  const recording = running();
  assert.equal(recording.id, 'ride-1');
  assert.equal(recording.status, 'recording');
  assert.equal(recording.startedAt, STARTED);
  assert.equal(recording.stoppedAt, null);
  assert.equal(recording.savedAt, null);
  assert.deepEqual([recording.gaps, recording.marks], [[], []]);
  assert.deepEqual(recording.modes, [{ time: STARTED, to: 'walk' }]);
  assert.equal(recording.version, 2);
  assert.deepEqual(
    [recording.startPointName, recording.endPointName, recording.description],
    ['', '', ''],
  );
  assert.equal(recording.rideKind, null);
  assert.equal(recording.consentVersion, 4);
  assert.equal(newRecording('ride-2', STARTED, 5).consentVersion, 5);
});

test('a Stop stops it at its time, and carries lost fix writes only when there are some', () => {
  const stopped = stoppedRecording(running(), STARTED + 60_000, 0, []);
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.stoppedAt, STARTED + 60_000);
  assert.equal('failedFixWrites' in stopped, false);
  assert.equal(stoppedRecording(running(), STARTED + 60_000, 3, []).failedFixWrites, 3);
});

const MINUTE = 60_000;
/** A fix every two minutes from `from` to `to`. */
const fixesFrom = (from, to) =>
  Array.from({ length: Math.floor((to - from) / (2 * MINUTE)) + 1 }, (_, i) => ({
    time: from + i * 2 * MINUTE,
    at: [121, 14.6],
    accuracyM: 5,
  }));

test('a Stop past six hours is made at six hours, and what was logged after goes', () => {
  const limitAt = STARTED + 6 * HOUR;
  const fixes = fixesFrom(STARTED, limitAt);
  const long = {
    ...running(),
    modes: [
      { time: STARTED, to: 'walk' },
      { time: limitAt - 1, to: 'ride' },
      { time: limitAt + 1, to: 'walk' },
    ],
    marks: [{ time: limitAt, note: 'Terminal' }, { time: limitAt + 5 }],
    gaps: [
      { from: STARTED + HOUR, to: STARTED + 2 * HOUR, reasons: ['paused'] },
      { from: limitAt - 10, to: limitAt + 10, reasons: ['hidden'] },
      { from: limitAt + 20, to: limitAt + 30, reasons: ['hidden'] },
    ],
  };
  const stopped = stoppedRecording(long, limitAt + HOUR, 0, fixes);
  assert.equal(stopped.stoppedAt, limitAt);
  assert.equal(isStoppedAtLimit(stopped), true);
  assert.deepEqual(stopped.modes, long.modes.slice(0, 2));
  assert.deepEqual(stopped.marks, [{ time: limitAt, note: 'Terminal' }]);
  assert.deepEqual(stopped.gaps, [
    long.gaps[0],
    { from: limitAt - 10, to: limitAt, reasons: ['hidden'] },
  ]);
  // Stopped before the limit, a ride keeps all it holds, whatever its clock says.
  const early = stoppedRecording(long, STARTED + 60_000, 0, fixes);
  assert.deepEqual([early.modes, early.marks, early.gaps], [long.modes, long.marks, long.gaps]);
  assert.equal(isStoppedAtLimit(early), false);
  // Nor is anything cut from one whose fixes do not show it ran that long: its clock may be wrong.
  const unshown = {
    'no fixes': [],
    'first fix hours after the start': fixesFrom(STARTED + HOUR, limitAt),
    'last fix hours before the limit': fixesFrom(STARTED, limitAt - HOUR),
    'a hole of hours': [
      ...fixesFrom(STARTED, STARTED + HOUR),
      ...fixesFrom(STARTED + 3 * HOUR, limitAt),
    ],
    'fixes hours before the start': fixesFrom(STARTED - 2 * HOUR, limitAt),
  };
  for (const [name, some] of Object.entries(unshown)) {
    const kept = stoppedRecording(long, limitAt + HOUR, 0, some);
    assert.equal(kept.stoppedAt, limitAt, name);
    assert.deepEqual(
      [kept.modes, kept.marks, kept.gaps],
      [long.modes, long.marks, long.gaps],
      name,
    );
  }
});

test('a pause is not a silence: a ride paused for an hour is still ended at its six hours', () => {
  const limitAt = STARTED + 6 * HOUR;
  const pause = { from: STARTED + HOUR, to: STARTED + 2 * HOUR, reasons: ['paused'] };
  const long = {
    ...running(),
    marks: [{ time: limitAt - 1 }, { time: limitAt + 1 }],
    gaps: [pause],
  };
  const resumedAt = (time) => [
    ...fixesFrom(STARTED, pause.from),
    ...fixesFrom(time, limitAt + HOUR),
  ];
  const marksKept = (recording, fixes) =>
    stoppedRecording(recording, limitAt + HOUR, 0, fixes).marks.length;
  const fixes = resumedAt(pause.to);
  assert.equal(marksKept(long, fixes), 1);
  const stopped = stoppedRecording(long, limitAt + HOUR, 0, fixes);
  assert.equal(fixesWithinRideLimit(stopped, fixes).at(-1).time, limitAt);
  // A silence that outlasts the pause, or one the contributor did not ask for, is still one.
  assert.equal(marksKept(long, resumedAt(pause.to + 10 * MINUTE)), 2);
  assert.equal(marksKept({ ...long, gaps: [{ ...pause, reasons: ['hidden'] }] }, fixes), 2);
});

test('a ride is warned half an hour before its six hours, and over at them', () => {
  const stageAt = (hours) => rideLimitStage(STARTED, STARTED + hours * HOUR);
  assert.deepEqual([0, 5.4, 5.5, 5.99, 6, 9].map(stageAt), [
    'clear',
    'clear',
    'near',
    'near',
    'over',
    'over',
  ]);
});

test('a Resume after a Stop counts the time since the Stop as paused', () => {
  const resumed = resumedRecording(
    stoppedAt(STARTED + 60_000),
    STARTED + 90_000,
    STARTED + 55_000,
    false,
  );
  assert.equal(resumed.status, 'recording');
  assert.equal(resumed.stoppedAt, null);
  assert.deepEqual(resumed.gaps, [
    { from: STARTED + 60_000, to: STARTED + 90_000, reasons: ['paused'] },
  ]);
});

test('a Resume of a recording found open after a reload counts the time since its last fix as lost', () => {
  const open = running();
  const resumed = resumedRecording(open, STARTED + 90_000, STARTED + 40_000, true);
  assert.deepEqual(resumed.gaps, [
    { from: STARTED + 40_000, to: STARTED + 90_000, reasons: ['resumed'] },
  ]);
  const withoutFixes = resumedRecording(open, STARTED + 90_000, null, true);
  assert.deepEqual(withoutFixes.gaps, [
    { from: STARTED, to: STARTED + 90_000, reasons: ['resumed'] },
  ]);
});

test('a Resume of a running recording that never stopped adds no gap', () => {
  assert.deepEqual(resumedRecording(running(), STARTED + 90_000, null, false).gaps, []);
});

test('a switch of mode goes to the other mode, at its time', () => {
  const first = switchedMode(running(), STARTED + 10_000);
  assert.equal(first.to, 'ride');
  assert.deepEqual(first.recording.modes, [
    { time: STARTED, to: 'walk' },
    { time: STARTED + 10_000, to: 'ride' },
  ]);
  const second = switchedMode(first.recording, STARTED + 20_000);
  assert.equal(second.to, 'walk');
  assert.equal(second.recording.modes.length, 3);
  // A recording made before modes is all ride, so its first switch goes to walk.
  assert.equal(switchedMode({ ...running(), modes: [] }, STARTED + 10_000).to, 'walk');
});

test('a Save keeps the details given, or the recording as it is with none', () => {
  const details = {
    startPointName: 'Cubao',
    endPointName: 'Fairview',
    description: 'EDSA',
    rideKind: null,
  };
  const saved = savedRecording(stoppedAt(STARTED + 60_000), details, STARTED + 70_000, 0);
  assert.equal(saved.status, 'saved');
  assert.equal(saved.savedAt, STARTED + 70_000);
  assert.equal(saved.startPointName, 'Cubao');
  assert.equal(saved.description, 'EDSA');
  const plain = savedRecording(stoppedAt(STARTED + 60_000), null, STARTED + 70_000, 0);
  assert.equal(plain.startPointName, '');
});

test('a Save carries the fix writes still missing, and drops a count they were written since', () => {
  const lost = stoppedRecording(running(), STARTED + 60_000, 4);
  assert.equal(savedRecording(lost, null, STARTED + 70_000, 2).failedFixWrites, 2);
  assert.equal('failedFixWrites' in savedRecording(lost, null, STARTED + 70_000, 0), false);
});

test('the totals of a running recording run to its last fix, or to the end of a later pause', () => {
  const recording = running();
  assert.equal(summaryEnd(recording, true, STARTED + 30_000, STARTED + 99_000), STARTED + 30_000);
  assert.equal(summaryEnd(recording, true, null, STARTED + 99_000), STARTED);
  const resumed = resumedRecording(
    stoppedAt(STARTED + 60_000),
    STARTED + 90_000,
    STARTED + 55_000,
    false,
  );
  assert.equal(summaryEnd(resumed, true, STARTED + 55_000, STARTED + 99_000), STARTED + 90_000);
});

test('the totals of a stopped recording run to its Stop, and of anything else to the clock', () => {
  assert.equal(
    summaryEnd(stoppedAt(STARTED + 60_000), false, STARTED + 55_000, STARTED + 99_000),
    STARTED + 60_000,
  );
  assert.equal(summaryEnd(running(), false, STARTED + 55_000, STARTED + 99_000), STARTED + 99_000);
});

test('the time shown is the clock less the pauses while recording, and the Stop once stopped', () => {
  const summary = { distanceM: 1234, pausedSeconds: 30 };
  assert.deepEqual(liveFigures(running(), summary, true, STARTED + 100_000), {
    elapsedSeconds: 70,
    distanceM: 1234,
  });
  assert.equal(
    liveFigures(stoppedAt(STARTED + 60_000), summary, false, STARTED + 999_000).elapsedSeconds,
    30,
  );
  assert.equal(
    liveFigures(running(), { distanceM: 0, pausedSeconds: 50 }, true, STARTED + 10_000)
      .elapsedSeconds,
    0,
  );
});

test('a recording found open carries on after its last stored row, with the writes it had lost', () => {
  const row = (seq) => ({ seq, time: STARTED + seq * 1000, lng: 121, lat: 14.6, accuracyM: 5 });
  const cutOff = { ...running(), failedFixWrites: 3 };
  assert.deepEqual(reopenPoint(cutOff, [row(0), row(1), row(7)]), {
    nextSeq: 8,
    failedFixWrites: 3,
    phase: 'unfinished',
  });
  assert.deepEqual(reopenPoint(running(), []), {
    nextSeq: 0,
    failedFixWrites: 0,
    phase: 'unfinished',
  });
});

test('a recording found stopped carries on paused, with Save and Resume', () => {
  assert.equal(reopenPoint(stoppedAt(STARTED + 60_000), []).phase, 'paused');
  // Stopped on the page, the app's service has nothing to record: paused whatever it says.
  assert.equal(reopenPoint(stoppedAt(STARTED + 60_000), [], true).phase, 'paused');
});

test("a recording the app's service still records opens recording, not cut off", () => {
  // Swiped from Recents, the app's service went on: the page opens on the ride, still recording.
  assert.equal(reopenPoint(running(), [], true).phase, 'recording');
  assert.equal(reopenPoint(running(), [], false).phase, 'unfinished');
});
