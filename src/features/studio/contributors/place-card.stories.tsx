import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { STORY_JEEP } from './contributor-story-data';
import { storyOpened } from './contributor-story-detail';
import { PlaceCard } from './place-card';

const { way, placeOf } = storyOpened();
const [start, , , philcoa, hinto, unnamed] = way;

const meta = {
  title: 'Features/Studio/PlaceCard',
  component: PlaceCard,
  // On its pin it stands 300 wide (AnchoredCard).
  decorators: [
    (Story) => (
      <div className="bg-para-surface-pressed p-6">
        <div className="w-75 rounded-2xl bg-para-surface-raised shadow-large">
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    contribution: STORY_JEEP,
    place: philcoa,
    placeOf,
    alongM: 9_300,
    isStarting: false,
    onDrawHintuan: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof PlaceCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A stop flagged on a ride, with what its contributor noted. */
export const FlaggedStop: Story = {
  play: async ({ canvasElement, args }) => {
    const card = within(canvasElement);
    await expect(card.getByRole('group', { name: 'Near Philcoa' })).toBeVisible();
    await expect(card.getByText('Flagged at 8:41 AM · 9.3 km along')).toBeVisible();
    await expect(card.getByText('“Many get off here”')).toBeVisible();
    await userEvent.click(card.getByRole('button', { name: 'Draw a hintuan here' }));
    await expect(args.onDrawHintuan).toHaveBeenCalledWith(args.place);
    await userEvent.click(card.getByRole('button', { name: 'Close' }));
    await expect(args.onClose).toHaveBeenCalled();
  },
};

export const NoNote: Story = {
  args: { place: unnamed, alongM: 12_800 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No note')).toBeVisible();
  },
};

export const LongNote: Story = {
  args: {
    place: {
      ...philcoa,
      note: 'Dito humihinto ang karamihan ng jeep papuntang Fairview tuwing umaga, sa tapat ng botika, at may pila kapag maulan. '.repeat(
        3,
      ),
    },
  },
};

export const Hinto: Story = { args: { place: hinto, alongM: 9_700 } };

/** An end of the recording, on foot: nothing to note, and no hintuan to draw. */
export const Start: Story = {
  args: { place: start, alongM: 0 },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.getByText('Started at 8:04 AM')).toBeVisible();
    await expect(card.queryByRole('button', { name: 'Draw a hintuan here' })).toBeNull();
  },
};

/** A stop flagged while walking marks no hintuan a jeep would stop at. */
export const FlaggedOnFoot: Story = {
  args: { place: { ...philcoa, mode: 'walk' } },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement);
    await expect(card.queryByRole('button', { name: 'Draw a hintuan here' })).toBeNull();
  },
};

/** While the database is asked whether the recording may still be drawn from. */
export const Starting: Story = { args: { isStarting: true } };
