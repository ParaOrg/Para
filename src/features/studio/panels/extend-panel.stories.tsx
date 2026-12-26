import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { LngLat } from '@/shared/utils/geo';

import { ExtendPanel } from './extend-panel';
import { sampleDirection } from './sample-directions';

const ends = {
  from: 'Aurora Boulevard',
  to: 'Tulay ng Kalayaan',
  backwards: false,
  metres: 2600,
  mode: 'Jeepney',
};
const direction = {
  ...sampleDirection('Aurora Boulevard', 'Tulay ng Kalayaan'),
  controlPoints: [],
  segments: [],
};
const draw = { keep: fn(), showPart: fn(), cancel: fn(), focusMap: fn() };
const point: LngLat = [121.05, 14.62];
const spot = { seg: 0, edge: 0, point, metres: 1170 };

const meta = {
  title: 'Features/Studio/ExtendPanel',
  component: ExtendPanel,
  parameters: { studio: true },
  args: { ends, isPhone: false, draw: { ...draw, picking: { direction, spot: null } } },
  decorators: [
    (Story) => (
      <div className="w-96 rounded-2xl bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ExtendPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Nothing picked on the line yet: which line it is. */
export const NoSpotYet: Story = {
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Stop extending' }));
    await expect(args.draw.cancel).toHaveBeenCalled();
  },
};

/** A spot picked: which part to keep, shown on the map as its button is pointed at. */
export const WhichPart: Story = {
  args: { draw: { ...draw, picking: { direction, spot } } },
  play: async ({ canvasElement, args }) => {
    const later = within(canvasElement).getByRole('button', { name: /Keep here to Tulay/ });
    await userEvent.hover(later);
    await expect(args.draw.showPart).toHaveBeenLastCalledWith('end');
    await userEvent.click(later);
    await expect(args.draw.keep).toHaveBeenCalledWith('end');
  },
};

/** The line is stored the other way round: the same words keep the other part. */
export const StoredBackwards: Story = {
  args: { draw: { ...draw, picking: { direction, spot } }, ends: { ...ends, backwards: true } },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByTestId('keep-end'));
    await expect(args.draw.keep).toHaveBeenCalledWith('end');
  },
};
