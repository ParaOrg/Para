import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { HintuanLabel } from './hintuan-label';

const meta = {
  title: 'Features/Routes/HintuanLabel',
  component: HintuanLabel,
  decorators: [
    (Story) => (
      // As its marker holds it: a box the dot sizes, the label hanging to its right.
      <div className="w-96 bg-surface-quaternary p-6">
        <div className="relative inline-flex">
          <Story />
        </div>
      </div>
    ),
  ],
  args: { name: 'Label', livery: 'uv-express' },
} satisfies Meta<typeof HintuanLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A part the story renders, by its data-part. */
const partOf = (root: HTMLElement, part: string): HTMLElement => {
  const el = root.querySelector<HTMLElement>(`[data-part="${part}"]`);
  if (!el) throw new Error(`no ${part} rendered`);
  return el;
};

/** The dot: the first thing in the box, as the markers' sheets find it. */
const dotOf = (root: HTMLElement): HTMLElement => {
  const dot = root.querySelector<HTMLElement>('.relative.inline-flex > span:first-child');
  if (!dot) throw new Error('no dot rendered');
  return dot;
};

/** The colour a token class paints, read off a probe wearing it. */
const wornBy = (className: string) => {
  const probe = document.createElement('i');
  probe.className = className;
  document.body.append(probe);
  const colour = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return colour;
};

/** The label's pop (hintuan-label.css) run out: sizes are read through its scale. */
const settled = (root: HTMLElement) =>
  Promise.all(root.getAnimations({ subtree: true }).map((animation) => animation.finished));

/** The label 8 right of the dot (Figma's spacing/2) and centred on it. */
const expectBesideTheDot = async (root: HTMLElement) => {
  const dot = dotOf(root).getBoundingClientRect();
  const label = partOf(root, 'label').getBoundingClientRect();
  await expect(label.left - dot.right).toBe(8);
  await expect(label.top + label.height / 2).toBe(dot.top + dot.height / 2);
};

/** Hintuan (4068:4790): a hintuan along the trip, its dot hollow at rest, its name in the line's colour. */
export const Hintuan: Story = {
  args: { variant: 'hintuan' },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(canvasElement.querySelector('[data-part="end"]')).toBeNull();
    // At rest the ring is thick and the centre white (TimelineDot): the picked one's is filled.
    await expect(getComputedStyle(dotOf(canvasElement)).paddingTop).toBe('6px');
    await expect(getComputedStyle(partOf(canvasElement, 'label')).opacity).toBe('1');
  },
};

/** HintuanEnd (4068:4878): the picked hintuan, its dot filled in End's red, a white End pill before its name on red. */
export const HintuanEnd: Story = {
  args: { variant: 'hintuan-end' },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(partOf(canvasElement, 'name').contains(partOf(canvasElement, 'end'))).toBe(true);
    await expect(getComputedStyle(dotOf(canvasElement)).paddingTop).toBe('2px');
    await expect(getComputedStyle(dotOf(canvasElement)).backgroundColor).toBe(
      wornBy('bg-card-red-surface'),
    );
  },
};

/** CodeSign (4068:4792): a picked train station, the code in one red pill, End and the name in another. */
export const CodeSign: Story = {
  args: { variant: 'hintuan-end', codeSign: 'YL06' },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(partOf(canvasElement, 'code').textContent).toBe('YL06');
  },
};

/**
 * HintuanStart: a ride's picked start, its dot filled, a white Start pill before
 * its name on Head Route's green. Figma draws no HintuanStart: HintuanEnd's shape
 * in RouteLineEndingsLabels' start.
 */
export const HintuanStart: Story = {
  args: { variant: 'hintuan-start' },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(partOf(canvasElement, 'name').contains(partOf(canvasElement, 'start'))).toBe(true);
    await expect(getComputedStyle(dotOf(canvasElement)).paddingTop).toBe('2px');
    await expect(getComputedStyle(dotOf(canvasElement)).backgroundColor).toBe(
      wornBy('bg-map-hotspots-card-hintuan-surface'),
    );
  },
};

/** A picked start station: the code in one green pill, Start and the name in another. */
export const CodeSignStart: Story = {
  args: { variant: 'hintuan-start', codeSign: 'YL07' },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(partOf(canvasElement, 'code').textContent).toBe('YL07');
  },
};

/**
 * Outside the ride: the dot rings in the card's pale, the name the Label's
 * Unselected, the line's colour at 60% (4200:13645).
 */
export const Paled: Story = {
  args: { variant: 'hintuan', isPaled: true },
  play: async ({ canvasElement }) => {
    await expectBesideTheDot(canvasElement);
    await expect(getComputedStyle(partOf(canvasElement, 'label')).opacity).toBe('0.6');
  },
};

/** Further out than the names show: the dot alone. */
export const DotAlone: Story = {
  args: { variant: 'hintuan', name: null },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-part="hintuan-name"]')).toBeNull();
  },
};

/** The picked one's name as a button, saying what the tap does. */
export const NameAsButton: Story = {
  args: { variant: 'hintuan-end', nameButtonLabel: 'End, Label: let it go' },
  play: async ({ canvasElement }) => {
    const name = partOf(canvasElement, 'hintuan-name');
    await expect(name.tagName).toBe('BUTTON');
    await expect(name.getAttribute('aria-label')).toBe('End, Label: let it go');
  },
};

/**
 * A name longer than its marker allows: the label hangs off a 24 px marker
 * at most 256 wide, cut short with an ellipsis, the End sign and code whole.
 */
export const LongName: Story = {
  args: {
    variant: 'hintuan-end',
    codeSign: 'YL06',
    name: 'North Caloocan City Hall Station Northbound Platform',
  },
  play: async ({ canvasElement }) => {
    await settled(canvasElement);
    await expectBesideTheDot(canvasElement);
    await expect(partOf(canvasElement, 'label').getBoundingClientRect().width).toBeLessThanOrEqual(
      256,
    );
    const words = partOf(canvasElement, 'words');
    await expect(words.scrollWidth).toBeGreaterThan(words.clientWidth);
    // The name gives way; End and the code stay whole.
    for (const part of ['end', 'code']) {
      const badge = partOf(canvasElement, part);
      await expect(badge.scrollWidth).toBe(badge.clientWidth);
    }
  },
};

/** A trip in each card colour. */
export const BusEnd: Story = { args: { variant: 'hintuan-end', livery: 'bus' } };
export const Bus: Story = { args: { variant: 'hintuan', livery: 'bus' } };
export const Jeep: Story = { args: { variant: 'hintuan-end', livery: 'jeep' } };
export const Ejeep: Story = { args: { variant: 'hintuan', livery: 'ejeep' } };
export const LightRailWayOne: Story = {
  args: { variant: 'hintuan-end', livery: 'light-rail-way-one' },
};
export const LightRailWayTwo: Story = {
  args: { variant: 'hintuan-end', livery: 'light-rail-way-two' },
};
export const MetroRailWayThree: Story = {
  args: { variant: 'hintuan-end', livery: 'metro-rail-way-three' },
};

/** A picked start on MRT-3: the dot and the label Start's green, whatever the line. */
export const MetroRailWayThreeStart: Story = {
  args: { variant: 'hintuan-start', codeSign: 'YL07', livery: 'metro-rail-way-three' },
};

/** A picked MRT-3 station: the code black on white. */
export const MetroRailWayThreeCodeSign: Story = {
  args: { variant: 'hintuan-end', codeSign: 'YL05', livery: 'metro-rail-way-three' },
};
export const BusStart: Story = { args: { variant: 'hintuan-start', livery: 'bus' } };

/** Along an MRT-3 trip: the dot ringed in its yellow, the name near-black on it. */
export const MetroRailWayThreeHintuan: Story = {
  args: { variant: 'hintuan', livery: 'metro-rail-way-three' },
};

/** Past a picked MRT-3 station: the dot in the line's surface-pale, as the rest of the line. */
export const MetroRailWayThreePaled: Story = {
  args: { variant: 'hintuan', livery: 'metro-rail-way-three', isPaled: true },
};

/**
 * Over Satellite's photo (the map's container marked by photo-ground.ts), an E-Jeep's: the dot
 * ringed in the line's own grey, not the card's lighter one, and dark inside; the name a dark pill
 * with white words, ringed in the line's grey. Off the photo, the drawn designs' look.
 */
export const OnThePhoto: Story = {
  args: { variant: 'hintuan', livery: 'ejeep' },
  play: async ({ canvasElement }) => {
    const dot = dotOf(canvasElement);
    const centre = dot.firstElementChild;
    if (!centre) throw new Error('no centre rendered');
    const pill = partOf(canvasElement, 'name');
    await expect(getComputedStyle(dot).backgroundColor).toBe(wornBy('bg-card-ejeep-surface'));
    await expect(getComputedStyle(centre).backgroundColor).toBe(wornBy('bg-content-inverse'));
    await expect(getComputedStyle(pill).backgroundColor).toBe(
      wornBy('bg-card-ejeep-surface-border'),
    );

    canvasElement.setAttribute('data-photo-ground', '');
    const line = wornBy('bg-card-ejeep-surface-border');
    await expect(getComputedStyle(dot).backgroundColor).toBe(line);
    await expect(getComputedStyle(centre).backgroundColor).toBe(wornBy('bg-surface-inverse'));
    await expect(getComputedStyle(pill).backgroundColor).toBe(wornBy('bg-surface-inverse'));
    // Content/inverse, the white the words take on the dark pill.
    await expect(getComputedStyle(pill).color).toBe(wornBy('bg-content-inverse'));
    await expect(getComputedStyle(pill).boxShadow).toContain(line);
  },
};
