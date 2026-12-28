import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { NewMenu } from './new-menu';

const meta = {
  title: 'Features/Studio/NewMenu',
  component: NewMenu,
  decorators: [
    (Story) => (
      <div className="@container relative h-140 bg-para-surface-sunken p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    isReady: true,
    isOpen: false,
    onOpenChange: fn(),
    onNewRoute: fn(),
    onNewHotspot: fn(),
  },
} satisfies Meta<typeof NewMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const NEW = { name: 'New route, terminal or hintuan' };

/** Closed: the button alone. Pressing it asks the workshop to open the menu. */
export const Closed: Story = {
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getByRole('button', NEW);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
};

/** With "Start from OSM route" offered (.scratch/osm-route-start): a fourth choice. */
export const WithOsmRoute: Story = {
  args: { isOpen: true, onNewFromOsm: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('menuitem')).toHaveLength(4);
    await userEvent.click(canvas.getByRole('menuitem', { name: /Route from OSM/ }));
    await expect(args.onNewFromOsm).toHaveBeenCalled();
    await expect(args.onNewRoute).not.toHaveBeenCalled();
  },
};

/** With "Start from an old Para route" offered too (.scratch/old-para-routes): a fifth choice. */
export const WithOldParaRoute: Story = {
  args: { isOpen: true, onNewFromOsm: fn(), onNewFromOldPara: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('menuitem')).toHaveLength(5);
    await userEvent.click(canvas.getByRole('menuitem', { name: /Route from old Para/ }));
    await expect(args.onNewFromOldPara).toHaveBeenCalled();
    await expect(args.onNewFromOsm).not.toHaveBeenCalled();
  },
};

/** Signed in, a signboard too, under a rule of its own. */
export const WithSignboard: Story = {
  args: { isOpen: true, onNewSignboard: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('menuitem')).toHaveLength(4);
    await userEvent.click(canvas.getByRole('menuitem', { name: /^Signboard/ }));
    await expect(args.onNewSignboard).toHaveBeenCalledOnce();
    await expect(args.onNewHotspot).not.toHaveBeenCalled();
  },
};

/** Open: a route, a terminal and a hintuan under the button, a rule between them. */
export const Open: Story = {
  args: { isOpen: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', NEW)).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getAllByRole('menuitem')).toHaveLength(3);
    // The first item takes the focus once the menu has opened, a frame after it shows.
    await waitFor(() =>
      expect(canvas.getByRole('menuitem', { name: /^Route Lines/ })).toHaveFocus(),
    );
  },
};

/** Route picked: the menu closes and a route's drawing starts. */
export const PickRoute: Story = {
  args: { isOpen: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('menuitem', { name: /^Route Lines/ }));
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(args.onNewRoute).toHaveBeenCalledOnce();
  },
};

/** Terminal picked: the menu closes and a terminal's outline starts. */
export const PickTerminal: Story = {
  args: { isOpen: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('menuitem', { name: /Terminal/ }));
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(args.onNewHotspot).toHaveBeenCalledWith('terminal');
  },
};

/** Hintuan picked: the menu closes and a hintuan's outline starts. */
export const PickHintuan: Story = {
  args: { isOpen: true },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('menuitem', { name: /Hintuan/ }));
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
    await expect(args.onNewHotspot).toHaveBeenCalledWith('hintuan');
  },
};

/**
 * By keyboard, with the workshop's state: Enter opens, the arrows move, Enter
 * picks; Escape closes and hands focus back to New.
 */
export const Keyboard: Story = {
  render: (args) => <StatefulNewMenu {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', NEW);
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('menuitem', { name: /^Route Lines/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(canvas.getByRole('menuitem', { name: /Hintuan/ })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('menu')).toBeNull();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await expect(args.onNewHotspot).toHaveBeenCalledWith('terminal');
  },
};

/** Before the map has loaded: New rests, since there is nothing to draw on. */
export const NotReady: Story = {
  args: { isReady: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', NEW)).toBeDisabled();
  },
};

/** On a phone, a sheet over the page's foot, with ✕; closed, the focus is back on New. */
export const Phone: Story = {
  render: (args) => <StatefulNewMenu {...args} />,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', NEW);
    await userEvent.click(trigger);
    if (!window.matchMedia('(width >= 40rem)').matches) {
      const sheet = canvas.getByRole('dialog', { name: 'New' });
      await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
      await expect(canvas.queryByRole('menu')).toBeNull();
      await expect(trigger).toHaveFocus();
      await userEvent.click(trigger);
    }
    await motionAtRest(canvasElement);
    await expect(canvas.getByRole('menu')).toBeVisible();
  },
};

/** NewMenu holding its own open state, as the workshop does. */
function StatefulNewMenu(props: ComponentProps<typeof NewMenu>) {
  const [isOpen, setIsOpen] = useState(false);
  return <NewMenu {...props} isOpen={isOpen} onOpenChange={setIsOpen} />;
}
