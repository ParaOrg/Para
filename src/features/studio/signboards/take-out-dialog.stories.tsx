import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { TakeOutDialog } from './take-out-dialog';

const meta = {
  title: 'Features/Studio/TakeOutDialog',
  component: TakeOutDialog,
  args: {
    name: 'SM Fairview',
    routes: 3,
    problem: null,
    isSaving: false,
    onTakeOut: fn(),
    onKeep: fn(),
  },
} satisfies Meta<typeof TakeOutDialog>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Escape keeps it. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const dialog = await within(canvasElement).findByRole('dialog', {
      name: /Take “SM Fairview” out/,
    });
    await expect(dialog).toContainElement(
      within(canvasElement).getByRole('button', { name: 'Keep it' }),
    );
    await userEvent.keyboard('{Escape}');
    await expect(args.onTakeOut).not.toHaveBeenCalled();
  },
};
export const NoRouteShowsIt: Story = { args: { routes: 0 } };
export const TakingItOut: Story = { args: { isSaving: true } };
export const NotTakenOut: Story = {
  args: { problem: 'It was not taken out. Check your connection and try again.' },
};
