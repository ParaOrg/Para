import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { SwitchOption } from './studio-map';
import { ViewsMenu } from './views-menu';

/** The map switch folded into one button, as the Studio bar shows it on a phone. */
const meta = {
  title: 'Features/Studio/ViewsMenu',
  component: ViewsMenu,
  // Beside "Studio" in the white bar, the map below; a 390 px phone.
  decorators: [
    (Story) => (
      <div className="h-80 w-97.5 bg-surface-quaternary">
        <div className="relative flex h-13 items-center bg-surface px-4">
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-border-primary" />
          <Story />
        </div>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: { value: 'playground', onChange: fn() },
} satisfies Meta<typeof ViewsMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Closed: the current view, pale purple, and ▾. */
export const Playground: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Studio view, Playground' });
    await expect(button).toHaveAttribute('aria-haspopup', 'menu');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  },
};

/** The OSM routes page open under the bar: the button names it. */
export const OsmRoutes: Story = {
  args: { value: 'osm-routes' },
};

/** The longest name. */
export const Contributors: Story = {
  args: { value: 'contributors' },
};

/** Opened: the four views, the current one checked and pale purple, focus on the first. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Studio view, Playground' }));
    const menu = await canvas.findByRole('menu', { name: 'Studio view' });
    const items = within(menu).getAllByRole('menuitemradio');
    await expect(items.map((item) => item.textContent)).toEqual([
      'Contributors',
      'Playground',
      'Public',
      'OSM routes',
    ]);
    await expect(within(menu).getByRole('menuitemradio', { name: 'Playground' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // Not by colour alone: the current view in semibold, the others regular.
    await expect(items.map((item) => getComputedStyle(item).fontWeight)).toEqual([
      '400',
      '600',
      '400',
      '400',
    ]);
    await waitFor(() => expect(items[0]).toHaveFocus());
  },
};

/** ↑ opens it on the last view; Escape closes it and hands the focus back to the button. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Studio view, Playground' });
    button.focus();
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(canvas.getByRole('menuitemradio', { name: 'OSM routes' })).toHaveFocus(),
    );
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('menu')).toBeNull();
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** A choice closes the menu, focus back on its button, which now names the view chosen. */
export const Choosing: Story = {
  render: function Render(args) {
    const [value, setValue] = useState<SwitchOption>(args.value);
    return <ViewsMenu value={value} onChange={setValue} />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Studio view, Playground' }));
    await userEvent.click(await canvas.findByRole('menuitemradio', { name: 'Public' }));
    await expect(canvas.queryByRole('menu')).toBeNull();
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Studio view, Public' })).toHaveFocus(),
    );
  },
};
