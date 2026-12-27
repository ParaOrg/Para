import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ContinueWithGoogle } from './continue-with-google';

const meta = {
  title: 'Features/Contribute/ContinueWithGoogle',
  component: ContinueWithGoogle,
  args: { isOpening: false, isDisabled: false, onClick: fn() },
  decorators: [
    (Story) => (
      <div className="flex w-[350px] flex-col bg-surface p-5">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ContinueWithGoogle>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At rest: one tap leaves for Google. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Continue with Google' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

/** On the way to Google: the button says so and takes no second tap. */
export const Opening: Story = {
  args: { isOpening: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Opening Google…' })).toBeDisabled();
  },
};

/** Another request of the page is out: the button waits for it. */
export const Disabled: Story = { args: { isDisabled: true } };
