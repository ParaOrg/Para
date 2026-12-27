import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BoxBoundField } from './box-bound-field';
import { fitsItsWidth, SAMPLE_LONG, SAMPLE_SKIPPED } from './sample-directions';
import type { BoundPreview } from '../data/bound-preview';

/** A bound every route by the box goes: nothing to say. */
const ALL_STOP: BoundPreview = {
  skipped: [],
  lost: [],
  unclear: [],
  ownEnds: [],
  isUnused: false,
};

/** Which way a hintuan's box serves, in the hotspot panel (HotspotPanel), under its names. */
const meta = {
  title: 'Features/Studio/BoxBoundField',
  component: BoxBoundField,
  decorators: [
    (Story) => (
      <div className="w-full max-w-96 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { bound: null, onChange: fn(), preview: null, place: 'Lagro' },
} satisfies Meta<typeof BoxBoundField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** None chosen, as every hintuan starts: any line that passes can stop, and nothing more is said. */
export const None: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Which way it serves' });
    await expect(group).toHaveAccessibleDescription('Lines going the other way skip this box.');
    await expect(
      canvas.getAllByRole('radio').map((choice) => choice.closest('label')?.textContent),
    ).toEqual(['None', 'Northbound', 'Southbound', 'Eastbound', 'Westbound']);
    await expect(canvas.getByRole('radio', { name: 'None' })).toBeChecked();
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole('radio', { name: 'Northbound' }));
    await expect(args.onChange).toHaveBeenCalledWith('Northbound');
  },
};

/** Northbound: who skips the box then, and that no other box of the place takes them. */
export const Northbound: Story = {
  args: {
    bound: 'Northbound',
    preview: { ...ALL_STOP, skipped: SAMPLE_SKIPPED, lost: SAMPLE_SKIPPED },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'Northbound' })).toBeChecked();
    await expect(canvas.getByText('Skipped, going the other way · 3')).toBeVisible();
    await expect(
      canvas.getByText("With this bound, 3 directions don't stop at Lagro."),
    ).toBeVisible();
    // Read out in counts, with no name an editor may be typing.
    await expect(canvas.getByRole('status')).toHaveTextContent(/^3 skipped · 3 with no stop here$/);
  },
};

/** Skipped, and every one stops at another box of the place: the list alone, no warning. */
export const TakenByAnotherBox: Story = {
  args: { bound: 'Northbound', preview: { ...ALL_STOP, skipped: SAMPLE_SKIPPED } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Skipped, going the other way · 3')).toBeVisible();
    await expect(canvas.queryByText(/With this bound/)).toBeNull();
  },
};

/** Two of the three have another box of the place: the warning says which one is left without. */
export const OneLost: Story = {
  args: {
    bound: 'Northbound',
    preview: { ...ALL_STOP, skipped: SAMPLE_SKIPPED, lost: SAMPLE_SKIPPED.slice(0, 1) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("With this bound, 1 direction doesn't stop at Lagro."),
    ).toBeVisible();
    await expect(canvas.getAllByText('Jeep · Lagro to Philcoa')).toHaveLength(2);
  },
};

/** A box not named yet. */
export const Unnamed: Story = {
  args: { ...Northbound.args, place: '' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("With this bound, 3 directions don't stop at this hintuan."),
    ).toBeVisible();
  },
};

/** Every direction by the box goes its way: nothing is drawn, and a screen reader hears that none is skipped. */
export const NothingToSay: Story = {
  args: { bound: 'Northbound', preview: ALL_STOP },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('bound-result')).toBeEmptyDOMElement();
    await expect(canvas.getByRole('status')).toHaveTextContent(/^0 skipped$/);
  },
};

/** The lines near the box are still being read: nothing is said yet, right or wrong. */
export const Reading: Story = {
  args: { bound: 'Northbound', preview: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByTestId('bound-result')).toBeNull();
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement();
  },
};

/** A bound no saved route goes: a wrong pick, seen before it is saved. */
export const Unused: Story = {
  args: { bound: 'Eastbound', preview: { ...ALL_STOP, isUnused: true } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('bound-result')).toHaveTextContent(
      'No saved route goes Eastbound past this box.',
    );
  },
};

/** Several whose way past the box is unclear: one warning, and which they are under it. */
export const SeveralUnclear: Story = {
  args: { bound: 'Eastbound', preview: { ...ALL_STOP, unclear: SAMPLE_SKIPPED } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText('Which way these go past this box is unclear, so they still stop.'),
    ).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await expect(canvas.queryByText(/No saved route goes/)).toBeNull();
  },
};

/** A route's own end is a stop whichever way it goes there, so the hint above does not hold for it. */
export const OwnEnd: Story = {
  args: {
    bound: 'Northbound',
    preview: { ...ALL_STOP, ownEnds: SAMPLE_SKIPPED.slice(0, 1) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText('This one starts or ends here, so it still stops.'),
    ).toBeVisible();
    await expect(canvas.getByRole('listitem')).toHaveTextContent('Jeep · Lagro to Philcoa');
  },
};

/** Names too long for a line wrap in the list and in the warnings. */
export const LongNames: Story = {
  args: {
    bound: 'Northbound',
    preview: { ...ALL_STOP, skipped: SAMPLE_LONG, lost: SAMPLE_LONG, unclear: SAMPLE_LONG },
    place: 'San Jose del Monte City Hall Terminal, Ilalim ng Tulay',
  },
  play: async ({ canvasElement }) => {
    await expect(fitsItsWidth(within(canvasElement).getByTestId('box-bound'))).toBe(true);
  },
};

/** The keyboard alone: Tab reaches the choice, and the arrows move along it. */
export const Keyboard: Story = {
  render: function KeyboardStory(args) {
    const [bound, setBound] = useState(args.bound);
    return <BoxBoundField {...args} bound={bound} onChange={setBound} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const northbound = canvas.getByRole('radio', { name: 'Northbound' }).closest('label');
    const height = northbound?.offsetHeight;
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'None' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    // Chosen, a pill keeps its height, so the rows under it do not move.
    await expect(canvas.getByRole('radio', { name: 'Northbound' })).toBeChecked();
    await expect(northbound?.offsetHeight).toBe(height);
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Southbound' })).toHaveFocus();
    await expect(canvas.getByRole('radio', { name: 'Southbound' })).toBeChecked();
  },
};

/** At a phone's width, in the panel's full-screen sheet: the choices wrap, and nothing runs off the side. */
export const Phone: Story = {
  args: { ...LongNames.args },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    await expect(fitsItsWidth(within(canvasElement).getByTestId('box-bound'))).toBe(true);
  },
};
