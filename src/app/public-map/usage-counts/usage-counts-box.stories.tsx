import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

// eslint-disable-next-line no-restricted-imports -- the feature's index brings the installed app's worker (pwa.ts), whose module Storybook has not
import { WhatsNewRow } from '@/features/published-map/whats-new-row';
import { dataSourceCredits } from '@/features/routes/map/data-source-credits';
import { MapDataSourceSheet } from '@/features/routes/map/map-data-source-sheet';

import { UsageCountsBox } from './usage-counts-box';

const meta = {
  title: 'App/PublicMap/UsageCountsBox',
  component: UsageCountsBox,
  // The sheet's width on a phone, inside its 16 of padding.
  decorators: [
    (Story) => (
      <div className="w-[390px] bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: { choice: 'on', onChoose: fn(), privacyHref: '/privacy' },
} satisfies Meta<typeof UsageCountsBox>;

export default meta;
type Story = StoryObj<typeof meta>;

const theSwitch = (canvas: HTMLElement) =>
  within(canvas).getByRole('switch', { name: 'Share anonymous usage counts' });

/** How it starts. The switch and its words both turn it off; the policy's row does not. */
export const On: Story = {
  play: async ({ args, canvasElement }) => {
    const control = theSwitch(canvasElement);
    await expect(control).toBeChecked();
    await expect(control).toHaveAccessibleDescription(/Never your location/);
    await userEvent.click(control);
    await userEvent.click(within(canvasElement).getByText(/How often Para is used/));
    await expect(args.onChoose).toHaveBeenCalledTimes(2);
    await expect(args.onChoose).toHaveBeenLastCalledWith('off');
    const policy = within(canvasElement).getByRole('link', { name: 'Privacy policy' });
    await expect(policy).toHaveAttribute('href', '/privacy');
  },
};

export const Off: Story = {
  args: { choice: 'off' },
  play: async ({ args, canvasElement }) => {
    await expect(theSwitch(canvasElement)).not.toBeChecked();
    await userEvent.click(theSwitch(canvasElement));
    await expect(args.onChoose).toHaveBeenCalledWith('on');
  },
};

/** Global Privacy Control: off, faded, and neither the switch nor its words turn it. */
export const BrowserAsksNotToTrack: Story = {
  args: { choice: 'refused' },
  play: async ({ args, canvasElement }) => {
    const control = theSwitch(canvasElement);
    await expect(control).toBeDisabled();
    await expect(control).not.toBeChecked();
    const why = within(canvasElement).getByText(/Your browser asks sites not to track you/);
    await userEvent.click(why);
    await expect(args.onChoose).not.toHaveBeenCalled();
  },
};

/** As it is until the privacy policy has a page. */
export const NoPolicyYet: Story = { args: { privacyHref: undefined } };

/** The narrowest phone's sheet, 320 wide: the words wrap beside the switch. */
export const NarrowPhone: Story = {
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};

/** As the map has it: in the Map Data Source sheet, 8 under "What's new in Para", and it turns. */
export const InTheSheet: Story = {
  args: { privacyHref: undefined },
  decorators: [
    (Story) => (
      <div className="relative h-[844px] w-[390px] overflow-hidden bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  render: function Turning(args) {
    const [choice, setChoice] = useState(args.choice);
    return (
      <MapDataSourceSheet
        credits={dataSourceCredits('https://tiles.para.ph')}
        onClose={fn()}
        onClosed={fn()}
      >
        {() => (
          <div className="flex flex-col gap-2">
            <WhatsNewRow updatedOn="11 Dec 2026, 2:08 PM" onOpen={fn()} />
            <UsageCountsBox {...args} choice={choice} onChoose={setChoice} />
          </div>
        )}
      </MapDataSourceSheet>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(theSwitch(canvasElement));
    await expect(theSwitch(canvasElement)).not.toBeChecked();
  },
};
