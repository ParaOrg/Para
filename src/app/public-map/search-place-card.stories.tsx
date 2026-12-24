import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SearchStory } from './search-story-harness';

/**
 * A place picked in search and its card (Figma frame 6, 5390:3253), as the page wires them: the
 * card opens in the first card's place, and ✕ goes back to the results it was picked from.
 */
const meta = {
  title: 'App/PublicMap/SearchPlaceCard',
  component: SearchStory,
  parameters: { layout: 'fullscreen' },
  args: { over: 'near', width: 'w-98.25', whereAt: [121.08, 14.7], onPickRoute: fn() },
} satisfies Meta<typeof SearchStory>;

export default meta;
type Story = StoryObj<typeof meta>;

const LAGRO = 'Lagro Hintuan 1';
const lagroRow = { name: /Lagro Hintuan 1/ };

const typeLagro = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const field = canvas.getByRole('combobox', { name: 'Search' });
  await userEvent.click(field);
  await userEvent.type(field, 'Lagro');
  return { canvas, field, row: await canvas.findByRole('option', lagroRow) };
};

/** Where a sheet comes to rest: it slides to its content's height once that is measured. */
const atRest = async (topOf: () => number): Promise<number> => {
  const top = topOf();
  await new Promise((resolve) => setTimeout(resolve, 150));
  return topOf() === top ? top : atRest(topOf);
};

/** Picked on a phone: the card takes the focus; ✕ brings back the results, the focus on the row. */
export const OnAPhone: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, field, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    const card = await canvas.findByRole('dialog', { name: LAGRO });
    await expect(card).toHaveFocus();
    await expect(within(card).getByRole('heading', { name: LAGRO })).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(canvas.getByRole('option', lagroRow)).toHaveFocus());
    await expect(field).toHaveValue('Lagro');
    await expect(canvas.queryByRole('dialog', { name: LAGRO })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toBeVisible();
  },
};

/** The results' sheet moved by its handle, so no longer raised: a row still opens its card. */
export const PickedAfterTheSheetMoved: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    await userEvent.click(await canvas.findByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(canvas.getByRole('option', lagroRow)).toHaveFocus());
    within(canvas.getByTestId('near')).getByTestId('dock-handle').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.queryByRole('button', { name: 'Cancel' })).toBeNull());
    await userEvent.click(canvas.getByRole('option', lagroRow));
    await expect(await canvas.findByRole('dialog', { name: LAGRO })).toBeVisible();
  },
};

/** On a wide map the field says the picked name; ✕ gives it back what was typed, and the focus. */
export const OnAWideMap: Story = {
  args: { width: 'w-280' },
  play: async ({ canvasElement }) => {
    const { canvas, field, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    const card = await canvas.findByRole('dialog', { name: LAGRO });
    await expect(field).toHaveValue(LAGRO);
    await userEvent.click(within(card).getByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field).toHaveValue('Lagro');
    await expect(canvas.getByRole('option', lagroRow)).toBeVisible();
    // The field pressed while the card is open goes back too.
    await userEvent.click(canvas.getByRole('option', lagroRow));
    await expect(await canvas.findByRole('dialog', { name: LAGRO })).toBeVisible();
    await userEvent.click(field);
    await expect(field).toHaveValue('Lagro');
    await expect(canvas.queryByRole('dialog', { name: LAGRO })).toBeNull();
    await expect(canvas.getByRole('option', lagroRow)).toBeVisible();
  },
};

/** A terminal from its chip: ✕ goes back to the chip's places. */
export const FromAChip: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('combobox', { name: 'Search' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Terminals' }));
    const terminal = { name: /SM Fairview Terminal/ };
    await userEvent.click(await canvas.findByRole('option', terminal));
    await userEvent.click(await canvas.findByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(canvas.getByRole('option', terminal)).toHaveFocus());
  },
};

/** From Recents, where every pick goes: the same card, and ✕ goes back to Recents. */
export const FromRecents: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, field, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    await userEvent.click(await canvas.findByRole('button', { name: 'Back to Results' }));
    await userEvent.clear(field);
    const recents = await canvas.findByRole('listbox', { name: 'Recents' });
    await userEvent.click(within(recents).getByRole('option', lagroRow));
    await expect(await canvas.findByRole('dialog', { name: LAGRO })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Back to Results' }));
    await waitFor(() => expect(canvas.getByRole('option', lagroRow)).toHaveFocus());
    await expect(canvas.getByRole('listbox', { name: 'Recents' })).toBeVisible();
  },
};

/**
 * "Go here" on the card, from the keyboard, whose focus raises a card to its full height (a finger's
 * leaves it: phone-test): Go here in its stead, the focus on its heading; ✕ goes back to the card as
 * it stood, the focus on "Go here", and Escape from the card on to the results.
 */
export const GoHere: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    const button = await canvas.findByRole('button', { name: 'Go here' });
    const card = canvas.getByRole('dialog', { name: LAGRO });
    // From the map's top: the story's map is taller than its window, which scrolls to what is focused.
    const mapTop = () => canvas.getByTestId('story-map').getBoundingClientRect().top;
    const cardTop = () => card.getBoundingClientRect().top - mapTop();
    button.focus();
    await waitFor(() => expect(card).toHaveAttribute('data-snap', 'full'));
    const topBefore = await atRest(cardTop);
    await userEvent.keyboard('{Enter}');
    const heading = await canvas.findByRole('heading', { name: 'Go here' });
    await waitFor(() => expect(heading).toHaveFocus());
    await expect(canvas.queryByRole('dialog', { name: LAGRO })).toBeNull();
    await expect(
      await canvas.findByRole('heading', { name: 'No one-ride way there yet' }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Close Go here' }));
    await expect(await canvas.findByRole('dialog', { name: LAGRO })).toBeVisible();
    await waitFor(() => expect(button).toHaveFocus());
    await waitFor(() => expect(Math.abs(cardTop() - topBefore)).toBeLessThan(2));
    await expect(card).toHaveAttribute('data-snap', 'full');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByRole('option', lagroRow)).toBeVisible());
  },
};

/**
 * Location off: "Go here" asks where from. "Turn on location" is the locate button's; Escape is
 * "Pick a start instead", whose Recents leave out the place itself. Asked once a visit: closed and
 * pressed again, the start is searched for at once.
 */
export const GoHereWithLocationOff: Story = {
  args: { whereAt: null, onTurnOn: fn() },
  play: async ({ args, canvasElement }) => {
    const { canvas, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    await userEvent.click(await canvas.findByRole('button', { name: 'Go here' }));
    const question = { name: 'Start from where you are?' };
    await waitFor(() => expect(canvas.getByRole('heading', question)).toHaveFocus());
    await userEvent.click(canvas.getByRole('button', { name: 'Turn on location' }));
    await expect(args.onTurnOn).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('heading', question)).toBeVisible();
    await userEvent.keyboard('{Escape}');
    const from = await canvas.findByRole('combobox', { name: 'From' });
    await waitFor(() => expect(from).toHaveFocus());
    const goHere = canvas.getByRole('dialog', { name: 'Go here' });
    await expect(within(goHere).queryByRole('option', lagroRow)).toBeNull();
    // Typed, then Escape twice: the text goes, then Go here.
    await userEvent.type(from, 'SM');
    const found = await within(goHere).findAllByRole('option', { name: /SM Fairview/ });
    await expect(found[0]).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect(from).toHaveValue('');
    await userEvent.keyboard('{Escape}');
    await expect(await canvas.findByRole('dialog', { name: LAGRO })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Go here' }));
    await waitFor(() => expect(canvas.getByRole('combobox', { name: 'From' })).toHaveFocus());
    await expect(canvas.queryByRole('heading', question)).toBeNull();
  },
};

/** A route near it, by its name: its cards open, and the place's card is let go. */
export const ARouteNearIt: Story = {
  play: async ({ args, canvasElement }) => {
    const { canvas, row } = await typeLagro(canvasElement);
    await userEvent.click(row);
    const card = await canvas.findByRole('dialog', { name: LAGRO });
    await userEvent.click(within(card).getByRole('button', { name: 'Tala – SM Fairview' }));
    await expect(args.onPickRoute).toHaveBeenCalledWith('r-tala-sm');
    await expect(canvas.queryByRole('dialog', { name: LAGRO })).toBeNull();
  },
};
