import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, userEvent, within } from 'storybook/test';

import { createQueryClient } from '@/shared/lib/query-client';

import { SignboardPage } from './signboard-page';
import { routesListing } from './signboard-routes';
import { SAMPLE_DIRECTIONS, SAMPLE_HOTSPOTS, SAMPLE_SIGNBOARDS } from './signboard-story-data';
import { StoryMapBox } from './story-map-box';

const [FAIRVIEW, , LITEX] = SAMPLE_SIGNBOARDS;

const meta = {
  title: 'Features/Studio/SignboardPage',
  component: SignboardPage,
  // Nothing it sends is answered: a story has no database.
  decorators: [
    (Story, ctx) => (
      <QueryClientProvider client={createQueryClient()}>
        <StoryMapBox isPhone={ctx.parameters.phone === true}>
          <Story />
        </StoryMapBox>
      </QueryClientProvider>
    ),
  ],
  args: {
    signboard: FAIRVIEW,
    hotspots: SAMPLE_HOTSPOTS,
    map: null,
    canPickOnMap: true,
    routes: routesListing(FAIRVIEW, SAMPLE_DIRECTIONS),
    way: {
      label: 'Shown to commuters going northbound',
      isOn: true,
      problem: null,
      lockedReason: null,
      onSwitch: fn(),
    },
    onDone: fn(),
  },
} satisfies Meta<typeof SignboardPage>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Phone: Story = { parameters: { phone: true } };
export const NoRouteShowsIt: Story = {
  args: {
    signboard: LITEX,
    routes: [],
    way: { ...meta.args.way, isOn: false },
  },
};

/** Another editor holds the route's draft: the switch is off limits, and says why. */
export const RouteHeldByAnother: Story = {
  args: {
    way: {
      ...meta.args.way,
      lockedReason: 'This route is being changed by Marisol, so its signboards can’t be switched.',
    },
  },
  play: async ({ canvasElement, args }) => {
    const toggle = within(canvasElement).getByRole('switch');
    await expect(toggle).toBeDisabled();
    await expect(toggle).toHaveAccessibleDescription(/being changed by Marisol/);
    await userEvent.click(toggle, { pointerEventsCheck: 0 });
    await expect(args.way?.onSwitch).not.toHaveBeenCalled();
  },
};

/** A hotspot found by typing and added by the keyboard, and one taken off. */
export const HotspotsChanged: Story = {
  args: { signboard: LITEX, routes: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('combobox', { name: /hotspot/i }), 'quia{Enter}');
    await userEvent.click(canvas.getByRole('button', { name: /Litex/ }));
    await expect(canvas.getByRole('button', { name: /Quiapo/ })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Litex/ })).toBeNull();
  },
};

export const NameMissing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.clear(canvas.getByRole('textbox', { name: 'Name' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save signboard' }));
    await expect(canvas.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription(
      'Give the signboard a name.',
    );
  },
};

export const NotSaved: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save signboard' }));
    await expect(await canvas.findByRole('alert')).toBeVisible();
  },
};
