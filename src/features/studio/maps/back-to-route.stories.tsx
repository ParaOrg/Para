import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BackToRoute } from './back-to-route';

const meta = {
  title: 'Features/Studio/BackToRoute',
  component: BackToRoute,
  parameters: { layout: 'fullscreen' },
  args: { isShown: true, isList: false, isBesideList: false, onBack: fn(), map: null },
  decorators: [
    (Story) => (
      <div className="@container relative h-60 bg-para-surface-sunken">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BackToRoute>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Route: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Back to the route' }));
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

export const List: Story = { args: { isList: true, isBesideList: true } };

/** The map shows what is open: no button. */
export const Hidden: Story = {
  args: { isShown: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};
