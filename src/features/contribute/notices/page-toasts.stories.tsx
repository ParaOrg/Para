import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import type { MapNoteGiven } from './map-note';
import { PageToasts } from './page-toasts';
import { OTHER_TAB_PROBLEM, STORAGE_PROBLEM } from './recorder-problems';

const meta = {
  title: 'Features/Contribute/PageToasts',
  component: PageToasts,
  // A phone's screen: the toast floats at its top (transform-gpu holds the fixed toast inside).
  decorators: [
    (Story) => (
      <div className="h-150 w-97.5 transform-gpu bg-surface-secondary">
        <Story />
      </div>
    ),
  ],
  args: {
    problem: null,
    isScreenFreeToSleep: false,
    mapNote: null,
    notesAdded: 0,
    stopNotesFailures: 0,
    pointsLost: null,
  },
} satisfies Meta<typeof PageToasts>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The phone could not keep the recording: the warning circle. */
export const StorageNotKept: Story = { args: { problem: STORAGE_PROBLEM } };

/** Another tab holds the recorder. */
export const OtherTab: Story = { args: { problem: OTHER_TAB_PROBLEM } };

/** The phone refused to keep the screen awake while recording. */
export const ScreenMaySleep: Story = {
  args: { isScreenFreeToSleep: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent('Screen may sleep');
  },
};

/** The locator's note when the browser refuses it (its words are the locator's, locator-note.ts). */
const LOCATOR_NOTE: MapNoteGiven = {
  note: {
    id: 'location',
    title: 'Location is off for this site',
    body: 'Allow it in your browser settings, then try again.',
  },
  timesGiven: 1,
};

/** The map's locator has a note (the locate button tapped with location off): the location arrow. */
export const LocatorNote: Story = {
  args: { mapNote: LOCATOR_NOTE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent(
      'Location is off for this site',
    );
  },
};

/**
 * In the app, the locate button tapped with the phone's location off and Google's "Turn on
 * location?" dialog declined (its words are the locator's, locator-note.ts LOCATION_OFF_NOTE).
 */
export const LocatorLocationOffInTheApp: Story = {
  args: {
    mapNote: {
      note: {
        id: 'location',
        title: 'Location is off',
        body: 'Turn it on in Quick Settings to see where you are.',
      },
      timesGiven: 1,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent('Location is off');
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Location is off. Turn it on in Quick Settings to see where you are.',
    );
  },
};

/** A stop's card or Stops notes could not be fetched: it closed, and this stays until ✕. */
export const StopNotesFailed: Story = {
  args: { stopNotesFailures: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent(
      'Stop notes could not be opened',
    );
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Stop notes could not be opened. Check your connection, then try again.',
    );
  },
};

/** Two at once: one at a time, the recorder's first, the screen's after it is closed. */
export const TwoAtOnce: Story = {
  args: { problem: STORAGE_PROBLEM, isScreenFreeToSleep: true },
};

/** A stop's note saved from its card: "Note successfully added", the compact info toast. */
export const NoteAdded: Story = {
  args: { notesAdded: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent('Note successfully added');
    await expect(canvas.getByRole('status')).toHaveTextContent('Note successfully added');
  },
};

/** Part of the ride the phone could not keep, told at its save: until ✕. */
export const PointsLost: Story = {
  args: { pointsLost: { failedFixWrites: 3, times: 1 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('toast')).toHaveTextContent(
      'Part of the ride wasn’t kept',
    );
  },
};
