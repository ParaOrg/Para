import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { DrawingEndFlag } from './drawing-end-flag';

const NOTE = 'Likely start, from OSM’s first stop. You choose A on the points list.';

const meta = {
  title: 'Features/Studio/DrawingEndFlag',
  component: DrawingEndFlag,
  decorators: [
    (Story) => (
      // Over the map, as its marker holds it, with room for the pointer below and the tooltip right.
      <div className="flex w-[48rem] bg-surface-quaternary p-6 pb-8 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { kind: 'start', name: 'Cubao' },
} satisfies Meta<typeof DrawingEndFlag>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The word Badge the pill leads with. */
const signOf = (root: HTMLElement) =>
  root.querySelector('[data-part="start"], [data-part="end"]')?.textContent ?? 'none';

/** Start on a known end: green, "Start" before the name, and no taps. */
export const Start: Story = {
  play: async ({ canvasElement }) => {
    await expect(signOf(canvasElement)).toBe('Start');
    await expect(within(canvasElement).queryByRole('button')).toBeNull();
  },
};

/** End: red, "End" before the name. */
export const End: Story = {
  args: { kind: 'end', name: 'Bagumbayan' },
  play: async ({ canvasElement }) => {
    await expect(signOf(canvasElement)).toBe('End');
    await expect(within(canvasElement).getByText('Bagumbayan')).toBeVisible();
  },
};

/** A drawing by hand, its ends not named yet: the word alone, no empty name after it. */
export const StartNotNamed: Story = {
  args: { name: '' },
  play: async ({ canvasElement }) => {
    await expect(signOf(canvasElement)).toBe('Start');
    await expect(canvasElement.querySelector('[data-part="words"]')).toBeNull();
  },
};

/** End not named yet. */
export const EndNotNamed: Story = {
  args: { kind: 'end', name: '' },
  play: async ({ canvasElement }) => {
    await expect(signOf(canvasElement)).toBe('End');
    await expect(canvasElement.querySelector('[data-part="words"]')).toBeNull();
  },
};

/** The note's bubble, beside the flag. */
const noteOf = (root: HTMLElement): HTMLElement => {
  const note = root.querySelector<HTMLElement>('[data-part="note"]');
  if (!note) throw new Error('no note rendered');
  return note;
};

/**
 * A likely start, from an OSM route: a toggletip. Enter shows the note and says it in the live
 * region; Escape closes it.
 */
export const LikelyStart: Story = {
  args: { note: NOTE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const flag = canvas.getByRole('button', { name: 'Start: Cubao, about this end' });
    await expect(canvas.getByRole('status')).toHaveTextContent('');
    await userEvent.tab();
    await expect(flag).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent(NOTE);
    await expect(noteOf(canvasElement)).toHaveTextContent(NOTE);
    await waitFor(() => expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('1'));
    // The Escape is the note's: what listens under it (a card, the drawing's keys) sees it taken.
    let isTaken = false;
    const hear = (event: KeyboardEvent) => {
      isTaken = event.defaultPrevented;
    };
    window.addEventListener('keydown', hear);
    await userEvent.keyboard('{Escape}');
    window.removeEventListener('keydown', hear);
    await expect(isTaken).toBe(true);
    await expect(canvas.getByRole('status')).toHaveTextContent('');
    await waitFor(() => expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('0'));
    // Closed by the keyboard with the pointer elsewhere: the next hover shows it again.
    await userEvent.hover(flag);
    await waitFor(() => expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('1'), {
      timeout: 2000,
    });
    await userEvent.unhover(flag);
  },
};

/** Opened by the keyboard, the note closes when the focus leaves the flag. */
export const LikelyStartBlurred: Story = {
  args: { note: NOTE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent(NOTE);
    await userEvent.tab();
    await expect(canvas.getByRole('status')).toHaveTextContent('');
    await waitFor(() => expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('0'));
  },
};

/** The pointer on the flag shows the note, and it stays while the pointer moves onto it. */
export const LikelyStartHovered: Story = {
  args: { note: NOTE },
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button'));
    // After delay/tooltip (800 ms) and the fade.
    await waitFor(() => expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('1'), {
      timeout: 2000,
    });
    await userEvent.hover(noteOf(canvasElement));
    await expect(getComputedStyle(noteOf(canvasElement)).opacity).toBe('1');
  },
};

/** An unnamed likely start: the button still says which end it is. */
export const LikelyStartNotNamed: Story = {
  args: { name: '', note: NOTE },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Start, about this end' }),
    ).toBeVisible();
  },
};

/** A name longer than the flag: cut short, the word whole. */
export const LongName: Story = {
  args: { kind: 'end', name: 'Bagong Silang Kanan 5 Phase 3 Package 2 Terminal' },
  play: async ({ canvasElement }) => {
    const pill = canvasElement.querySelector<HTMLElement>('[data-part="name"]');
    await expect(pill?.getBoundingClientRect().width).toBeLessThanOrEqual(256);
    await expect(signOf(canvasElement)).toBe('End');
  },
};
