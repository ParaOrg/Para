import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';

import { KeptSaveSheet } from './kept-save-sheet';

const meta = {
  title: 'Features/Studio/KeptSaveSheet',
  component: KeptSaveSheet,
  parameters: { layout: 'fullscreen' },
  args: { isOpen: true, children: <input aria-label="Via" className="border" /> },
  decorators: [
    (Story) => (
      <div className="relative h-176 bg-neutral-200">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof KeptSaveSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The form over the map; put away for a look at the map, it comes back with what was typed. */
export const PutAwayAndBack: Story = {
  render: function PutAway(args) {
    const [isOpen, setIsOpen] = useState(args.isOpen);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(!isOpen)}>
          Map or form
        </button>
        <KeptSaveSheet {...args} isOpen={isOpen} />
      </>
    );
  },
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Map or form' });
    await userEvent.type(canvas.getByLabelText('Via'), 'Aurora');
    await userEvent.click(toggle);
    await waitFor(() => expect(canvas.queryByRole('textbox', { name: 'Via' })).toBeNull());
    await userEvent.click(toggle);
    await waitFor(() => expect(canvas.getByLabelText('Via')).toBeVisible());
    await expect(canvas.getByLabelText('Via')).toHaveValue('Aurora');
  },
};

/** Before the first Done there is no form at all. */
export const NotYetOpened: Story = {
  args: { isOpen: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByLabelText('Via')).toBeNull();
  },
};
