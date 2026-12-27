import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { BottomToolbar } from './bottom-toolbar';
import type { ScreenTab } from './toolbar-tabs';

const meta = {
  title: 'Features/Contribute/BottomToolbar',
  component: BottomToolbar,
  args: { onOpenRecord: fn(), onOpenAccount: fn() },
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface-quaternary p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BottomToolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Record, the screen showing: Map, a link to the public map, then Record and Account. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Map' })).toHaveAttribute('href', '/');
    await expect(canvas.getByText('Record', { selector: '[aria-current="page"]' })).toBeVisible();
  },
};

/** On Account: Account marked, Record the way back to Start. */
export const OnAccount: Story = { args: { current: 'account', onOpenAccount: undefined } };

/** On History, inside Account: Account stays marked, a button that goes back to Account. */
export const OnHistory: Story = {
  args: { current: 'history' },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Account' }));
    await expect(args.onOpenAccount).toHaveBeenCalledOnce();
  },
};

/** A build with no accounts: History stands in Account's place. */
export const WithoutAccounts: Story = {
  args: { onOpenHistory: fn(), onOpenAccount: undefined },
};

/** The pill's own test bench: a toolbar that switches tab when one is pressed, as the page does. */
function SwitchingToolbar() {
  const [current, setCurrent] = useState<ScreenTab>('record');
  // Each screen draws its own toolbar: a key per tab mounts a new one, as switching screens does.
  return (
    <BottomToolbar
      key={current}
      current={current}
      onOpenRecord={() => setCurrent('record')}
      onOpenAccount={current === 'account' ? undefined : () => setCurrent('account')}
    />
  );
}

/**
 * Pressing a tab slides the pill to it, 250 ms, its words and icon darkening as the last tab's
 * grey; with less motion asked for it just moves.
 */
export const Switching: Story = {
  render: () => <SwitchingToolbar />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Account' }));
    const pill = canvasElement.querySelector<HTMLElement>('.tab-toolbar > span[aria-hidden]');
    const marked = canvas.getByText('Account', { selector: '[aria-current="page"]' });
    await expect(marked).toBeInTheDocument();
    // Wherever the slide is, it ends under the tab now showing.
    await Promise.all(pill?.getAnimations().map((animation) => animation.finished) ?? []);
    await expect(pill?.style.transform).toBe(`translateX(${marked.offsetLeft}px)`);
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(
      canvas.getByText('Record', { selector: '[aria-current="page"]' }),
    ).toBeInTheDocument();
  },
};
