import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SearchStory } from './search-story-harness';

/**
 * The search's states on the page (Figma frames 4a and 5, 5385:2707): "Location is off" under the
 * field before anything is typed, and nothing matched. Loading and failed are CommuterResults'.
 */
const meta = {
  title: 'App/PublicMap/SearchStates',
  component: SearchStory,
  parameters: { layout: 'fullscreen' },
  args: { over: 'explore', width: 'w-98.25', isLocationOff: true, onTurnOn: fn() },
} satisfies Meta<typeof SearchStory>;

export default meta;
type Story = StoryObj<typeof meta>;

const PILL = 'Location is off. Search still works.';

const focusField = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const field = canvas.getByRole('combobox', { name: 'Search' });
  await userEvent.click(field);
  return { canvas, field };
};

/** The search's own live region: a search for an area has another. */
const heard = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole('status')
    .map((region) => region.textContent)
    .join('');

/** Location off, nothing typed: the pill over the chips; Turn on asks, and it is said aloud once. */
export const LocationOff: Story = {
  play: async ({ args, canvasElement }) => {
    const { canvas, field } = await focusField(canvasElement);
    const turnOn = await canvas.findByRole('button', { name: 'Turn on location' });
    await expect(heard(canvasElement)).toContain(PILL);
    await expect(canvas.getByRole('button', { name: 'Malls' })).toBeVisible();
    await userEvent.click(turnOn);
    await expect(args.onTurnOn).toHaveBeenCalledOnce();
    await expect(field).toHaveFocus();
  },
};

/** Typing, no pill; and none again this visit once the field is emptied. */
export const LocationOffTyping: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, field } = await focusField(canvasElement);
    await canvas.findByRole('button', { name: 'Turn on location' });
    await userEvent.type(field, 'Lagro');
    await expect(await canvas.findByRole('option', { name: /Lagro Hintuan 1/ })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Turn on location' })).toBeNull();
    await userEvent.clear(field);
    await expect(canvas.getByRole('button', { name: 'Malls' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Turn on location' })).toBeNull();
    await userEvent.type(field, 'Lagro');
  },
};

/** The wide map's panel: the pill under the field, as on a phone. */
export const LocationOffWide: Story = {
  args: { width: 'w-280' },
  play: async ({ canvasElement }) => {
    const { canvas } = await focusField(canvasElement);
    await expect(await canvas.findByRole('button', { name: 'Turn on location' })).toBeVisible();
  },
};

/** Nothing matched, once every file has answered: said on the page and aloud, the chips under it. */
export const NothingMatched: Story = {
  args: { isLocationOff: false },
  play: async ({ canvasElement }) => {
    const { canvas, field } = await focusField(canvasElement);
    await userEvent.type(field, 'qqxyz');
    await waitFor(() => expect(canvas.getByText('No place called “qqxyz” yet')).toBeVisible(), {
      timeout: 10000,
    });
    await expect(heard(canvasElement)).toContain('No place called qqxyz yet.');
    await expect(field).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.getByRole('button', { name: 'Schools' })).toBeVisible();
  },
};

/** The sheet moved by its handle, so no longer raised: a chip still brings its places up. */
export const NothingMatchedSheetMoved: Story = {
  args: { over: 'near', isLocationOff: false, whereAt: [121.08, 14.7] },
  play: async ({ canvasElement }) => {
    const { canvas, field } = await focusField(canvasElement);
    await userEvent.type(field, 'qqxyz');
    const words = await canvas.findByText('No place called “qqxyz” yet', undefined, {
      timeout: 10000,
    });
    canvas.getByTestId('dock-handle').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull());
    await expect(words).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Terminals' }));
    await expect(field).toHaveValue('');
    await expect(await canvas.findByRole('option', { name: /SM Fairview Terminal/ })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
  },
};
