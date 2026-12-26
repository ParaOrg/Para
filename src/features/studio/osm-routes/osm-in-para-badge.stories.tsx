import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { OsmInParaBadge } from './osm-in-para-badge';

const meta = {
  title: 'Features/Studio/OsmInParaBadge',
  component: OsmInParaBadge,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof OsmInParaBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Drawn in Para: green, with the check. */
export const Yes: Story = {
  args: { inPara: 'yes' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('In Para')).toBeVisible();
  },
};

/** Not drawn yet: grey, with a short line. */
export const No: Story = {
  args: { inPara: 'no' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Not in Para')).toBeVisible();
  },
};

/** Both, side by side, as the Figma component set shows them. */
export const Both: Story = {
  args: { inPara: 'yes' },
  render: () => (
    <div className="flex gap-4">
      <OsmInParaBadge inPara="yes" />
      <OsmInParaBadge inPara="no" />
    </div>
  ),
};
