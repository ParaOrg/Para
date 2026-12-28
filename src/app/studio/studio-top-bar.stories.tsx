import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { Hotspot } from '@/features/routes/model/hotspots';
import { AccountMenu, StudioSearch } from '@/features/studio';
import { cn } from '@/shared/utils/cn';
import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { StudioTopBar } from './studio-top-bar';

const ACCOUNT_ARGS = {
  email: 'villanueva.sam@example.com',
  routes: 39,
  hotspots: 194,
  onSignIn: fn(),
  onChangePassword: fn(),
  onOpenSettings: fn(),
  onSignOut: fn(),
};

/**
 * The Studio bar, across the whole window over the map (the grey). Its phone layout reads its own
 * width, so a phone story is a box of the phone's width (the `phone` parameter, its width class),
 * the viewport set too, for a look in the browser. A window of another width is a box too.
 */
const meta = {
  title: 'App/Studio/StudioTopBar',
  component: StudioTopBar,
  decorators: [
    (Story, ctx) => (
      <div className={cn('flex h-160 flex-col', ctx.parameters.phone)}>
        <Story />
        <div className="flex-1 bg-para-surface-pressed" />
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  args: {
    value: 'playground',
    onChange: fn(),
    account: <AccountMenu {...ACCOUNT_ARGS} />,
  },
} satisfies Meta<typeof StudioTopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A computer: "Para Studio" at the left, the switch centred, the account at the right. */
export const Desktop: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    const group = canvas.getByRole('radiogroup', { name: 'Studio view' }).getBoundingClientRect();
    await expect(canvas.getByRole('link', { name: 'Para Studio' })).toHaveAttribute(
      'href',
      '/studio/',
    );
    await expect(bar.height).toBe(56);
    await expect(Math.abs(group.left + group.width / 2 - (bar.left + bar.width / 2))).toBeLessThan(
      1,
    );
    await expect(canvas.queryByRole('button', { name: /^Studio view/ })).toBeNull();
  },
};

/** The OSM routes page under the bar: the same bar, OSM routes current. */
export const OsmRoutes: Story = {
  args: { value: 'osm-routes' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('radio', { name: 'OSM routes' })).toBeChecked();
  },
};

/** The account menu open, hanging 8 under the bar, its right edge on the button's. */
export const AccountMenuOpen: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Account, villanueva.sam@example.com' });
    await userEvent.click(button);
    const opened = await canvas.findByRole('menu');
    await motionAtRest(opened);
    const menu = opened.getBoundingClientRect();
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    await expect(Math.round(menu.top - bar.bottom)).toBe(8);
    await expect(Math.round(menu.right)).toBe(Math.round(button.getBoundingClientRect().right));
    await expect(Math.round(menu.width)).toBe(280);
  },
};

/** A long email: the button stays one letter; the menu wraps the address whole. */
export const LongEmail: Story = {
  args: {
    account: (
      <AccountMenu
        {...ACCOUNT_ARGS}
        email="maria.clara.de.los.santos.editor.para.studio@example-transit-cooperative.ph"
      />
    ),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Account, maria/ }));
  },
};

/** Signed out (a session ended in the workshop): Sign in in the account's place. */
export const SignedOut: Story = {
  args: { account: <AccountMenu {...ACCOUNT_ARGS} email={null} /> },
};

/** A 390 px phone: "Studio", the views menu beside it, the account; 48 under the status bar. */
export const Phone: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('banner').getBoundingClientRect().height).toBe(48);
    await expect(canvas.getByRole('button', { name: 'Studio view, Playground' })).toBeVisible();
    await expect(canvas.queryByRole('radiogroup')).toBeNull();
  },
};

/** On a phone the views menu open, under the bar. */
export const PhoneViewsMenuOpen: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Studio view, Playground' }));
    const menu = await canvas.findByRole('menu', { name: 'Studio view' });
    await motionAtRest(menu);
    await expect(menu).toBeVisible();
  },
};

/** On a phone the account menu open: the screen's width less 16 each side. */
export const PhoneAccountMenuOpen: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Account, villanueva.sam@example.com' }),
    );
    const opened = await canvas.findByRole('menu');
    await motionAtRest(opened);
    const menu = opened.getBoundingClientRect();
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    await expect(Math.round(menu.left - bar.left)).toBe(16);
    await expect(Math.round(bar.right - menu.right)).toBe(16);
  },
};

/**
 * The narrowest phones, Contributors current, the longest label: the views button's label gives
 * way to an ellipsis, so the brand and the account stay whole inside the bar.
 */
async function playFitsTheBar(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const bar = canvas.getByRole('banner').getBoundingClientRect();
  const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
  const views = canvas
    .getByRole('button', { name: 'Studio view, Contributors' })
    .getBoundingClientRect();
  const account = canvas
    .getByRole('button', { name: 'Account, villanueva.sam@example.com' })
    .getBoundingClientRect();
  await expect(brand.left).toBeGreaterThanOrEqual(bar.left + 8);
  await expect(views.left).toBeGreaterThanOrEqual(brand.right);
  await expect(account.left).toBeGreaterThanOrEqual(views.right);
  await expect(account.right).toBeLessThanOrEqual(bar.right - 8);
}

// Storybook's own phones are 320 and 414 wide: a 360 one for this story.
const PHONE_360 = {
  phone360: { name: 'Phone 360', styles: { width: '360px', height: '800px' }, type: 'mobile' },
};

export const Phone360: Story = {
  args: { value: 'contributors' },
  parameters: { phone: 'w-90', viewport: { options: PHONE_360 } },
  globals: { viewport: { value: 'phone360', isRotated: false } },
  play: async ({ canvasElement }) => playFitsTheBar(canvasElement),
};

export const Phone320: Story = {
  args: { value: 'contributors' },
  parameters: { phone: 'w-80' },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => playFitsTheBar(canvasElement),
};

const hotspot = (id: string, name: string, informal: string, at: [number, number]): Hotspot => ({
  id,
  name,
  informal,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: at },
  area: null,
  note: null,
  createdAt: '2026-01-01T00:00:00Z',
  line: null,
});

const CREDIT = '© OpenStreetMap contributors';

/** The search's own places, and every file it reads answering at once with nothing in it. */
const SEARCH_ARGS = {
  map: null,
  hotspots: [
    hotspot('h1', 'Cubao Farmers', 'Cubao', [121.054, 14.619]),
    hotspot('h2', 'Cubao Ali Mall', 'Ali Mall', [121.056, 14.62]),
    hotspot('h3', 'MRT-3 North Avenue Station', 'North Avenue', [121.032, 14.652]),
  ],
  directionsAt: () => [],
  isSignedIn: false,
  isDrawing: false,
  onOpenHotspot: fn(),
  loadLandmarks: () => Promise.resolve({ attribution: CREDIT, landmarks: [] }),
  loadAreas: {
    index: () => Promise.resolve({ attribution: CREDIT, areas: [] }),
    outline: () => Promise.reject(new Error('No outlines in this story')),
  },
  loadStores: () => Promise.resolve({ stores: [], attribution: { osm: CREDIT, overture: '' } }),
  loadStreets: {
    index: () => Promise.resolve({ schema: 1, license: 'ODbL-1.0', attribution: CREDIT, keys: [] }),
    file: () => Promise.reject(new Error('No streets in this story')),
  },
} satisfies Omit<ComponentProps<typeof StudioSearch>, 'barSlot'>;

/** The bar with the studio's place search drawn into it, as the workshop does (WorkshopBar). */
function BarWithSearch(props: ComponentProps<typeof StudioTopBar>) {
  const [client] = useState(() => new QueryClient());
  const [searchSlot, setSearchSlot] = useState<HTMLDivElement | null>(null);
  return (
    <QueryClientProvider client={client}>
      <StudioTopBar {...props} searchSlotRef={setSearchSlot} />
      <StudioSearch {...SEARCH_ARGS} barSlot={searchSlot} />
    </QueryClientProvider>
  );
}

// Found shown or not, for a story to say which.
const field = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('combobox', { name: 'Search places', hidden: true });
// By its title: a button hidden itself has no accessible name to be found by.
const magnifierOf = (canvasElement: HTMLElement) =>
  within(canvasElement).getByTitle('Search places');

/**
 * The search in the bar at rest (Figma 66:4930): a grey field 260 by 36, 12 after "Para Studio",
 * the switch still centred.
 */
export const Search: Story = {
  // Wider than the 1024 window Storybook's checks run in, where the field folds.
  parameters: { phone: 'w-360' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
    const pill = field(canvasElement).parentElement?.getBoundingClientRect();
    const group = canvas.getByRole('radiogroup', { name: 'Studio view' }).getBoundingClientRect();
    await expect(bar.height).toBe(56);
    await expect(pill?.height).toBe(36);
    await expect(Math.round((pill?.left ?? 0) - brand.right)).toBe(12);
    await expect(pill?.width).toBe(260);
    await expect(Math.round(group.left - (pill?.right ?? 0))).toBeGreaterThanOrEqual(24);
    await expect(Math.abs(group.left + group.width / 2 - (bar.left + bar.width / 2))).toBeLessThan(
      1,
    );
    await expect(magnifierOf(canvasElement)).not.toBeVisible();
  },
};

/**
 * Typing (Figma 65:420): the search is a card 400 wide over the bar's foot, its field 44 tall and
 * violet-edged where the resting one stood, the results 384 wide under it.
 */
export const SearchTyping: Story = {
  parameters: { phone: 'w-360' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The brand before it takes its width once its font is in.
    await document.fonts.ready;
    const restingLeft = field(canvasElement).parentElement?.getBoundingClientRect().left ?? 0;
    await userEvent.type(field(canvasElement), 'cubao');
    const results = await canvas.findByRole('listbox', { name: 'Search results' });
    await waitFor(() =>
      expect(within(results).getAllByRole('option')[0]).toHaveTextContent('Cubao'),
    );
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    const pill = field(canvasElement).parentElement?.getBoundingClientRect();
    const panel = results.getBoundingClientRect();
    const card = canvas.getByTestId('studio-search-stage').getBoundingClientRect();
    await expect(Math.round(card.width)).toBe(400);
    await expect(Math.round(card.top - bar.top)).toBe(6);
    await expect(pill?.height).toBe(44);
    await expect(Math.round(pill?.left ?? 0)).toBe(Math.round(restingLeft));
    await expect(Math.round(panel.left)).toBe(Math.round(pill?.left ?? 0));
    await expect(Math.round(panel.width)).toBe(384);
    await expect(panel.top).toBeGreaterThan(bar.bottom);
  },
};

/** The OSM routes page: no search, with no map for a result to land on. */
export const SearchOnOsmRoutes: Story = {
  args: { value: 'osm-routes' },
  parameters: { phone: 'w-360' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).not.toBeVisible();
    await expect(magnifierOf(canvasElement)).not.toBeVisible();
  },
};

/**
 * A 1024 window: too little room beside the switch, so the field folds into a magnifier beside
 * the account. "/" opens the search's card after "Para Studio", the switch stepping aside, the
 * caret in it; Esc folds it back, the focus on the magnifier.
 */
export const SearchFolded: Story = {
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const magnifier = magnifierOf(canvasElement);
    const account = canvas.getByRole('button', { name: /^Account, / }).getBoundingClientRect();
    await expect(magnifier).toBeVisible();
    await expect(Math.round(account.left - magnifier.getBoundingClientRect().right)).toBe(12);
    await expect(field(canvasElement)).not.toBeVisible();
    // "/" is heard from an effect: pressed again until the field has the caret (SlashFocuses).
    await waitFor(async () => {
      await userEvent.keyboard('/');
      await expect(field(canvasElement)).toHaveFocus();
    });
    await expect(
      canvas.getByRole('radiogroup', { name: 'Studio view', hidden: true }),
    ).not.toBeVisible();
    const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
    const pill = field(canvasElement).parentElement?.getBoundingClientRect();
    await expect(Math.round((pill?.left ?? 0) - brand.right)).toBe(12);
    await expect(Math.round(pill?.width ?? 0)).toBe(384);
    await userEvent.keyboard('{Escape}');
    await expect(magnifier).toHaveFocus();
    await expect(canvas.getByRole('radiogroup', { name: 'Studio view' })).toBeVisible();
  },
};

/** The same window, the field opened and typed in: the list hangs from its left edge. */
export const SearchFoldedTyping: Story = {
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(magnifierOf(canvasElement));
    await expect(field(canvasElement)).toHaveFocus();
    await userEvent.keyboard('cubao');
    await expect(await canvas.findByRole('listbox', { name: 'Search results' })).toBeVisible();
  },
};

/** A phone (66:6527): the magnifier beside the account, 8 from it. */
export const PhoneSearch: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const magnifier = magnifierOf(canvasElement).getBoundingClientRect();
    const account = canvas.getByRole('button', { name: /^Account, / }).getBoundingClientRect();
    await expect(Math.round(account.left - magnifier.right)).toBe(8);
    await expect(field(canvasElement)).not.toBeVisible();
  },
};

/**
 * A phone, the search open and typed in (65:637): the whole screen, the field behind a back arrow,
 * the name, the views menu and the account stepped aside, the results 12 in from each side. The back arrow closes it all, the focus back on the magnifier.
 */
export const PhoneSearchOpen: Story = {
  parameters: { phone: 'w-97.5' },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(magnifierOf(canvasElement));
    await expect(field(canvasElement)).toHaveFocus();
    await expect(canvas.getByRole('link', { name: 'Para Studio', hidden: true })).not.toBeVisible();
    await expect(
      canvas.getByRole('button', { name: /^Account, /, hidden: true }),
    ).not.toBeVisible();
    await userEvent.keyboard('cubao');
    const results = await canvas.findByRole('listbox', { name: 'Search results' });
    const bar = canvas.getByRole('banner').getBoundingClientRect();
    await expect(Math.round(results.getBoundingClientRect().width)).toBe(
      Math.round(bar.width) - 24,
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Close search' }));
    await expect(magnifierOf(canvasElement)).toHaveFocus();
    await expect(canvas.queryByRole('listbox', { name: 'Search results' })).toBeNull();
  },
};

/** The folded field opened from the magnifier: "/" until the caret is in it (SlashFocuses). */
async function openWithSlash(canvasElement: HTMLElement) {
  await waitFor(async () => {
    await userEvent.keyboard('/');
    await expect(field(canvasElement)).toHaveFocus();
  });
}

/**
 * Folded by a press outside it (on the map), the field opened again lists again: the list the
 * press closed comes back with it, here the results for what is still typed.
 */
export const SearchFoldedReopens: Story = {
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await openWithSlash(canvasElement);
    await userEvent.keyboard('cubao');
    await expect(await canvas.findByRole('listbox', { name: 'Search results' })).toBeVisible();
    await userEvent.click(document.body);
    await expect(magnifierOf(canvasElement)).toBeVisible();
    await expect(canvas.queryByRole('listbox', { name: 'Search results' })).toBeNull();
    await openWithSlash(canvasElement);
    await expect(await canvas.findByRole('listbox', { name: 'Search results' })).toBeVisible();
  },
};

/**
 * Opened from the magnifier, Esc never clears what is typed (the ✕ does): it folds the field, the
 * list with it, the text kept for the next time.
 */
export const SearchFoldedEscape: Story = {
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await openWithSlash(canvasElement);
    await userEvent.keyboard('cubao');
    await expect(await canvas.findByRole('listbox', { name: 'Search results' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('listbox', { name: 'Search results' })).toBeNull();
    await expect(magnifierOf(canvasElement)).toHaveFocus();
    await expect(field(canvasElement)).toHaveDisplayValue('cubao');
  },
};

/** A pick folds the field, the bar back as it was, with the pick's name left in it. */
export const SearchFoldedPick: Story = {
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await openWithSlash(canvasElement);
    await userEvent.keyboard('cubao');
    const results = await canvas.findByRole('listbox', { name: 'Search results' });
    await waitFor(() =>
      expect(within(results).getAllByRole('option')[0]).toHaveTextContent('Cubao'),
    );
    await userEvent.keyboard('{Enter}');
    await expect(canvas.queryByRole('listbox', { name: 'Search results' })).toBeNull();
    await expect(field(canvasElement)).not.toBeVisible();
    await expect(magnifierOf(canvasElement)).toHaveFocus();
    await expect(field(canvasElement)).toHaveDisplayValue(/Cubao/);
  },
};

/** A save sheet open over the workshop: the search is out of reach, "/" opening nothing. */
export const SearchUnderASheet: Story = {
  args: { isSearchInert: true },
  parameters: { phone: 'w-256' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    await userEvent.keyboard('/');
    await expect(field(canvasElement)).not.toHaveFocus();
    await expect(magnifierOf(canvasElement)).not.toHaveFocus();
    await expect(field(canvasElement)).not.toBeVisible();
  },
};

/**
 * A 768 window: too narrow for the switch beside the name and the magnifier, so the bar keeps its
 * phone layout (the views menu, the magnifier by the account) until 832 (`--container-bar-wide`).
 */
export const SearchAt768: Story = {
  parameters: { phone: 'w-192' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
    const views = canvas.getByRole('button', { name: 'Studio view, Playground' });
    const magnifier = magnifierOf(canvasElement).getBoundingClientRect();
    const account = canvas.getByRole('button', { name: /^Account, / }).getBoundingClientRect();
    await expect(canvas.queryByRole('radiogroup')).toBeNull();
    await expect(views).toBeVisible();
    await expect(views.getBoundingClientRect().left).toBeGreaterThanOrEqual(brand.right);
    await expect(magnifier.left).toBeGreaterThanOrEqual(views.getBoundingClientRect().right);
    await expect(Math.round(account.left - magnifier.right)).toBe(8);
  },
};

/** An 832 window, the narrowest with the switch: it clears the name and the magnifier. */
export const SearchAt832: Story = {
  parameters: { phone: 'w-208' },
  render: (args) => <BarWithSearch {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const brand = canvas.getByRole('link', { name: 'Para Studio' }).getBoundingClientRect();
    const magnifier = magnifierOf(canvasElement).getBoundingClientRect();
    const group = canvas.getByRole('radiogroup', { name: 'Studio view' }).getBoundingClientRect();
    await expect(group.left).toBeGreaterThanOrEqual(brand.right + 24);
    await expect(magnifier.left).toBeGreaterThanOrEqual(group.right + 24);
  },
};
