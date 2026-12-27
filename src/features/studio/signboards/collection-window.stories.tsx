import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CollectionWindow } from './collection-window';
import type { LibraryWay } from './library-way';
import {
  SAMPLE_CITIES,
  SAMPLE_DIRECTIONS,
  SAMPLE_HOTSPOTS,
  SAMPLE_SIGNBOARDS,
} from './signboard-story-data';
import { useCollectionView } from './use-collection-view';
import type { Signboard } from '../data/signboard-library-read';

type WindowProps = ComponentProps<typeof CollectionWindow>;

interface StoryProps extends Omit<WindowProps, 'view' | 'way'> {
  /** Opened from a route's card, what the window knows of it. */
  route?: Partial<LibraryWay>;
}

const FITTING = SAMPLE_SIGNBOARDS.filter((s) => ['sm-fairview', 'bayan-simbahan'].includes(s.id));

/** The window with its search, its city and its switches kept, as the library keeps them. */
function StoryWindow({ route, ...props }: StoryProps) {
  const view = useCollectionView();
  const [on, setOn] = useState<readonly string[]>(['sm-fairview']);
  const lockedReason = route?.lockedReason ?? null;
  const switchOf = (signboard: Signboard) => ({
    label: 'Shown to commuters going northbound',
    isOn: on.includes(signboard.id),
    problem: null,
    lockedReason,
    onSwitch: () =>
      setOn((now) =>
        now.includes(signboard.id)
          ? now.filter((id) => id !== signboard.id)
          : [...now, signboard.id],
      ),
  });
  const way = route && {
    title: 'For Bayan to SM Fairview, northbound',
    status: 'ready' as const,
    retry: fn(),
    fitting: FITTING,
    lockedReason,
    problem: null,
    switchOf,
    switchOn: fn(),
    ...route,
  };
  return <CollectionWindow {...props} view={view} way={way} />;
}

const meta = {
  title: 'Features/Studio/SignboardCollection',
  component: StoryWindow,
  parameters: { layout: 'fullscreen' },
  args: {
    signboards: SAMPLE_SIGNBOARDS,
    hotspots: SAMPLE_HOTSPOTS,
    directions: SAMPLE_DIRECTIONS,
    cities: { status: 'ready', cities: SAMPLE_CITIES },
    onOpen: fn(),
    onAdd: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof StoryWindow>;
export default meta;
type Story = StoryObj<typeof meta>;

const cardsIn = (canvasElement: HTMLElement) =>
  within(canvasElement).getAllByTestId('collection-card');

export const Default: Story = {};

export const OneCity: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: /Manila/ }));
    await expect(cardsIn(canvasElement)).toHaveLength(1);
    await expect(canvas.getByRole('region', { name: /Manila/ })).toBeVisible();
  },
};

/** Each board has a switch, and those of the places the route passes stand first. */
export const FromARoute: Story = {
  args: { route: {} },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fits = within(canvas.getByRole('region', { name: /Fits this route/ }));
    await expect(fits.getByRole('switch', { name: 'SM Fairview On this route' })).toBeChecked();
    const bayan = fits.getByRole('switch', { name: 'Bayan Simbahan On this route' });
    await userEvent.click(bayan);
    await expect(bayan).toBeChecked();
    // The same board in its city.
    for (const same of canvas.getAllByRole('switch', { name: /Bayan Simbahan/ }))
      await expect(same).toBeChecked();
  },
};

/** Another editor holds the route: the switches are there to read, and why they can't be used. */
export const RouteHeldByAnother: Story = {
  args: {
    route: {
      lockedReason: 'This route is being changed by Ana, so its signboards can’t be switched.',
    },
  },
  play: async ({ canvasElement }) => {
    for (const toggle of within(canvasElement).getAllByRole('switch'))
      await expect(toggle).toBeDisabled();
  },
};

export const RouteNotRead: Story = {
  args: { route: { status: 'failed', fitting: [], switchOf: () => null } },
};

export const SwitchRefused: Story = {
  args: { route: { problem: 'It was not switched on. Check your connection, then try again.' } },
};

/** Searched by a city, and by an area the board's own name does not say. */
export const Searched: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const search = canvas.getByRole('searchbox');
    await userEvent.type(search, 'caloocan');
    await expect(cardsIn(canvasElement)).toHaveLength(1);
    await userEvent.clear(search);
    await userEvent.type(search, 'quiapo');
    await userEvent.click(canvas.getByRole('button', { name: /Buendia Taft/ }));
    await expect(args.onOpen).toHaveBeenCalledWith('buendia');
  },
};

/** ✕ empties the search and leaves the caret in it. */
export const NothingFound: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const search = canvas.getByRole('searchbox');
    await userEvent.type(search, 'Naga');
    await expect(canvas.getByRole('status')).toHaveTextContent('No signboard by that name');
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(search).toHaveFocus();
    await expect(cardsIn(canvasElement)).toHaveLength(SAMPLE_SIGNBOARDS.length);
    await userEvent.type(search, 'Naga');
  },
};

export const NoCityYet: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('radio', { name: /No city yet/ }));
    await expect(cardsIn(canvasElement)).toHaveLength(1);
  },
};

/** The city files can't be read: the boards are all there, in no order of cities. */
export const CitiesNotRead: Story = {
  args: { cities: { status: 'failed', retry: fn() } },
  play: async ({ canvasElement }) => {
    await expect(cardsIn(canvasElement)).toHaveLength(SAMPLE_SIGNBOARDS.length);
  },
};

export const Empty: Story = { args: { signboards: [] } };
export const Loading: Story = { args: { signboards: null } };
export const CouldNotRead: Story = { args: { signboards: null, onRetry: fn() } };
