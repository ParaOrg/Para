import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { DrawingEndFlag } from './drawing-end-flag';

const NOTE = 'Likely start, from OSM’s first stop. You choose Origin at Done.';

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

/** A drawing by hand, its ends not named yet: the word alone. */
export const StartNotNamed: Story = {
  args: { name: '' },
  play: async ({ canvasElement }) => {
    await expect(signOf(canvasElement)).toBe('Start');
  },
};

/** End not named yet. */
export const EndNotNamed: Story = { args: { kind: 'end', name: '' } };

/**
 * A likely start, from an OSM route: a button a keyboard reaches, its tooltip shown on focus and
 * read as its description.
 */
export const LikelyStart: Story = {
  args: { note: NOTE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const flag = canvas.getByRole('button', { name: /Start.*Cubao/ });
    await expect(flag).toHaveAccessibleDescription(NOTE);
    await userEvent.tab();
    await expect(flag).toHaveFocus();
    const bubble = canvas.getByRole('tooltip');
    await expect(bubble).toHaveTextContent(NOTE);
    await waitFor(() => expect(getComputedStyle(bubble.parentElement ?? bubble).opacity).toBe('1'));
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
