import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, fn } from 'storybook/test';

import { NearbyCircle } from './nearby-circle';

/**
 * With no map the circle cannot measure the ground, so each story gives it the shape a map would
 * write (`--nearby-rx`, `--nearby-ry`, `--nearby-turn`) and a sheet's foot (`--dock-foot`) on a
 * phone-sized frame.
 */
interface PhoneProps {
  rx?: number;
  ry?: number;
  children: ReactNode;
}

function Phone({ rx = 110, ry = 110, children }: PhoneProps) {
  return (
    <div
      className="relative h-[640px] w-[360px] bg-surface-secondary"
      style={{ '--dock-foot': '220px', '--nearby-rx': `${rx}px`, '--nearby-ry': `${ry}px` }}
    >
      {children}
    </div>
  );
}

const meta = {
  title: 'Features/Routes/NearbyCircle',
  component: NearbyCircle,
  render: (args) => (
    <Phone>
      <NearbyCircle {...args} />
    </Phone>
  ),
  args: { map: null, isShown: true, onMoved: fn(), onSettle: fn() },
} satisfies Meta<typeof NearbyCircle>;

export default meta;
type Story = StoryObj<typeof meta>;

const ringOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-testid="nearby-circle"] > div');

/** The map moved, flat: the 400 m ring round the centre of the map above the sheet. */
export const Shown: Story = {
  play: async ({ canvasElement }) => {
    await expect(ringOf(canvasElement)).toBeVisible();
  },
};

/** The map tilted: the ground circle drawn squashed, as wide and not as tall. */
export const Tilted: Story = {
  render: (args) => (
    <Phone ry={60}>
      <NearbyCircle {...args} />
    </Phone>
  ),
};

/** A card is open, or the camera is on the commuter ("Near you"): no circle. */
export const Hidden: Story = {
  args: { isShown: false },
  play: async ({ canvasElement }) => {
    await expect(ringOf(canvasElement)).not.toBeVisible();
  },
};

/** Further out than NEARBY_MIN_ZOOM: the ring hides and the sheet asks to zoom in. */
export const Far: Story = {
  play: async ({ canvasElement }) => {
    const ring = ringOf(canvasElement);
    ring?.setAttribute('data-far', '');
    await expect(ring).not.toBeVisible();
  },
};

/** Closer in than the ring fits: only its centre dot, every edge past the screen's. */
export const Close: Story = {
  render: (args) => (
    <Phone rx={260} ry={260}>
      <NearbyCircle {...args} />
    </Phone>
  ),
  play: async ({ canvasElement }) => {
    ringOf(canvasElement)?.setAttribute('data-big', '');
  },
};
