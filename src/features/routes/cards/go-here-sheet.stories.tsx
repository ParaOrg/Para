import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { LngLat } from '@/shared/utils/geo';

import { keepRecents, NOT_LOCATED, startSourcesOf } from './from-search-story-data';
import { GoHereSheet } from './go-here-sheet';
import { EIGHT_WAYS, FAR_WAYS, LONG_WAY, NO_WAYS, NO_WAY_ANYWHERE } from './go-here-story-data';
import { STORY_FROM, STORY_PLACE } from './go-here-story-page';

const onOpenWay = fn();
interface SheetOnMapProps extends ComponentProps<typeof GoHereSheet> {
  /** Where the commuter has got to as they plan again; left out, where they started. */
  movedTo?: LngLat;
}

/** The sheet with the live region the page keeps for it, and a trip's two ways back to it. */
function SheetOnMap({ page, isHidden, start, movedTo, ...rest }: SheetOnMapProps) {
  const [step, setStep] = useState(start.step);
  const [isFinding, setIsFinding] = useState(start.isFinding);
  const [aloudAt, setAloudAt] = useState<HTMLElement | null>(null);
  const [isTripOver, setIsTripOver] = useState(isHidden);
  const [replans, setReplans] = useState(start.replans);
  const isReplanned = replans > start.replans;
  const handleOpenWay: typeof page.onOpenWay = (way) => {
    page.onOpenWay(way);
    setIsTripOver(true);
  };
  return (
    <>
      <p ref={setAloudAt} role="status" className="sr-only" />
      {isTripOver && (
        <>
          <button type="button" onClick={() => setIsTripOver(false)}>
            Back to Go here
          </button>
          <button
            type="button"
            onClick={() => {
              setReplans(replans + 1);
              setStep(start.from ? 'known' : 'ask');
              setIsTripOver(false);
            }}
          >
            Re-plan from here
          </button>
        </>
      )}
      <GoHereSheet
        {...rest}
        start={{
          ...start,
          step,
          replans,
          from: (isReplanned && movedTo) || start.from,
          leftAt: isReplanned ? start.from : null,
          hasLeft: isReplanned && movedTo !== undefined,
          isFinding,
          onTurnOn: () => {
            start.onTurnOn();
            setIsFinding(true);
          },
          onPickStart: () => {
            start.onPickStart();
            setIsFinding(false);
            setStep('search');
          },
        }}
        page={{ ...page, onOpenWay: handleOpenWay }}
        aloudAt={aloudAt}
        isHidden={isTripOver}
      />
    </>
  );
}

/** Go here's start with the commuter there, as location on has it. */
const startAt = (from: LngLat) => ({
  ...NOT_LOCATED,
  step: 'known' as const,
  from,
  at: from,
  isSure: true,
  replans: 0,
  leftAt: null,
  hasLeft: false,
  onPickStart: fn(),
});
/** FaresAfterOffline's connection. */
let isOffline = true;
const NEVER = new Promise<never>(() => undefined);
/** The full lines of WITH_LINES_HELD, read as its play says so. */
let areLinesRead: Promise<void> = NEVER;
let readLines: () => void = () => undefined;
const WITH_LINES_HELD = {
  args: {
    height: { snap: 'full', onSnap: fn() },
    page: {
      ...EIGHT_WAYS,
      onOpenWay,
      loadLine: (id) => areLinesRead.then(() => EIGHT_WAYS.loadLine(id)),
    },
  },
  beforeEach: () => {
    areLinesRead = new Promise((resolve) => {
      readLines = resolve;
    });
  },
} satisfies Pick<StoryObj<typeof GoHereSheet>, 'args' | 'beforeEach'>;

/**
 * "Go here" on a place's card (Figma frames 8, 8b and 10): every way there on one ride, from where
 * the commuter is, over the map. A phone's sheet here, raised as the page raises it; docked on a
 * wide map (Wide). Sample routes, not the map.
 */
const meta = {
  title: 'Features/Routes/GoHereSheet',
  component: GoHereSheet,
  parameters: { layout: 'fullscreen' },
  args: {
    place: STORY_PLACE,
    start: startAt(STORY_FROM),
    startSources: startSourcesOf(EIGHT_WAYS.index),
    page: { ...EIGHT_WAYS, onOpenWay },
    aloudAt: null,
    isHidden: false,
    onClose: fn(),
    height: { snap: 0.89, onSnap: fn() },
  },
  render: (args) => <SheetOnMap {...args} />,
  decorators: [
    (Story, { parameters }) => (
      <div
        data-dock-host
        className={`@container relative h-[852px] overflow-clip bg-surface-secondary ${parameters.isWide ? 'w-280' : 'w-98.25'}`}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GoHereSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

const aloudOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole('status');
const sheetOf = (canvasElement: HTMLElement) =>
  within(within(canvasElement).getByRole('dialog', { name: 'Go here' }));
/** The fares in: the room kept for each until then is not one (GoHereOption). */
const faresOf = (canvasElement: HTMLElement) =>
  sheetOf(canvasElement).queryAllByText(/^₱/, { ignore: '[aria-hidden]' });

/** Five of eight ways, least walking first; More ways shows the rest, the focus on the first. */
export const FiveAndMoreWays: Story = {
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await waitFor(() => expect(sheet.getByRole('heading', { name: 'Go here' })).toHaveFocus());
    const more = await sheet.findByRole('button', { name: 'More ways (3)' });
    await expect(sheet.getAllByRole('listitem')).toHaveLength(5);
    await expect(aloudOf(canvasElement)).toHaveTextContent('8 ways');
    const first = sheet.getByRole('button', { name: /^Jeep · Cubao to Divisoria/ });
    await waitFor(() => expect(first).toHaveAccessibleName(/₱\d+/));
    await userEvent.click(more);
    await expect(sheet.getAllByRole('listitem')).toHaveLength(8);
    await expect(sheet.queryByRole('button', { name: /More ways/ })).toBeNull();
    await expect(sheet.getByRole('button', { name: /^Jeep · Cubao to Lawton/ })).toHaveFocus();
    await userEvent.click(first);
    await expect(onOpenWay).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Jeep · Cubao to Divisoria',
        picks: {
          startId: 'cubao-divisoria-board',
          pickedId: 'cubao-divisoria-off',
          endPicked: null,
        },
        start: STORY_FROM,
        end: STORY_PLACE.at,
        endName: STORY_PLACE.name,
      }),
    );
  },
};

/**
 * A way opens its trip over the list; back from it, the list as it was: More ways open, scrolled to
 * that way, the focus on it, though the fares came meanwhile.
 */
export const BackFromATrip: Story = {
  ...WITH_LINES_HELD,
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: 'More ways (3)' }));
    await document.fonts.ready;
    const way = within(sheet.getAllByRole('listitem')[7]).getByRole('button');
    const scroller = way.closest('.overflow-y-auto');
    scroller?.scrollTo(0, scroller.scrollHeight);
    const scrolledTo = scroller?.scrollTop;
    await expect(scrolledTo).toBeGreaterThan(0);
    await userEvent.click(way);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('dialog', { name: 'Go here' })).toBeNull();
    readLines();
    await userEvent.click(canvas.getByRole('button', { name: 'Back to Go here' }));
    await waitFor(() => expect(way).toHaveFocus());
    await waitFor(() => expect(faresOf(canvasElement)).toHaveLength(7));
    await expect(sheet.getAllByRole('listitem')).toHaveLength(8);
    await expect(scroller?.scrollTop).toBe(scrolledTo);
  },
};

/** ⇅ with rides from the place to the commuter: those ways, and each plan said aloud. */
export const SwappedWithWays: Story = {
  args: {
    place: { name: 'Gateway Mall', at: STORY_FROM },
    start: startAt(STORY_PLACE.at),
  },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    const swap = await sheet.findByRole('button', { name: 'Swap start and destination' });
    // The box is up before the ways, which come apart.
    await waitFor(() =>
      expect(aloudOf(canvasElement)).toHaveTextContent('No one-ride way there yet'),
    );
    await userEvent.click(swap);
    await expect(sheet.getAllByRole('listitem')).toHaveLength(5);
    await expect(aloudOf(canvasElement)).toHaveTextContent('8 ways');
    await expect(swap).toHaveFocus();
  },
};

/**
 * Planned again from a trip: from where the commuter is by now, to the same place. A new plan, its
 * best five alone and the focus on the heading.
 */
export const Replanned: Story = {
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: 'More ways (3)' }));
    await userEvent.click(sheet.getByRole('button', { name: /^Jeep · Cubao to Taft/ }));
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Re-plan from here' }));
    const again = sheetOf(canvasElement);
    await waitFor(() => expect(again.getAllByRole('listitem')).toHaveLength(5));
    await waitFor(() => expect(again.getByRole('heading', { name: 'Go here' })).toHaveFocus());
  },
};

/** ⇅: the ride back is asked for, and these rides, one way each, have none. */
export const Swapped: Story = {
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    const swap = await sheet.findByRole('button', { name: 'Swap start and destination' });
    await userEvent.click(swap);
    const names = sheet.getAllByRole('definition').map((name) => name.textContent);
    await expect(names).toEqual(['UST España', 'Your location']);
    await expect(await sheet.findByText(/no single ride from UST España to here/)).toBeVisible();
  },
};

/** Nothing within 600 m of both ends: longer walks, and a note that says so. */
export const Widened: Story = {
  args: { page: { ...FAR_WAYS, onOpenWay } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(
      await sheet.findByText('No ride within 600 m. Showing walks up to 1 km.'),
    ).toBeVisible();
    await expect(aloudOf(canvasElement)).toHaveTextContent('2 ways, walks up to 1 km');
  },
};

/** The full lines still on their way: each fare blank, never a guess. */
export const FaresLoading: Story = {
  args: { page: { ...EIGHT_WAYS, onOpenWay, loadLine: () => NEVER } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(await sheet.findAllByRole('listitem')).toHaveLength(5);
    await expect(faresOf(canvasElement)).toHaveLength(0);
  },
};

/** The fares come under a thumb: no row moves for them, nor does the list, scrolled to its end. */
export const FaresComing: Story = {
  ...WITH_LINES_HELD,
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: 'More ways (3)' }));
    await document.fonts.ready;
    const rows = sheet.getAllByRole('listitem');
    const scroller = rows[0].closest('.overflow-y-auto');
    scroller?.scrollTo(0, scroller.scrollHeight);
    await expect(scroller?.scrollTop).toBeGreaterThan(0);
    const tops = () => rows.map((row) => row.offsetTop - (scroller?.scrollTop ?? 0));
    const before = tops();
    await expect(faresOf(canvasElement)).toHaveLength(0);
    readLines();
    await waitFor(() => expect(faresOf(canvasElement)).toHaveLength(7));
    await expect(tops()).toEqual(before);
  },
};

/**
 * One full line that failed: its row has no fare, and still opens its trip. Nor has the bus's row:
 * Para has no fare rule for a bus.
 */
export const AFareFailed: Story = {
  args: {
    page: {
      ...EIGHT_WAYS,
      onOpenWay,
      loadLine: (id) =>
        id === 'cubao-divisoria' ? Promise.reject(new Error('offline')) : EIGHT_WAYS.loadLine(id),
    },
  },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await waitFor(() => expect(faresOf(canvasElement)).toHaveLength(3));
    const failed = sheet.getByRole('button', { name: /^Jeep · Cubao to Divisoria/ });
    await expect(failed).not.toHaveAccessibleName(/₱/);
    onOpenWay.mockClear();
    await userEvent.click(failed);
    await expect(onOpenWay).toHaveBeenCalledOnce();
  },
};

/** A full line that failed is asked for again as the connection returns: the fare comes then. */
export const FaresAfterOffline: Story = {
  args: {
    page: {
      ...EIGHT_WAYS,
      onOpenWay,
      loadLine: (id) =>
        isOffline ? Promise.reject(new Error('offline')) : EIGHT_WAYS.loadLine(id),
    },
  },
  play: async ({ canvasElement }) => {
    isOffline = true;
    const sheet = sheetOf(canvasElement);
    await expect(await sheet.findAllByRole('listitem')).toHaveLength(5);
    await expect(faresOf(canvasElement)).toHaveLength(0);
    isOffline = false;
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(faresOf(canvasElement)).toHaveLength(4));
  },
};

/** The commuter who picked Discounted on a trip's fare sees that fare here too. */
export const Discounted: Story = {
  args: { page: { ...EIGHT_WAYS, onOpenWay, isDiscounted: true } },
};

/** No single ride: the Para places nearest that one does go to, so one tapped has its ways. */
export const None: Story = {
  args: { page: { ...NO_WAYS, onOpenWay } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await expect(
      await sheet.findByRole('heading', { name: 'No one-ride way there yet' }),
    ).toBeVisible();
    await expect(aloudOf(canvasElement)).toHaveTextContent('No one-ride way there yet');
    await expect(sheet.getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(sheet.getByRole('button', { name: /^España Blvd – UST/ }));
    await expect(await sheet.findByRole('button', { name: /^Jeep/ })).toBeVisible();
    await expect(aloudOf(canvasElement)).toHaveTextContent('2 ways');
    await expect(sheet.getByText('España Blvd – UST')).toBeVisible();
    await expect(sheet.getByRole('heading', { name: 'Go here' })).toHaveFocus();
  },
};

/** No route near the commuter at all: said plainly, with nothing to offer; ⇅ says it again. */
export const NoneAnywhere: Story = {
  args: { page: { ...NO_WAY_ANYWHERE, onOpenWay } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await sheet.findByRole('heading', { name: 'No one-ride way there yet' });
    await expect(sheet.queryByText(/^Nearest places/)).toBeNull();
    // The same words said again: the live region's text must change to be read out.
    const saidFirst = aloudOf(canvasElement).textContent;
    await userEvent.click(sheet.getByRole('button', { name: 'Swap start and destination' }));
    await waitFor(() => expect(aloudOf(canvasElement).textContent).not.toBe(saidFirst));
  },
};

const LOCATION_OFF = {
  ...NOT_LOCATED,
  from: null,
  isSure: false,
  replans: 0,
  leftAt: null,
  hasLeft: false,
  onTurnOn: fn(),
  onPickStart: fn(),
};
/**
 * Location off (frames 9a and 9b): the question first, its heading focused; then a start searched
 * for, the field focused; one picked fills it, and its ways come. ✕ stays with the title.
 */
export const LocationOff: Story = {
  args: { start: { ...LOCATION_OFF, step: 'ask' } },
  play: async ({ args, canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await waitFor(() =>
      expect(sheet.getByRole('heading', { name: 'Start from where you are?' })).toHaveFocus(),
    );
    await expect(sheet.queryByRole('button', { name: 'Close Go here' })).toBeNull();
    await userEvent.click(sheet.getByRole('button', { name: 'Pick a start instead' }));
    const from = sheet.getByRole('combobox', { name: 'From' });
    await waitFor(() => expect(from).toHaveFocus());
    await userEvent.type(from, 'cubao');
    await userEvent.click(await sheet.findByRole('option', { name: /^Aurora Blvd – Cubao/ }));
    await expect(from).toHaveValue('Aurora Blvd – Cubao');
    await waitFor(() => expect(sheet.getByRole('heading', { name: 'Go here' })).toHaveFocus());
    await expect((await sheet.findAllByRole('listitem')).length).toBeGreaterThan(0);
    // ⇅ still works: the start searched for is where the ride goes then.
    await userEvent.click(sheet.getByRole('button', { name: 'Swap start and destination' }));
    await expect(sheet.getByRole('combobox', { name: 'To' })).toHaveValue('Aurora Blvd – Cubao');
    // Escape with nothing being searched closes Go here.
    sheet.getByRole('combobox', { name: 'To' }).focus();
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** Planned again with location still off: the question again, and the start picked before let go. */
export const ReplannedWithLocationOff: Story = {
  args: { start: { ...LOCATION_OFF, step: 'search' } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.type(sheet.getByRole('combobox', { name: 'From' }), 'cubao');
    await userEvent.click(await sheet.findByRole('option', { name: /^Aurora Blvd – Cubao/ }));
    await userEvent.click((await sheet.findAllByRole('button', { name: /^Jeep/ }))[0]);
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Re-plan from here' }));
    const again = sheetOf(canvasElement);
    await waitFor(() =>
      expect(again.getByRole('heading', { name: 'Start from where you are?' })).toHaveFocus(),
    );
    await userEvent.click(again.getByRole('button', { name: 'Pick a start instead' }));
    const from = again.getByRole('combobox', { name: 'From' });
    await waitFor(() => expect(from).toHaveFocus());
    await expect(from).toHaveValue('');
  },
};

/**
 * Planned again on the way back to a start they picked: that start is where they are going, so it
 * is what the new plan goes to.
 */
export const ReplannedOnTheWayBack: Story = {
  args: {
    place: { name: 'Gateway Mall', at: STORY_FROM },
    start: { ...LOCATION_OFF, step: 'search' },
  },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.type(sheet.getByRole('combobox', { name: 'From' }), 'españa');
    await userEvent.click(await sheet.findByRole('option', { name: /^España Blvd – UST/ }));
    await userEvent.click(sheet.getByRole('button', { name: 'Swap start and destination' }));
    await userEvent.click(await sheet.findByRole('button', { name: /^Jeep · Cubao to Divisoria/ }));
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Re-plan from here' }));
    const again = sheetOf(canvasElement);
    await userEvent.click(await again.findByRole('button', { name: 'Pick a start instead' }));
    await expect(again.getByRole('combobox', { name: 'From' })).toHaveValue('');
    await expect(again.getByText('España Blvd – UST')).toBeVisible();
    await expect(again.queryByText('Gateway Mall')).toBeNull();
  },
};

/**
 * Planned again on the way back to where they were, from the place by now: that end has no name of
 * its own, and is said the same way wherever it is.
 */
export const ReplannedToWhereYouStarted: Story = {
  args: {
    place: { name: 'Gateway Mall', at: STORY_FROM },
    start: startAt(STORY_PLACE.at),
  },
  render: (args) => <SheetOnMap {...args} movedTo={STORY_FROM} />,
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: /^Swap start/ }));
    await userEvent.click(await sheet.findByRole('button', { name: /^Jeep · Cubao to Divisoria/ }));
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Re-plan from here' }));
    const again = sheetOf(canvasElement);
    const names = again.getAllByRole('definition').map((name) => name.textContent);
    await expect(names).toEqual(['Your location', 'Where you started']);
    await userEvent.click(await again.findByRole('button', { name: /^Jeep · Cubao to Divisoria/ }));
    await expect(onOpenWay).toHaveBeenLastCalledWith(
      expect.objectContaining({ endName: 'where you started' }),
    );
  },
};

/**
 * Planned again within 200 m of where they are going, having left it: the walk that is left, never
 * the ride they just finished. ⇅ still plans the way back.
 */
export const NearlyHome: Story = {
  args: {
    place: { name: 'Gateway Mall', at: STORY_FROM },
    start: startAt(STORY_PLACE.at),
  },
  render: (args) => (
    <SheetOnMap {...args} movedTo={[STORY_PLACE.at[0], STORY_PLACE.at[1] + 0.001]} />
  ),
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(await sheet.findByRole('button', { name: /^Swap start/ }));
    await userEvent.click(await sheet.findByRole('button', { name: /^Jeep · Cubao to Divisoria/ }));
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Re-plan from here' }));
    const again = sheetOf(canvasElement);
    await expect(await again.findByRole('heading', { name: 'You’re almost there' })).toBeVisible();
    await expect(
      again.getByText('Walk to where you started. About 110 m in a straight line.'),
    ).toBeVisible();
    await expect(again.queryAllByRole('listitem')).toHaveLength(0);
    await expect(aloudOf(canvasElement)).toHaveTextContent('You’re almost there');
    await userEvent.click(again.getByRole('button', { name: /^Swap start/ }));
    await expect(again.queryByRole('heading', { name: 'You’re almost there' })).toBeNull();
  },
};

/** Location asked for: said aloud, the focus kept; "Pick a start instead" still works meanwhile. */
export const FindingYou: Story = {
  args: { start: { ...LOCATION_OFF, step: 'ask' } },
  play: async ({ canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    await userEvent.click(sheet.getByRole('button', { name: 'Turn on location' }));
    await expect(sheet.getByRole('button', { name: 'Finding you…' })).toHaveFocus();
    await expect(aloudOf(canvasElement)).toHaveTextContent('Finding you…');
    await userEvent.click(sheet.getByRole('button', { name: 'Pick a start instead' }));
    await waitFor(() => expect(sheet.getByRole('combobox', { name: 'From' })).toHaveFocus());
    await expect(aloudOf(canvasElement)).toBeEmptyDOMElement();
  },
};

/** The question's Escape is "Pick a start instead", even with the focus on the sheet itself. */
export const EscapeOnTheAsk: Story = {
  args: { start: { ...LOCATION_OFF, step: 'ask' } },
  play: async ({ args, canvasElement }) => {
    const sheet = sheetOf(canvasElement);
    within(canvasElement).getByRole('dialog', { name: 'Go here' }).focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(sheet.getByRole('combobox', { name: 'From' })).toHaveFocus());
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

/** Location off on a wide map: the question, docked. */
export const AskOnAWideMap: Story = {
  args: { start: { ...LOCATION_OFF, step: 'ask' } },
  parameters: { isWide: true },
};

/** A start searched for on a wide map: its card is as tall as what it holds. */
export const SearchOnAWideMap: Story = {
  args: { start: { ...LOCATION_OFF, step: 'search' } },
  parameters: { isWide: true },
  beforeEach: keepRecents,
};

/** Long names wrap in a way's words; the box cuts them. */
export const LongNames: Story = {
  args: {
    place: { ...STORY_PLACE, name: 'Polytechnic University of the Philippines Sta. Mesa Gate 2' },
    page: { ...LONG_WAY, onOpenWay },
  },
};

/** On a wide map, docked: no grabber. */
export const Wide: Story = { parameters: { isWide: true } };
