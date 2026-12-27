import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { IconButton } from '@/design-system/primitives/icon-button';

import { ArrowLeftIcon } from './arrow-left-icon';

/** The back arrow: no colour of its own (currentColor), so the text colour around it decides it. */
const meta = {
  title: 'Shared/UI/ArrowLeftIcon',
  component: ArrowLeftIcon,
  decorators: [
    (Story) => (
      <div className="flex items-center gap-4 bg-surface p-4 text-content-primary">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ArrowLeftIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At 24, the size the onboarding pages and the Studio bar's search draw it. */
export const Default: Story = {
  render: () => (
    <span className="grid size-6 *:size-full">
      <ArrowLeftIcon />
    </span>
  ),
};

/** On a light ink, as on a dark ground. */
export const Inverse: Story = {
  decorators: [
    (Story) => (
      <div className="bg-card-red-surface p-4 text-content-inverse">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <span className="grid size-6 *:size-full">
      <ArrowLeftIcon />
    </span>
  ),
};

/** Where it is used: a back button (the phone's search, the contributor's pages). */
export const InABackButton: Story = {
  render: () => (
    <IconButton
      variant="plain"
      size="small"
      icon={<ArrowLeftIcon />}
      label="Close search"
      tooltip="top"
      onClick={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Close search' });
    await userEvent.click(button);
    await expect(button.querySelector('svg')).toHaveAttribute('aria-hidden');
  },
};
