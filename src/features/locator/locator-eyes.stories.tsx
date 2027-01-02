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

const GREY = 'var(--color-content-disabled)';

/** What `css` computes to as a colour, to compare with what a part is drawn in. */
const colourOf = (canvasElement: HTMLElement, css: string) => {
  const probe = document.createElement('span');
  probe.style.color = css;
  canvasElement.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};

/**
 * Whether each part is drawn in the disabled grey (content-disabled): the dot's body, drawn
 * purple, and its accuracy circle's edge and its beam, drawn blue.
 */
const greyParts = (canvasElement: HTMLElement) => {
  const look = (selector: string) => {
    const part = canvasElement.querySelector(selector);
    return part ? getComputedStyle(part) : null;
  };
  const grey = colourOf(canvasElement, GREY);
  return {
    body: look('.locator-dot .bg-brand-surface')?.backgroundColor === grey,
    circle:
      look('[data-part="circle"]')?.borderTopColor ===
      colourOf(canvasElement, `color-mix(in oklab, ${GREY} 75%, transparent)`),
    beam: look('[data-part="beam"]')?.color === grey,
  };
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
    await expect(greyParts(canvasElement)).toEqual({ body: false, circle: false, beam: false });
  },
};

/**
 * On the commuter's dot while the routes near follow the map's middle (`data-in-use="false"` on
 * the marker): dead, grey (content-disabled) with its accuracy circle and beam, still, an X for
 * each eye, not faded. A placeholder look.
 */
export const Dead: Story = {
  render: () => (
    <div data-in-use="false">
      <LocatorIndicatorOverlay haloPx={160} beamDeg={0} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(isCrossEyed(canvasElement)).toBe(true);
    await expect(greyParts(canvasElement)).toEqual({ body: true, circle: true, beam: true });
    const eyes = canvasElement.querySelector('.locator-eyes');
    await expect(eyes && getComputedStyle(eyes).animationName).toBe('none');
  },
};

/** Dead on the Dark design: the same grey, its beam no stronger and not the design's purple. */
export const DeadOnDark: Story = {
  render: () => (
    <div data-map-design="fiord" className="bg-neutral-800 p-24">
      <div data-in-use="false">
        <LocatorIndicatorOverlay haloPx={160} beamDeg={0} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(greyParts(canvasElement)).toEqual({ body: true, circle: true, beam: true });
  },
};

/**
 * On the middle in sight's ghost, as the public map shows it once the map is moved: the commuter's
 * dot's eyes, looking about and blinking as his do. Still under reduced motion.
 */
export const OnTheGhost: Story = {
  render: () => (
    <div className="relative size-6">
      <MiddleGhost eyes={<LocatorEyes />} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const eyes = canvasElement.querySelector<HTMLElement>('.locator-eyes');
    await expect(canvasElement.querySelectorAll('.locator-eye')).toHaveLength(2);
    // Held still to be measured: the eyes, drawn for a ghost 28 across, brought down with its shape.
    const ghost = canvasElement.querySelector('[data-testid="middle-in-sight-ghost"]');
    eyes?.style.setProperty('animation', 'none');
    const [drawn, shape] = [eyes?.getBoundingClientRect(), ghost?.getBoundingClientRect()];
    eyes?.style.removeProperty('animation');
    await expect(shape?.width).toBe(24);
    await expect(drawn?.width).toBeCloseTo((24 * 24) / 28, 1);
  },
};
