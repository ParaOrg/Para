import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { DirectionDrawing, RouteRow } from '@/features/routes/model/routes';
import type { LngLat, Segment } from '@/shared/utils/geo';

import { DrawToolbar } from './draw-toolbar';
import { sampleEntryPoints, sampleStation, STATION_RING } from './entry-points-story-data';
import type { Drawing } from './use-drawing';
import { markId } from './use-focus-after';

/** The sample line: Tala to SM Fairview, three points. */
const points: LngLat[] = [
  [121.043326, 14.742006],
  [121.04184, 14.742003],
  [121.0424, 14.741507],
];
const routed = (from: LngLat, to: LngLat): Segment => ({
  snap: 'snapped',
  coordinates: [from, to],
  streets: [{ name: 'Sinai Street', metres: 160 }],
});
const straight = (from: LngLat, to: LngLat): Segment => ({
  snap: 'freehand',
  coordinates: [from, to],
});

const talaFairview: RouteRow & { name: string } = {
  id: 'sample-route',
  signboard: null,
  routeCode: null,
  shortName: null,
  longName: null,
  mode: 'jeepney',
  fareNote: null,
  fareAsOf: null,
  headHotspotId: 'sample-tala',
  tailHotspotId: 'sample-fairview',
  via: null,
  name: 'Tala – SM Fairview',
};

/** The saved direction an Extend starts from. */
const parent: DirectionDrawing = {
  id: 'sample-out',
  routeId: 'sample-route',
  name: 'Tala → SM Fairview',
  originTerminal: null,
  destinationTerminal: null,
  shape: { type: 'LineString', coordinates: points },
  reversed: false,
  confidence: 'drawn',
  updatedAt: '2026-09-21T00:00:00Z',
  route: talaFairview,
  controlPoints: points,
  segments: [routed(points[0], points[1]), routed(points[1], points[2])],
};

/**
 * A drawing in memory, every part of it: sample data only, nothing routed or
 * saved. The buttons report through `fn()`; the toolbar is drawn from what is
 * passed, so a story sets the state it shows rather than reaching it. Points
 * placed are placed by edits, so Undo can take them back unless a story says
 * otherwise (OpenedToEdit).
 */
function drawing(state: Partial<Drawing> = {}): Drawing {
  const hasPoints = (state.controlPoints ?? []).length > 0;
  return {
    drawing: true,
    controlPoints: [],
    segments: [],
    line: [],
    snapping: 0,
    unresolved: false,
    freehand: false,
    setFreehand: fn(),
    moving: false,
    setMoving: fn(),
    target: { routeId: null, directionId: null },
    area: null,
    borrow: null,
    upload: null,
    denyUpload: fn(),
    picking: null,
    startExtend: fn(),
    keep: fn(),
    joinGate: fn(),
    connect: fn(),
    lineNow: fn(() => []),
    hasJoin: fn(() => false),
    uTurns: [],
    load: fn(),
    metres: 0,
    start: fn(),
    startWithPoints: fn(),
    startArea: fn(),
    loadArea: fn(),
    adoptHotspot: fn(),
    cancel: fn(),
    undo: fn(),
    redo: fn(),
    canUndo: hasPoints,
    canRedo: false,
    addPoint: fn(),
    insertPoint: fn(),
    deletePoint: fn(),
    toggleSegment: fn(() => Promise.resolve()),
    selected: [],
    select: fn(),
    entryPoints: sampleEntryPoints(),
    hideHandles: fn(),
    deleteSelected: fn(),
    canPutBack: false,
    deletedCount: 0,
    putBack: fn(),
    followOffer: null,
    takeFollowOffer: fn(),
    ...state,
  };
}

/** Three points routed along the streets, 640 m of line. */
const drawn = (state: Partial<Drawing> = {}) =>
  drawing({
    controlPoints: points,
    segments: [routed(points[0], points[1]), routed(points[1], points[2])],
    line: points,
    metres: 640,
    ...state,
  });

/**
 * Matches `(pointer: coarse)` for one story, so the toolbar takes the
 * finger's path: its hint in a pill, ✕ asking first.
 */
const asFinger = () => {
  const real = window.matchMedia;
  window.matchMedia = (query: string) => {
    // Each call answers a fresh list, so changing this one touches nothing else.
    const list = real.call(window, query);
    return query === '(pointer: coarse)'
      ? Object.defineProperty(list, 'matches', { value: true })
      : list;
  };
  return () => {
    window.matchMedia = real;
  };
};

const meta = {
  title: 'Features/Studio/DrawToolbar',
  component: DrawToolbar,
  // The toolbar sits at the foot of the map. The `phone` parameter gives it
  // a handset's width instead, as card-actions.stories.tsx does.
  decorators: [
    (Story, ctx) => (
      <div
        className={
          ctx.parameters.phone
            ? 'relative h-160 w-97.5 bg-surface-quaternary'
            : 'relative h-96 bg-surface-quaternary'
        }
      >
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { draw: drawn(), onDone: fn() },
} satisfies Meta<typeof DrawToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing placed yet: Undo and Done rest, and a mouse is told nothing until the first point. */
export const Empty: Story = {
  args: { draw: drawing() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Done' })).toBeDisabled();
  },
};

/** One point: Done still rests, and says why in its title. */
export const OnePoint: Story = {
  args: { draw: drawing({ controlPoints: [points[0]], segments: [], line: [points[0]] }) },
  play: async ({ canvasElement }) => {
    const done = within(canvasElement).getByRole('button', { name: 'Done' });
    await expect(done).toBeDisabled();
    await expect(done).toHaveAttribute('title', 'Add at least 2 points');
  },
};

/** A route of three points: Done open, and its length read to a screen reader, never shown. */
export const Drawn: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Done' }));
    await expect(args.onDone).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('status')).toHaveTextContent(/3 points · 640 m/);
    await expect(canvas.getByRole('status')).toHaveClass('sr-only');
  },
};

/**
 * Ctrl/⌘+Enter is Done, Ctrl/⌘+Z is Undo and Ctrl/⌘+Shift+Z is Redo, D is
 * Draw and S is Snap, while no panel is open. Plain Enter is nothing.
 */
export const Keys: Story = {
  // Something to redo: Redo, by key as by button, does nothing when there is nothing to redo.
  args: { draw: drawn({ canRedo: true }) },
  play: async ({ args }) => {
    // The keys are bound in an effect, which can land after play has started:
    // press until they are.
    await waitFor(async () => {
      await userEvent.keyboard('{Control>}{Enter}{/Control}');
      await expect(args.onDone).toHaveBeenCalled();
    });
    await userEvent.keyboard('{Enter}');
    await expect(args.onDone).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Meta>}{Enter}{/Meta}');
    await expect(args.onDone).toHaveBeenCalledTimes(2);
    await userEvent.keyboard('{Control>}z{/Control}');
    await expect(args.draw.undo).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Meta>}{Shift>}z{/Shift}{/Meta}');
    await expect(args.draw.redo).toHaveBeenCalledOnce();
    await expect(args.draw.undo).toHaveBeenCalledOnce();
    await userEvent.keyboard('d');
    await expect(args.draw.setFreehand).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard('s');
    await expect(args.draw.setFreehand).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard('f');
    await expect(args.draw.setFreehand).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard('v');
    await expect(args.draw.setMoving).toHaveBeenCalledWith(true);
    await userEvent.keyboard('{Escape}');
    await expect(args.draw.hideHandles).toHaveBeenCalledOnce();
    await expect(args.draw.select).toHaveBeenCalledWith(null);
    // No point selected: Delete and Backspace delete nothing.
    await userEvent.keyboard('{Delete}{Backspace}');
    await expect(args.draw.deleteSelected).not.toHaveBeenCalled();
  },
};

/** A point selected, by a click or a tap: Delete or Backspace is its bar's Delete. */
export const KeysOnASelectedPoint: Story = {
  args: { draw: drawn({ selected: [1] }) },
  play: async ({ args }) => {
    await waitFor(async () => {
      await userEvent.keyboard('{Delete}');
      await expect(args.draw.deleteSelected).toHaveBeenCalled();
    });
    await userEvent.keyboard('{Backspace}');
    await expect(args.draw.deleteSelected).toHaveBeenCalledTimes(2);
  },
};

/**
 * Several points selected with Ctrl/⌘: the bar counts them, and Delete or Backspace is its Delete,
 * of them all.
 */
export const KeysOnSelectedPoints: Story = {
  args: { draw: drawn({ selected: [0, 1, 2] }) },
  play: async ({ canvasElement, args }) => {
    await expect(within(canvasElement).getByTestId('point-bar')).toHaveTextContent(
      '3 points selected',
    );
    await waitFor(async () => {
      await userEvent.keyboard('{Delete}');
      await expect(args.draw.deleteSelected).toHaveBeenCalled();
    });
    await userEvent.keyboard('{Backspace}');
    await expect(args.draw.deleteSelected).toHaveBeenCalledTimes(2);
  },
};

/** Two of a hotspot's four corners selected: Delete would leave two, so it keeps them both. */
export const KeysKeepThreeCornersOfSeveral: Story = {
  args: {
    draw: drawn({
      controlPoints: [...points, [121.0435, 14.7415]],
      selected: [1, 2],
      area: { kind: 'terminal', hotspotId: null },
    }),
  },
  play: async ({ canvasElement, args }) => {
    await waitFor(async () => {
      await userEvent.keyboard('{Escape}');
      await expect(args.draw.select).toHaveBeenCalledWith(null);
    });
    await userEvent.keyboard('{Delete}{Backspace}');
    await expect(args.draw.deleteSelected).not.toHaveBeenCalled();
    await expect(within(canvasElement).getByText('A hotspot needs 3 corners')).toBeVisible();
  },
};

/** One of a hotspot's three corners selected: Delete keeps it, as the bar does. */
export const KeysKeepThreeCorners: Story = {
  args: { draw: drawn({ selected: [0], area: { kind: 'terminal', hotspotId: null } }) },
  play: async ({ args }) => {
    // The keys bound first, so that Delete doing nothing below is the rule, not keys not yet there.
    await waitFor(async () => {
      await userEvent.keyboard('{Escape}');
      await expect(args.draw.select).toHaveBeenCalledWith(null);
    });
    await userEvent.keyboard('{Delete}{Backspace}');
    await expect(args.draw.deleteSelected).not.toHaveBeenCalled();
  },
};

/**
 * A key typed in a field is the field's: D there switches nothing, and Backspace there deletes no
 * selected point.
 */
export const KeysInAField: Story = {
  args: { draw: drawn({ selected: [1] }) },
  render: (args) => (
    <>
      <input aria-label="A field" />
      <DrawToolbar {...args} />
    </>
  ),
  play: async ({ canvasElement, args }) => {
    await settled();
    await userEvent.type(within(canvasElement).getByLabelText('A field'), 'd{Backspace}');
    await expect(args.draw.setFreehand).not.toHaveBeenCalled();
    await expect(args.draw.deleteSelected).not.toHaveBeenCalled();
  },
};

/** Nothing undone yet: Redo rests. */
export const NothingToRedo: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Redo' })).toBeDisabled();
  },
};

/** A point just undone: Redo puts it back, by button or by Ctrl+Y. */
export const Redo: Story = {
  args: { draw: drawn({ canRedo: true }) },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Redo' }));
    await expect(args.draw.redo).toHaveBeenCalledOnce();
    await waitFor(async () => {
      await userEvent.keyboard('{Control>}y{/Control}');
      await expect(args.draw.redo).toHaveBeenCalledTimes(2);
    });
  },
};

/** Move picked: pale brand on Move, and Snap leaves it. A saved line opens in it (OpenedToEdit). */
export const MovePicked: Story = {
  args: { draw: drawn({ moving: true }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Move' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Snap' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Snap' }));
    await expect(args.draw.setFreehand).toHaveBeenCalledWith(false);
  },
};

/** Snap picked: pale brand, and a press on Draw switches to straight stretches. */
export const SnapPicked: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Snap' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Draw' }));
    await expect(args.draw.setFreehand).toHaveBeenCalledWith(true);
  },
};

/**
 * Lets the toolbar's effects land, so a key pressed after it would reach a
 * bound listener if there were one.
 */
const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

/**
 * A saved line just opened to edit: its points, in Move, and nothing to undo or redo yet, as its
 * history starts afresh when a line is opened (use-history.ts).
 */
export const OpenedToEdit: Story = {
  args: { draw: drawn({ moving: true, canUndo: false, canRedo: false }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Move' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Redo' })).toBeDisabled();
  },
};

/** With a panel open the keys belong to it: Ctrl+Enter and Ctrl+Z do nothing here. */
export const KeysOff: Story = {
  args: { keys: false },
  play: async ({ args }) => {
    await settled();
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await userEvent.keyboard('{Control>}z{/Control}');
    await expect(args.onDone).not.toHaveBeenCalled();
    await expect(args.draw.undo).not.toHaveBeenCalled();
  },
};

/** Enter on a focused button presses that button, and is not Done. */
export const EnterOnAButton: Story = {
  play: async ({ canvasElement, args }) => {
    await settled();
    within(canvasElement).getByRole('button', { name: 'Undo' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.draw.undo).toHaveBeenCalledOnce();
    await expect(args.onDone).not.toHaveBeenCalled();
  },
};

/** Draw picked, and one stretch already straight: the count says so. */
export const WithAStraightStretch: Story = {
  args: {
    draw: drawn({
      freehand: true,
      segments: [routed(points[0], points[1]), straight(points[1], points[2])],
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Draw' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(canvas.getByRole('status')).toHaveTextContent(/1 straight/);
  },
};

/** Beside the route's form on a computer, whose Save is Done: no Done here, and Ctrl/⌘+Enter does nothing. */
export const BesideTheForm: Story = {
  args: { onDone: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button', { name: 'Done' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Snap' })).toBeVisible();
    await settled();
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
  },
};

/** Waiting for the router: Done rests until the line is road, and a screen reader hears snapping…. */
export const Snapping: Story = {
  args: { draw: drawn({ snapping: 1 }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const done = canvas.getByRole('button', { name: 'Done' });
    await expect(done).toBeDisabled();
    await expect(done).toHaveAttribute('title', 'Waiting for the router');
    await expect(canvas.getByRole('status')).toHaveTextContent(/snapping…/);
  },
};

/**
 * A stand-in still on the line with nothing snapping: Done waits for the
 * router all the same, without the snapping… note.
 */
export const WaitingForTheLine: Story = {
  args: { draw: drawn({ unresolved: true }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Done' })).toHaveAttribute(
      'title',
      'Waiting for the router',
    );
    await expect(canvas.getByRole('status')).not.toHaveTextContent(/snapping/);
  },
};

/** A U-turn ringed in amber on the map: a screen reader hears it too. */
export const WithAUTurn: Story = {
  args: { draw: drawn({ uTurns: [{ point: 1, stub: [], metres: 60 }] }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(/⚠ 1 U-turn$/);
  },
};

/** Two U-turns: the plural. */
export const WithTwoUTurns: Story = {
  args: {
    draw: drawn({
      uTurns: [
        { point: 1, stub: [], metres: 60 },
        { point: 2, stub: [], metres: 45 },
      ],
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent(/⚠ 2 U-turns/);
  },
};

/**
 * A long route at its longest: kilometres, many points, straight stretches
 * and U-turns at once, all read out, and the toolbar no wider for it.
 */
export const LongContent: Story = {
  args: {
    draw: drawn({
      controlPoints: Array.from({ length: 48 }, (_, i): LngLat => [121 + i / 1000, 14.74]),
      segments: [straight(points[0], points[1]), straight(points[1], points[2])],
      metres: 12_345,
      uTurns: [
        { point: 3, stub: [], metres: 60 },
        { point: 9, stub: [], metres: 45 },
      ],
    }),
  },
};

/** Tracing a terminal: corners, not points, three needed, and no Snap | Draw. */
export const TerminalOutline: Story = {
  args: {
    draw: drawing({
      area: { kind: 'terminal', hotspotId: null },
      controlPoints: points.slice(0, 2),
      line: points.slice(0, 2),
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByTestId('snap-draw')).toBeNull();
    await settled();
    await userEvent.keyboard('s');
    await expect(args.draw.setFreehand).not.toHaveBeenCalled();
    await userEvent.keyboard('v');
    await expect(args.draw.setMoving).not.toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Done' })).toHaveAttribute(
      'title',
      'Add at least 3 corners',
    );
  },
};

/** A hintuan's outline with its four corners: ready to save. */
export const HintuanOutline: Story = {
  args: {
    draw: drawing({
      area: { kind: 'hintuan', hotspotId: null },
      controlPoints: [...points, [121.0435, 14.7415]],
    }),
  },
};

/** Extend, before a spot is tapped: the bar asks for one. */
export const ExtendPickASpot: Story = {
  args: { draw: drawing({ picking: { direction: parent, spot: null } }) },
};

/** Extend from a line whose ends are not known: the buttons say the start and the end. */
export const ExtendWithoutEnds: Story = {
  args: {
    draw: drawing({
      picking: {
        direction: parent,
        spot: { seg: 0, edge: 0, point: points[1], metres: 160 },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('keep-start')).toHaveTextContent('Keep the start → here');
    await expect(canvas.getByTestId('keep-end')).toHaveTextContent('Keep here → the end');
  },
};

/** Extend, a spot tapped: keep the part before it or after it, named in travel order. */
export const ExtendKeepAPart: Story = {
  args: {
    draw: drawing({
      picking: {
        direction: parent,
        spot: { seg: 0, edge: 0, point: points[1], metres: 160 },
      },
    }),
    ends: { from: 'Tala', to: 'SM Fairview', backwards: false },
  },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Keep Tala → here/ }));
    await expect(args.draw.keep).toHaveBeenCalledWith('start');
  },
};

/** The stored line runs the other way round: the same words keep the other part. */
export const ExtendKeepAPartBackwards: Story = {
  args: {
    draw: drawing({
      picking: {
        direction: parent,
        spot: { seg: 0, edge: 0, point: points[1], metres: 160 },
      },
    }),
    ends: { from: 'SM Fairview', to: 'Tala', backwards: true },
  },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: /Keep SM Fairview → here/ }),
    );
    await expect(args.draw.keep).toHaveBeenCalledWith('end');
  },
};

/** Ends with long names: the keep buttons wrap inside the map's width. */
export const ExtendLongNames: Story = {
  args: {
    draw: drawing({
      picking: {
        direction: parent,
        spot: { seg: 0, edge: 0, point: points[1], metres: 2_480 },
      },
    }),
    ends: {
      from: 'SM City Fairview Public Transport Terminal',
      to: 'Quezon City Hall Interim Terminal',
      backwards: false,
    },
  },
};

/** Under a finger, nothing placed: the toolbar alone, no hint over it. */
export const FingerEmpty: Story = {
  args: { draw: drawing() },
  beforeEach: asFinger,
};

/** Under a finger, one point placed: Done rests until a second. */
export const FingerOnePoint: Story = {
  args: { draw: drawing({ controlPoints: [points[0]], line: [points[0]] }) },
  beforeEach: asFinger,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: 'Done' })).toBeDisabled();
  },
};

/** Under a finger, a hotspot not yet begun: the toolbar alone, no Snap | Draw. */
export const FingerHotspot: Story = {
  args: { draw: drawing({ area: { kind: 'terminal', hotspotId: null } }) },
  beforeEach: asFinger,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('snap-draw')).toBeNull();
  },
};

/** Under a finger, ✕ on a hotspot's outline asks about the hotspot. */
export const FingerConfirmDiscardHotspot: Story = {
  args: {
    draw: drawing({
      area: { kind: 'hintuan', hotspotId: null },
      controlPoints: [...points, [121.0435, 14.7415]],
    }),
  },
  beforeEach: asFinger,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Discard this/ }));
    await expect(canvas.getByText('Discard this hotspot?')).toBeVisible();
  },
};

/** Under a finger, ✕ asks before it throws the drawing away. */
export const FingerConfirmDiscard: Story = {
  beforeEach: asFinger,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Discard this/ }));
    await expect(canvas.getByText('Discard this route?')).toBeVisible();
    // While ✕ asks, Ctrl/⌘+Enter must not save what is about to be thrown away.
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await expect(args.onDone).not.toHaveBeenCalled();
    await expect(args.draw.cancel).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expect(args.draw.cancel).toHaveBeenCalledOnce();
  },
};

/** Under a finger, a point tapped: its bar replaces the hint. */
export const FingerPointSelected: Story = {
  args: { draw: drawn({ selected: [1] }) },
  beforeEach: asFinger,
};

/** At phone width, under a finger, mid-route. */
export const Phone: Story = {
  parameters: { phone: true },
  beforeEach: asFinger,
};

/** The box of a station with one entry point, open to edit: `state` is the entry points'. */
const stationBox = (state: Partial<Drawing['entryPoints']>) =>
  drawing({
    area: { kind: 'hintuan', hotspotId: 'sample-station' },
    controlPoints: STATION_RING,
    entryPoints: sampleEntryPoints({
      station: sampleStation('MRT-3', [['Northbound', 48, 0]]),
      ...state,
    }),
  });

/** An entry point selected from its row: only a drag moves it, for the arrow keys are the row's. */
export const EntryPointSelected: Story = {
  args: { draw: stationBox({ selectedId: '1' }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Drag to move')).toBeVisible();
  },
};

/** Its sign on the map has the focus: the keys that move it and take it off are named too. */
export const EntryPointFocused: Story = {
  args: EntryPointSelected.args,
  decorators: [
    (Story) => (
      <>
        <button type="button" id={markId('1')}>
          Its sign
        </button>
        <Story />
      </>
    ),
  ],
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Its sign' }).focus();
    await expect(await canvas.findByText(/^Drag to move · arrow keys 1 m/)).toBeVisible();
    canvas.getByRole('button', { name: 'Undo' }).focus();
    await expect(await canvas.findByText('Drag to move')).toBeVisible();
  },
};

/** An entry point being placed on a phone, its form out of the way: what to do, and Cancel. */
export const PlacingOnAPhone: Story = {
  parameters: { phone: true },
  args: { draw: stationBox({ isPlacing: true }) },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('Tap the map to place it.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.draw.entryPoints.stopPlacing).toHaveBeenCalledOnce();
  },
};

/** On a phone, a tap too far from the station: said over the map. */
export const PlacedTooFarOnAPhone: Story = {
  parameters: { phone: true },
  args: { draw: stationBox({ isPlacing: true, refusal: { kind: 'place', metres: 460 } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('Tap the map again, or cancel.');
  },
};

/** On a phone, a drag let go too far from the station: said until the next edit or selection. */
export const MovedTooFarOnAPhone: Story = {
  parameters: { phone: true },
  args: { draw: stationBox({ selectedId: '1', refusal: { kind: 'move', metres: 460 } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'That spot is 460 m from the station. Keep it within 400 m.It stays where it was.',
    );
  },
};

/** The form beside the map says all of it itself: nothing more over the map. */
export const PlacingBesideTheForm: Story = {
  args: { ...PlacedTooFarOnAPhone.args, onDone: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull();
  },
};
