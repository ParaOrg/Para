import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { MiddleGhost } from '@/features/routes/map/middle-ghost';

import { LocatorEyes } from './locator-eyes';
import { LocatorIndicatorOverlay } from './locator-indicator-overlay';

const meta = {
  title: 'Features/Locator/LocatorEyes',
  component: LocatorEyes,
  decorators: [
    (Story) => (
      <div className="grid min-h-80 min-w-80 place-items-center overflow-clip bg-neutral-200">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LocatorEyes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Whether the eyes are drawn as an X each. */
const isCrossEyed = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll('.locator-eye')].every(
    (eye) => getComputedStyle(eye, '::before').content !== 'none',
  );

/** Whether the dot's body, drawn purple, is the disabled grey (content-disabled) instead. */
const isGrey = (canvasElement: HTMLElement) => {
  const body = canvasElement.querySelector('.locator-dot .bg-brand-surface');
  const probe = document.createElement('span');
  probe.style.color = 'var(--color-content-disabled)';
  canvasElement.append(probe);
  const grey = getComputedStyle(probe).color;
  probe.remove();
  return !!body && getComputedStyle(body).backgroundColor === grey;
};

/** On the commuter's dot while the routes near are theirs: alive, as drawn. */
export const Alive: Story = {
  render: () => (
    <div data-in-use="true">
      <LocatorIndicatorOverlay haloPx={160} beamDeg={0} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(isCrossEyed(canvasElement)).toBe(false);
    await expect(isGrey(canvasElement)).toBe(false);
  },
};

/**
 * On the commuter's dot while the routes near follow the map's middle (`data-in-use="false"` on
 * the marker): dead, grey (content-disabled) and still, an X for each eye, not faded. A
 * placeholder look.
 */
export const Dead: Story = {
  render: () => (
    <div data-in-use="false">
      <LocatorIndicatorOverlay haloPx={160} beamDeg={0} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(isCrossEyed(canvasElement)).toBe(true);
    await expect(isGrey(canvasElement)).toBe(true);
    const eyes = canvasElement.querySelector('.locator-eyes');
    await expect(eyes && getComputedStyle(eyes).animationName).toBe('none');
  },
};

/**
 * On the middle in sight's ghost, as the public map shows it while the map moves: the commuter's
 * dot's eyes, looking about and blinking as his do. Still under reduced motion.
 */
export const OnTheGhost: Story = {
  render: () => (
    <div className="relative size-7">
      <MiddleGhost eyes={<LocatorEyes />} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('.locator-eye')).toHaveLength(2);
  },
};
