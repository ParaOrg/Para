import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';

import { RideSign } from './ride-sign';

const meta = {
  title: 'Shared/UI/RideSign',
  component: RideSign,
  // A phone's width, over a quiet ground as the map would be.
  decorators: [
    (Story) => (
      <div className="@container flex w-[393px] justify-center bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
  args: { ride: { state: 'recording', elapsedSeconds: 724 }, onClick: fn() },
} satisfies Meta<typeof RideSign>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma's own widths, 199 and 188, give or take what its text measures differently. */
const expectWidth = async (sign: HTMLElement, width: number) => {
  await document.fonts.ready;
  await expect(Math.abs(sign.getBoundingClientRect().width - width)).toBeLessThanOrEqual(4);
  await expect(sign.getBoundingClientRect().height).toBe(40);
};

/** While a ride records. The clock is drawn; the name says the minutes only. */
export const Recording: Story = {
  play: async ({ args, canvas }) => {
    const sign = canvas.getByRole('button', { name: 'Recording, 12 minutes. Back to Record' });
    await expect(sign).toHaveTextContent('Recording · 12:04');
    await expectWidth(sign, 199);
    await userEvent.click(sign);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

/** While it is paused: light, edged and marked with the pause, so colour is not the only sign. */
export const Paused: Story = {
  args: { ride: { state: 'paused', elapsedSeconds: 724 } },
  play: async ({ canvas }) => {
    const sign = canvas.getByRole('button', { name: 'Paused, 12 minutes. Back to Record' });
    await expect(sign).toHaveTextContent('Paused · 12:04');
    await expectWidth(sign, 188);
  },
};

/** The first seconds. */
export const JustStarted: Story = {
  args: { ride: { state: 'recording', elapsedSeconds: 7 } },
};

/** Past an hour, the clock gains its hours. */
export const LongRide: Story = {
  args: { ride: { state: 'recording', elapsedSeconds: 3723 } },
};

/** The phone's text at twice its size: the clock goes under the word, and the sign still fits. */
export const LargeText: Story = {
  beforeEach: () => {
    document.documentElement.style.fontSize = '200%';
    return () => document.documentElement.style.removeProperty('font-size');
  },
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const sign = canvas.getByRole('button');
    const room = sign.parentElement?.getBoundingClientRect();
    const { left, right } = sign.getBoundingClientRect();
    await expect(left).toBeGreaterThanOrEqual(room?.left ?? Infinity);
    await expect(right).toBeLessThanOrEqual(room?.right ?? 0);
    await expect(sign.scrollWidth).toBeLessThanOrEqual(sign.clientWidth);
  },
};

/** From the keyboard: the browser's own ring, as on Button, until a focus look is drawn. */
export const Focused: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button')).toHaveFocus();
  },
};
