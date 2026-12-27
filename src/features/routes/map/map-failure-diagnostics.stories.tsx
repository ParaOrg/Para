import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { MapFailureDiagnostics } from './map-failure-diagnostics';

const meta = {
  title: 'Features/Routes/MapFailureDiagnostics',
  component: MapFailureDiagnostics,
  // As wide as the loader's failure, where the studio shows it under Try again.
  decorators: [
    (Story) => (
      <div className="flex w-80 flex-col items-center bg-surface-secondary p-4">
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'centered' },
  args: {
    message: 'The map did not finish loading within 30s.',
    diagnosis: {
      webgl: 'webgl2',
      renderer: 'ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)',
      styleFetch: 'HTTP 200, 58211 bytes in 412ms',
    },
    dom: 'container 393×852px, canvas 786×1704 (css 393×852)',
    trace: ['styledata@212ms', 'sourcedata@240ms', 'render@301ms'],
    styleUrl: 'https://tiles.openfreemap.org/styles/positron',
  },
} satisfies Meta<typeof MapFailureDiagnostics>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The device has answered: WebGL, the renderer, the style's fetch, the container and the events. */
export const WithItsDiagnosis: Story = {
  play: async ({ canvasElement }) => {
    const box = within(canvasElement);
    for (const diagnostic of [
      'The map did not finish loading within 30s.',
      'webgl2',
      'ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)',
      'HTTP 200, 58211 bytes in 412ms',
      'container 393×852px, canvas 786×1704 (css 393×852)',
      'styledata@212ms → sourcedata@240ms → render@301ms',
      'https://tiles.openfreemap.org/styles/positron',
    ]) {
      await expect(box.getByText(diagnostic)).toBeVisible();
    }
  },
};

/** Nothing fired, a renderer the browser hides, and words that must wrap, not spill. */
export const LongAndEmpty: Story = {
  args: {
    message:
      'AJAXError: Failed to fetch (0): https://tiles.openfreemap.org/styles/positron-with-a-very-long-name-that-has-nowhere-to-break',
    diagnosis: {
      webgl: 'none',
      renderer: null,
      styleFetch: 'fetch threw after 30012ms: Failed to fetch',
    },
    dom: 'no map: MapLibre could not start',
    trace: [],
    styleUrl:
      'https://tiles.openfreemap.org/styles/positron-with-a-very-long-name-that-has-nowhere-to-break',
  },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement);
    await expect(box.getByText('(none fired)')).toBeVisible();
    await expect(box.getByText('(hidden)')).toBeVisible();
  },
};
