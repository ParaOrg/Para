import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { GoHereStepList } from './go-here-step-list';

/** A Go here trip's steps (Figma frame 11, 5392:3705), as goHereSteps words them. */
const meta = {
  title: 'Features/Routes/GoHereStepList',
  component: GoHereStepList,
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface">
        <Story />
      </div>
    ),
  ],
  args: {
    steps: [
      {
        mark: 'start',
        title: 'Walk to Aurora Blvd – Cubao',
        detail: 'About 180 m in a straight line',
        isWalk: true,
      },
      {
        mark: 'hintuan',
        title: 'Ride to España Blvd – UST',
        detail: 'Get off at the hintuan after Lacson Ave',
        isWalk: false,
      },
      {
        mark: 'end',
        title: 'Walk to UST España',
        detail: 'About 90 m in a straight line',
        isWalk: true,
      },
    ],
  },
} satisfies Meta<typeof GoHereStepList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Read out as an ordered list of three. */
export const ThreeSteps: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('list').tagName).toBe('OL');
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
  },
};
