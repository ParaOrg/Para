// A let-go sheet's momentum (sheet-coast.ts), the sheet and its list one long surface: a flick up
// takes the sheet to full at the finger's speed, and the list coasts on from there. Slower, or
// down, the sheet coasts as far as COAST_REACH_MS takes it, linear in the speed, slowing on
// 1 − (1 − t)³, and rests where it stops, between Low and full. A flick down begun at Low closes.
// A list the browser flings to its top hands its speed to the sheet (list-fling.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followFling } from '../../src/shared/ui/list-fling.ts';
import {
  CARRY_SPEED,
  COAST_EASE,
  COAST_REACH_MS,
  FREE_GLIDE_MS,
  coast,
  glideTo,
  listCoast,
  speedAtTop,
} from '../../src/shared/ui/sheet-coast.ts';
import { LOW_MAGNET_PX, LOW_PX, follow, heightsFor } from '../../src/shared/ui/sheet-gesture.ts';

// A phone's map 844 tall: Low shows 133, full 820.
const H = 844;
const heights = heightsFor(H);
const near = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
/** A CSS cubic-bezier's four numbers. */
const bezier = (css) => css.match(/[\d.]+/g).map(Number);

test('the coast is linear in the speed, up positive and down negative; a placement does not coast', () => {
  assert.equal(coast(1), COAST_REACH_MS);
  assert.equal(coast(-1), -COAST_REACH_MS);
  assert.equal(coast(2), 2 * coast(1));
  assert.equal(coast(0.05), 0);
});

test('thrown up slower than a flick, it rests further the faster, every free coast in the same time, from the finger’s speed', () => {
  const slow = glideTo(300, 0.2, heights, H);
  const fast = glideTo(300, 0.45, heights, H);
  near(slow.to, (300 + coast(0.2)) / H);
  near(fast.to, (300 + coast(0.45)) / H);
  assert.ok(fast.to > slow.to);
  for (const landing of [slow, fast]) {
    assert.equal(landing.glide.ease, COAST_EASE);
    near(landing.glide.ms, FREE_GLIDE_MS, 1e-6);
    assert.equal(landing.list, null);
  }
});

test('the coast’s curve is 1 − (1 − t)³ exactly: it leaves at three times its average speed', () => {
  const [x1, y1, x2, y2] = bezier(COAST_EASE);
  near(x1, 1 / 3, 1e-3);
  near(x2, 2 / 3, 1e-3);
  assert.equal(y1, 1);
  assert.equal(y2, 1);
  // Travel d in 3d/v: its start, 3 × d / (3d / v), is the finger's v.
  const landing = glideTo(700, -0.8, heights, H);
  near((3 * coast(0.8)) / landing.glide.ms, 0.8);
});

test('the same flick down goes as far as up: no speed at which it jumps to Low', () => {
  for (const v of [1.2, 1.24, 1.26, 1.5]) {
    near(glideTo(700, -v, heights, H).to, (700 - coast(v)) / H);
  }
  // A strong flick from high up coasts all the way to Low, and stops there softly.
  const strong = glideTo(800, -4, heights, H);
  assert.equal(strong.to, 'low');
  near(strong.glide.ms, (3 * (800 - LOW_PX)) / 4);
});

test('thrown up past full with no list below, it stops softly at full, sooner than a free coast', () => {
  const landing = glideTo(700, 2, heights, H);
  assert.equal(landing.to, 'full');
  near(landing.glide.ms, (3 * (heights.full - 700)) / 2);
  assert.ok(landing.glide.ms < FREE_GLIDE_MS);
  assert.equal(landing.list, null);
});

test('a flick up over a list goes to full at the finger’s speed, and the list coasts on at it', () => {
  for (const [shown, v] of [
    [LOW_PX + 150, 1.5],
    [700, 2],
  ]) {
    const landing = glideTo(shown, v, heights, H, LOW_PX, 5000);
    assert.equal(landing.to, 'full');
    // One speed all the way: a straight line, over in the time the finger would take.
    near(landing.glide.ms, (heights.full - shown) / v);
    const [, y1, , y2] = bezier(landing.glide.ease);
    near(y1, 1 / 3, 1e-3);
    near(y2, 2 / 3, 1e-3);
    // The list leaves as the sheet arrives, at the same speed, for a free coast of its own.
    assert.equal(landing.list.afterMs, landing.glide.ms);
    near(landing.list.px, coast(v));
    near((3 * landing.list.px) / landing.list.ms, v);
  }
});

test('the slowest flick up still reaches full, no slower than a free coast; a throw short of it rests', () => {
  const flick = glideTo(LOW_PX, CARRY_SPEED, heights, H, LOW_PX, 5000);
  assert.equal(flick.to, 'full');
  assert.equal(flick.glide.ms, FREE_GLIDE_MS);
  // It leaves and arrives at the finger's speed, and the list leaves at it.
  const [, y1, , y2] = bezier(flick.glide.ease);
  const travel = heights.full - LOW_PX;
  near((3 * y1 * travel) / FREE_GLIDE_MS, CARRY_SPEED, 1e-3);
  near((3 * (1 - y2) * travel) / FREE_GLIDE_MS, CARRY_SPEED, 1e-3);
  assert.ok(flick.list.px > 0);
  assert.equal(typeof glideTo(300, CARRY_SPEED - 0.01, heights, H, 300, 5000).to, 'number');
});

test('thrown slowly past full over a list, the list takes it on all the same', () => {
  const landing = glideTo(heights.full - 20, 0.3, heights, H, 700, 5000);
  assert.equal(landing.to, 'full');
  near(landing.list.px, coast(0.3));
});

test('the list stops softly at its end, short of its coast', () => {
  const landing = glideTo(700, 2, heights, H, 700, 100);
  near(landing.list.px, 100);
  // A fifth of the coast's room: the sheet arrives, and the list leaves, at a fifth of the speed.
  const [, , , y2] = bezier(landing.glide.ease);
  const arriving = (3 * (1 - y2) * (heights.full - 700)) / landing.glide.ms;
  near(arriving, 2 / 5, 0.01);
  near((3 * 100) / landing.list.ms, 2 / 5);
});

test('the list’s own coast: as far as the reach, never past its end', () => {
  assert.deepEqual(listCoast(1, 1000), { px: COAST_REACH_MS, ms: 3 * COAST_REACH_MS });
  assert.equal(listCoast(2, 30).px, 30);
  assert.equal(listCoast(1, 0), null);
});

test('a coast up the list that reaches its top has speed left for the sheet; one that stops short, none', () => {
  const up = listCoast(-2, 1000);
  near(speedAtTop(up, 0), 2);
  // At the time its curve passes the top, the curve's own slope.
  const t = 1 - (1 - 400 / 500) ** (1 / 3);
  near(speedAtTop(up, 400), 2 * (1 - t) ** 2);
  assert.equal(speedAtTop(up, 500), 0);
  assert.equal(speedAtTop(up, 800), 0);
  assert.equal(speedAtTop(listCoast(1, 1000), 0), 0);
});

test('a flick down begun at Low closes, in the usual glide', () => {
  assert.deepEqual(glideTo(LOW_PX, -2, heights, H), { to: 'close', glide: null, list: null });
  assert.deepEqual(glideTo(LOW_PX - 100, -2, heights, H, LOW_PX), {
    to: 'close',
    glide: null,
    list: null,
  });
});

test('a flick down begun above Low rests at Low, however far past Low it lifts', () => {
  assert.equal(glideTo(LOW_PX - 50, -2, heights, H, LOW_PX + 17).to, 'low');
  assert.equal(glideTo(LOW_PX - 100, -2, heights, H, LOW_PX + 17).to, 'low');
  assert.equal(glideTo(400, -3, heights, H).to, 'low');
});

test('coming to rest within Low’s magnet, it rests at Low: never closed by a coast', () => {
  const landing = glideTo(LOW_PX + 200, -0.6, heights, H);
  assert.ok(LOW_PX + 200 - coast(0.6) <= LOW_PX + LOW_MAGNET_PX);
  assert.equal(landing.to, 'low');
  // Pulled on past its coast by the magnet, it still arrives within a free coast's time.
  near(landing.glide.ms, FREE_GLIDE_MS);
  const slow = glideTo(LOW_PX + 107, -0.11, heights, H);
  assert.equal(slow.to, 'low');
  assert.ok(slow.glide.ms <= FREE_GLIDE_MS);
});

test('let go below half of Low it closes, however it was moving', () => {
  assert.equal(glideTo(LOW_PX / 2 - 1, 0.5, heights, H).to, 'close');
});

test('a placement, held still, rests where it was let go, in the usual glide', () => {
  assert.deepEqual(glideTo(400, 0, heights, H), { to: 400 / H, glide: null, list: null });
});

test('a slow throw that the magnet turns round glides the usual way, not against the finger', () => {
  // Up a little from just above Low: the magnet takes it down to Low.
  assert.deepEqual(glideTo(LOW_PX + 20, 0.2, heights, H), { to: 'low', glide: null, list: null });
});

test('a slow throw up from Low that clears the magnet stays up: no snapping back', () => {
  const landing = glideTo(LOW_PX, 0.4, heights, H);
  near(landing.to, (LOW_PX + coast(0.4)) / H);
});

test('the finger’s tracker hands the lift over: how much shows, and its speed upwards', () => {
  const f = follow(400, 0, 464, H);
  for (let i = 1; i <= 4; i++) f.move(400 - i * 16, i * 16);
  const lift = f.lift(64 + 16);
  assert.equal(lift.shown, 528);
  near(lift.velocity, 1);
});

test('a flick still speeding up is read near its speed as it lifts, not its average', () => {
  // 0 to 3 px/ms over 120 ms, a move each 8 ms (a 120 Hz screen).
  const f = follow(600, 0, LOW_PX, H);
  let y = 600;
  for (let t = 8; t <= 120; t += 8) {
    y -= ((3 * t) / 120) * 8;
    f.move(y, t);
  }
  assert.ok(f.lift(124).velocity > 2.4, `read as ${f.lift(124).velocity}`);
});

/** A list at `top`, and what following its flings (followFling) hands over as it is scrolled. */
function listAt(top) {
  globalThis.window = new EventTarget();
  const body = Object.assign(new EventTarget(), { scrollTop: top });
  const speeds = [];
  const fling = followFling(body, new AbortController().signal, (speed) => speeds.push(speed));
  const at = (target, type, t) => {
    const event = new Event(type);
    Object.defineProperty(event, 'timeStamp', { value: t });
    target.dispatchEvent(event);
  };
  /** Scrolled to each of `tops`, 16 ms apart after `t`, as the browser does. */
  const scrolls = (t, ...tops) =>
    tops.forEach((to, i) => {
      body.scrollTop = Math.max(0, to);
      at(body, 'scroll', t + 16 * (i + 1));
    });
  return { fling, speeds, scrolls, press: () => at(globalThis.window, 'keydown', 0), body, at };
}

test('a list flung to its top hands on its speed there, its cut last step left out', () => {
  const { fling, speeds, scrolls } = listAt(200);
  fling.touched(0);
  fling.moved(60);
  scrolls(0, 168, 136);
  fling.lifted(40);
  assert.deepEqual(speeds, []);
  scrolls(40, 104, 72, 40, 8, -24);
  assert.equal(speeds.length, 1);
  near(speeds[0], 2, 0.2);
  // Over: what scrolls the list to its top next is not that finger's.
  scrolls(200, 50, 0);
  assert.equal(speeds.length, 1);
});

test('a pull down at full taken hold of past its first move is still one begun at full', () => {
  const short = { low: LOW_PX, full: LOW_PX };
  assert.equal(glideTo(LOW_PX - 40, -2, short, H, LOW_PX + 12).to, 'close');
});

test('a swipe whose list is at its top as the finger lifts hands on the same', () => {
  const { fling, speeds, scrolls } = listAt(60);
  fling.touched(0);
  fling.moved(40);
  scrolls(0, 28, 0);
  fling.lifted(36);
  near(speeds[0], 2, 0.1);
  // Held still there before it lifts, the finger placed the list.
  const held = listAt(60);
  held.fling.touched(0);
  held.fling.moved(40);
  held.scrolls(0, 28, 0);
  held.fling.lifted(130);
  assert.deepEqual(held.speeds, []);
});

test('the keyboard, a wheel, a tap or a scroll after the fling is over moves no sheet', () => {
  const keyed = listAt(300);
  keyed.scrolls(0, 200, 100, 0);
  keyed.fling.touched(100);
  keyed.fling.lifted(150);
  keyed.scrolls(160, 0);
  assert.deepEqual(keyed.speeds, [], 'never swiped');
  const stop = (act) => {
    const list = listAt(300);
    list.fling.touched(0);
    list.fling.moved(60);
    list.scrolls(0, 268, 236);
    list.fling.lifted(40);
    act(list);
    return list.speeds;
  };
  assert.deepEqual(
    stop((l) => (l.press(), l.scrolls(40, 100, 0))),
    [],
    'a key',
  );
  assert.deepEqual(
    stop((l) => (l.at(l.body, 'wheel', 41), l.scrolls(40, 100, 0))),
    [],
    'a wheel',
  );
  assert.deepEqual(
    stop((l) => l.scrolls(400, 100, 0)),
    [],
    'after it was over',
  );
});
