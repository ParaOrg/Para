import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { dataSourceCredits } from '@/features/routes/map/data-source-credits';
import { MapDataSourceSheet } from '@/features/routes/map/map-data-source-sheet';

import { WhatsNewRow } from './whats-new-row';

const meta = {
  title: 'Features/PublishedMap/WhatsNewRow',
  component: WhatsNewRow,
  // The sheet's width on a phone, inside its 16 of padding.
  decorators: [
    (Story) => (
      <div className="w-[393px] bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { updatedOn: '11 Dec 2026, 2:08 PM', onOpen: fn() },
} satisfies Meta<typeof WhatsNewRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The row alone: a link to the page's address, and a tap opens it in place. */
export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: /What’s new in Para/ });
    await expect(link).toHaveAttribute('href', '/?whats-new');
    await expect(link).toHaveTextContent('Updated 11 Dec 2026, 2:08 PM');
    await userEvent.click(link);
    await expect(args.onOpen).toHaveBeenCalledOnce();
  },
};

/** The narrowest phone's sheet, 320 wide: the words wrap beside the icon and the chevron. */
export const NarrowPhone: Story = {
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};

/**
 * Way in 1 (Figma 5097:3163): first in the map's ⓘ sheet, above the credits. Its tap closes the
 * sheet as it opens the page.
 */
export const InTheSheet: Story = {
  decorators: [
    (Story) => (
      <div className="relative h-[852px] w-[393px] overflow-hidden bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <MapDataSourceSheet
      credits={dataSourceCredits('https://tiles.para-commute.org')}
      onClose={fn()}
      onClosed={fn()}
    >
      {(close) => (
        <WhatsNewRow
          {...args}
          onOpen={() => {
            close();
            args.onOpen();
          }}
        />
      )}
    </MapDataSourceSheet>
  ),
  play: async ({ args, canvasElement }) => {
    const sheet = within(canvasElement).getByRole('dialog', { name: 'Map Data Source' });
    const [first] = within(sheet).getAllByRole('link');
    await expect(first).toHaveTextContent('What’s new in Para');
    await userEvent.click(first);
    await expect(args.onOpen).toHaveBeenCalledOnce();
  },
};
