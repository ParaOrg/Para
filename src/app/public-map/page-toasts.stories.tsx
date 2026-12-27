import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import type { LoadProblemToast } from '@/features/published-map';

import { PageToasts } from './page-toasts';

const onTryAgain = fn();
const onReloadNewer = fn();

const FAILED: LoadProblemToast = {
  id: 'map-load',
  saying: 0,
  title: 'The routes could not load',
  body: 'Check your connection and try again.',
  action: { label: 'Try again', onAction: onTryAgain },
};

const TOO_NEW: LoadProblemToast = {
  id: 'map-load',
  saying: 0,
  title: 'This map needs a newer Para',
  body: 'Reload to update the app.',
  action: { label: 'Reload', onAction: onReloadNewer },
};

const meta = {
  title: 'App/PublicMap/PageToasts',
  component: PageToasts,
  // A phone's screen: the toast floats at its top (transform-gpu holds the fixed toast inside).
  decorators: [
    (Story) => (
      <div className="h-150 w-97.5 transform-gpu bg-surface-quaternary">
        <Story />
      </div>
    ),
  ],
  args: { locatorNote: null, load: null, mapLoad: 'loaded' },
  beforeEach: () => {
    onTryAgain.mockClear();
    onReloadNewer.mockClear();
  },
} satisfies Meta<typeof PageToasts>;

export default meta;
type Story = StoryObj<typeof meta>;

const toast = (canvasElement: HTMLElement) => within(canvasElement).getByTestId('toast');

/** The browser refused the location: the locator's note, with the location drawing. */
export const LocationOff: Story = {
  args: {
    locatorNote: {
      note: {
        id: 'location',
        title: 'Location is off for this site',
        body: 'Allow it in your browser settings, then try again.',
      },
      saying: 1,
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('Location is off for this site')).toBeVisible(),
    );
  },
};

/** Asked for again by a part that says they are being found: the locator's note is not said too. */
export const HushedLocatorNote: Story = {
  args: {
    locatorNote: {
      note: {
        id: 'location',
        title: 'No fix yet',
        body: 'Try again outdoors, or check that location is on.',
        isHushed: true,
      },
      saying: 2,
    },
    load: FAILED,
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('The routes could not load')).toBeVisible(),
    );
    await expect(within(canvasElement).queryByText('No fix yet')).toBeNull();
  },
};

/** The load failed: what happened, and Try again, which closes the toast. */
export const LoadFailed: Story = {
  args: { load: FAILED },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('The routes could not load')).toBeVisible(),
    );
    await userEvent.click(within(toast(canvasElement)).getByRole('button', { name: 'Try again' }));
    await expect(onTryAgain).toHaveBeenCalledOnce();
    await waitFor(() => expect(within(canvasElement).queryByTestId('toast')).toBeNull());
  },
};

/** A map published for a newer app: loading it again cannot help, so Reload fetches the newer app. */
export const TooNew: Story = {
  args: { load: TOO_NEW },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('This map needs a newer Para')).toBeVisible(),
    );
    await userEvent.click(within(toast(canvasElement)).getByRole('button', { name: 'Reload' }));
    await expect(onReloadNewer).toHaveBeenCalledOnce();
    await expect(onTryAgain).not.toHaveBeenCalled();
  },
};

/** Both at once: one at a time, the locator's note first, the failed load after its ✕. */
export const Both: Story = {
  args: {
    ...LocationOff.args,
    load: FAILED,
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('Location is off for this site')).toBeVisible(),
    );
    await userEvent.click(within(toast(canvasElement)).getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('The routes could not load')).toBeVisible(),
    );
  },
};

/**
 * The routes are drawn but the map's streets are still coming after the load clock: a compact
 * info toast, never a failure. The words follow the window as it first shows: cut to fit on a
 * phone's width, whole on a wider one, and kept for its life. It goes by itself.
 */
export const SlowMap: Story = {
  args: { mapLoad: 'drawn-slow' },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText(/^Still loading/)).toBeVisible(),
    );
    await expect(toast(canvasElement)).toHaveAttribute('data-size', 'compact');
    await expect(within(toast(canvasElement)).queryByRole('button')).toBeNull();
  },
};

/** The same with the device offline: it says so, in the map loader's own words. */
export const SlowMapOffline: Story = {
  args: { mapLoad: 'drawn-slow' },
  beforeEach: () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    // Back to the browser's own answer, Navigator's getter, for the stories after.
    return () => {
      Reflect.deleteProperty(navigator, 'onLine');
    };
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('You’re offline')).toBeVisible(),
    );
  },
};

/**
 * The routes' load failed while the map's loader shows its own failure: the loader's Try again is
 * the one on the screen, so the routes' toast waits until the map recovers. The locator's note
 * still shows; closed, nothing follows it (in Both, the failed load comes next).
 */
export const LoadFailedUnderTheMapsFailure: Story = {
  args: { ...LocationOff.args, load: FAILED, mapLoad: 'offline' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await waitFor(() =>
      expect(within(toast(canvasElement)).getByText('Location is off for this site')).toBeVisible(),
    );
    await expect(page.queryByText('The routes could not load')).toBeNull();
    await userEvent.click(within(toast(canvasElement)).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(page.queryByTestId('toast')).toBeNull());
    await expect(page.queryByText('The routes could not load')).toBeNull();
  },
};
