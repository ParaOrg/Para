import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { FromSearch } from './from-search';
import { EIGHT_WAYS } from './go-here-story-data';
import { STORY_PLACE, startSearchOf } from './go-here-story-page';
import type { PlanEnd } from '../model/nearest-para-places';

const { sources, goal } = startSearchOf(EIGHT_WAYS.index);

/** The box holding the start picked, as Go here does. */
function HeldStart({ start: first, onStart, ...rest }: ComponentProps<typeof FromSearch>) {
  const [start, setStart] = useState<PlanEnd | null>(first);
  const handleStart = (next: PlanEnd) => {
    onStart(next);
    setStart(next);
  };
  return <FromSearch {...rest} start={start} onStart={handleStart} />;
}

/**
 * Go here with location off (Figma frame 9b, 5391:3620): From is a search of its own, over the
 * page's sources, its results under the box. Sample places, not the map.
 */
const meta = {
  title: 'Features/Routes/FromSearch',
  component: FromSearch,
  args: {
    sources,
    goal,
    placeName: STORY_PLACE.name,
    isSwapped: false,
    start: null,
    aloudAt: null,
    onSwap: fn(),
    onStart: fn(),
    onClose: fn(),
    children: <p className="px-4 text-sm/5 text-text-secondary">The ways there</p>,
  },
  render: (args) => <HeldStart {...args} />,
  decorators: [
    (Story) => (
      <div className="@container h-130 w-98.25 overflow-y-auto bg-bg-surface pt-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FromSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

const fromOf = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('combobox', { name: 'From' });

/** Empty and focused as it comes, nothing searched for yet. */
export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const from = fromOf(canvasElement);
    await expect(from).toHaveFocus();
    await expect(from).toHaveAttribute('placeholder', 'Search a start');
  },
};

/** Typed: the search's own groups, its routes left out; ↓ and Enter pick one. */
export const Typing: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const from = fromOf(canvasElement);
    await userEvent.type(from, 'araneta');
    await expect(await canvas.findByRole('option', { name: /^Araneta Center/ })).toBeVisible();
    await expect(canvas.getByRole('option', { name: /^Araneta City Farmers/ })).toBeVisible();
    await userEvent.keyboard('{ArrowDown}');
    await expect(from).toHaveAttribute('aria-activedescendant');
    await userEvent.keyboard('{Enter}');
    await expect(args.onStart).toHaveBeenCalledOnce();
    await expect(canvas.getByText('The ways there')).toBeVisible();
  },
};

/** A name nothing has: the search's own words for it, with no route to look for. */
export const NoMatch: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.type(fromOf(canvasElement), 'zzzz');
    await expect(await within(canvasElement).findByText(/zzzz/)).toBeVisible();
  },
};

/** A start picked: its ways, and the field searched again as it is typed in; Escape goes back. */
export const Filled: Story = {
  args: { start: { name: 'Farmers Plaza', at: [121.051, 14.62] } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const from = fromOf(canvasElement);
    await expect(from).toHaveValue('Farmers Plaza');
    await expect(canvas.getByText('The ways there')).toBeVisible();
    await userEvent.click(from);
    await waitFor(() => expect(from).toHaveValue(''));
    await expect(canvas.queryByText('The ways there')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(from).toHaveValue('Farmers Plaza');
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** ⇅ before a start is picked: To is the end searched for. */
export const Swapped: Story = {
  args: { isSwapped: true },
  play: async ({ canvasElement }) => {
    const to = within(canvasElement).getByRole('combobox', { name: 'To' });
    await expect(to).toHaveAttribute('placeholder', 'Search a destination');
  },
};
