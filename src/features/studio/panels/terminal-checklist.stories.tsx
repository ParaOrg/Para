import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { DirectionRow } from '@/features/routes/model/routes';

import { groupBySignboard } from './hotspot-checks';
import { sampleDirection } from './sample-directions';
import { TerminalChecklist } from './terminal-checklist';

/** One route's two ways, under its name. Sample directions only, not read from Supabase. */
function route(from: string, to: string): DirectionRow[] {
  const there = sampleDirection(from, to);
  return [there, { ...there, id: `${there.id}-back`, name: `${to} → ${from}`, reversed: true }];
}

const SOME = groupBySignboard([
  ...route('Tala', 'SM Fairview'),
  ...route('Novaliches', 'SM Fairview'),
]);

const MANY = groupBySignboard(
  [
    'Bagong Silang',
    'Camarin',
    'Deparo',
    'Lagro',
    'Novaliches',
    'Quiapo',
    'Tala',
    'Zabarte',
  ].flatMap((from) => route(from, 'SM Fairview')),
);

/**
 * A terminal's routes on the hotspot panel (HotspotPanel): every direction,
 * under its route's name, pre-ticked with those starting inside the outline.
 */
const meta = {
  title: 'Features/Studio/TerminalChecklist',
  component: TerminalChecklist,
  decorators: [
    (Story) => (
      <div className="w-full max-w-96 bg-para-surface-default p-4 font-sn-pro">
        <Story />
      </div>
    ),
  ],
  args: { groups: SOME, ticked: new Set(['jeepney-Tala-SM Fairview']), onToggle: fn() },
} satisfies Meta<typeof TerminalChecklist>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two routes, the one starting here ticked; a box tapped asks to toggle its direction. */
export const SomeTicked: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const [novaliches, tala] = canvas.getAllByRole('checkbox', { name: 'To SM Fairview' });
    await expect(tala).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'To Tala' })).not.toBeChecked();
    await userEvent.click(novaliches);
    await expect(args.onToggle).toHaveBeenCalledWith('jeepney-Novaliches-SM Fairview');
  },
};

/** No saved routes yet. */
export const Empty: Story = {
  args: { groups: [], ticked: new Set() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No saved routes yet.')).toBeVisible();
  },
};

/** An ikot is saved, which links its terminals by itself: said, as the list leaves it out. */
export const WithAnIkot: Story = {
  args: { hasIkot: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('An ikot links the terminals on it by itself.')).toBeVisible();
  },
};

/** Many routes: the list scrolls inside the panel. */
export const LongList: Story = { args: { groups: MANY, ticked: new Set() } };

/**
 * A long list at a phone's width, in the panel's full-screen sheet: the
 * sheet follows the viewport, not this box.
 */
export const Phone: Story = {
  args: { groups: MANY, ticked: new Set(['jeepney-Tala-SM Fairview']) },
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
