import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BeforeTyping } from './before-typing';
import { listRecentPicks, withoutRecentPick, type RecentPick } from './recent-picks';
import { resultId } from './result-id';
import { useBeforeTyping } from './use-before-typing';
import type { LandmarksState } from './use-landmarks';
import type { RecentPicks } from './use-recent-picks';
import type { Hotspot } from '../model/hotspots';
import { searchableLandmarks } from '../model/landmark-search';
import type { Landmark } from '../published/landmark-file-schema';

const box = (id: string, name: string, at: [number, number], extra: Partial<Hotspot>): Hotspot => ({
  id,
  name,
  informal: null,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
  ...extra,
});

const HOTSPOTS: Hotspot[] = [
  box('t1', 'SM Fairview Terminal B', [121.06, 14.733], {
    kind: 'terminal',
    informal: 'SM Fairview',
  }),
  box('t2', 'Parañaque Integrated Terminal Exchange', [120.992, 14.51], {
    kind: 'terminal',
    informal: 'PITX',
  }),
  box('s1', 'Araneta Center–Cubao', [121.0527, 14.6225], { line: 'LRT-2' }),
  box('s2', 'Cubao', [121.0518, 14.6195], { line: 'MRT-3' }),
];

const landmark = (id: string, name: string, kind: Landmark['kind'], at: [number, number]) => ({
  id,
  name,
  kind,
  point: at,
  reach: [at],
  aliases: [],
});

const LANDMARKS: LandmarksState = {
  status: 'ready',
  landmarks: {
    landmarks: searchableLandmarks([
      landmark('w1', 'Gateway Mall', 'mall', [121.0532, 14.6219]),
      landmark('w2', 'SM North EDSA', 'mall', [121.0306, 14.6566]),
      landmark('w3', 'Ali Mall', 'mall', [121.0549, 14.6207]),
      landmark('w4', 'University of Santo Tomas', 'university', [120.9892, 14.6099]),
      landmark('n5', 'Cubao Elementary School', 'school', [121.0497, 14.6182]),
    ]),
    attribution: '© OpenStreetMap contributors',
  },
};

const hotspotPick = (id: string, name: string, detail: string): RecentPick => ({
  key: `hotspot:${id}`,
  name,
  detail,
  open: { kind: 'hotspot', hotspotId: id },
});

const landmarkPick = (id: string, name: string, detail: string): RecentPick => ({
  key: `landmark:${id}`,
  name,
  detail,
  open: {
    kind: 'landmark',
    id,
    landmarkKind: 'mall',
    point: [121.03, 14.65],
    reach: [[121.03, 14.65]],
  },
});

const THREE: RecentPick[] = [
  hotspotPick('s1', 'Araneta Center–Cubao', 'LRT-2 station'),
  landmarkPick('w2', 'SM North EDSA', 'Mall'),
  landmarkPick('w4', 'University of Santo Tomas', 'University'),
];

const EIGHT: RecentPick[] = [
  ...THREE,
  hotspotPick('t1', 'SM Fairview', 'Terminal'),
  hotspotPick('t2', 'PITX', 'Terminal'),
  hotspotPick('s2', 'Cubao', 'MRT-3 station'),
  landmarkPick('w1', 'Gateway Mall', 'Mall'),
  landmarkPick('w3', 'Ali Mall', 'Mall'),
];

const byId = (id: string) => HOTSPOTS.find((hotspot) => hotspot.id === id);

interface HarnessProps {
  recents: RecentPick[];
  /** The landmark file as the search has it: ready, still coming or failed. */
  landmarks?: LandmarksState;
  /** A field above, taking the keys as the page's does (↑↓, ↵, Delete). */
  hasField?: boolean;
  /** The map not made yet and no fix: the chips have nowhere to list near. */
  isMapLoading?: boolean;
  onPick: () => void;
}

/** The search with nothing typed, its recent picks held here as the phone would keep them. */
function Harness({
  recents: start,
  landmarks = LANDMARKS,
  hasField = false,
  isMapLoading = false,
  onPick,
}: HarnessProps) {
  const fieldRef = useRef<HTMLInputElement>(null);
  const [recents, setRecents] = useState(start);
  const [notice, setNotice] = useState('');
  const picks: RecentPicks = {
    listed: listRecentPicks(recents, byId),
    notice,
    remember: () => undefined,
    forget: (recent) => {
      setRecents(withoutRecentPick(recents, recent.key));
      setNotice(`Removed ${recent.name} from recent searches`);
    },
    clear: () => {
      setRecents([]);
      setNotice('Recent searches cleared');
    },
  };
  const typing = useBeforeTyping({
    query: '',
    isEngaged: true,
    wakes: 0,
    returns: 0,
    isCardOpen: false,
    isFloating: false,
    hotspots: HOTSPOTS,
    recents: picks,
    landmarks: { state: landmarks, ask: () => undefined, retry: () => undefined },
    whereNow: () => null,
    centreNow: () => (isMapLoading ? null : [121.0527, 14.6225]),
    whereFix: null,
    canListNear: !isMapLoading,
    onPick,
    focusField: () => fieldRef.current?.focus(),
  });
  return (
    <>
      {hasField && (
        <div className="p-4">
          <input
            ref={fieldRef}
            aria-label="Search"
            aria-controls={typing.shownListId}
            aria-activedescendant={
              typing.activeIndex >= 0 ? resultId(typing.listId, typing.activeIndex) : undefined
            }
            onKeyDown={(event) => typing.keyDown(event)}
            className="w-full rounded-full bg-bg-fill-secondary px-4 py-2 text-sm"
          />
        </div>
      )}
      <BeforeTyping typing={typing} />
      <p role="status" className="sr-only">
        {typing.notice}
      </p>
    </>
  );
}

/**
 * Before typing (Figma frame 2, 5388:2784): the chips, then Recents, or a picked chip's places.
 * The commuter's raised sheet, 393 across.
 */
const meta = {
  title: 'Features/Routes/Search/BeforeTyping',
  component: Harness,
  args: { recents: THREE, onPick: fn() },
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface text-text-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Harness>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No recent picks yet: the chips alone. */
export const ChipsOnly: Story = {
  args: { recents: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('button', { pressed: false })).toHaveLength(4);
    await expect(canvas.queryByText('Recents')).toBeNull();
  },
};

/** Three recent picks, newest first, each with ✕; Clear on the heading's right. */
export const ThreeRecents: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('listbox', { name: 'Recents' });
    await expect(within(list).getAllByRole('option')).toHaveLength(3);
    await userEvent.click(within(list).getByRole('option', { name: /SM North EDSA/ }));
    await expect(args.onPick).toHaveBeenCalled();
  },
};

/** Eight, the most kept. */
export const EightRecents: Story = { args: { recents: EIGHT } };

/** A long name is cut short on its line; ✕ stays in reach, and takes it off the list. */
export const LongName: Story = {
  args: {
    recents: [
      landmarkPick(
        'w9',
        'Polytechnic University of the Philippines Sta. Mesa Main Campus Lagoon Area',
        'University',
      ),
      ...THREE.slice(0, 1),
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: /^Remove from recent: Polytechnic/ }));
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    await expect(canvas.getByRole('status')).toHaveTextContent(/^Removed Polytechnic/);
  },
};

/** Clear takes every recent pick away, and says so. */
export const Cleared: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Clear recent searches' }));
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(canvas.getByRole('status')).toHaveTextContent('Recent searches cleared');
  },
};

/** Malls picked: its places nearest first, each with how far; a second tap lets it go. */
export const ChipPicked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Malls' }));
    await expect(canvas.getByRole('button', { name: 'Malls' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const list = canvas.getByRole('listbox', { name: 'Malls, nearest first' });
    const names = within(list)
      .getAllByRole('option')
      .map((option) => option.textContent);
    await expect(names[0]).toMatch(/^Gateway Mall/);
    await expect(names).toHaveLength(3);
    await expect(canvas.getByRole('link', { name: /OpenStreetMap/ })).toBeVisible();
  },
};

/** Stations: Para's train stations with their lines, and the landmark file's stations together. */
export const StationsPicked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Stations' }));
    const list = canvas.getByRole('listbox', { name: 'Stations, nearest first' });
    await expect(within(list).getAllByRole('option')[0]).toHaveTextContent(/Araneta Center–Cubao/);
  },
};

/** Schools: schools and universities together, nearest first. */
export const SchoolsPicked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Schools' }));
    const list = canvas.getByRole('listbox', { name: 'Schools, nearest first' });
    const options = within(list).getAllByRole('option');
    await expect(options).toHaveLength(2);
    await expect(options[0]).toHaveTextContent(/Cubao Elementary School/);
  },
};

/** Terminals: Para's own terminals, which need no landmark file, so no OpenStreetMap credit. */
export const TerminalsPicked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Terminals' }));
    const list = canvas.getByRole('listbox', { name: 'Terminals, nearest first' });
    await expect(within(list).getAllByRole('option')).toHaveLength(2);
    await expect(canvas.queryByText(/OpenStreetMap/)).toBeNull();
  },
};

/** No mall in the landmark file: the chip picked, no rows, and the count said aloud. */
export const ChipEmpty: Story = {
  args: {
    landmarks: {
      status: 'ready',
      landmarks: {
        landmarks: searchableLandmarks([]),
        attribution: '© OpenStreetMap contributors',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Malls' }));
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(canvas.getByRole('status')).toHaveTextContent('0 malls near, nearest first');
  },
};

/** Malls picked while the landmark file is still coming: the line saying so, nothing said yet. */
export const ChipLoading: Story = {
  args: { landmarks: { status: 'loading' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Malls' }));
    await expect(canvas.getByText('Looking through landmarks…')).toBeVisible();
    await expect(canvas.getByRole('status')).toHaveTextContent('');
  },
};

/** Malls picked when the landmark file failed: the line saying so, with Try again. */
export const ChipFailed: Story = {
  args: { landmarks: { status: 'failed' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Malls' }));
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(canvas.getByRole('status')).not.toHaveTextContent(/0 malls/);
  },
};

/** The keyboard's way: ↓ onto a recent, Delete takes it off, and Clear hands focus back. */
export const ByKeyboard: Story = {
  args: { hasField: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.keyboard('{ArrowDown}');
    const first = canvas.getAllByRole('option')[0];
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(field).toHaveAttribute('aria-activedescendant', first.id);
    await userEvent.keyboard('{Delete}');
    await expect(canvas.getAllByRole('option')).toHaveLength(2);
    await expect(canvas.getByRole('status')).toHaveTextContent(/^Removed Araneta Center–Cubao/);
    canvas.getByRole('button', { name: 'Clear recent searches' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.queryByRole('listbox')).toBeNull();
    await expect(field).toHaveFocus();
  },
};

/** Before the map is made: each chip says why it does nothing yet, and a tap lists nothing. */
export const MapLoading: Story = {
  args: { isMapLoading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const malls = canvas.getByRole('button', { name: 'Malls' });
    await expect(malls).toHaveAttribute('aria-disabled', 'true');
    await expect(malls).toHaveAccessibleDescription('The map is still loading.');
    await userEvent.click(malls);
    await expect(malls).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas.getByRole('listbox', { name: 'Recents' })).toBeVisible();
  },
};

/** A ✕ pressed from the keyboard hands focus to the next ✕, then the one before, then the field. */
export const RemoveByKeyboard: Story = {
  args: { hasField: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const remove = (name: RegExp) => canvas.getByRole('button', { name });
    remove(/^Remove from recent: Araneta/).focus();
    await userEvent.keyboard('{Enter}');
    await expect(remove(/^Remove from recent: SM North EDSA/)).toHaveFocus();
    remove(/^Remove from recent: University/).focus();
    await userEvent.keyboard('{Enter}');
    await expect(remove(/^Remove from recent: SM North EDSA/)).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('textbox', { name: 'Search' })).toHaveFocus();
    await expect(canvas.queryByRole('listbox')).toBeNull();
  },
};
