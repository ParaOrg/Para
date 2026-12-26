import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { LibrarySheet } from './library-sheet';
import { SAMPLE_DIRECTIONS, SAMPLE_HOTSPOTS, SAMPLE_SIGNBOARDS } from './signboard-story-data';
import { StoryMapBox } from './story-map-box';

const meta = {
  title: 'Features/Studio/SignboardLibraryList',
  component: LibrarySheet,
  decorators: [
    (Story, ctx) => (
      <StoryMapBox isPhone={ctx.parameters.phone === true}>
        <Story />
      </StoryMapBox>
    ),
  ],
  args: {
    signboards: SAMPLE_SIGNBOARDS,
    hotspots: SAMPLE_HOTSPOTS,
    directions: SAMPLE_DIRECTIONS,
    hidden: false,
    onOpen: fn(),
    onAdd: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof LibrarySheet>;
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

/** ✕ empties the search and leaves the caret in it. */
export const NoMatch: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const search = canvas.getByRole('searchbox');
    await userEvent.type(search, 'Naga');
    await expect(canvas.getByRole('status')).toHaveTextContent('No signboard matches “Naga”');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(search).toHaveFocus();
    await expect(canvas.getAllByRole('listitem')).toHaveLength(SAMPLE_SIGNBOARDS.length);
    await userEvent.type(search, 'Naga');
  },
};

export const NoHotspotYet: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: /No hotspot yet/ }));
    await expect(canvas.getAllByRole('listitem')).toHaveLength(1);
  },
};

export const EveryOneHasAHotspot: Story = {
  args: { signboards: SAMPLE_SIGNBOARDS.filter((s) => s.hotspotIds.length > 0) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: /No hotspot yet/ }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Every signboard has a hotspot');
  },
};

export const Empty: Story = { args: { signboards: [] } };
export const Loading: Story = { args: { signboards: null } };
export const CouldNotRead: Story = { args: { signboards: null, onRetry: fn() } };
