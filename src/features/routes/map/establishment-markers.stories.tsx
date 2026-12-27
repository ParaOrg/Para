import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef } from 'react';
import { expect, within } from 'storybook/test';

import { cn } from '@/shared/utils/cn';

import { EXTRA_MIN_ZOOM } from './establishment-extra';
import type { EstablishmentFamily } from './establishment-families';
import { markerImage } from './establishment-images';
import {
  ESTABLISHMENT_KINDS,
  EXTRA_FAMILY,
  EXTRA_KIND_GLYPH,
  OVERTURE_ONLY_GLYPH_FAMILY,
  TERMINAL_FAMILY,
  TERMINAL_GLYPH,
  TERMINAL_NAME_ZOOM,
  TIER_ZOOM,
  type EstablishmentGlyph,
} from './establishment-kinds';
import { SMALL_LODGING_ZOOM } from './establishment-overture';
import { LANDMARK_LOOK, NO_HANDOVER_ZOOM } from './landmark-kinds';
import { LANDMARK_MIN_ZOOM } from './landmark-markers';
import { TERMINAL_MARKER_ZOOM } from './terminal-markers';

/** The malls (tier 0): drawn as the map first shows one, with its name. */
const MALLS = ESTABLISHMENT_KINDS.filter((kind) => kind.tier === 0);
/** A mall's name, as the map writes it beside the marker. */
const MALL_NAME = 'SM City Fairview';
/** Every other glyph once, in the kinds' order: what the map can draw. */
const GLYPHS = [
  ...new Set(ESTABLISHMENT_KINDS.filter((kind) => kind.tier > 0).map((kind) => kind.glyph)),
];
/** A name in its family's darker shade, as the map writes it (FAMILY_TEXT_COLOUR's tokens). */
const FAMILY_TEXT = {
  food: 'text-map-establishment-food-content',
  shopping: 'text-map-establishment-shopping-content',
  money: 'text-map-establishment-money-content',
  health: 'text-map-establishment-health-content',
  education: 'text-map-establishment-education-content',
  transport: 'text-map-establishment-transport-content',
  services: 'text-map-establishment-services-content',
  safety: 'text-map-establishment-safety-content',
  park: 'text-map-establishment-park-content',
} satisfies Record<EstablishmentFamily, string>;

/**
 * What a glyph's row stands for when another tier draws the same glyph: the tiles' values of the
 * kinds the row lists (the shop's is the department store; the mall has its own row). Else nothing.
 */
function sharedBy(glyph: EstablishmentGlyph): string | null {
  const tiers = new Set(ESTABLISHMENT_KINDS.filter((k) => k.glyph === glyph).map((k) => k.tier));
  if (tiers.size < 2) return null;
  const values = ESTABLISHMENT_KINDS.filter((kind) => kind.glyph === glyph && kind.tier > 0)
    .flatMap((kind) => [...(kind.classes ?? []), ...(kind.subclasses ?? [])])
    .map((value) => value.replaceAll('_', ' '));
  return values.join(', ');
}

/** The places the basemap's tiles lack, from Para's own files (establishment-extra.ts). */
const EXTRAS = Object.entries(EXTRA_KIND_GLYPH);
/** The glyphs only Overture's places use: a place to stay (establishment-overture.ts). */
const OVERTURE_ONLY = Object.entries(OVERTURE_ONLY_GLYPH_FAMILY).filter(
  (entry): entry is [EstablishmentGlyph, NonNullable<(typeof entry)[1]>] => entry[1] !== undefined,
);

/** The big places named from city zoom, each kind's marker (landmark-kinds.ts). */
const LANDMARKS = Object.entries(LANDMARK_LOOK);
/** A sample name for each landmark kind, written in its family's colour like the map does. */
const LANDMARK_NAMES = {
  airport: 'NAIA',
  'airport-terminal': 'NAIA Terminal 3',
  mall: 'SM Megamall',
  university: 'University of the Philippines Diliman',
  hospital: 'Philippine General Hospital',
  park: 'Quezon Memorial Circle',
} satisfies Record<keyof typeof LANDMARK_LOOK, string>;
const LANDMARK_NAME_OF: Record<string, string | undefined> = LANDMARK_NAMES;
/** A zoom as the legend writes it, to a hundredth at most. */
const zoomText = (zoom: number) => String(Number(zoom.toFixed(2)));
/** Where a landmark gives way, in words. */
const untilText = (zoom: number) =>
  zoom === NO_HANDOVER_ZOOM ? 'at every zoom closer' : `until zoom ${zoomText(zoom)}`;

interface MarkerProps {
  glyph: EstablishmentGlyph;
}

/** One marker as the map gets it: the same image, drawn on a canvas at twice its size. */
function Marker({ glyph }: MarkerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = markerImage(glyph);
    const canvas = canvasRef.current;
    if (!image || !canvas) return;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')?.putImageData(image, 0, 0);
  }, [glyph]);
  return <canvas ref={canvasRef} className="size-5" aria-hidden="true" />;
}

/**
 * The establishments' legend: each kind's marker, its family and from which zoom it shows. A
 * placeholder after Apple Maps' pattern until the owner's Figma; the colours are the
 * Map/Establishment/… tokens, the glyphs Maki's and Temaki's (CC0).
 */
function EstablishmentLegend() {
  return (
    <ul className="grid gap-2 p-4 text-sm text-content-primary">
      {MALLS.map((kind) => (
        <li key={`${kind.glyph}-${kind.tier}`} className="flex items-center gap-3">
          <Marker glyph={kind.glyph} />
          <span className={cn(FAMILY_TEXT[kind.family], 'italic')}>{MALL_NAME}</span>
          <span>
            a mall: {kind.family}, a district&apos;s landmark, the marker and its name together from
            zoom {zoomText(TIER_ZOOM[kind.tier])}
          </span>
        </li>
      ))}
      {GLYPHS.map((glyph) => {
        const kind = ESTABLISHMENT_KINDS.find((k) => k.glyph === glyph && k.tier > 0);
        if (!kind) return null;
        const shared = sharedBy(glyph);
        return (
          <li key={glyph} className="flex items-center gap-3">
            <Marker glyph={glyph} />
            <span>
              {glyph}
              {shared && ` (${shared})`}: {kind.family}, the marker and its name together from zoom{' '}
              {zoomText(TIER_ZOOM[kind.tier])}
            </span>
          </li>
        );
      })}
      {EXTRAS.map(([kind, glyph]) => (
        <li key={glyph} className="flex items-center gap-3">
          <Marker glyph={glyph} />
          <span>
            {glyph}: {kind}, {EXTRA_FAMILY}, from Para&apos;s own files, the marker and its name
            together from zoom {zoomText(EXTRA_MIN_ZOOM)}
          </span>
        </li>
      ))}
      {OVERTURE_ONLY.map(([glyph, family]) => (
        <li key={glyph} className="flex items-center gap-3">
          <Marker glyph={glyph} />
          <span>
            {glyph}: {family}, Overture&apos;s hotels from zoom {zoomText(EXTRA_MIN_ZOOM)}, its
            smaller places to stay from {zoomText(SMALL_LODGING_ZOOM)}, each with its name
          </span>
        </li>
      ))}
      {LANDMARKS.map(([kind, look]) => (
        <li key={kind} className="flex items-center gap-3">
          <Marker glyph={look.glyph} />
          <span className={cn(FAMILY_TEXT[look.family], 'italic')}>{LANDMARK_NAME_OF[kind]}</span>
          <span>
            {kind}: {look.family}, a landmark named from zoom {LANDMARK_MIN_ZOOM} as its size earns
            it, {untilText(look.untilZoom)}
          </span>
        </li>
      ))}
      <li className="flex items-center gap-3">
        <Marker glyph={TERMINAL_GLYPH} />
        <span>
          {TERMINAL_GLYPH}: OpenStreetMap&apos;s jeepney, UV and bus terminals, {TERMINAL_FAMILY}, a
          shade smaller, the marker from zoom {TERMINAL_MARKER_ZOOM.toFixed(2)}, its name from{' '}
          {TERMINAL_NAME_ZOOM}
        </span>
      </li>
    </ul>
  );
}

const meta = {
  title: 'Features/Routes/EstablishmentMarkers',
  component: EstablishmentLegend,
} satisfies Meta<typeof EstablishmentLegend>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Legend: Story = {
  play: async ({ canvasElement }) => {
    const count =
      MALLS.length + GLYPHS.length + EXTRAS.length + OVERTURE_ONLY.length + LANDMARKS.length + 1;
    await expect(canvasElement.querySelectorAll('li')).toHaveLength(count);
    await expect(canvasElement.querySelectorAll('canvas')).toHaveLength(count);
    const mall = within(canvasElement).getByText(MALL_NAME).closest('li');
    await expect(mall).toHaveTextContent(`together from zoom ${zoomText(TIER_ZOOM[0])}`);
    await expect(within(canvasElement).getByText(/^shop \(department store\)/)).toBeVisible();
    await expect(within(canvasElement).getByText(/^pharmacy: health/)).toHaveTextContent(
      `the marker and its name together from zoom ${zoomText(TIER_ZOOM[3])}`,
    );
    await expect(within(canvasElement).getByText(/^park: park, a landmark/)).toBeVisible();
  },
};
