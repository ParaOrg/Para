import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { MapControlsDock } from '@/features/routes/map/map-controls-dock';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { LandmarkFileRead } from '@/features/routes/published/fetch-landmarks';
import type { StreetLoaders } from '@/features/routes/search/street-files';
import type { AreaLoaders } from '@/features/routes/search/use-areas';
import { cn } from '@/shared/utils/cn';

import { recentSearchesKey, type RecentSearch } from './recent-searches';
import { storesFrom, type Stores } from './store-search-data';
import { StudioSearch } from './studio-search';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';

import 'maplibre-gl/dist/maplibre-gl.css';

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

const LANDMARKS: LandmarkFileRead = {
  attribution: '© OpenStreetMap contributors',
  landmarks: [
    {
      id: 'w1',
      name: 'Ayala Malls TriNoma',
      kind: 'mall',
      point: [121.0335, 14.6535],
      reach: [[121.0335, 14.6535]],
      aliases: ['TriNoma'],
    },
    // The landmark file's barangay point, the same relation: the area index's Tumana takes its place.
    {
      id: 'r1225795',
      name: 'Tumana',
      kind: 'barangay',
      point: [121.0947, 14.6565],
      reach: [[121.0947, 14.6565]],
      aliases: [],
    },
  ],
};

/** A city and one of its barangays, as the area index has them, and a square for any outline. */
const AREAS: AreaLoaders = {
  index: () =>
    Promise.resolve({
      attribution: '© OpenStreetMap contributors',
      areas: [
        {
          id: 'r146949',
          name: 'Marikina',
          kind: 'city',
          bbox: [121.07437, 14.61773, 121.13503, 14.67579],
          label: [121.10558, 14.64096],
        },
        {
          id: 'r1225795',
          name: 'Tumana',
          kind: 'barangay',
          parent: 'r146949',
          bbox: [121.0857, 14.65072, 121.1028, 14.66527],
          label: [121.09472, 14.65654],
        },
      ],
    }),
  outline: () =>
    Promise.resolve({
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [121.08, 14.62],
            [121.13, 14.62],
            [121.13, 14.67],
            [121.08, 14.67],
            [121.08, 14.62],
          ],
        ],
      ],
    }),
};

/** Sample stores, one from each source, and a same-named twin Overture has 30 m away. */
const STORES: Stores = storesFrom({
  osm: {
    schema: 1,
    license: 'ODbL-1.0',
    attribution: '© OpenStreetMap contributors',
    categories: ['pharmacy'],
    places: [['Mercury Drug Cubao Expo', 0, 121.0531, 14.6203]],
  },
  overture: {
    schema: 1,
    license: 'CDLA-Permissive-2.0 AND Apache-2.0 AND CC0-1.0',
    attribution: '© Overture Maps Foundation',
    categories: ['pharmacy', 'hotel'],
    places: [
      ['Mercury Drug Cubao Expo', 0, 121.0534, 14.6203],
      ['Red Planet Hotel Aurora', 1, 121.0566, 14.6213],
    ],
  },
});

/** Sample streets, all in the file for "au": a major road in Cubao, and a small street of a like name. */
const STREETS: StreetLoaders = {
  index: () =>
    Promise.resolve({
      schema: 1,
      license: 'ODbL-1.0',
      attribution: '© OpenStreetMap contributors',
      keys: ['au'],
    }),
  file: () =>
    Promise.resolve({
      schema: 1,
      attribution: '© OpenStreetMap contributors',
      places: ['Cubao', 'Marikina', 'Quezon City'],
      streets: [
        ['w2', 'Aurora Street', 2, 1, -1, 121.1, 14.64, 121.101, 14.641, 121.1005, 14.6405],
        ['w1', 'Aurora Blvd.', 0, 2, 0, 121.03, 14.61, 121.11, 14.63, 121.0566, 14.6218],
      ],
    }),
};

/** A new place still in a draft: not on the map, found by search and marked "Draft". */
const NEW_PLACE_DRAFT: DraftRow = {
  id: 'draft-1',
  kind: 'hotspot',
  subject_id: 'new-1',
  is_new: true,
  base_revision: null,
  revision: 1,
  status: 'draft',
  payload: {
    version: 1,
    stop: {
      name: 'Litex Market Hintuan',
      informal: 'Litex',
      aliases: [],
      kind: 'hintuan',
      note: null,
      area: {
        type: 'Polygon',
        coordinates: [
          [
            [121.096, 14.7],
            [121.097, 14.7],
            [121.097, 14.701],
            [121.096, 14.7],
          ],
        ],
      },
      point: { type: 'Point', coordinates: [121.0965, 14.7005] },
      line: null,
    },
    links: [],
  },
  note: null,
  editor_id: 'e1',
  created_at: '2026-11-07T00:00:00Z',
  updated_at: '2026-11-07T00:00:00Z',
  submitted_at: null,
};

/** The studio's query cache with the drafts already read, as the review list leaves it. */
function WithDrafts({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    const next = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    next.setQueryData(reviewKeys.drafts(), [NEW_PLACE_DRAFT]);
    return next;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

interface InTheStudioProps {
  children: (barSlot: HTMLElement | null) => ReactNode;
  /** The map box's width class, under the bar's: narrower than the window beside a panel. */
  mapWidth?: string;
}

/**
 * The search where the studio puts it: its field in the Studio bar (the bar's `bar` container at a
 * computer's width, StudioTopBar, with the field's slot after a stand-in for "Para Studio"), over
 * the map's box (the `@container` its cards read).
 */
function InTheStudio({ children, mapWidth }: InTheStudioProps) {
  const [barSlot, setBarSlot] = useState<HTMLDivElement | null>(null);
  return (
    <div className="flex w-300 flex-col">
      <div className="group/bar @container/bar relative z-30 flex h-14 items-center gap-6 bg-para-surface-default px-4">
        <span className="font-semibold text-para-text-primary">Studio</span>
        <div ref={setBarSlot} className="flex min-w-0 flex-1 self-stretch pr-6" />
      </div>
      <div className={cn('group/map @container relative h-120 bg-para-surface-hover', mapWidth)}>
        {/* Where New and Drafts stand (StartHere): the picked place's card goes under them. */}
        <div data-start-here className="absolute top-4 left-4 h-10 w-44" />
        {children(barSlot)}
      </div>
    </div>
  );
}

/**
 * The search on a real map, so its pin can be seen: an empty inline style stands in for the
 * basemap, so the story fetches no tiles (as LandmarkPin's do).
 */
interface OnAnEmptyMapProps extends Omit<ComponentProps<typeof StudioSearch>, 'map' | 'barSlot'> {
  mapWidth?: string;
  /** Drawn on the map beside the search, as the workshop draws its other controls. */
  besideSearch?: ReactNode;
}

function OnAnEmptyMap({ mapWidth, besideSearch, ...props }: OnAnEmptyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const created = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      center: [121.0335, 14.6535],
      zoom: 15,
      attributionControl: false,
    });
    setMap(created);
    return () => {
      setMap(null);
      created.remove();
    };
  }, []);
  return (
    <InTheStudio mapWidth={mapWidth}>
      {(barSlot) => (
        <>
          <div ref={containerRef} className="absolute inset-0" />
          {besideSearch}
          <StudioSearch {...props} map={map} barSlot={barSlot} />
        </>
      )}
    </InTheStudio>
  );
}

const meta = {
  title: 'Features/Studio/StudioSearch',
  component: StudioSearch,
  args: {
    map: null,
    barSlot: null,
    hotspots: [
      hotspot('h1', 'Cubao Farmers', 'Cubao', [121.054, 14.619]),
      hotspot('h2', 'MRT-3 North Avenue Station', 'North Avenue', [121.032, 14.652]),
    ],
    directionsAt: () => [],
    isSignedIn: false,
    isDrawing: false,
    onOpenHotspot: fn(),
    loadLandmarks: () => Promise.resolve(LANDMARKS),
    loadAreas: AREAS,
    loadStores: () => Promise.resolve(STORES),
    loadStreets: STREETS,
  },
  render: (args) => (
    <InTheStudio>{(barSlot) => <StudioSearch {...args} barSlot={barSlot} />}</InTheStudio>
  ),
  decorators: [
    (Story) => (
      <WithDrafts>
        <Story />
      </WithDrafts>
    ),
  ],
} satisfies Meta<typeof StudioSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('combobox', { name: 'Search places' });

/** At rest: the field in the Studio bar. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(field(canvasElement)).toBeVisible();
  },
};

/** A hotspot chosen with nothing drawn: its card opens, as a tap on its box does. */
export const OpensItsCard: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao');
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).toHaveBeenCalledWith('h1');
  },
};

/**
 * While a line is drawn: a hotspot chosen only moves the camera; no card opens (decision 46). Its
 * name stays in the field, and a card on the map says what was picked, whose ✕ ends the search.
 */
export const WhileDrawing: Story = {
  args: { isDrawing: true },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao');
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await expect(field(canvasElement)).toHaveValue('Cubao');
    await expect(field(canvasElement)).toHaveAttribute('aria-expanded', 'false');
    await expect(
      within(canvasElement).getByText('Cubao', { selector: '[role="status"] span' }),
    ).toBeVisible();
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Close search result' }),
    );
    await expect(within(canvasElement).queryByTestId('search-picked')).toBeNull();
    await expect(field(canvasElement)).toHaveValue('');
    await expect(field(canvasElement)).toHaveAttribute('aria-expanded', 'false');
  },
};

/** A landmark, listed after the studio's places, with the credit; choosing it lists no routes. */
export const Landmark: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'trinoma');
    await waitFor(() =>
      expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent('Ayala Malls'),
    );
    await expect(within(canvasElement).getByText('© OpenStreetMap contributors')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(within(canvasElement).queryByRole('region')).toBeNull();
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
  },
};

/**
 * Stores and establishments, after the studio's places and landmarks: each with its category and
 * source, a same-named twin within 50 m listed once (OpenStreetMap's), and their credits under the
 * results. Choosing one only moves the camera: no card opens.
 */
export const StoresAndEstablishments: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'mercury');
    await waitFor(() =>
      expect(canvas.getAllByRole('option')[0]).toHaveTextContent(
        'Mercury Drug Cubao ExpoPharmacy · OpenStreetMap',
      ),
    );
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    await expect(canvas.getByText('© OpenStreetMap contributors')).toBeVisible();
    await userEvent.clear(field(canvasElement));
    await userEvent.type(field(canvasElement), 'red planet');
    await waitFor(() =>
      expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Hotel · Overture'),
    );
    await expect(canvas.getByText('© Overture Maps Foundation')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await expect(field(canvasElement)).toHaveValue('Red Planet Hotel Aurora');
  },
};

/** The store files would not load: the studio's places still show, with a way to try again. */
export const StoresFailed: Story = {
  args: { loadStores: () => Promise.reject(new Error('offline')) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await expect(await canvas.findByText('The stores didn’t load.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Cubao');
  },
};

/**
 * OpenStreetMap's named streets, in the Streets group: each with its barangay and city, the bigger
 * road first among equal matches, short forms read as written out ("blvd"), and the credit.
 * Choosing one only moves the camera, fitted to the street: no card opens.
 */
export const Streets: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'aurora');
    const group = await canvas.findByRole('group', { name: 'Streets' });
    const rows = within(group).getAllByRole('option');
    await expect(rows).toHaveLength(2);
    await expect(rows[0]).toHaveTextContent('Aurora Blvd.Cubao, Quezon City');
    await expect(rows[1]).toHaveTextContent('Aurora StreetMarikina');
    await expect(canvas.getByText('© OpenStreetMap contributors')).toBeVisible();
    await userEvent.clear(field(canvasElement));
    await userEvent.type(field(canvasElement), 'aurora boulevard');
    await waitFor(() =>
      expect(
        within(canvas.getByRole('group', { name: 'Streets' })).getAllByRole('option'),
      ).toHaveLength(1),
    );
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await expect(field(canvasElement)).toHaveValue('Aurora Blvd.');
  },
};

/** The street files would not load: everything else still shows, with a way to try again. */
export const StreetsFailed: Story = {
  args: {
    loadStreets: { index: () => Promise.reject(new Error('offline')), file: STREETS.file },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await expect(await canvas.findByText('The streets didn’t load.')).toBeVisible();
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Cubao');
  },
};

/** Focus in the field starts reading the stores, before any letter; typing then asks no more. */
export const ReadsStoresOnFocus: Story = {
  args: { loadStores: fn(() => Promise.resolve(STORES)) },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(field(canvasElement));
    await waitFor(() => expect(args.loadStores).toHaveBeenCalledTimes(1));
    await userEvent.type(field(canvasElement), 'mercury');
    await expect(args.loadStores).toHaveBeenCalledTimes(1);
  },
};

/** The stores still reading: the studio's places show, with a line saying the stores are coming. */
export const StoresLoading: Story = {
  args: { loadStores: () => new Promise<Stores>(() => undefined) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await expect(await canvas.findByText('Looking through stores…')).toBeVisible();
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Cubao');
  },
};

/** Nothing found yet and the areas still reading: grey rows, never "No results". */
export const StillLooking: Story = {
  args: {
    hotspots: [],
    loadAreas: { ...AREAS, index: () => new Promise<never>(() => undefined) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'kubaw');
    await waitFor(() => expect(canvas.getByTestId('studio-search-skeleton')).toBeVisible());
    await expect(canvas.queryByText(/No results for/)).toBeNull();
  },
};

/** Signed in: a new place still in a draft is found, marked "Draft"; it has no card yet, so none opens. */
export const Draft: Story = {
  args: { isSignedIn: true },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'litex');
    const [row] = within(canvasElement).getAllByRole('option');
    await expect(row).toHaveTextContent('LitexHintuanDraft');
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
  },
};

/**
 * Signed out: no drafts are read, so the draft place is not found. "No results", with what to try
 * and the button to look it up in Google Maps under it.
 */
export const SignedOutNoDrafts: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'litex');
    await expect(
      await canvas.findByText('No results for “litex”', { selector: 'p:not([role])' }),
    ).toBeVisible();
    await expect(
      canvas.getByText('Check the spelling. Try a street, a barangay or a city.'),
    ).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Look up in Google Maps/ })).toBeVisible();
  },
};

/** The Contributors map: no cards there, so a hotspot chosen only moves the camera. */
export const ContributorsMap: Story = {
  args: { onOpenHotspot: undefined },
  play: async ({ canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao');
    await userEvent.keyboard('{Enter}');
    await expect(field(canvasElement)).toHaveValue('Cubao');
  },
};

/**
 * The pin a landmark leaves stays: no timer takes it. Typing again takes it away, and so does
 * Escape after a pick (the list is closed, so Esc clears the field); another pick puts it back.
 */
export const ThePinStays: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const pins = () => canvasElement.querySelectorAll('[data-testid="search-mark"]');
    const pickTrinoma = async () => {
      await userEvent.type(field(canvasElement), 'trinoma');
      await waitFor(() =>
        expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent('Ayala Malls'),
      );
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(pins()).toHaveLength(1));
      await expect(pins()[0]).toHaveTextContent('Ayala Malls TriNoma');
    };
    await pickTrinoma();
    await userEvent.type(field(canvasElement), 'c');
    await expect(pins()).toHaveLength(0);
    await userEvent.clear(field(canvasElement));
    await pickTrinoma();
    await expect(field(canvasElement)).toHaveValue('Ayala Malls TriNoma');
    await userEvent.keyboard('{Escape}');
    await expect(pins()).toHaveLength(0);
    await expect(field(canvasElement)).toHaveValue('');
  },
};

const paste = async (canvasElement: HTMLElement, text: string) => {
  await userEvent.click(field(canvasElement));
  await userEvent.paste(text);
};

/**
 * Coordinates pasted: one "Go to this spot" row with the point under it. Choosing it only moves
 * the camera: no card opens, and no store credit shows for it.
 */
export const PastedCoordinates: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, '14.6535, 121.0335');
    await waitFor(() =>
      expect(canvas.getAllByRole('option')[0]).toHaveTextContent(
        'Go to this spot14.65350, 121.03350',
      ),
    );
    await expect(canvas.queryByText(/No results for/)).toBeNull();
    await expect(canvas.queryByText('Look up in Google Maps')).toBeNull();
    await expect(canvas.queryByText(/^Stores/)).toBeNull();
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    // Pasted text stays as pasted.
    await expect(field(canvasElement)).toHaveValue('14.6535, 121.0335');
  },
};

/** Coordinates chosen on a map: the camera goes there and leaves the search's pin. */
export const PastedCoordinatesLeaveAPin: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    await paste(canvasElement, '14.6535, 121.0335');
    await waitFor(() =>
      expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent('Go to this spot'),
    );
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('[data-testid="search-mark"]')).toHaveLength(1),
    );
    await expect(within(canvasElement).getByTestId('search-picked')).toHaveTextContent(
      '14.65350, 121.03350 A pasted spot',
    );
  },
};

/** A full Google Maps link pasted: its pin is read on the device, and the row goes there. */
export const PastedGoogleLink: Story = {
  play: async ({ canvasElement }) => {
    await paste(
      canvasElement,
      'https://www.google.com/maps/place/Trinoma/@14.6530,121.0320,17z/data=!3m1!4b1!4m6!3m5!8m2!3d14.6535!4d121.0335',
    );
    await waitFor(() =>
      expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent(
        '14.65350, 121.03350',
      ),
    );
  },
};

/** A short link can't be read without asking Google: the editor is asked for the full one. */
export const PastedShortLink: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, 'https://maps.app.goo.gl/AbCdEf123');
    await expect(
      await canvas.findByText(/Short links can’t be read here/, { selector: '[role="status"]' }),
    ).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
    await expect(canvas.queryByText(/No results for/)).toBeNull();
  },
};

/** A map link with no point in it: the editor is asked for the coordinates. */
export const PastedLinkWithNoSpot: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, 'https://www.google.com/maps/place/Quiapo+Church');
    await expect(
      await canvas.findByText('This link has no spot in it. Paste the coordinates instead.', {
        selector: 'p:not([role])',
      }),
    ).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
    await expect(canvas.queryByText(/No results for/)).toBeNull();
  },
};

/** A point outside the Philippines (here a swapped pair) goes nowhere, and says why. */
export const PastedOutsideThePhilippines: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, '121.0335, 14.6535');
    await expect(
      await canvas.findByText('That spot is outside the Philippines. Check the coordinates.', {
        selector: 'p:not([role])',
      }),
    ).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
  },
};

/** A name: under the results, a link to look it up in Google Maps, in a new tab. */
export const LookUpInGoogleMaps: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao expo');
    const link = within(canvasElement).getByRole('link', { name: /Look up in Google Maps/ });
    await expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=cubao%20expo',
    );
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  },
};

const pick = async (canvasElement: HTMLElement, query: string, row: string) => {
  await userEvent.type(field(canvasElement), query);
  await waitFor(() =>
    expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent(row),
  );
  await userEvent.keyboard('{Enter}');
};

/**
 * A city picked: listed after the studio's places with its kind, it is outlined, and "Hide
 * boundary" at the map's top right takes the outline away, focus back in the field; the card for it
 * stays.
 */
export const AreaCityOutlined: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvasElement, 'marikina', 'MarikinaCity');
    await expect(canvas.getByText('Showing Marikina’s boundary.')).toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('[data-testid="search-mark"]')).toHaveLength(0);
    await userEvent.click(canvas.getByRole('button', { name: 'Hide boundary' }));
    await expect(canvas.queryByRole('button', { name: 'Hide boundary' })).toBeNull();
    await expect(canvas.getByText('Boundary hidden.')).toBeInTheDocument();
    await expect(field(canvasElement)).toHaveFocus();
    await expect(canvas.getByTestId('search-picked')).toHaveTextContent('Marikina City');
  },
};

/** An outline stays only while it is what was picked: a landmark picked next takes it away. */
export const AreaThenAnotherPick: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvasElement, 'marikina', 'MarikinaCity');
    await expect(canvas.getByRole('button', { name: 'Hide boundary' })).toBeVisible();
    await userEvent.clear(field(canvasElement));
    await pick(canvasElement, 'trinoma', 'Ayala Malls');
    await expect(canvas.queryByRole('button', { name: 'Hide boundary' })).toBeNull();
    await expect(canvas.getByTestId('search-picked')).toHaveTextContent('Ayala Malls TriNoma Mall');
  },
};

let isOutlineOffline = false;

/** The outline did not load: the picked city's card says so, with a way to try again. */
export const AreaOutlineFailed: Story = {
  beforeEach: () => {
    isOutlineOffline = true;
  },
  args: {
    loadAreas: {
      ...AREAS,
      outline: (areaId) =>
        isOutlineOffline ? Promise.reject(new Error('offline')) : AREAS.outline(areaId),
    },
  },
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvasElement, 'marikina', 'MarikinaCity');
    const card = canvas.getByTestId('search-picked');
    await expect(await within(card).findByText('Marikina’s boundary didn’t load.')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Hide boundary' })).toBeNull();
    isOutlineOffline = false;
    await userEvent.click(within(card).getByRole('button', { name: 'Try again' }));
    await expect(await canvas.findByRole('button', { name: 'Hide boundary' })).toBeVisible();
    await expect(within(card).queryByText('Marikina’s boundary didn’t load.')).toBeNull();
  },
};

/**
 * A city picked on a map narrowed by a panel beside it: "Hide boundary" stands at the map's top
 * right, clear of the route list's controls at its top left (MapControlsDock), and its corner
 * covers no more of the map than the button.
 */
export const AreaCityOutlinedNarrowMap: Story = {
  render: (args) => (
    <OnAnEmptyMap
      {...args}
      mapWidth="w-160"
      besideSearch={
        <MapControlsDock isAtTopLeft>
          <button
            type="button"
            className="rounded-full bg-para-surface-default px-4 py-2 shadow-large"
          >
            Overview
          </button>
        </MapControlsDock>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvasElement, 'marikina', 'MarikinaCity');
    const chip = canvas.getByRole('button', { name: 'Hide boundary' }).getBoundingClientRect();
    const dock = canvas.getByTestId('map-controls').getBoundingClientRect();
    const box = canvas.getByTestId('search-corner').getBoundingClientRect();
    const isApart =
      chip.left >= dock.right ||
      chip.right <= dock.left ||
      chip.top >= dock.bottom ||
      chip.bottom <= dock.top;
    await expect(isApart).toBe(true);
    await expect(Math.round(box.right)).toBe(Math.round(chip.right));
    await expect(Math.round(box.width)).toBe(Math.round(chip.width));
    const beside = document.elementFromPoint(chip.left - 8, chip.top + chip.height / 2);
    await expect(canvas.getByTestId('search-corner').contains(beside)).toBe(false);
  },
};

/**
 * A barangay: one row, naming its city, in place of the landmark file's point of the same name.
 * Picked, it is outlined as a city is, with no pin.
 */
export const AreaBarangayOutlined: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'tumana');
    // The landmarks may answer first: their point of it goes once the areas are in.
    await waitFor(async () => {
      await expect(canvas.getAllByRole('option')).toHaveLength(1);
      await expect(canvas.getByRole('option')).toHaveTextContent('TumanaBarangay · Marikina');
    });
    // The credit's words, then its link: the words are the line's own text.
    await expect(canvas.getByText('Areas', { selector: 'p' })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByRole('button', { name: 'Hide boundary' })).toBeVisible();
    await expect(canvas.getByText('Showing Tumana’s boundary.')).toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('[data-testid="search-mark"]')).toHaveLength(0);
  },
};

/** The area index would not load: the studio's places still show, with a way to try again. */
export const AreasFailed: Story = {
  args: { loadAreas: { ...AREAS, index: () => Promise.reject(new Error('offline')) } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await expect(await canvas.findByText('Areas didn’t load.')).toBeVisible();
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Cubao');
  },
};

const EDITOR_ID = 'editor-1';

/** Three earlier picks, newest first: a hintuan, a city and a landmark. */
const RECENTS: RecentSearch[] = [
  {
    key: 'place:cubao',
    icon: 'hintuan',
    label: 'Cubao',
    detail: 'Hintuan',
    line: null,
    point: [121.054, 14.619],
    target: { type: 'hotspot', hotspotId: 'h1' },
  },
  {
    key: 'area:r146949',
    icon: 'city',
    label: 'Marikina',
    detail: 'City',
    line: null,
    point: [121.10558, 14.64096],
    target: {
      type: 'area',
      area: {
        id: 'r146949',
        name: 'Marikina',
        kind: 'city',
        bbox: [121.07437, 14.61773, 121.13503, 14.67579],
        label: [121.10558, 14.64096],
      },
    },
  },
  {
    key: 'landmark:w1',
    icon: 'place',
    label: 'Ayala Malls TriNoma',
    detail: 'Mall',
    line: null,
    point: [121.0335, 14.6535],
    target: { type: 'point' },
  },
];

/** The signed-in editor's recent searches as the story starts, taken away after it. */
const withRecents = (recents: readonly RecentSearch[]) => () => {
  localStorage.setItem(recentSearchesKey(EDITOR_ID), JSON.stringify(recents));
  return () => localStorage.removeItem(recentSearchesKey(EDITOR_ID));
};

/**
 * Focused with nothing typed (state 2): the editor's recent searches, newest first, then the tip.
 * ↓ and ↵ pick one again: a hotspot's card opens, and its name goes in the field.
 */
export const RecentSearches: Story = {
  args: { isSignedIn: true, editorId: EDITOR_ID },
  beforeEach: withRecents(RECENTS),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(field(canvasElement));
    const list = canvas.getByRole('listbox', { name: 'Recent' });
    await expect(within(list).getAllByRole('option')).toHaveLength(3);
    await expect(canvas.getByRole('button', { name: 'Clear all recent searches' })).toBeVisible();
    await expect(canvas.getByText(/Paste coordinates, or a Google Maps/)).toBeVisible();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect(args.onOpenHotspot).toHaveBeenCalledWith('h1');
    await expect(field(canvasElement)).toHaveValue('Cubao');
  },
};

/**
 * Each recent search has a ✕ of its own; Delete or Backspace takes the one the arrows are on off
 * too, as the list's description says. The caret stays in the field.
 */
export const ForgetRecentSearches: Story = {
  args: { isSignedIn: true, editorId: EDITOR_ID },
  beforeEach: withRecents(RECENTS),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(field(canvasElement));
    await expect(canvas.getByRole('listbox', { name: 'Recent' })).toHaveAccessibleDescription(
      'Press Delete to remove a recent search.',
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove Ayala Malls TriNoma from recent' }),
    );
    await expect(canvas.getAllByRole('option')).toHaveLength(2);
    await expect(field(canvasElement)).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Delete}');
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    await expect(canvas.getByText('Removed Cubao from recent searches')).toBeInTheDocument();
    await expect(canvas.getAllByRole('option')[0]).toHaveTextContent('Marikina');
    await userEvent.keyboard('{ArrowDown}{Backspace}');
    await expect(canvas.queryByRole('option')).toBeNull();
  },
};

/** Clear all takes every recent search, kept ones too, the caret back in the field. */
export const ClearRecentSearches: Story = {
  args: { isSignedIn: true, editorId: EDITOR_ID },
  beforeEach: withRecents(RECENTS),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(field(canvasElement));
    await userEvent.click(canvas.getByRole('button', { name: 'Clear all recent searches' }));
    await expect(canvas.queryByRole('option')).toBeNull();
    await expect(canvas.getByText('Recent searches cleared')).toBeInTheDocument();
    await expect(localStorage.getItem(recentSearchesKey(EDITOR_ID))).toBeNull();
    await expect(field(canvasElement)).toHaveFocus();
  },
};

/** A pick is remembered for the editor: the field cleared, it is the first recent search. */
export const RemembersAPick: Story = {
  args: { isSignedIn: true, editorId: EDITOR_ID },
  beforeEach: withRecents([]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvasElement, 'trinoma', 'Ayala Malls');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(field(canvasElement)).toHaveFocus();
    const list = canvas.getByRole('listbox', { name: 'Recent' });
    await expect(within(list).getAllByRole('option')[0]).toHaveTextContent('Ayala Malls TriNoma');
  },
};

/** Pasted coordinates are remembered too, by what they are, and go there again. */
export const RemembersAPastedSpot: Story = {
  args: { isSignedIn: true, editorId: EDITOR_ID },
  beforeEach: withRecents([]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, '14.6535, 121.0335');
    await userEvent.keyboard('{Enter}');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    const list = canvas.getByRole('listbox', { name: 'Recent' });
    await userEvent.click(within(list).getByRole('option', { name: /14\.65350, 121\.03350/ }));
    await expect(field(canvasElement)).toHaveValue('14.65350, 121.03350');
    await expect(canvas.getByTestId('search-picked')).toHaveTextContent('A pasted spot');
  },
};

/** Signed out: no recent searches are kept, so none show before typing. */
export const SignedOutNoRecents: Story = {
  beforeEach: withRecents(RECENTS),
  play: async ({ canvasElement }) => {
    await userEvent.click(field(canvasElement));
    await expect(within(canvasElement).queryByRole('listbox', { name: 'Recent' })).toBeNull();
  },
};

/** Typing (state 3): the results in their groups, Para's own transit first, the match in bold. */
export const GroupedResults: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    const places = await canvas.findByRole('group', { name: 'Places' });
    const transit = canvas.getByRole('group', { name: 'Transit' });
    await expect(transit.compareDocumentPosition(places)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await expect(within(transit).getByText('Cubao', { selector: 'strong' })).toBeVisible();
    await expect(within(places).getByRole('option')).toHaveTextContent('Mercury Drug Cubao Expo');
    // The field keeps focus, so the count is said in the search's status.
    await waitFor(() => expect(canvas.getByText('2 results')).toBeInTheDocument());
    await expect(canvas.getByRole('radio', { name: 'All' })).toBeChecked();
  },
};

/**
 * The arrows go through every group's rows in turn, round from the last to the first; ↵ picks
 * the row they are on. Esc closes the list, and a second Esc clears the field.
 */
export const KeyboardThroughGroups: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const input = field(canvasElement);
    await userEvent.type(input, 'cubao');
    await canvas.findByRole('group', { name: 'Places' });
    const [first, second] = canvas.getAllByRole('option');
    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', first.id);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', first.id);
    await userEvent.keyboard('{ArrowUp}');
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    await expect(input).toHaveValue('Mercury Drug Cubao Expo');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveValue('');
  },
};

/** A scope chip on (state 4): only its group is listed, with no heading; the caret stays. */
export const ScopeChipOn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await canvas.findByRole('group', { name: 'Places' });
    await userEvent.click(canvas.getByText('Places', { selector: 'label' }));
    await expect(canvas.getByRole('radio', { name: 'Places' })).toBeChecked();
    await expect(canvas.queryByRole('group', { name: 'Transit' })).toBeNull();
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    await expect(canvas.queryByText('Places', { selector: 'span' })).toBeNull();
    await expect(field(canvasElement)).toHaveFocus();
  },
};

/** Under a chip with none of its kind: it says so, not "check the spelling". */
export const ScopeChipNothingFound: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'cubao');
    await canvas.findByRole('group', { name: 'Places' });
    await userEvent.click(canvas.getByText('Streets', { selector: 'label' }));
    await expect(canvas.getByText('Try another kind, or All.')).toBeVisible();
    await expect(canvas.queryByText(/Check the spelling/)).toBeNull();
  },
};

/** Esc with nothing typed and nothing listed (signed out) is not the search's: it goes on. */
export const EscapeLetThrough: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(field(canvasElement));
    const seen: boolean[] = [];
    const note = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
    document.addEventListener('keydown', note);
    await userEvent.keyboard('{Escape}');
    document.removeEventListener('keydown', note);
    await expect(seen).toEqual([false]);
  },
};

/** "/" anywhere but another field puts the caret in the search. */
export const SlashFocuses: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.keyboard('/');
    await expect(field(canvasElement)).toHaveFocus();
    await expect(field(canvasElement)).toHaveValue('');
  },
};

const LONG_NAMES = [
  'Araneta City Cyberpark Integrated Bus Terminal, Gate 2 near the Gateway Mall 2 entrance',
  'Cubao Terminal for Jeepneys to Cainta, Taytay and Antipolo by way of Ortigas Extension',
  'Kamuning Terminal',
  'Farmers Plaza Terminal',
  'New Frontier Terminal',
].map((name, at) => ({
  ...hotspot(`long-${at}`, name, '', [121.05 + at / 1000, 14.62]),
  kind: 'terminal' as const,
}));

/**
 * Long names are shown whole, on as many lines as they take, the kind under them; a group with more than it lists says
 * "View all (N)", which turns its chip on.
 */
export const LongNames: Story = {
  args: { hotspots: LONG_NAMES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'terminal');
    await expect(await canvas.findByText('View all (5)')).toBeVisible();
    await expect(canvas.getAllByRole('option')).toHaveLength(4);
    await userEvent.click(canvas.getByText('View all (5)'));
    await expect(canvas.getByRole('radio', { name: 'Transit' })).toBeChecked();
    await expect(canvas.getAllByRole('option')).toHaveLength(5);
  },
};
