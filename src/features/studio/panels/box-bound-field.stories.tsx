import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BoxBoundField } from './box-bound-field';
import { sampleDirection, SAMPLE_SKIPPED } from './sample-directions';
import { PANEL } from './sheet';
import type { BoundPreview } from '../data/bound-preview';

/** A bound every route by the box goes: nothing to say. */
const ALL_STOP: BoundPreview = { skipped: [], lost: [], unclear: [], isUnused: false };

/** Which way a hintuan's box serves, in the hotspot panel (HotspotPanel), under its names. */
const meta = {
  title: 'Features/Studio/BoxBoundField',
  component: BoxBoundField,
  decorators: [
    (Story) => (
      <div className={PANEL}>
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
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('Skipped, going the other way · 3');
    await expect(status).toHaveTextContent('3 directions will no longer stop at Lagro.');
  },
};

/** Skipped, and every one stops at another box of the place: the list alone, no warning. */
export const TakenByAnotherBox: Story = {
  args: { bound: 'Northbound', preview: { ...ALL_STOP, skipped: SAMPLE_SKIPPED } },
  play: async ({ canvasElement }) => {
    const status = within(canvasElement).getByRole('status');
    await expect(status).toHaveTextContent('Skipped, going the other way · 3');
    await expect(status).not.toHaveTextContent('will no longer stop');
  },
};

/** A bound no saved route goes, on a road that runs across it: a wrong pick, seen before it is saved. */
export const LooksWrong: Story = {
  args: {
    bound: 'Eastbound',
    preview: { ...ALL_STOP, unclear: [sampleDirection('Lagro', 'Philcoa')], isUnused: true },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No saved route goes Eastbound past this box.')).toBeVisible();
    await expect(
      canvas.getByText(
        'Kept: Jeepney · Lagro to Philcoa. The road runs across this bound, so the way is unclear.',
      ),
    ).toBeVisible();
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
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'None' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Southbound' })).toHaveFocus();
    await expect(canvas.getByRole('radio', { name: 'Southbound' })).toBeChecked();
  },
};

/** At a phone's width, in the panel's full-screen sheet: the choices wrap. */
export const Phone: Story = {
  args: Northbound.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
