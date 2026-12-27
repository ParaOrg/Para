import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { BabaanGuide } from './babaan-guide';

/** The fold's key in localStorage (babaan-guide-fold.ts), set or cleared before each story. */
const FOLD_KEY = 'para.studio.babaan-guide.v1';

const keepFold = (isFolded: boolean | null) => () => {
  if (isFolded === null) localStorage.removeItem(FOLD_KEY);
  else localStorage.setItem(FOLD_KEY, JSON.stringify({ isFolded }));
  return () => localStorage.removeItem(FOLD_KEY);
};

const meta = {
  title: 'Features/Studio/BabaanGuide',
  component: BabaanGuide,
  decorators: [
    (Story) => (
      <div className="w-87 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  beforeEach: keepFold(null),
} satisfies Meta<typeof BabaanGuide>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open, as it first shows: the line stays, the last stop's steps, a hintuan along the way. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fold = canvas.getByRole('button', { name: 'Drawing the last stop (babaan)' });
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText(/Drawing it never moves or removes/)).toBeVisible();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await userEvent.click(fold);
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByText(/Drawing it never moves or removes/)).not.toBeVisible();
  },
};

/** Folded in this browser before: the heading alone, and its button opens it again. */
export const Folded: Story = {
  beforeEach: keepFold(true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fold = canvas.getByRole('button', { name: 'Drawing the last stop (babaan)' });
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(fold);
    await expect(canvas.getByText(/Drawing it never moves or removes/)).toBeVisible();
  },
};

/** What the browser kept is not a fold: the guide opens, as if nothing were kept. */
export const KeptFoldUnreadable: Story = {
  beforeEach: () => {
    localStorage.setItem(FOLD_KEY, '{"isFolded":"yes"}');
    return () => localStorage.removeItem(FOLD_KEY);
  },
  play: async ({ canvasElement }) => {
    const fold = within(canvasElement).getByRole('button', {
      name: 'Drawing the last stop (babaan)',
    });
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
  },
};
