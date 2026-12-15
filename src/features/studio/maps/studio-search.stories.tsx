import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { Hotspot } from '@/features/routes/model/hotspots';
import type { LandmarkFileRead } from '@/features/routes/published/fetch-landmarks';
import type { AreaLoaders } from '@/features/routes/search/use-areas';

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

/**
 * The search on a real map, so its dot can be seen: an empty inline style stands in for the
 * basemap, so the story fetches no tiles (as LandmarkPin's do).
 */
function OnAnEmptyMap(props: Omit<ComponentProps<typeof StudioSearch>, 'map'>) {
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
    <>
      <div ref={containerRef} className="absolute inset-0" />
      <StudioSearch {...props} map={map} />
    </>
  );
}

const meta = {
  title: 'Features/Studio/StudioSearch',
  component: StudioSearch,
  args: {
    map: null,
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
  },
  // The studio's map box at a computer's size: the bar shows from @float up.
  decorators: [
    (Story) => (
      <WithDrafts>
        <div className="@container relative h-120 w-275 bg-surface-tertiary">
          <Story />
        </div>
      </WithDrafts>
    ),
  ],
} satisfies Meta<typeof StudioSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

const field = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('combobox', { name: 'Search places' });

/** At rest: the field at the top of the map. */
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

/** While a line is drawn: a hotspot chosen only moves the camera; no card opens (decision 46). */
export const WhileDrawing: Story = {
  args: { isDrawing: true },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao');
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await expect(field(canvasElement)).toHaveValue('');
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
    await expect(field(canvasElement)).toHaveValue('');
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

/** Signed in: a new place still in a draft is found, marked "Draft"; it has no card yet, so none opens. */
export const Draft: Story = {
  args: { isSignedIn: true },
  play: async ({ args, canvasElement }) => {
    await userEvent.type(field(canvasElement), 'litex');
    const [row] = within(canvasElement).getAllByRole('option');
    await expect(row).toHaveTextContent('LitexDraft');
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
  },
};

/** Signed out: no drafts are read, so the draft place is not found. */
export const SignedOutNoDrafts: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.type(field(canvasElement), 'litex');
    await expect(
      await within(canvasElement).findByText('No place called ‘litex’ yet', {
        selector: 'p:not([role])',
      }),
    ).toBeVisible();
  },
};

/** The Contributors map: no cards there, so a hotspot chosen only moves the camera. */
export const ContributorsMap: Story = {
  args: { onOpenHotspot: undefined },
  play: async ({ canvasElement }) => {
    await userEvent.type(field(canvasElement), 'cubao');
    await userEvent.keyboard('{Enter}');
    await expect(field(canvasElement)).toHaveValue('');
  },
};

/**
 * The dot a landmark leaves stays: no timer takes it. Typing again takes it away, and so does
 * Escape with nothing typed; another pick puts it back.
 */
export const TheDotStays: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const dots = () => canvasElement.querySelectorAll('[data-testid="search-mark"]');
    const pickTrinoma = async () => {
      await userEvent.type(field(canvasElement), 'trinoma');
      await waitFor(() =>
        expect(within(canvasElement).getAllByRole('option')[0]).toHaveTextContent('Ayala Malls'),
      );
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(dots()).toHaveLength(1));
    };
    await pickTrinoma();
    await userEvent.type(field(canvasElement), 'c');
    await expect(dots()).toHaveLength(0);
    await userEvent.clear(field(canvasElement));
    await pickTrinoma();
    await userEvent.keyboard('{Escape}');
    await expect(dots()).toHaveLength(0);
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
    await expect(canvas.queryByText(/No place called/)).toBeNull();
    await expect(canvas.queryByText('Look up in Google Maps')).toBeNull();
    await expect(canvas.queryByText(/^Stores/)).toBeNull();
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpenHotspot).not.toHaveBeenCalled();
    await expect(field(canvasElement)).toHaveValue('');
  },
};

/** Coordinates chosen on a map: the camera goes there and leaves the search's dot. */
export const PastedCoordinatesLeaveADot: Story = {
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
    await expect(canvas.queryByText(/No place called/)).toBeNull();
  },
};

/** A map link with no point in it: the editor is asked for the coordinates. */
export const PastedLinkWithNoSpot: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, 'https://www.google.com/maps/place/Quiapo+Church');
    await expect(
      await canvas.findByText('This link has no spot in it. Paste the coordinates instead.'),
    ).toBeVisible();
    await expect(canvas.queryByRole('option')).toBeNull();
    await expect(canvas.queryByText(/No place called/)).toBeNull();
  },
};

/** A point outside the Philippines (here a swapped pair) goes nowhere, and says why. */
export const PastedOutsideThePhilippines: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await paste(canvasElement, '121.0335, 14.6535');
    await expect(
      await canvas.findByText('That spot is outside the Philippines. Check the coordinates.'),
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
 * boundary" under the field takes the outline away, focus back in the field.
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
  },
};

/**
 * A barangay: one row, naming its city, in place of the landmark file's point of the same name.
 * Picked, it gets the search's dot and no outline.
 */
export const AreaBarangayDot: Story = {
  render: (args) => <OnAnEmptyMap {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(field(canvasElement), 'tumana');
    await waitFor(() =>
      expect(canvas.getAllByRole('option')[0]).toHaveTextContent('TumanaBarangay · Marikina'),
    );
    await expect(canvas.getAllByRole('option')).toHaveLength(1);
    // The credit's words, then its link: the words are the line's own text.
    await expect(canvas.getByText('Areas', { selector: 'p' })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('[data-testid="search-mark"]')).toHaveLength(1),
    );
    await expect(canvas.queryByRole('button', { name: 'Hide boundary' })).toBeNull();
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
