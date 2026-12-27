import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { DeleteIcon } from './delete-icon';

/** The bin: no colour of its own (currentColor), so the text colour around it decides it. */
const meta = {
  title: 'Shared/UI/DeleteIcon',
  component: DeleteIcon,
  decorators: [
    (Story) => (
      <div className="bg-surface p-4 text-content-primary">
        <span className="grid size-5 *:size-full">
          <Story />
        </span>
      </div>
    ),
  ],
} satisfies Meta<typeof DeleteIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At 20, the size History and the studio's entry points draw it; a button around it says its name. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  },
};
