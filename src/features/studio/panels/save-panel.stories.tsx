import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { RouteRow, DirectionRow } from '@/features/routes/model/routes';
import { createQueryClient } from '@/shared/lib/query-client';
import { M_PER_DEG, type LngLat, type Segment } from '@/shared/utils/geo';

import { RouteFormFrame } from './route-form-frame';
import { SavePanel } from './save-panel';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';
import { signboardLibraryKeys } from '../data/signboard-library-keys';
import { sampleDrawing } from '../drawing/sample-drawing';
import type { Drawing } from '../drawing/use-drawing';
import type { PickedEnds } from '../drawing/use-picked-ends';

/** Two terminals, one near each end of the sample line, so the pickers have something to guess. */
function terminal(id: string, name: string, at: LngLat): HotspotRow {
  const [x, y] = at;
  const d = 0.0003;
  return {
    id,
    name,
    informal: null,
    aliases: [],
    kind: 'terminal',
    point: { type: 'Point', coordinates: at },
    area: {
      type: 'Polygon',
      coordinates: [
        [
          [x - d, y - d],
          [x + d, y - d],
          [x + d, y + d],
          [x - d, y + d],
          [x - d, y - d],
        ],
      ],
    },
    note: null,
    createdAt: '2026-09-21T00:00:00Z',
  };
}

const hotspots: HotspotRow[] = [
  {
    ...terminal('sample-tala', 'Tala Jeepney Terminal', [121.043326, 14.742006]),
    informal: 'Tala',
  },
  {
    ...terminal('sample-fairview', 'SM Fairview Terminal A', [121.0424, 14.741507]),
    informal: 'SM Fairview',
  },
];

/**
 * A drawing through three points. Sample data only: a story has no Supabase client, so pressing a save here shows an error and writes nothing.
 */
function drawing(segments: Segment[]): Drawing {
  const controlPoints: LngLat[] = [
    [121.043326, 14.742006],
    [121.04184, 14.742003],
    [121.0424, 14.741507],
  ];
  // Joined, as the drawing's line is: the open sample line is not closed.
  return sampleDrawing({ controlPoints, line: controlPoints, segments, metres: 640 });
}

/** The panel over a drawing that keeps the ends and the ikot tick picked in it, as the real one does. */
function PanelOverDrawing({ draw, ...props }: ComponentProps<typeof SavePanel>) {
  const [pickedEnds, setPickedEnds] = useState<PickedEnds>({ start: null, end: null });
  const pickEnd = (end: 'start' | 'end', id: string) =>
    setPickedEnds((was) => ({ ...was, [end]: id }));
  const [pickedLoop, pickLoop] = useState<boolean | null>(null);
  return <SavePanel {...props} draw={{ ...draw, pickedEnds, pickEnd, pickedLoop, pickLoop }} />;
}

const routed = (streets?: Segment['streets']): Segment => ({
  snap: 'snapped',
  coordinates: [
    [121.043326, 14.742006],
    [121.04184, 14.742003],
  ],
  streets,
});

/**
 * A query client, holding the route's stored draft when there is one, or the read of a route that
 * has none (`noDraftOf`, its id), so the signboards beside the map show without a request. The
 * direction edited is approved as it is drawn, so nothing is changed until the story changes it.
 */
function clientWith(
  draft: DraftRow | undefined,
  noDraftOf: string | undefined,
  { draw, existing }: ComponentProps<typeof SavePanel>,
) {
  const client = createQueryClient();
  if (draft) client.setQueryData(reviewKeys.draftOf('route', draft.subject_id), draft);
  if (noDraftOf) {
    // Fresh for good: a story has no database to read it again from on mount.
    client.setQueryDefaults(reviewKeys.draftOf('route', noDraftOf), { staleTime: Infinity });
    client.setQueryData(reviewKeys.draftOf('route', noDraftOf), null);
  }
  // Edit Route has a signboard editor only on a database without the signboard library.
  client.setQueryDefaults(signboardLibraryKeys.all, { staleTime: Infinity });
  client.setQueryData(signboardLibraryKeys.all, { isInPlace: false });
  if (existing) client.setQueryData(reviewKeys.approvedDrawingOf(existing.id), draw);
  return client;
}

/** The babaan guide's fold: under the points of a new route only. */
const babaanGuide = (canvas: ReturnType<typeof within>) =>
  canvas.queryByRole('button', { name: 'Drawing the last stop (babaan)' });

/** Opens the end's list and picks a place in it. */
async function chooseEnd(
  canvas: ReturnType<typeof within>,
  end: 'save-head' | 'save-tail',
  place: string,
) {
  await userEvent.click(canvas.getByTestId(end));
  const list = within(canvas.getByTestId('end-chooser'));
  await userEvent.click(list.getByRole('button', { name: new RegExp(`^${place}`) }));
}

/** The footer's save, the form's submit. */
const saveButton = (canvas: ReturnType<typeof within>) =>
  canvas.getByRole('button', { name: 'Save as draft' });

const meta = {
  title: 'Features/Studio/SavePanel',
  component: SavePanel,
  // A phone's sheet along the map's foot, so give it a map-sized box. The
  // `beside` parameter floats it over the map's side instead, as on a computer.
  // Publish asks the review queries, so the panel sits under a query client of its own. The
  // `storedDraft` parameter puts a draft of the route in it, as Edit route's read leaves one.
  decorators: [
    (Story, ctx) => (
      <QueryClientProvider
        client={clientWith(ctx.parameters.storedDraft, ctx.parameters.noDraftOf, ctx.args)}
      >
        <Story />
      </QueryClientProvider>
    ),
    (Story, ctx) => (
      <div data-draw-host className="relative h-176 overflow-clip bg-neutral-200">
        <RouteFormFrame step={ctx.args.step ?? 'details'} isPhone={!ctx.parameters.beside}>
          <Story />
        </RouteFormFrame>
      </div>
    ),
  ],
  parameters: { layout: 'fullscreen' },
  render: (args, ctx) => <PanelOverDrawing {...args} isPhone={!ctx.parameters.beside} />,
  args: {
    draw: drawing([
      routed([{ name: 'Sinai Street', metres: 160 }]),
      routed([
        { name: 'Sinai Street', metres: 60 },
        { name: 'Assyria Street', metres: 55 },
      ]),
    ]),
    existing: null,
    route: null,
    hotspots,
    onNext: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof SavePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A new route, every stretch routed since street names were recorded; the babaan guide under its points. */
export const WithStreetNames: Story = {
  play: async ({ canvasElement }) => {
    await expect(babaanGuide(within(canvasElement))).toBeVisible();
  },
};

/** One stretch drawn straight: the list says so rather than running across it. */
export const WithAStraightStretch: Story = {
  args: {
    draw: drawing([
      routed([{ name: 'Sinai Street', metres: 160 }]),
      {
        snap: 'freehand',
        coordinates: [
          [121.04184, 14.742003],
          [121.0424, 14.741507],
        ],
      },
    ]),
  },
};

/** A route saved before names were recorded: no list, and a hint how to get one. */
export const RoutedBeforeNames: Story = {
  args: { draw: drawing([routed(), routed()]) },
};

const hintuan = (
  id: string,
  name: string,
  at: LngLat,
  informal: string | null = null,
): HotspotRow => ({
  ...terminal(id, name, at),
  kind: 'hintuan',
  informal,
});
/**
 * Two terminals and eleven hintuans: five boxes at SM Fairview (one typed "SM fairview"), two
 * each named Lagro and Fatima, Robinson and Malaria. An end's list must show six places, never a
 * box name.
 */
export const ManyBoxesOnePlace: Story = {
  args: {
    hotspots: [
      ...hotspots,
      hintuan('h1', 'Fairview Teraccess', [121.0426, 14.7412], 'SM Fairview'),
      hintuan('h2', 'Fairview Teraccess', [121.0428, 14.7413], 'SM Fairview'),
      hintuan('h3', 'SM Fairview Main Babaan', [121.043, 14.7414], 'SM Fairview'),
      hintuan('h4', 'SM Fairview Public Transport Terminal', [121.0422, 14.7416], 'SM Fairview'),
      hintuan('h5', 'SM fairview', [121.0421, 14.7411]),
      hintuan('h6', 'Lagro', [121.06, 14.74]),
      hintuan('h7', 'Lagro', [121.061, 14.74]),
      hintuan('h8', 'Fatima', [121.05, 14.75]),
      hintuan('h9', 'Fatima', [121.051, 14.75]),
      hintuan('h10', 'Robinson', [121.0432, 14.7418]),
      hintuan('h11', 'Malaria', [121.07, 14.76], 'Malaria'),
    ],
  },
};

/** The route the return-trip stories add a direction to. */
const talaFairview: RouteRow = {
  id: 'sample-route',
  signboard: null,
  routeCode: null,
  shortName: null,
  longName: null,
  mode: 'jeepney',
  fareNote: null,
  fareAsOf: null,
  headHotspotId: 'sample-tala',
  tailHotspotId: 'sample-fairview',
  via: null,
};

/** The sample line, drawn the other way: from SM Fairview back to Tala. */
function drawingBack(): Drawing {
  const d = drawing([
    routed([{ name: 'Assyria Street', metres: 55 }]),
    routed([{ name: 'Sinai Street', metres: 160 }]),
  ]);
  const controlPoints = [...d.controlPoints].reverse();
  return { ...d, controlPoints, line: controlPoints };
}

/**
 * Tala – SM Fairview exists with its outbound drawn; this is its return trip,
 * drawn from SM Fairview. The route's ends are locked.
 */
export const TheReturnTrip: Story = {
  args: { route: talaFairview, slotReversed: true, draw: drawingBack() },
  play: async ({ canvasElement }) => {
    // The ends are the route's: no last stop to pick, so no babaan guide.
    await expect(babaanGuide(within(canvasElement))).toBeNull();
  },
};

/** The same slot, but the line was started from Tala again: warned, not blocked. */
export const ReturnTripDrawnFromTheWrongEnd: Story = {
  args: { route: talaFairview, slotReversed: true },
};

/**
 * Two hintuans drawn across the sample line, one far from it: the panel lists
 * the two, in the order the line reaches them, and not the third — the same
 * rule the save applies.
 */
export const PassesThroughHintuans: Story = {
  args: {
    hotspots: [
      ...hotspots,
      hintuan('h-on-1', 'Barracks', [121.0428, 14.742005]),
      hintuan('h-on-2', 'Malaria', [121.0421, 14.741995]),
      hintuan('h-off', 'Nowhere Near', [121.045, 14.745]),
    ],
  },
};

/** A small box, centred `metres` north of the sample line, with its near edge `metres` away. */
const roadside = (
  id: string,
  name: string,
  lng: number,
  metres: number,
  informal: string | null = null,
): HotspotRow => {
  const half = 0.00005; // ≈ 5.5 m
  const edge = 14.742005 + metres / M_PER_DEG;
  const s = hintuan(id, name, [lng, edge + half * Math.sign(metres)], informal);
  s.area = {
    type: 'Polygon',
    coordinates: [
      [
        [lng - 0.0001, edge],
        [lng + 0.0001, edge],
        [lng + 0.0001, edge + 2 * half * Math.sign(metres)],
        [lng - 0.0001, edge + 2 * half * Math.sign(metres)],
        [lng - 0.0001, edge],
      ],
    ],
  };
  return s;
};

/**
 * The way hintuans are really drawn: on the roadside, not across the road.
 * A box whose edge is 2 m from the line is passed; the one on the other
 * carriageway, 12 m away, is not — the 5 m rule tells the two sides apart.
 * The Fatima box has an informal name and shares its place with another box,
 * so it reads "Fatima – Fatima Church side".
 */
export const PassesBesideTheRoad: Story = {
  args: {
    hotspots: [
      ...hotspots,
      roadside('h-near', 'Fatima Church side', 121.0428, 2, 'Fatima'),
      roadside('h-far', 'Fatima', 121.0428, -12),
      roadside('h-near-2', 'Pangarap', 121.0422, 3),
    ],
  },
};

/** Tala – SM Fairview's outbound as the list holds it, for Edit route. */
const talaFairviewOut: DirectionRow = {
  id: 'sample-out',
  routeId: 'sample-route',
  name: 'Tala → SM Fairview',
  originTerminal: null,
  destinationTerminal: null,
  shape: null,
  reversed: false,
  confidence: 'drawn',
  updatedAt: '2026-09-21T00:00:00Z',
  route: { ...talaFairview, name: 'Tala – SM Fairview' },
};

/** A third place, and a route that already runs from it to SM Fairview. */
const lagro: HotspotRow = {
  ...terminal('sample-lagro', 'Lagro Terminal', [121.06, 14.74]),
  informal: 'Lagro',
};
const lagroFairviewOut: DirectionRow = {
  ...talaFairviewOut,
  id: 'sample-lagro-out',
  routeId: 'sample-route-2',
  name: 'Lagro → SM Fairview',
  route: {
    ...talaFairview,
    id: 'sample-route-2',
    headHotspotId: 'sample-lagro',
    name: 'Lagro – SM Fairview',
  },
};

/**
 * Edit route on a saved direction: Head, Tail, Via, Signboard, Mode and Fare note are open,
 * and the panel says a change is a change to both directions.
 */
export const EditRoute: Story = {
  args: {
    existing: talaFairviewOut,
    hotspots: [...hotspots, lagro],
    directions: [talaFairviewOut, lagroFairviewOut],
  },
  play: async ({ canvasElement }) => {
    // A Destination changed here is the route's, for both directions: no babaan guide.
    await expect(babaanGuide(within(canvasElement))).toBeNull();
  },
};

/**
 * A published route opened with Edit route, beside the map: its pill says Published and the
 * footer offers Unpublish, until the line or a field changes: then Not saved, with the saves.
 */
export const EditRoutePublished: Story = {
  parameters: { beside: true, noDraftOf: 'sample-route' },
  args: { ...EditRoute.args, isPublished: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Published');
    await expect(canvas.getByRole('button', { name: 'Unpublish' })).toBeVisible();
    await userEvent.type(canvas.getByLabelText('Via (if applicable)'), 'Zabarte');
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Not saved');
    await expect(canvas.getByRole('button', { name: 'Save as draft' })).toBeVisible();
  },
};

/**
 * Add signboard in Edit Route, beside the map: the direction's boards under its facts, a
 * placeholder until the owner draws it. On a phone the trip card keeps its own.
 */
export const EditRouteSignboards: Story = {
  parameters: { beside: true, noDraftOf: 'sample-route' },
  args: { ...EditRoute.args },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const editor = canvas.getByTestId('signboard-editor');
    await expect(editor).toHaveTextContent('Signboard · Papunta');
    await expect(within(editor).getByText('Add SVG')).toBeVisible();
  },
};

/**
 * A route with a draft stored for it (here another editor's, as no one is signed in): the Draft
 * pill under the heading, and Publish reads Approve.
 */
export const EditRouteWithDraft: Story = {
  parameters: {
    beside: true,
    storedDraft: {
      id: 'sample-draft',
      kind: 'route',
      subject_id: 'sample-route',
      is_new: false,
      base_revision: 3,
      revision: 1,
      status: 'draft',
      payload: {},
      note: null,
      editor_id: 'another-editor',
      created_at: '2026-11-09T08:00:00Z',
      updated_at: '2026-11-09T08:00:00Z',
      submitted_at: null,
    } satisfies DraftRow,
  },
  args: { ...EditRoute.args },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Draft');
    await expect(canvas.getByRole('button', { name: 'Approve' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Discard' })).toBeNull();
  },
};

/**
 * Unpublish refused (here, with no database to reach): the sidebar stays, and says why in an
 * alert the screen reader announces.
 */
export const EditRoutePublishedUnpublishRefused: Story = {
  parameters: { beside: true, noDraftOf: 'sample-route' },
  args: { ...EditRoute.args, isPublished: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Unpublish' }));
    const question = within(await canvas.findByTestId('confirm-dialog'));
    await userEvent.click(question.getByRole('button', { name: 'Unpublish' }));
    // The refusal makes the drafts read again, and Add signboard's read has no database here:
    // its own notice is an alert too. The Unpublish one is the other.
    const alerts = await canvas.findAllByRole('alert');
    const refused = alerts.find((alert) => !/signboards/.test(alert.textContent ?? ''));
    await expect(refused).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Unpublish' })).toBeEnabled();
  },
};

/** Edit route onto ends another route already has: refused in one sentence, before anything is written. */
export const EditRouteEndsTaken: Story = {
  args: EditRoute.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await chooseEnd(canvas, 'save-head', 'Lagro');
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(
      await canvas.findByText(/Another route already runs between these two places/),
    ).toBeVisible();
  },
};

/** Edit route with Head and Tail swapped: refused, since each direction keeps its way round against the head. */
export const EditRouteTurnedRound: Story = {
  args: EditRoute.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await chooseEnd(canvas, 'save-head', 'SM Fairview');
    await chooseEnd(canvas, 'save-tail', 'Tala');
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(canvas.getByTestId('save-reason')).toHaveTextContent(
      'The ends are the other way round',
    );
  },
};

/** A line round the sample ground that ends where it began, and the two places it passes. */
const ROUND: LngLat[] = [
  [121.043326, 14.742006],
  [121.0431, 14.7425],
  [121.0424, 14.7425],
  [121.0424, 14.741507],
  [121.0431, 14.7411],
  [121.043326, 14.742006],
];
function ikotDrawing(line: LngLat[] = ROUND): Drawing {
  const segments: Segment[] = line.slice(1).map((to, i) => ({
    snap: 'freehand',
    coordinates: [line[i], to],
  }));
  return sampleDrawing({ controlPoints: line, line, segments, metres: 1200 });
}

/** An ikot saved before, to be edited or to be named twice. */
const upIkot: DirectionRow = {
  id: 'sample-ikot-out',
  routeId: 'sample-ikot',
  name: 'UP – Ikot',
  originTerminal: null,
  destinationTerminal: null,
  shape: null,
  reversed: false,
  confidence: 'drawn',
  updatedAt: '2026-10-17T00:00:00Z',
  route: {
    ...talaFairview,
    id: 'sample-ikot',
    signboard: 'UP – Ikot',
    headHotspotId: null,
    tailHotspotId: null,
    isLoop: true,
    name: 'UP – Ikot',
  },
};

/**
 * A line closed on its own first point: the Ikot toggle starts ticked, there are no ends to pick,
 * the signboard is the name and is asked for, and the places it goes round are listed.
 */
export const NewIkot: Story = {
  args: { draw: ikotDrawing(), hotspots },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('checkbox', { name: /Ikot: goes round, no ends/ })).toBeChecked();
    await expect(canvas.queryByTestId('save-head')).toBeNull();
    await expect(canvas.getByRole('heading', { name: 'Route details' })).toBeVisible();
    await expect(canvas.getByTestId('save-timeline')).toHaveTextContent('Tala');
  },
};

/** No signboard: refused in one sentence, before anything is written. */
export const IkotWithoutASignboard: Story = {
  args: NewIkot.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(canvas.getByText(/An ikot is called by its Ikot name/)).toBeVisible();
    await expect(canvas.getByTestId('save-reason')).toHaveTextContent('Fix the Ikot name');
  },
};

/** The signboard another ikot has (to the fold): refused, with the way out. */
export const IkotSignboardTaken: Story = {
  args: { ...NewIkot.args, directions: [upIkot] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Ikot name'), ' up – IKOT');
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(await canvas.findByText(/Another ikot already has this signboard/)).toBeVisible();
  },
};

/** An open line, ticked by hand as an ikot: refused until it is closed on the map. */
export const OpenLineTickedAsAnIkot: Story = {
  args: { draw: drawing([routed([{ name: 'Sinai Street', metres: 160 }])]), hotspots },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('checkbox', { name: /Ikot/ })).not.toBeChecked();
    await userEvent.click(canvas.getByRole('checkbox', { name: /Ikot/ }));
    await userEvent.type(canvas.getByLabelText('Ikot name'), 'UP – Ikot');
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(
      await canvas.findByText(/An ikot ends where it began.+go back to the map and/),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Go back and close it' }));
    await expect(args.onBack).toHaveBeenCalled();
  },
};

/** Edit route on an ikot: the toggle is ticked and locked, there are no ends, and it says so. */
export const EditIkot: Story = {
  args: { draw: ikotDrawing(), existing: upIkot, hotspots, directions: [upIkot] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('checkbox', { name: /Ikot: goes round, no ends/ });
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeDisabled();
    await expect(canvas.getByRole('heading', { name: 'UP – Ikot' })).toBeVisible();
  },
};

/**
 * At a phone's width: a sheet along the foot with its saves always in sight, the line's name in a
 * card over the map's top.
 */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Back to the line' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Publish' })).toBeVisible();
  },
};

/** Beside the map on a computer: what stands of it under its heading, and the two saves. */
export const BesideTheMap: Story = {
  parameters: { beside: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('route-status')).toHaveTextContent('Not saved');
    await expect(canvas.getByRole('button', { name: 'Publish' })).toBeVisible();
  },
};

/** An ikot beside the map: Ikot name in Origin and Destination's place, then Via and Vehicle. */
export const BesideTheMapIkot: Story = {
  parameters: { beside: true },
  args: { existing: null },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('checkbox', { name: /Ikot: goes round, no ends/ }));
    const labels = [...canvasElement.querySelectorAll('label')].map((l) => l.textContent.trim());
    const fields = labels.filter((l) =>
      ['Ikot name', 'Via (if applicable)', 'Vehicle', 'Origin'].includes(l),
    );
    await expect(fields).toEqual(['Ikot name', 'Via (if applicable)', 'Vehicle']);
  },
};

/** Choosing where it starts: the places closest to the line first, a search, and the way back. */
export const ChoosingTheOrigin: Story = {
  parameters: { beside: true },
  args: { hotspots: [...hotspots, lagro] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('save-head'));
    await expect(canvas.getByRole('heading', { name: 'Choose the origin' })).toBeVisible();
    const search = canvas.getByRole('textbox', { name: 'Place' });
    await expect(search).toHaveFocus();
    const near = canvas.getByRole('region', { name: 'Near the line’s start' });
    await expect(within(near).getAllByRole('button')[0]).toHaveTextContent(/^Tala.*Terminal · /);
    await userEvent.type(search, 'nowhere');
    await expect(canvas.getByText('Nothing found for “nowhere”')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByTestId('save-head')).toHaveFocus();
  },
};

/** The same list on a phone, over most of the screen. */
export const PhoneChoosingTheDestination: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: ManyBoxesOnePlace.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('save-tail'));
    await expect(canvas.getByRole('heading', { name: 'Choose the destination' })).toBeVisible();
  },
};

/** No place at the line's end: its field says so, and the reason stays over the saves. */
export const NoDestination: Story = {
  parameters: { beside: true },
  args: { hotspots: hotspots.slice(0, 1) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('save-reason')).toBeVisible();
    await expect(saveButton(canvas)).toBeDisabled();
  },
};

/** Beside the map before the line is long enough: the footer's saves wait, and say why. */
export const BesideTheMapTooShort: Story = {
  parameters: { beside: true },
  args: {
    draw: {
      ...drawing([]),
      controlPoints: [[121.043326, 14.742006]],
      line: [[121.043326, 14.742006]],
      metres: 0,
    },
    saveBlocked: 'Add at least 2 points',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(saveButton(canvas)).toBeDisabled();
    await expect(canvas.getByText('Add at least 2 points')).toBeVisible();
  },
};

/** The first step with nothing drawn: where the first click goes, and the other ways to start. */
export const DrawingNothingYet: Story = {
  parameters: { beside: true },
  args: {
    step: 'drawing',
    draw: { ...drawing([]), controlPoints: [], line: [], metres: 0 },
    onStartFrom: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'New route' })).toBeVisible();
    await expect(canvas.getByText('Or start from')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Next: details' })).toBeNull();
  },
};

/** The first step with a line: its points and its numbers, a point's ✕, and the way on. */
export const DrawingALine: Story = {
  parameters: { beside: true },
  args: { step: 'drawing' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('draw-facts')).toHaveTextContent('Points3');
    // The ✕ comes with the row pointed at.
    await userEvent.hover(canvas.getByRole('button', { name: /^Point 2/ }));
    await userEvent.click(await canvas.findByRole('button', { name: /^Remove point 2/ }));
    await expect(args.draw.deleteSelected).toHaveBeenCalled();
    await userEvent.click(canvas.getByRole('button', { name: 'Next: details' }));
    await expect(args.onNext).toHaveBeenCalled();
  },
};

/** The first step once some of the line is drawn by hand: how it runs, in its numbers' place. */
export const DrawingByHand: Story = {
  parameters: { beside: true },
  args: { ...WithAStraightStretch.args, step: 'drawing' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('line-runs')).toHaveTextContent('Drawn by hand');
    await expect(canvas.queryByTestId('draw-facts')).toBeNull();
  },
};

/** The panel folded away by the tab at its edge, and back. */
export const FoldedAway: Story = {
  parameters: { beside: true },
  args: { step: 'drawing' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Fold the panel away' }));
    await expect(canvas.getByTestId('points-list')).not.toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Show the panel' }));
    await expect(canvas.getByTestId('points-list')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Fold the panel away' }));
  },
};

/** A phone's sheet while drawing: the line in two rows, opened on its points by the handle. */
export const PhoneDrawing: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: { step: 'drawing' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('3 points')).toBeVisible();
    await expect(canvas.queryByTestId('points-list')).toBeNull();
    const [handle] = canvas.getAllByRole('button', { name: 'Show the points' });
    await userEvent.click(handle);
    await expect(canvas.getByTestId('points-list')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Hide the points' }));
  },
};
