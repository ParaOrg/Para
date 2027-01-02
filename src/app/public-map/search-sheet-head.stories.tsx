import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { SearchStory } from './search-story-harness';

/**
 * The commuter's search field on a phone (Figma 5388:2720, 5388:2784): at the top of the first
 * card, under the grabber; a tap raises the sheet to full height, with Cancel.
 */
const meta = {
  title: 'App/PublicMap/SearchSheetHead',
  component: SearchStory,
  parameters: { layout: 'fullscreen' },
  args: { over: 'explore', width: 'w-98.25' },
} satisfies Meta<typeof SearchStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** How far the open sheet's top stands from the map's. */
function topOf(sheet: HTMLElement): number {
  const map = sheet.closest('[data-dock-host]')?.getBoundingClientRect().top ?? 0;
  return Math.round(sheet.getBoundingClientRect().top - map);
}

/** At rest over the ways to explore: the field on the sheet's white head, the cards under it. */
export const OverExploreCards: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('combobox', { name: 'Search' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await expect(canvas.getByRole('heading', { name: 'Ways to explore our app' })).toBeVisible();
  },
};

/** Raised over the ways to explore: a tap on the field; Cancel takes it back down, emptied. */
export const OverExploreCardsRaised: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const cards = canvas.getByTestId('explore-cards');
    const field = canvas.getByRole('combobox', { name: 'Search' });
    await userEvent.click(field);
    await expect(cards).toHaveAttribute('data-rest', 'raised');
    await waitFor(() => expect(topOf(cards)).toBe(0));
    await waitFor(() => expect(topOf(field)).toBe(12));
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
  },
};

/** Typing over the ways to explore: today's results stand in the cards' place. */
export const OverExploreCardsTyping: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('combobox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.type(field, 'Lagro');
    await expect(await canvas.findByRole('option', { name: /Lagro Hintuan 1/ })).toBeVisible();
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.queryByRole('heading', { name: 'Ways to explore our app' })).toBeNull();
    // Cancel empties the field, lowers the sheet and brings the cards back.
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(field).toHaveValue('');
    await expect(field).not.toHaveFocus();
    await expect(canvas.getByTestId('explore-cards')).toHaveAttribute('data-rest', 'open');
    await expect(canvas.getByRole('heading', { name: 'Ways to explore our app' })).toBeVisible();
  },
};

/** At rest over the routes near: the same head tops their sheet. */
export const OverNearbySheet: Story = {
  args: { over: 'near' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = canvas.getByTestId('near');
    await expect(within(sheet).getByRole('combobox', { name: 'Search' })).toBeVisible();
    await expect(within(sheet).getAllByTestId('near-item').length).toBeGreaterThan(0);
  },
};

/**
 * Raised over the routes near: the sheet slides up to the map's top, its handle gone; Escape, empty, lowers it,
 * and a tap on the field, focused still, raises it again.
 */
export const OverNearbySheetRaised: Story = {
  args: { over: 'near' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = canvas.getByTestId('near');
    const before = topOf(sheet);
    await userEvent.click(canvas.getByRole('combobox', { name: 'Search' }));
    await waitFor(() => expect(topOf(sheet)).toBe(0));
    await waitFor(() => expect(topOf(canvas.getByRole('combobox', { name: 'Search' }))).toBe(12));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(topOf(sheet)).toBe(before));
    await expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await expect(canvas.getByRole('combobox', { name: 'Search' })).toHaveFocus();
    await userEvent.click(canvas.getByRole('combobox', { name: 'Search' }));
    await waitFor(() => expect(topOf(sheet)).toBe(0));
  },
};

/** Typing over the routes near: the results stand in their place, the routes hidden behind. */
export const OverNearbySheetTyping: Story = {
  args: { over: 'near' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = canvas.getByTestId('near');
    const field = within(sheet).getByRole('combobox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.type(field, 'Lagro');
    await expect(await canvas.findByRole('option', { name: /Lagro Hintuan 1/ })).toBeVisible();
    await expect(within(sheet).getAllByTestId('near-item')[0]).not.toBeVisible();
  },
};

/** Nothing found: said in the results' place (NoMatch). */
export const OverExploreCardsNoMatch: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('combobox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.type(field, 'Zxqvw');
    await expect(
      await within(canvas.getByTestId('explore-cards')).findByText(
        /^No place called “Zxqvw” yet/,
        undefined,
        { timeout: 10000 },
      ),
    ).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
  },
};
