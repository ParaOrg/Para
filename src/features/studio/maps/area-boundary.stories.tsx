import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { Area } from '@/features/routes/published/area-file-schema';

import { AreaBoundary } from './area-boundary';

const MARIKINA: Area = {
  id: 'r146949',
  name: 'Marikina',
  kind: 'city',
  bbox: [121.07437, 14.61773, 121.13503, 14.67579],
  label: [121.10558, 14.64096],
};

const meta = {
  title: 'Features/Studio/AreaBoundary',
  component: AreaBoundary,
  args: {
    map: null,
    boundary: { area: MARIKINA, outline: 'loading' },
    announcement: 'Showing Marikina’s boundary.',
    onHide: fn(),
    onRetry: fn(),
  },
  // Under the studio search's field, as it sits there.
  decorators: [
    (Story) => (
      <div role="search" className="flex w-80 flex-col gap-2 rounded-xl bg-surface p-3">
        <input
          role="combobox"
          aria-label="Search places"
          aria-expanded={false}
          aria-controls="area-boundary-story-results"
        />
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AreaBoundary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A city picked, its outline on its way: "Hide boundary" shows at once. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Showing Marikina’s boundary.');
    await userEvent.click(canvas.getByRole('button', { name: 'Hide boundary' }));
    await expect(args.onHide).toHaveBeenCalled();
    await expect(canvas.getByRole('combobox')).toHaveFocus();
  },
};

/** The outline would not load: it says so, with a way to try again, and the button still hides it. */
export const OutlineFailed: Story = {
  args: {
    boundary: { area: MARIKINA, outline: 'failed' },
    announcement: 'Marikina’s boundary didn’t load.',
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // The live region says it too, for a screen reader: the visible line is the one not a status.
    await expect(
      canvas.getByText('Marikina’s boundary didn’t load.', { selector: 'p:not([role])' }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Hide boundary' })).toBeVisible();
  },
};

/** Nothing outlined, after "Hide boundary": no button, and the live region says it went. */
export const Hidden: Story = {
  args: { boundary: null, announcement: 'Boundary hidden.' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('button')).toBeNull();
    await expect(canvas.getByRole('status')).toHaveTextContent('Boundary hidden.');
  },
};

/** A long name: the line under the field wraps rather than running out of the search. */
export const LongName: Story = {
  args: {
    boundary: {
      area: { ...MARIKINA, name: 'General Mariano Alvarez' },
      outline: 'failed',
    },
  },
};
