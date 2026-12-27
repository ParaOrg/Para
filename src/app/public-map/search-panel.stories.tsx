import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { SearchStory } from './search-story-harness';

/**
 * The commuter's search on a wide map (Figma 5393:3723): the field tops the docked 384 panel, the
 * first card under it; typing, the results take the first card's place.
 */
const meta = {
  title: 'App/PublicMap/SearchPanel',
  component: SearchStory,
  parameters: { layout: 'fullscreen' },
  args: { over: 'explore', width: 'w-280' },
} satisfies Meta<typeof SearchStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** At rest: the field at the panel's top, 16 in, and the first card starting under its 72. */
export const WithField: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('search-panel');
    const box = panel.getBoundingClientRect();
    const cards = canvas.getByTestId('explore-cards').getBoundingClientRect();
    await expect({ width: box.width, height: box.height }).toEqual({ width: 384, height: 72 });
    await expect(Math.round(cards.top - box.top)).toBe(72);
    await expect(within(panel).getByRole('combobox', { name: 'Search' })).toBeVisible();
    // No Cancel on a wide map: the field never raises a sheet.
    await userEvent.click(within(panel).getByRole('combobox', { name: 'Search' }));
    await expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull();
  },
};

/**
 * Typing: the results fill the panel, over the first card. Escape closes the list and keeps the
 * text; a second Escape empties the field, and the first card is back in sight.
 */
export const WithResults: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('search-panel');
    const field = within(panel).getByRole('combobox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.type(field, 'Lagro');
    const option = await within(panel).findByRole('option', { name: /Lagro Hintuan 1/ });
    await expect(option).toBeVisible();
    await userEvent.keyboard('{ArrowDown}');
    await expect(field).toHaveAttribute('aria-activedescendant', option.id);
    await userEvent.keyboard('{Escape}');
    await expect(field).toHaveValue('Lagro');
    await expect(within(panel).queryByRole('option')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(field).toHaveValue('');
    await waitFor(() => expect(panel.getBoundingClientRect().height).toBe(72));
  },
};

/** Over the routes near, docked under the panel as the route list is. */
export const OverRoutesNear: Story = {
  args: { over: 'near' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('search-panel').getBoundingClientRect();
    const sheet = canvas.getByTestId('near').getBoundingClientRect();
    await expect(Math.round(sheet.top - panel.top)).toBe(72);
  },
};

/** The update card up: the panel stands under it (7rem down), and the cards under the panel. */
export const UnderUpdateCard: Story = {
  args: { isUnderUpdate: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('search-panel');
    const map = panel.closest('[data-dock-host]')?.getBoundingClientRect().top ?? 0;
    const box = panel.getBoundingClientRect();
    const cards = canvas.getByTestId('explore-cards').getBoundingClientRect();
    await expect(Math.round(box.top - map)).toBe(112);
    await expect(Math.round(cards.top - box.top)).toBe(72);
  },
};

/** The offline pill up: the panel stands under it (3.5rem down), and the cards under the panel. */
export const UnderOfflinePill: Story = {
  args: { isUnderOfflinePill: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('search-panel');
    const map = panel.closest('[data-dock-host]')?.getBoundingClientRect().top ?? 0;
    const box = panel.getBoundingClientRect();
    const cards = canvas.getByTestId('explore-cards').getBoundingClientRect();
    await expect(Math.round(box.top - map)).toBe(56);
    await expect(Math.round(cards.top - box.top)).toBe(72);
  },
};
