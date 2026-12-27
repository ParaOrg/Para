import type { Meta, StoryObj } from '@storybook/react-vite';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { Switch } from '@/design-system/primitives/switch';

import { LocateTool } from './locate-tool';
import { MapTools } from './map-tools';
import { setLabelsShown, useMapLook } from '../common/map-look';

import 'maplibre-gl/dist/maplibre-gl.css';

interface OnAnEmptyMapProps {
  isMapLoaded: boolean;
  /** The other place the map's look is changed: Settings, over the same store. */
  hasSettings?: boolean;
  onOverview: () => void;
  onLocate: () => void;
}

/** The tools on a real map with an empty inline style, so the story fetches no tiles. */
function OnAnEmptyMap({ isMapLoaded, hasSettings, onOverview, onLocate }: OnAnEmptyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  useEffect(() => {
    if (!containerRef.current || !isMapLoaded) return;
    const made = new MapLibreMap({
      container: containerRef.current,
      style: { version: 8, sources: {}, layers: [] },
      center: [121.0335, 14.6535],
      zoom: 15,
      attributionControl: false,
    });
    setMap(made);
    return () => {
      setMap(null);
      made.remove();
    };
  }, [isMapLoaded]);
  return (
    <div data-map-box className="@container relative h-220 bg-para-surface-sunken">
      <div ref={containerRef} className="absolute inset-0" />
      {hasSettings && map && <LabelsInSettings map={map} />}
      <MapTools
        map={map}
        isMapLoaded={isMapLoaded}
        isDocked={false}
        onOverview={onOverview}
        locate={
          <LocateTool
            state="off"
            canTurn={false}
            heading={null}
            status="off"
            isDisabled={!map}
            onPress={onLocate}
          />
        }
      />
    </div>
  );
}

/** Settings' own Location Labels, as far as the store goes. */
function LabelsInSettings({ map }: { map: MapLibreMap }) {
  const { areLabelsShown } = useMapLook();
  return (
    <div className="absolute top-4 left-4">
      <Switch
        label="Labels in Settings"
        state={areLabelsShown ? 'on' : 'rest'}
        onClick={() => setLabelsShown(map, !areLabelsShown)}
      />
    </div>
  );
}

const meta = {
  title: 'Features/Studio/MapTools',
  component: OnAnEmptyMap,
  parameters: { layout: 'fullscreen' },
  args: { isMapLoaded: true, onOverview: fn(), onLocate: fn() },
} satisfies Meta<typeof OnAnEmptyMap>;

export default meta;
type Story = StoryObj<typeof meta>;

const toolOf = (canvasElement: HTMLElement, name: string) =>
  within(canvasElement).findByRole('button', { name });

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const overview = await toolOf(canvasElement, 'Overview');
    await waitFor(() => expect(overview).toBeEnabled());
    await userEvent.click(overview);
    await expect(args.onOverview).toHaveBeenCalledOnce();
    await userEvent.click(await toolOf(canvasElement, 'Turn on my location'));
    await expect(args.onLocate).toHaveBeenCalledOnce();
  },
};

/** Before the map has come, there is nothing for them to act on. */
export const NoMapYet: Story = {
  args: { isMapLoaded: false },
  play: async ({ canvasElement }) => {
    for (const name of ['Turn on my location', 'Map design', 'Overview'])
      await expect(await toolOf(canvasElement, name)).toBeDisabled();
  },
};

/**
 * The card: it opens on the design the map wears, Tab goes round in it, Escape closes it and hands
 * the focus back to its tool, and a press on the map closes it.
 */
export const MapDesign: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tool = await toolOf(canvasElement, 'Map design');
    await waitFor(() => expect(tool).toBeEnabled());
    await userEvent.click(tool);
    const card = canvas.getByRole('dialog', { name: 'Map design' });
    await expect(document.activeElement).toHaveAttribute('aria-pressed', 'true');
    await expect(within(card).getAllByRole('switch')).toHaveLength(2);
    const isTabInside = async () => {
      await userEvent.tab();
      return card.contains(document.activeElement);
    };
    for (let press = 0; press < 10; press += 1) await expect(await isTabInside()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect(canvas.queryByRole('dialog')).toBeNull();
    await expect(tool).toHaveFocus();
    await userEvent.click(tool);
    await userEvent.pointer({ keys: '[MouseLeft]', target: canvasElement });
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull());
    await userEvent.click(tool);
  },
};

/** Changed in one place, the choice is changed in the other: the card and Settings share a store. */
export const SharedWithSettings: Story = {
  args: { hasSettings: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const settings = await canvas.findByRole('switch', { name: 'Labels in Settings' });
    const open = async () => {
      const tool = await toolOf(canvasElement, 'Map design');
      await waitFor(() => expect(tool).toBeEnabled());
      await userEvent.click(tool);
      return canvas.getByRole('switch', { name: 'Location Labels' });
    };
    const before = settings.getAttribute('aria-checked') ?? '';
    const after = before === 'true' ? 'false' : 'true';
    await userEvent.click(settings);
    const labels = await open();
    await expect(labels).toHaveAttribute('aria-checked', after);
    await userEvent.click(labels);
    await expect(settings).toHaveAttribute('aria-checked', before);
  },
};

/** The tools a hand on the map cannot do itself, at its top right; the card is a sheet. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const tool = await toolOf(canvasElement, 'Map design');
    await waitFor(() => expect(tool).toBeEnabled());
    await userEvent.click(tool);
    // It fades in, so it is not to be seen on its first frame.
    await waitFor(() => expect(within(canvasElement).getByRole('dialog')).toBeVisible());
  },
};
