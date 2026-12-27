import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { NewMenu } from './new-menu';
import { StartHere } from './start-here';

const meta = {
  title: 'Features/Studio/StartHere',
  component: StartHere,
  parameters: { layout: 'fullscreen' },
  args: {
    isReady: true,
    isSignedIn: true,
    draftCount: 4,
    onShowDrafts: fn(),
    onShowSignboards: fn(),
    onSignIn: fn(),
    children: (
      <NewMenu isReady isOpen={false} onOpenChange={fn()} onNewRoute={fn()} onNewHotspot={fn()} />
    ),
  },
  decorators: [
    (Story) => (
      <div className="group/map @container relative h-60 bg-para-surface-sunken">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StartHere>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Drafts · 4' }));
    await expect(args.onShowDrafts).toHaveBeenCalledOnce();
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Signboards' }));
    await expect(args.onShowSignboards).toHaveBeenCalledOnce();
  },
};

/** None, or not read yet: no count. */
export const NoDrafts: Story = { args: { draftCount: 0 } };

/** Drawing needs no account, so New stays; the drafts and the signboards do. */
export const SignedOut: Story = {
  args: { isSignedIn: false, draftCount: null },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Sign in' }));
    await expect(args.onSignIn).toHaveBeenCalledOnce();
  },
};
