import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { EntryPointsSection } from './entry-points-section';
import { fitsItsWidth } from './sample-directions';
import { sampleEntryPoints, sampleStation, STATION_RING } from '../drawing/entry-points-story-data';

const meta = {
  title: 'Features/Studio/EntryPointsSection',
  component: EntryPointsSection,
  // The sidebar's own width, less its padding; with the `phone` parameter, a phone's sheet.
  decorators: [
    (Story, { parameters }) => (
      <div
        className={
          parameters.phone
            ? 'w-full max-w-96 bg-para-surface-default p-4 font-sn-pro'
            : 'w-87 bg-para-surface-default font-sn-pro'
        }
      >
        <Story />
      </div>
    ),
  ],
  args: { ring: STATION_RING, entryPoints: sampleEntryPoints() },
} satisfies Meta<typeof EntryPointsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

const twoWays = sampleStation('MRT-3', [
  ['Northbound', 48, 0],
  ['Southbound', -44, 0],
]);

/** None yet: what that means for the map, and Add. A mouse's press waits for a tap on the map. */
export const None: Story = {
  args: { entryPoints: sampleEntryPoints({ station: sampleStation('MRT-3', []) }) },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText(/^No entry points yet\./)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add entry point' }));
    await expect(args.entryPoints.startPlacing).toHaveBeenCalledOnce();
    await expect(args.entryPoints.addAtMiddle).not.toHaveBeenCalled();
  },
};

/** Add from the keyboard, which has no spot to tap: one at the station's middle. */
export const AddByKeyboard: Story = {
  args: None.args,
  play: async ({ args, canvas }) => {
    canvas.getByRole('button', { name: 'Add entry point' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.entryPoints.addAtMiddle).toHaveBeenCalledOnce();
    await expect(args.entryPoints.startPlacing).not.toHaveBeenCalled();
  },
};

/** Waiting for the tap: Add is Cancel. */
export const Placing: Story = {
  args: {
    entryPoints: sampleEntryPoints({ station: sampleStation('MRT-3', []), isPlacing: true }),
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText('Tap the map to place it. Esc cancels.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.entryPoints.stopPlacing).toHaveBeenCalledOnce();
  },
};

/** One for each way, the first selected. Only the line's own bounds are offered, and Both ways. */
export const TwoWays: Story = {
  args: { entryPoints: sampleEntryPoints({ station: twoWays, selectedId: '1' }) },
  play: async ({ args, canvas }) => {
    const [north, south] = canvas.getAllByRole('listitem').map((row) => within(row));
    const ways = north.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent);
    await expect(ways).toEqual(['Northbound', 'Southbound', 'Both ways']);
    await expect(north.getByRole('radio', { name: 'Northbound' })).toBeChecked();
    await expect(
      north.getByRole('group', { name: 'Way it serves, 48 m east of the middle' }),
    ).toBeVisible();
    await expect(
      north.getByRole('button', { name: 'Northbound entry point, 48 m east of the middle' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('status')).toHaveTextContent('2 entry points');

    await userEvent.click(south.getByRole('radio', { name: 'Both ways' }));
    await expect(args.entryPoints.setBound).toHaveBeenCalledWith('2', 'Both');
    await userEvent.click(south.getByRole('button', { name: /^Delete Southbound/ }));
    await expect(args.entryPoints.remove).toHaveBeenCalledWith('2');
  },
};

/** Delete on any control of a row deletes that row's; with Ctrl or ⌘ held it is the browser's. */
export const DeleteByKeyboard: Story = {
  args: TwoWays.args,
  play: async ({ args, canvas }) => {
    canvas.getByRole('button', { name: /^Southbound entry point/ }).focus();
    await userEvent.keyboard('{Control>}{Delete}{/Control}');
    await expect(args.entryPoints.remove).not.toHaveBeenCalled();
    await userEvent.keyboard('{Delete}');
    await expect(args.entryPoints.remove).toHaveBeenCalledWith('2');
  },
};

/** LRT-2 runs east and west. */
export const EastAndWest: Story = {
  args: {
    entryPoints: sampleEntryPoints({ station: sampleStation('LRT-2', [['Both', 0, 0]]) }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('At the middle')).toBeVisible();
    await expect(canvas.getByRole('radio', { name: 'Eastbound' })).toBeEnabled();
    await expect(canvas.queryByRole('radio', { name: 'Northbound' })).toBeNull();
  },
};

/** A ferry's always serves both ways: nothing to choose. */
export const Ferry: Story = {
  args: {
    entryPoints: sampleEntryPoints({ station: sampleStation('PRFS', [['Both', 0, 12]]) }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Both ways · 12 m north of the middle')).toBeVisible();
    await expect(canvas.queryByRole('radio')).toBeNull();
  },
};

/** Entrances for one way only: a warning, which blocks nothing. */
export const OneWayMissing: Story = {
  args: {
    entryPoints: sampleEntryPoints({ station: sampleStation('MRT-3', [['Northbound', 48, 0]]) }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^No entry point for Southbound\./)).toBeVisible();
    await expect(canvas.getByRole('status')).toHaveTextContent('1 entry point, 1 warning');
  },
};

/** One far from the box, and two all but on one spot: each warned of in its own row. */
export const Warnings: Story = {
  args: {
    entryPoints: sampleEntryPoints({
      station: sampleStation('MRT-3', [
        ['Southbound', 220, 0],
        ['Northbound', 48, 0],
        ['Northbound', 51, 0],
      ]),
    }),
  },
  play: async ({ canvas }) => {
    const rows = canvas.getAllByRole('listitem');
    await expect(rows[0]).toHaveTextContent('180 m from the station box.');
    await expect(rows[1]).not.toHaveTextContent('Another');
    await expect(rows[2]).toHaveTextContent('Another Northbound entry point is 3 m away.');
    await expect(canvas.getByRole('status')).toHaveTextContent('3 entry points, 2 warnings');
  },
};

/** Two for both ways on one spot, and a third beside them: one too many each. */
export const SameSpotBothWays: Story = {
  args: {
    entryPoints: sampleEntryPoints({
      station: sampleStation('MRT-3', [
        ['Both', 48, 0],
        ['Both', 48, 0],
        ['Both', 48, 3],
      ]),
    }),
  },
  play: async ({ canvas }) => {
    const rows = canvas.getAllByRole('listitem');
    await expect(rows[1]).toHaveTextContent(
      'Another entry point for both ways is at the same spot. Delete one.',
    );
    await expect(rows[2]).toHaveTextContent(
      'Another entry point for both ways is 3 m away. Delete one.',
    );
  },
};

const full = sampleStation(
  'MRT-3',
  Array.from({ length: 40 }, (_, i) => ['Both', 48, i * 10 - 200] as const),
);

/** As many as a station can have: Add is off, and says why. */
export const Full: Story = {
  args: { entryPoints: sampleEntryPoints({ station: full }) },
  play: async ({ canvas }) => {
    const add = canvas.getByRole('button', { name: 'Add entry point' });
    await expect(add).toBeDisabled();
    await expect(add).toHaveAccessibleDescription('A station can have at most 40 entry points.');
  },
};

/** Filled while one waits for its tap, by a redo: Cancel still stops the waiting. */
export const FullWhilePlacing: Story = {
  args: { entryPoints: sampleEntryPoints({ station: full, isPlacing: true }) },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.entryPoints.stopPlacing).toHaveBeenCalledOnce();
  },
};

/** At a phone's width, in its full-screen sheet: the ways wrap, and nothing runs off the side. */
export const Phone: Story = {
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    entryPoints: sampleEntryPoints({
      station: sampleStation('MRT-3', [
        ['Northbound', -280, 280],
        ['Southbound', 48, 0],
        ['Southbound', 51, 0],
      ]),
      selectedId: '1',
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('396 m north-west of the middle')).toBeVisible();
    await expect(canvas.getByText(/m from the station box\. Check/)).toBeVisible();
    await expect(canvas.getByText(/^Another Southbound entry point is 3 m away/)).toBeVisible();
    await expect(fitsItsWidth(canvas.getByTestId('entry-points'))).toBe(true);
  },
};

/** A tap too far from the station places nothing, and Para goes on waiting. */
export const TooFar: Story = {
  args: {
    entryPoints: sampleEntryPoints({
      station: sampleStation('MRT-3', []),
      isPlacing: true,
      refusal: { kind: 'place', metres: 460 },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'That spot is 460 m from the station. Tap within 400 m.',
    );
  },
};

/** One moved too far goes back to where it was. */
export const MovedTooFar: Story = {
  args: {
    entryPoints: sampleEntryPoints({
      station: twoWays,
      selectedId: '1',
      refusal: { kind: 'move', metres: 460 },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('It stays where it was.');
  },
};
