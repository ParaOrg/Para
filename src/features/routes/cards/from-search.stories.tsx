import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { FromSearch } from './from-search';
import { keepRecents, NOT_LOCATED, startSourcesOf } from './from-search-story-data';
import { EIGHT_WAYS } from './go-here-story-data';
import { STORY_PLACE } from './go-here-story-page';
import type { PlanEnd } from '../model/nearest-para-places';

const sources = startSourcesOf(EIGHT_WAYS.index);
/** More hintuans of one name's start than a group lists: "View all" stands under them. */
const MANY = startSourcesOf({
  ...EIGHT_WAYS.index,
  hotspots: Array.from({ length: 12 }, (_, i) => ({
    ...EIGHT_WAYS.index.hotspots[0],
    id: `gate-${i}`,
    name: `Cubao Gate ${i + 1}`,
  })),
});
const nothing = () => undefined;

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
    location: { ...NOT_LOCATED, onTurnOn: fn() },
    there: STORY_PLACE,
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

/**
 * Empty and focused as it comes, nothing searched for yet: their own location is offered, by a
 * press or by ↓ and Enter, the focus kept in the field.
 */
export const Empty: Story = {
  play: async ({ args, canvasElement }) => {
    const from = fromOf(canvasElement);
    await expect(from).toHaveFocus();
    await expect(from).toHaveAttribute('placeholder', 'Search a start');
    const mine = within(canvasElement).getByRole('option', { name: 'Use my location' });
    await userEvent.click(mine);
    await expect(from).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(args.location.onTurnOn).toHaveBeenCalledTimes(2);
  },
};

/** Their location asked for from there: the row says so until it answers. */
export const FindingYou: Story = {
  args: { location: { ...NOT_LOCATED, isFinding: true } },
  play: async ({ canvasElement }) => {
    const finding = within(canvasElement).getByRole('option', { name: 'Finding you…' });
    await expect(finding).toHaveAttribute('aria-disabled', 'true');
  },
};

/** Where they are is the place planned to: no start of theirs to offer. */
export const AtThePlace: Story = {
  args: { location: { ...NOT_LOCATED, at: STORY_PLACE.at } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('listbox')).toBeNull();
    await expect(fromOf(canvasElement)).toHaveAttribute('aria-expanded', 'false');
  },
};

/** Before typing, under their location, Recents: places only, never a route; ↓ and Enter pick one. */
export const Recents: Story = {
  beforeEach: keepRecents,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Use my location');
    const recents = canvas.getByRole('group', { name: 'Recents' });
    await expect(within(recents).getAllByRole('option')).toHaveLength(2);
    await expect(within(recents).queryByText('Cubao – Divisoria')).toBeNull();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await expect(args.onStart).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Araneta City Farmers Plaza' }),
    );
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

/** A group opened alone: its "‹ Results" and first row stand clear of the box over them. */
export const AGroupAlone: Story = {
  args: { sources: MANY },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const from = fromOf(canvasElement);
    await userEvent.type(from, 'cubao');
    await userEvent.click(await canvas.findByRole('button', { name: /^View all/ }));
    const back = await canvas.findByRole('button', { name: /Results/ });
    const box = canvas.getByRole('button', { name: 'Swap start and destination' });
    const foot = () => box.getBoundingClientRect().bottom;
    await waitFor(() => expect(back.getBoundingClientRect().top).toBeGreaterThanOrEqual(foot()));
    // Down past the foot of the list and back up: the row the arrows are on is never under the box.
    from.focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowDown}{ArrowDown}{ArrowDown}');
    const active = canvas.getByRole('option', { selected: true });
    await waitFor(() => expect(active.getBoundingClientRect().top).toBeGreaterThanOrEqual(foot()));
  },
};

/** The landmarks still on their way: grey rows under what is in already. */
export const StillLooking: Story = {
  args: {
    sources: {
      ...sources,
      landmarks: { state: { status: 'loading' }, ask: nothing, retry: nothing },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(fromOf(canvasElement), 'araneta');
    await expect(await canvas.findByRole('option', { name: /^Araneta Center/ })).toBeVisible();
    await expect(canvas.getByRole('listbox')).toHaveAttribute('aria-busy', 'true');
  },
};

/** The landmarks failed: said, with "Try again". */
export const LandmarksFailed: Story = {
  args: {
    sources: {
      ...sources,
      landmarks: { state: { status: 'failed' }, ask: nothing, retry: fn() },
    },
  },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(fromOf(canvasElement), 'araneta');
    await userEvent.click(await within(canvasElement).findByRole('button', { name: 'Try again' }));
    await expect(args.sources.landmarks.retry).toHaveBeenCalledOnce();
  },
};

/** A name nothing has: the search's own words for it, with no route to look for. */
export const NoMatch: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.type(fromOf(canvasElement), 'zzzz');
    await expect(await within(canvasElement).findByText(/zzzz/)).toBeVisible();
  },
};

/** A start picked: its ways, which a press on its name keeps; typed over, the search; Escape goes back. */
export const Filled: Story = {
  args: { start: { name: 'Farmers Plaza', at: [121.051, 14.62] } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const from = fromOf(canvasElement);
    await expect(from).toHaveValue('Farmers Plaza');
    await expect(canvas.getByText('The ways there')).toBeVisible();
    await userEvent.click(from);
    await expect(canvas.getByText('The ways there')).toBeVisible();
    await userEvent.keyboard('cubao');
    await waitFor(() => expect(from).toHaveValue('cubao'));
    await expect(canvas.queryByText('The ways there')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(from).toHaveValue('Farmers Plaza');
    await userEvent.keyboard('{Escape}');
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

/** ⇅ before a start is picked: To is the end searched for, and takes the focus with it. */
export const Swapped: Story = {
  render: function Swapping(args) {
    const [isSwapped, setIsSwapped] = useState(false);
    return <HeldStart {...args} isSwapped={isSwapped} onSwap={() => setIsSwapped((is) => !is)} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // A press that leaves the focus in the field, as a finger's does in Safari.
    canvas.getByRole('button', { name: 'Swap start and destination' }).click();
    const to = await canvas.findByRole('combobox', { name: 'To' });
    await expect(to).toHaveAttribute('placeholder', 'Search a destination');
    await waitFor(() => expect(to).toHaveFocus());
  },
};
