import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { SheetBar } from './sheet-bar';
import { SheetBody } from './sheet-body';
import { SheetGrip } from './sheet-grip';
import type { SheetRest } from './sheet-rests';
import { SmallSheetContext } from './small-sheet';

interface PhoneSheetProps {
  /** The height it stands at when the story opens. */
  opensAt: SheetRest;
  title: string;
  detail: string;
}

/** A phone's sheet with a form in it, as the studio's frames put one together. */
function PhoneSheet({ opensAt, title, detail }: PhoneSheetProps) {
  const [rest, setRest] = useState(opensAt);
  const [had, setHad] = useState<Exclude<SheetRest, 'small'>>(opensAt === 'full' ? 'full' : 'half');
  const isSmall = rest === 'small';
  const height = isSmall ? 'h-19' : had === 'full' ? 'h-96' : 'h-60';
  const handleRest = (next: SheetRest) => {
    setRest(next);
    if (next !== 'small') setHad(next);
  };
  return (
    <div className="relative h-112 max-w-97.5 bg-neutral-200">
      <div data-fold-host className={`absolute inset-x-0 bottom-0 ${height}`}>
        <div
          className={`relative flex h-full flex-col rounded-t-3xl bg-para-surface-raised text-para-text-primary shadow-large ${isSmall ? 'overflow-clip' : ''}`}
        >
          <SmallSheetContext value={{ isSmall, had, rest, onRest: handleRest }}>
            <SheetBar title={title} detail={detail} hasFull />
            <SheetBody>
              <SheetGrip />
              <label className="flex flex-col gap-1.5 px-4 text-sm/5 font-semibold">
                Ground name
                <input className="rounded-lg border border-para-border-strong px-3 py-2" />
              </label>
            </SheetBody>
          </SmallSheetContext>
        </div>
      </div>
    </div>
  );
}

const meta = {
  title: 'Features/Studio/SheetGrip',
  component: PhoneSheet,
  args: { opensAt: 'half', title: '4 points', detail: 'Aurora Boulevard to Tulay ng Kalayaan' },
} satisfies Meta<typeof PhoneSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Low, the map in sight over it: a press gives the form more of the screen. */
export const Low: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show more of the form' }));
    await expect(canvas.getByRole('button', { name: 'Show more of the map' })).toBeVisible();
  },
};

/** Tall: a press gives the map back, by the keyboard too. */
export const Tall: Story = {
  args: { opensAt: 'full' },
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Show more of the map' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: 'Show more of the form' })).toBeVisible();
  },
};

/** Pulled all the way down: what it is, a line of what it holds, and the arrow that opens it. */
export const Small: Story = { args: { opensAt: 'small' } };

/** Opened from its bar by the keyboard, it stands where it was and keeps the focus. */
export const SmallThenOpened: Story = {
  args: { opensAt: 'small' },
  play: async ({ canvas }) => {
    canvas.getByRole('button', { name: 'Open 4 points' }).focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: 'Show more of the form' })).toHaveFocus();
    await expect(canvas.getByLabelText('Ground name')).toBeVisible();
  },
};

/** A name and a line longer than the bar are cut, and its arrow keeps its room. */
export const SmallLongWords: Story = {
  args: {
    opensAt: 'small',
    title: 'Marilag Street corner Kalayaan Avenue, the terminal behind the market',
    detail: 'Being drawn from the corner of Aurora Boulevard all the way to Tulay ng Kalayaan',
  },
};
