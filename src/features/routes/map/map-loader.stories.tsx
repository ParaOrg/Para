import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { expect, waitFor, within } from 'storybook/test';

import { cn } from '@/shared/utils/cn';

import { makeMapLoader } from './make-map-loader';
import { MapFailureActions } from './map-failure-actions';
import { MapFailureDiagnostics } from './map-failure-diagnostics';
import type { MapLoadState } from './map-load-state';
import { MAP_LOADER_ACTIONS, showLoadState } from './page-loader';

/** The states the loader itself shows; once drawn it is gone. */
type ShownState = Extract<MapLoadState, 'loading' | 'slow' | 'failed' | 'offline'>;

interface MapLoaderPreviewProps {
  /** As MapView marks it; unset, the page's own before the app has taken it over. */
  state?: ShownState;
  /** No motion: what prefers-reduced-motion shows, the first cut of the jeepney, still. */
  isStill?: boolean;
  /** The studio's diagnostics under Try again. */
  details?: ReactNode;
  /** Someone typing in a field of the page as the failure comes. */
  isTyping?: boolean;
}

/**
 * The loader as a page has it (makeMapLoader, the same markup index.html draws), over a phone's
 * map, with its state marked and Try again put in as MapView does.
 */
function MapLoaderPreview({
  state,
  isStill = false,
  details,
  isTyping = false,
}: MapLoaderPreviewProps) {
  const [loader] = useState(makeMapLoader);
  const frame = useRef<HTMLDivElement>(null);
  // Syncs the loader, a page's element outside React, with the story's state: marked as the
  // story commits, as MapView marks it before Try again renders, so no play can run ahead of it.
  useLayoutEffect(() => {
    if (state) showLoadState(loader, state);
  }, [loader, state]);
  // Runs after every child's effects, Try again's focus among them: the plays wait for this mark.
  useEffect(() => {
    if (frame.current) frame.current.dataset.settled = 'true';
  });
  const actions = loader.querySelector<HTMLElement>(MAP_LOADER_ACTIONS);
  const isFailure = state === 'failed' || state === 'offline';
  return (
    <div ref={frame} className="relative h-180 w-97.5 overflow-clip bg-surface-secondary">
      {/* One of the page's own controls, which the loader lies over: it must still take a tap. */}
      <button type="button" className="absolute top-4 left-4 text-sm">
        A control of the page
      </button>
      {isTyping && (
        <input
          aria-label="Search"
          className="absolute top-4 right-4 w-30 rounded-sm bg-surface px-2 text-sm"
          // Focused as it is drawn, before Try again comes (an effect, which runs after).
          ref={(field) => field?.focus()}
        />
      )}
      <div
        ref={(host) => {
          host?.replaceChildren(loader);
        }}
        className={cn(
          // Takes no tap itself, as the page has no wrapper here: only the loader's Try again does.
          'pointer-events-none absolute inset-0',
          // Important: the loader's own stylesheet is unlayered, and beats a utility's layer otherwise.
          isStill &&
            '[&_.map-loader-jeepney]:animate-none! [&_.map-loader-jeepney_*]:animate-none!',
        )}
      />
      {actions && isFailure && createPortal(<MapFailureActions details={details} />, actions)}
    </div>
  );
}

/** Whether a tap at the middle of `element` lands on it, rather than on something over it. */
const takesTaps = (element: HTMLElement) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return hit !== null && element.contains(hit);
};

/** The story drawn and every effect run, in a production Storybook too, where act() waits for none. */
const settled = async (canvasElement: HTMLElement) => {
  await waitFor(() => expect(canvasElement.querySelector('[data-settled]')).not.toBeNull());
  return within(canvasElement);
};

const meta = {
  title: 'Features/Routes/MapLoader',
  component: MapLoaderPreview,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof MapLoaderPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

const SLOW_WORDS = 'Still loading — your connection seems slow';

/**
 * The page's own, from its first paint: the map's gray, the words, the jeepney after 0.5 s, and
 * the slow words at 8 s by the stylesheet's own clock, before any of the app's script.
 */
export const BeforeTheApp: Story = {
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByText('Loading the map…')).toBeVisible();
    await expect(box.getByText(SLOW_WORDS)).not.toBeVisible();
  },
};

/** Taken over by MapView: the same words, the page's controls free to show over it. */
export const Loading: Story = {
  args: { state: 'loading' },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByText('Loading the map…')).toBeVisible();
    await expect(takesTaps(box.getByRole('button', { name: 'A control of the page' }))).toBe(true);
  },
};

/** 8 s with nothing drawn: the line says the connection seems slow; the jeepney keeps driving. */
export const Slow: Story = {
  args: { state: 'slow' },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByRole('status')).toHaveTextContent(SLOW_WORDS);
    // The line fades in (map-loader-in): wait out its first frame at opacity 0.
    await waitFor(() => expect(box.getByText(SLOW_WORDS)).toBeVisible());
    await expect(box.queryByText('Loading the map…')).toBeNull();
  },
};

/**
 * Nothing could load: the jeepney stopped and faded, what happened, what to do, Try again. Only
 * Try again takes a tap: the page's own controls around it still do.
 */
export const Failed: Story = {
  args: { state: 'failed' },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByRole('heading', { name: 'The map couldn’t load' })).toBeVisible();
    await expect(box.getByText('Check your connection, then try again.')).toBeVisible();
    await expect(box.queryByText('Loading the map…')).not.toBeVisible();
    const tryAgain = box.getByRole('button', { name: 'Try again' });
    await waitFor(() => expect(tryAgain).toHaveFocus());
    await expect(takesTaps(tryAgain)).toBe(true);
    await expect(takesTaps(box.getByRole('button', { name: 'A control of the page' }))).toBe(true);
  },
};

/** The failure comes while someone types in the page's search: focus stays in their field. */
export const FailedWhileTyping: Story = {
  args: { state: 'failed', isTyping: true },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByRole('alert')).toBeVisible();
    await expect(box.getByRole('button', { name: 'Try again' })).not.toHaveFocus();
    await expect(box.getByRole('textbox', { name: 'Search' })).toHaveFocus();
  },
};

/** Offline with nothing kept: the offline words in the error's place. */
export const Offline: Story = {
  args: { state: 'offline' },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await expect(box.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
    await expect(box.queryByRole('heading', { name: 'The map couldn’t load' })).toBeNull();
    await waitFor(() => expect(box.getByRole('button', { name: 'Try again' })).toHaveFocus());
    await expect(takesTaps(box.getByRole('button', { name: 'A control of the page' }))).toBe(true);
  },
};

/** The studio's: an editor's diagnostics under Try again. */
export const FailedInTheStudio: Story = {
  args: {
    state: 'failed',
    details: (
      <MapFailureDiagnostics
        message="The map did not finish loading within 30s."
        diagnosis={{ webgl: 'webgl2', renderer: null, styleFetch: 'HTTP 503 after 80ms' }}
        dom="container 393×852px, canvas 786×1704 (css 393×852)"
        trace={['styledataloading@4ms']}
        styleUrl="https://tiles.openfreemap.org/styles/positron"
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const box = await settled(canvasElement);
    await waitFor(() => expect(box.getByText('HTTP 503 after 80ms')).toBeVisible());
  },
};

/** Reduced motion: the jeepney's first cut, still, with no turning wheels and no boil. */
export const ReducedMotion: Story = {
  args: { state: 'loading', isStill: true },
};
