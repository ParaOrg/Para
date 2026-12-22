import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { CommuterResult } from './commuter-groups';
import { CommuterResults } from './commuter-results';
import {
  STORY_AREAS,
  STORY_DIRECTIONS,
  STORY_HOTSPOTS,
  STORY_LANDMARKS,
  STORY_STREETS,
} from './commuter-results-story-data';
import { resultId } from './result-id';
import type { StreetLoaders } from './street-files';
import { useAreas } from './use-areas';
import { useCommuterResults } from './use-commuter-results';
import type { LoadLandmarks } from './use-landmarks';
import { usePlaceSearch } from './use-place-search';
import { useStreetSpots } from './use-street-spots';
import type { HotspotLink } from '../model/hotspots';

const NOTHING = () => undefined;
const NOWHERE = () => null;
const NO_LINKS: HotspotLink[] = [];

interface HarnessProps {
  /** A wide map's panel, the keys at its foot; else a phone's sheet, 393 across. */
  isWide?: boolean;
  loadLandmarks?: LoadLandmarks;
  streets?: StreetLoaders;
  onPick: (result: CommuterResult) => void;
}

/** The commuter's search over the stories' Cubao, wired as the page wires it, its field above. */
function Harness({
  isWide = false,
  loadLandmarks = () => Promise.resolve(STORY_LANDMARKS),
  streets = STORY_STREETS,
  onPick,
}: HarnessProps) {
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const areas = useAreas(NOTHING, STORY_AREAS);
  const spots = useStreetSpots(NOTHING, streets);
  const found = usePlaceSearch({
    field: { query, onQueryChange: setQuery },
    hotspots: STORY_HOTSPOTS,
    directions: STORY_DIRECTIONS,
    links: NO_LINKS,
    whereNow: NOWHERE,
    areas,
    spots,
    onPick: NOTHING,
    onLookAt: NOTHING,
    onSearchRestart: NOTHING,
    onGoHere: NOTHING,
    loadLandmarks,
  });
  const results = useCommuterResults({
    query,
    rows: found.rows,
    isStillLooking: found.isStillLooking,
    hasFailedFor: found.hasFailedFor,
    directions: STORY_DIRECTIONS,
    hotspots: STORY_HOTSPOTS,
    modePicks: [],
    onPick,
    onEscape: found.handleEscape,
  });
  const { listId, activeIndex, hasList } = results;
  return (
    <div className={isWide ? 'flex h-200 w-96 flex-col bg-bg-surface' : 'w-98.25 bg-bg-surface'}>
      <div className="p-4">
        <input
          ref={field}
          role="combobox"
          aria-label="Search"
          aria-expanded={hasList}
          aria-controls={hasList ? listId : undefined}
          aria-activedescendant={activeIndex >= 0 ? resultId(listId, activeIndex) : undefined}
          value={query}
          onChange={(event) => found.handleQueryChange(event.currentTarget.value)}
          onKeyDown={results.keyDown}
          className="w-full rounded-full bg-bg-fill-secondary px-4 py-2 text-sm"
        />
      </div>
      {query !== '' && (
        <div className={isWide ? 'min-h-0 flex-1 scroll-pb-10 overflow-y-auto' : undefined}>
          <CommuterResults
            results={results}
            typed={query}
            areas={areas.list}
            hasKeyHints={isWide}
            onRetry={found.retryFailed}
            onFocusField={() => field.current?.focus()}
          />
        </div>
      )}
    </div>
  );
}

/**
 * The commuter's results as they type (Figma frames 3 and 12, 5385:2707), in their groups: Routes,
 * Hintuans & stations, Places, then Areas & streets, three rows each and "View all (N)".
 */
const meta = {
  title: 'Features/Routes/Search/CommuterResults',
  component: Harness,
  args: { onPick: fn() },
} satisfies Meta<typeof Harness>;

export default meta;
type Story = StoryObj<typeof meta>;

const typeIn = async (canvasElement: HTMLElement, text: string) => {
  const canvas = within(canvasElement);
  await userEvent.type(canvas.getByRole('combobox', { name: 'Search' }), text);
  return canvas;
};

const groupNames = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole('group')
    .map((group) => group.querySelector('span')?.textContent);

/** "cubao": all four groups in their order, each with where it is, and OpenStreetMap credited once. */
export const AllGroups: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    await waitFor(() =>
      expect(groupNames(canvasElement)).toEqual([
        'Routes',
        'Hintuans & stations',
        'Places',
        'Areas & streets',
      ]),
    );
    const routes = canvas.getByRole('group', { name: 'Routes' });
    await expect(within(routes).getAllByRole('option')).toHaveLength(3);
    const viewRoutes = canvas.getByRole('button', { name: 'View all (4) routes' });
    const viewPlaces = canvas.getByRole('button', { name: 'View all (11) places' });
    await expect(viewRoutes).toBeVisible();
    // Each ends at the right edge, and is no wider than its own words.
    const [ofRoutes, ofPlaces] = [viewRoutes, viewPlaces].map((el) => el.getBoundingClientRect());
    await expect(ofRoutes.right).toBeCloseTo(ofPlaces.right);
    await expect(ofRoutes.width).toBeLessThan(ofPlaces.width);
    await expect(canvas.getByText('LRT-2 station', { exact: false })).toBeVisible();
    await expect(canvas.getAllByRole('link', { name: /OpenStreetMap/ })).toHaveLength(1);
    await userEvent.click(within(routes).getAllByRole('option')[0]);
    await expect(args.onPick).toHaveBeenCalledWith(expect.objectContaining({ type: 'route' }));
  },
};

/** The letters typed are bold in where a result is, as they are in its name. */
export const BoldInAreaWords: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    const mall = await canvas.findByRole('option', { name: /Ali Mall/ });
    await waitFor(() => expect(mall).toHaveTextContent('Mall · Cubao, Quezon City'));
    const bold = [...mall.querySelectorAll('strong')].map((part) => part.textContent);
    await expect(bold).toEqual(['Cubao', 'Cubao']);
  },
};

/** One group: a street alone, its heading over it and no other. */
export const OneGroup: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'aurora');
    await expect(await canvas.findByRole('option', { name: /Aurora Blvd/ })).toHaveTextContent(
      'Street · Cubao, Quezon City',
    );
    await expect(groupNames(canvasElement)).toEqual(['Areas & streets']);
    await expect(canvas.queryByRole('button', { name: /^View all/ })).toBeNull();
  },
};

/** Para's own alone: nothing of OpenStreetMap's, so no credit. */
export const NoCredit: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'divisoria');
    await canvas.findByRole('option', { name: /^Divisoria/ });
    await expect(groupNames(canvasElement)).toEqual(['Routes', 'Hintuans & stations']);
    await expect(canvas.queryByRole('link', { name: /OpenStreetMap/ })).toBeNull();
  },
};

/** "View all" opens its group alone, "‹ Results" over it, which brings every group back. */
export const ViewAll: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    await userEvent.click(await canvas.findByRole('button', { name: 'View all (4) routes' }));
    await expect(canvas.getAllByRole('option')).toHaveLength(4);
    await expect(canvas.getAllByRole('group')).toHaveLength(1);
    await expect(canvas.getByRole('group', { name: 'Routes' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(canvas.getAllByRole('group')).toHaveLength(4));
    await expect(canvas.getByRole('combobox')).toHaveValue('cubao');
    // Left on the group alone, which the frames do not draw.
    await userEvent.click(canvas.getByRole('button', { name: 'View all (4) routes' }));
  },
};

/** A long name is cut short on its line, and pushes nothing off the sheet. */
export const LongName: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'polytechnic');
    const row = await canvas.findByRole('option', { name: /^Polytechnic University/ });
    const sheet = canvas.getByRole('listbox').getBoundingClientRect();
    await expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(sheet.right);
    await expect(sheet.width).toBeLessThanOrEqual(393);
  },
};

/** The wide map's panel (frame 12): the keys at its foot; the arrows skip the headings. */
export const WidePanel: Story = {
  args: { isWide: true },
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    await waitFor(() => expect(canvas.getAllByRole('group')).toHaveLength(4));
    await expect(canvas.getByText('move')).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    const [firstPlace] = within(
      canvas.getByRole('group', { name: 'Hintuans & stations' }),
    ).getAllByRole('option');
    await expect(firstPlace).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('combobox')).toHaveAttribute(
      'aria-activedescendant',
      firstPlace.id,
    );
  },
};

/** From the keyboard, "View all" hands its focus to the field, whose arrows go on in the group. */
export const ViewAllByKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    (await canvas.findByRole('button', { name: 'View all (4) routes' })).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('combobox')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(canvas.getAllByRole('option')[3]).toHaveAttribute('aria-selected', 'true');
  },
};

/**
 * The landmark file on its way (Figma frame 4b): what is in shows now, and three grey rows stand for
 * what is to come, once it has taken a moment.
 */
export const LoadingLandmarks: Story = {
  args: {
    loadLandmarks: () =>
      new Promise(() => {
        // Held: the file never arrives, so the story stays on its way.
      }),
  },
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    await expect(await canvas.findByRole('group', { name: 'Routes' })).toBeVisible();
    await expect(canvas.getByRole('listbox')).toHaveAttribute('aria-busy', 'true');
    const skeleton = canvas.getByTestId('search-skeleton');
    await expect(skeleton.querySelectorAll('div')).toHaveLength(3);
    await waitFor(() => expect(getComputedStyle(skeleton).opacity).toBe('1'));
  },
};

/** Nothing of Para's matches while the file is on its way: the grey rows alone, the list busy. */
export const LoadingAlone: Story = {
  args: LoadingLandmarks.args,
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'gateway');
    await expect(canvas.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByRole('listbox')).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.queryByRole('option')).toBeNull();
    await waitFor(() =>
      expect(getComputedStyle(canvas.getByTestId('search-skeleton')).opacity).toBe('1'),
    );
  },
};

/** The landmark file failed: the other groups still show; Try again asks again. */
export const LandmarksFailed: Story = {
  args: { loadLandmarks: fn(() => Promise.reject(new Error('offline'))) },
  play: async ({ args, canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'cubao');
    await userEvent.click(await canvas.findByRole('button', { name: 'Try again' }));
    await expect(args.loadLandmarks).toHaveBeenCalledTimes(2);
    await expect(await canvas.findByText(/^Places couldn’t load\./)).toBeVisible();
    await expect(canvas.queryByTestId('search-skeleton')).toBeNull();
    await expect(canvas.getByRole('listbox')).toHaveAttribute('aria-busy', 'false');
    await expect(canvas.getByRole('group', { name: 'Hintuans & stations' })).toBeVisible();
  },
};

let failStreets: () => void = NOTHING;

/** A street file that fails while its group is open alone: said there too, with Try again. */
export const FailedInViewAll: Story = {
  args: {
    loadLandmarks: () =>
      Promise.resolve({
        ...STORY_LANDMARKS,
        landmarks: ['East', 'West', 'North', 'South'].map((side) => ({
          id: side,
          name: `Aurora ${side}`,
          kind: 'barangay' as const,
          point: [121.0566, 14.6218] as const,
          reach: [[121.0566, 14.6218]] as const,
          aliases: [],
        })),
      }),
    streets: {
      ...STORY_STREETS,
      file: () =>
        new Promise((_, reject) => {
          failStreets = () => reject(new Error('offline'));
        }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'aurora');
    await userEvent.click(await canvas.findByRole('button', { name: /^View all \(4\) areas/ }));
    await expect(canvas.queryByRole('button', { name: 'Try again' })).toBeNull();
    await waitFor(() => expect(failStreets).not.toBe(NOTHING));
    failStreets();
    await expect(await canvas.findByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Back to Results' })).toBeVisible();
    await expect(canvas.getAllByRole('option')).toHaveLength(4);
  },
};

/** A street file that would not load: the line under the rows says so, with Try again. */
export const StreetsFailed: Story = {
  args: { streets: { ...STORY_STREETS, file: () => Promise.reject(new Error('offline')) } },
  play: async ({ canvasElement }) => {
    const canvas = await typeIn(canvasElement, 'aurora');
    await expect(await canvas.findByText(/^Places couldn’t load\./)).toBeVisible();
  },
};
