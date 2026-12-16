import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { TripSignboards } from './trip-signboards';

/**
 * A plain labelled rectangle as an SVG data URI, standing in for an uploaded signboard so the
 * stories need no files. Not drawn like a real board on purpose.
 */
const board = (label: string, width = 98, height = 40) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
      `<rect width="${width}" height="${height}" fill="lightgray"/>` +
      `<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="14">${label}</text>` +
      '</svg>',
  );

const boards = (count: number) => Array.from({ length: count }, (_, n) => board(`Board ${n + 1}`));

const box = (element: Element) => element.getBoundingClientRect();

/**
 * Every board is a third of the grid, less its two 12 gaps, however many there are. Waits for each
 * picture to load too: its width is set before then, but its height, which the other checks read,
 * is not.
 */
async function expectThirdWidths(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const grid = canvas.getByRole('list');
  const third = (box(grid).width - 2 * 12) / 3;
  for (const image of canvas.getAllByTestId('trip-signboard')) {
    await waitFor(() => {
      const isLoaded =
        image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0;
      expect(isLoaded).toBe(true);
      expect(box(image).width).toBeCloseTo(third, 0);
    });
  }
}

/** The signboards' card above a trip's tiles, on a phone-wide sheet (Signboard, 4827:49356). */
const meta = {
  title: 'Features/Routes/TripSignboards',
  component: TripSignboards,
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface p-4">
        <Story />
      </div>
    ),
  ],
  args: { signboards: [board('Board')], routeDirection: 'SM Fairview', via: 'Maligaya' },
} satisfies Meta<typeof TripSignboards>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * One signboard (Variant2, 4827:49357): one column of three, not the whole row, under the
 * "Signboard" heading and where the trip is going. Its alt text reads "Signboard".
 */
export const OneSignboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Signboard' })).toBeVisible();
    await expect(canvas.getByText('Going to SM Fairview via Maligaya')).toBeVisible();
    await expect(canvas.getByRole('img', { name: 'Signboard' })).toBeVisible();
    await expectThirdWidths(canvasElement);
  },
};

/** Two signboards: two columns of three, the third left empty. */
export const TwoSignboards: Story = {
  args: { signboards: boards(2) },
  play: async ({ canvasElement }) => expectThirdWidths(canvasElement),
};

/** Three signboards fill the row. Their alt text reads "Signboard 1 of 3" and so on. */
export const ThreeSignboards: Story = {
  args: { signboards: boards(3) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByAltText('Signboard 2 of 3')).toBeVisible();
    await expectThirdWidths(canvasElement);
  },
};

/** Four signboards (Default, 4822:43834): three on the first row, the fourth under the first. */
export const FourSignboards: Story = {
  args: { signboards: boards(4) },
  play: async ({ canvasElement }) => {
    await expectThirdWidths(canvasElement);
    const [first, second, , fourth] = within(canvasElement).getAllByTestId('trip-signboard');
    await expect(box(second).top).toBe(box(first).top);
    await expect(box(fourth).left).toBe(box(first).left);
    await expect(box(fourth).top - box(first).bottom).toBeCloseTo(12, 0);
  },
};

/** Six signboards: two full rows of three. */
export const SixSignboards: Story = {
  args: { signboards: boards(6) },
  play: async ({ canvasElement }) => expectThirdWidths(canvasElement),
};

/**
 * Boards of very different proportions, one long and one tall: each still a third wide, its
 * height its own, all three at the top of the row.
 */
export const MixedProportions: Story = {
  args: {
    signboards: [board('Wide', 600, 40), board('Usual'), board('Tall', 40, 80)],
  },
  play: async ({ canvasElement }) => {
    await expectThirdWidths(canvasElement);
    const [wide, usual, tall] = within(canvasElement).getAllByTestId('trip-signboard');
    await expect(box(wide).top).toBe(box(tall).top);
    await expect(box(usual).top).toBe(box(tall).top);
    await expect(box(tall).height).toBeGreaterThan(box(usual).height);
  },
};

/** No via known: "Going to SM Fairview" alone. */
export const WithoutVia: Story = {
  args: { via: undefined },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Going to SM Fairview')).toBeVisible();
  },
};

/** A loop (Variants=Ikot): it goes round, not to a place, so no "Going to" line. */
export const Loop: Story = {
  args: { routeDirection: undefined, via: undefined },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText(/^Going to/)).toBeNull();
  },
};

/** A long place and via on a narrow phone, 320 wide: the line wraps; the boards narrow with it. */
export const LongPlace: Story = {
  args: {
    signboards: boards(4),
    routeDirection: 'Fairview Terraces Transport Terminal, Quirino Highway',
    via: 'Zabarte, Regalado Avenue and Commonwealth Avenue',
  },
  decorators: [
    (Story) => (
      <div className="@container w-80">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => expectThirdWidths(canvasElement),
};

/** None uploaded: no card at all. */
export const NoSignboards: Story = {
  args: { signboards: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('trip-signboards')).toBeNull();
  },
};
