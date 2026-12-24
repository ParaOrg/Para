import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LibraryList } from './library-list';
import { SAMPLE_DIRECTIONS, SAMPLE_HOTSPOTS, SAMPLE_SIGNBOARDS } from './signboard-story-data';

const meta = {
  title: 'Features/Studio/SignboardLibraryList',
  component: LibraryList,
  // At the studio's panel's width; `phone` at a handset's.
  decorators: [
    (Story, ctx) => (
      <div
        className={`flex h-150 flex-col bg-bg-surface font-sn-pro ${ctx.parameters.phone ? 'w-[390px]' : 'w-96'}`}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    signboards: SAMPLE_SIGNBOARDS,
    hotspots: SAMPLE_HOTSPOTS,
    directions: SAMPLE_DIRECTIONS,
    onOpen: fn(),
    onAdd: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof LibraryList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Phone: Story = { parameters: { phone: true } };

/** Searched by a hotspot's name, which the signboard's own does not say. */
export const SearchedByHotspot: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('searchbox'), 'quiapo');
    await userEvent.click(canvas.getByRole('button', { name: /Buendia Taft/ }));
    await expect(args.onOpen).toHaveBeenCalledWith('buendia');
  },
};

export const NoMatch: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('searchbox'), 'Naga');
    await expect(canvas.getByRole('status')).toHaveTextContent('No signboard matches “Naga”.');
  },
};

export const NoHotspotYet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: /No hotspot yet/ }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1);
  },
};

export const Empty: Story = { args: { signboards: [] } };
