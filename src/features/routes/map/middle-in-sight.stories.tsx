import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';

import { MiddleInSight } from './middle-in-sight';
import type { Point } from './soul-flight';
import { soulFlightPlayer } from './soul-flight-player';

/** Where the stories' stand-in for the commuter's dot is, from the ghost's place at the middle. */
const COMMUTER_DOT: Point = [-96, 150];

/**
 * With no map nothing is read and nothing flies by itself, so each story shows where the ghost
 * stands: the middle of a phone-sized frame above a sheet's foot (`--dock-foot`). The flights are
 * played on it by hand, from and to a stand-in for the commuter's dot (the grey ring); its eyes
 * are none here, as the page hands it the commuter's dot's (Features/Locator/LocatorEyes).
 */
const meta = {
  title: 'Features/Routes/MiddleInSight',
  component: MiddleInSight,
  render: (args) => (
    <div
      className="relative h-[640px] w-[360px] bg-surface-secondary"
      style={{ '--dock-foot': '220px' }}
    >
      <span
        aria-hidden
        className="absolute size-6 -translate-1/2 rounded-full border-2 border-content-disabled"
        style={{ left: 180 + COMMUTER_DOT[0], top: 210 + COMMUTER_DOT[1] }}
      />
      <MiddleInSight {...args} />
    </div>
  ),
  args: {
    map: null,
    isUsed: true,
    isAway: true,
    dotAt: () => null,
    onHome: fn(),
    onMoved: fn(),
    onSettle: fn(),
  },
} satisfies Meta<typeof MiddleInSight>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The marker at the middle: what is placed and flown, the ghost inside it. */
const markerOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[data-testid="middle-in-sight-dot"]');
/** The ghost's body, whose opacity says solid or see-through. */
const bodyOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-testid="middle-in-sight-ghost"] svg');
/** The ghost blown to the side, drawn only while the map moves. */
const blownOf = (canvasElement: HTMLElement) => canvasElement.querySelector('.middle-ghost-blown');
/** How big a flight draws the ghost now. */
const scaleOf = (ghost: HTMLElement | null) =>
  Number(/scale\(([^)]+)\)/.exec(ghost?.style.transform ?? '')?.[1] ?? 1);
/** A flight played on the marker, from or to the stand-in dot, as useSoulFlight plays it. */
const fly = (ghost: HTMLElement | null, flight: 'out' | 'home', onDone: () => void) =>
  ghost &&
  soulFlightPlayer({
    style: ghost.style,
    requestFrame: (step) => requestAnimationFrame(step),
    cancelFrame: (frame) => cancelAnimationFrame(frame),
    now: () => performance.now(),
  }).fly(flight, () => COMMUTER_DOT, onDone);

/**
 * The map moved and at rest: the ghost, 28 px, solid, at the middle of the map above the sheet,
 * upright and still, no ring round it, and a tap on it going through to the map.
 */
export const GhostAtRest: Story = {
  play: async ({ canvasElement }) => {
    const ghost = markerOf(canvasElement);
    await expect(ghost).toBeVisible();
    const box = ghost?.getBoundingClientRect();
    await expect([box?.width, box?.height]).toEqual([28, 28]);
    await expect(ghost && getComputedStyle(ghost).pointerEvents).toBe('none');
    const body = bodyOf(canvasElement);
    await expect(body && getComputedStyle(body).opacity).toBe('1');
    const blown = blownOf(canvasElement);
    await expect(blown && getComputedStyle(blown).display).toBe('none');
  },
};

/** The map moving: the ghost see-through, blown to the side and swaying, till the map rests. */
export const GhostMoving: Story = {
  play: async ({ canvasElement }) => {
    // What a move's start writes, with no map here to move.
    markerOf(canvasElement)?.toggleAttribute('data-moving', true);
    const body = bodyOf(canvasElement);
    await waitFor(() => expect(body && getComputedStyle(body).opacity).toBe('0.5'));
    const blown = blownOf(canvasElement);
    await expect(blown && getComputedStyle(blown).display).not.toBe('none');
    await expect(blown && getComputedStyle(blown).animationName).toBe('middle-ghost-wind');
  },
};

/**
 * The routes near leave the commuter, at the first pan: the ghost pops out of their dot, from
 * nothing to a little past full size, and flies to the middle.
 */
export const PopOut: Story = {
  play: async ({ canvasElement }) => {
    const ghost = markerOf(canvasElement);
    const onDone = fn();
    fly(ghost, 'out', onDone);
    await expect(scaleOf(ghost)).toBeLessThan(0.05);
    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 2000 });
    await expect(ghost?.style.transform).toBe('');
  },
};

/**
 * The locate button brings the routes near back: the ghost flies to the commuter's dot, swells a
 * little and pops into it, shrunk to nothing; only then does the page bring the dot to life.
 */
export const PopIn: Story = {
  play: async ({ canvasElement }) => {
    const ghost = markerOf(canvasElement);
    const onDone = fn();
    fly(ghost, 'home', onDone);
    await expect(scaleOf(ghost)).toBe(1);
    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 2000 });
    await expect(scaleOf(ghost)).toBe(0);
    await expect(ghost?.style.transform).toContain(
      `translate(${COMMUTER_DOT[0]}px, ${COMMUTER_DOT[1]}px)`,
    );
  },
};

/** The camera on the commuter, or a card open: no ghost. */
export const Hidden: Story = {
  args: { isUsed: false, isAway: false },
  play: async ({ canvasElement }) => {
    await expect(markerOf(canvasElement)).not.toBeVisible();
  },
};
