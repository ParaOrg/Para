import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NoMatch } from './no-match';

/** Nothing matched in any group (Figma frame 4a, 5389:3096), in a phone's sheet, 393 across. */
const meta = {
  title: 'Features/Routes/Search/NoMatch',
  component: NoMatch,
  args: { typed: 'xyz', canListNear: true, onChip: fn(), onFocusField: fn() },
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface text-text-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof NoMatch>;

export default meta;
type Story = StoryObj<typeof meta>;

/** What was typed, what to try, and the chips to browse instead. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('No place called “xyz” yet')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Malls' }));
    await expect(args.onChip).toHaveBeenCalledWith('malls');
  },
};

/** From the keyboard, the chip hands its focus to the field as it leaves. */
export const ByKeyboard: Story = {
  play: async ({ args, canvasElement }) => {
    within(canvasElement).getByRole('button', { name: 'Terminals' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onFocusField).toHaveBeenCalled();
    await expect(args.onChip).toHaveBeenCalledWith('terminals');
  },
};

/** A long text with no space in it breaks onto the next line, inside the sheet. */
export const LongText: Story = {
  args: { typed: 'polytechnicuniversityofthephilippinesstamesamaincampus' },
  play: async ({ canvasElement }) => {
    const words = within(canvasElement).getByText(/^No place called/);
    await expect(words.scrollWidth).toBeLessThanOrEqual(words.clientWidth);
  },
};

/** Before the map is made the chips say why they do nothing yet. */
export const MapLoading: Story = { args: { canListNear: false } };
