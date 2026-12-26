import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The commuter redesign's colours (commuter-colours.css), light beside dark. Each swatch wears the
 * utility class printed under it, so a drift from the commuter Figma file's "Commuter color"
 * collection shows here.
 */

interface Colour {
  /** The variable's name in Figma. */
  figma: string;
  kind: 'text' | 'bg' | 'border';
  /** The utility class, written out: Tailwind cannot see built names. */
  cls: string;
  /** What these words are written on, where that is not the page's own surface. */
  ground?: string;
}

interface ColourGroup {
  title: string;
  colours: readonly Colour[];
}

const GROUPS: readonly ColourGroup[] = [
  {
    title: 'Surface',
    colours: [
      { figma: 'surface/page', kind: 'bg', cls: 'bg-commuter-surface-page' },
      { figma: 'surface/default', kind: 'bg', cls: 'bg-commuter-surface-default' },
      { figma: 'surface/raised', kind: 'bg', cls: 'bg-commuter-surface-raised' },
      { figma: 'surface/sunken', kind: 'bg', cls: 'bg-commuter-surface-sunken' },
      { figma: 'surface/hover', kind: 'bg', cls: 'bg-commuter-surface-hover' },
      { figma: 'surface/pressed', kind: 'bg', cls: 'bg-commuter-surface-pressed' },
      { figma: 'surface/selected', kind: 'bg', cls: 'bg-commuter-surface-selected' },
      { figma: 'surface/selected-hover', kind: 'bg', cls: 'bg-commuter-surface-selected-hover' },
      { figma: 'surface/disabled', kind: 'bg', cls: 'bg-commuter-surface-disabled' },
      { figma: 'surface/inverse', kind: 'bg', cls: 'bg-commuter-surface-inverse' },
      { figma: 'surface/scrim', kind: 'bg', cls: 'bg-commuter-surface-scrim' },
      { figma: 'surface/note', kind: 'bg', cls: 'bg-commuter-surface-note' },
      { figma: 'surface/edge', kind: 'border', cls: 'border-commuter-surface-edge' },
    ],
  },
  {
    title: 'Action',
    colours: [
      { figma: 'action/primary', kind: 'bg', cls: 'bg-commuter-action-primary' },
      { figma: 'action/primary-hover', kind: 'bg', cls: 'bg-commuter-action-primary-hover' },
      { figma: 'action/primary-pressed', kind: 'bg', cls: 'bg-commuter-action-primary-pressed' },
      { figma: 'action/secondary', kind: 'bg', cls: 'bg-commuter-action-secondary' },
      { figma: 'action/secondary-hover', kind: 'bg', cls: 'bg-commuter-action-secondary-hover' },
      {
        figma: 'action/secondary-pressed',
        kind: 'bg',
        cls: 'bg-commuter-action-secondary-pressed',
      },
      { figma: 'action/disabled', kind: 'bg', cls: 'bg-commuter-action-disabled' },
    ],
  },
  {
    title: 'Status',
    colours: [
      { figma: 'status/success', kind: 'bg', cls: 'bg-commuter-status-success' },
      { figma: 'status/warning', kind: 'bg', cls: 'bg-commuter-status-warning' },
      { figma: 'status/danger', kind: 'bg', cls: 'bg-commuter-status-danger' },
      { figma: 'status/info', kind: 'bg', cls: 'bg-commuter-status-info' },
    ],
  },
  {
    title: 'Text',
    colours: [
      { figma: 'text/primary', kind: 'text', cls: 'text-commuter-text-primary' },
      { figma: 'text/secondary', kind: 'text', cls: 'text-commuter-text-secondary' },
      { figma: 'text/tertiary', kind: 'text', cls: 'text-commuter-text-tertiary' },
      { figma: 'text/disabled', kind: 'text', cls: 'text-commuter-text-disabled' },
      {
        figma: 'text/inverse',
        kind: 'text',
        cls: 'text-commuter-text-inverse',
        ground: 'bg-commuter-surface-inverse',
      },
      {
        figma: 'text/on-action',
        kind: 'text',
        cls: 'text-commuter-text-on-action',
        ground: 'bg-commuter-action-primary',
      },
      { figma: 'text/action', kind: 'text', cls: 'text-commuter-text-action' },
      { figma: 'text/success', kind: 'text', cls: 'text-commuter-text-success' },
      { figma: 'text/warning', kind: 'text', cls: 'text-commuter-text-warning' },
      { figma: 'text/danger', kind: 'text', cls: 'text-commuter-text-danger' },
      { figma: 'text/info', kind: 'text', cls: 'text-commuter-text-info' },
    ],
  },
  {
    title: 'Icon',
    colours: [
      { figma: 'icon/primary', kind: 'text', cls: 'text-commuter-icon-primary' },
      { figma: 'icon/secondary', kind: 'text', cls: 'text-commuter-icon-secondary' },
      { figma: 'icon/disabled', kind: 'text', cls: 'text-commuter-icon-disabled' },
      {
        figma: 'icon/inverse',
        kind: 'text',
        cls: 'text-commuter-icon-inverse',
        ground: 'bg-commuter-surface-inverse',
      },
      {
        figma: 'icon/on-action',
        kind: 'text',
        cls: 'text-commuter-icon-on-action',
        ground: 'bg-commuter-action-primary',
      },
      { figma: 'icon/action', kind: 'text', cls: 'text-commuter-icon-action' },
      { figma: 'icon/success', kind: 'text', cls: 'text-commuter-icon-success' },
      { figma: 'icon/warning', kind: 'text', cls: 'text-commuter-icon-warning' },
      { figma: 'icon/danger', kind: 'text', cls: 'text-commuter-icon-danger' },
      { figma: 'icon/info', kind: 'text', cls: 'text-commuter-icon-info' },
    ],
  },
  {
    title: 'Border',
    colours: [
      { figma: 'border/subtle', kind: 'border', cls: 'border-commuter-border-subtle' },
      { figma: 'border/default', kind: 'border', cls: 'border-commuter-border-default' },
      { figma: 'border/strong', kind: 'border', cls: 'border-commuter-border-strong' },
      { figma: 'border/control', kind: 'border', cls: 'border-commuter-border-control' },
      { figma: 'border/focus', kind: 'border', cls: 'border-commuter-border-focus' },
      { figma: 'border/selected', kind: 'border', cls: 'border-commuter-border-selected' },
    ],
  },
  {
    title: 'Start and End',
    colours: [
      { figma: 'end/start', kind: 'bg', cls: 'bg-commuter-end-start' },
      { figma: 'end/start-pale', kind: 'bg', cls: 'bg-commuter-end-start-pale' },
      { figma: 'end/end', kind: 'bg', cls: 'bg-commuter-end-end' },
      { figma: 'end/end-pale', kind: 'bg', cls: 'bg-commuter-end-end-pale' },
      {
        figma: 'end/on',
        kind: 'text',
        cls: 'text-commuter-end-on',
        ground: 'bg-commuter-end-start',
      },
    ],
  },
  {
    title: 'Point',
    colours: [
      { figma: 'point/disc', kind: 'bg', cls: 'bg-commuter-point-disc' },
      {
        figma: 'point/on-disc',
        kind: 'text',
        cls: 'text-commuter-point-on-disc',
        ground: 'bg-commuter-point-disc',
      },
      { figma: 'point/ring', kind: 'bg', cls: 'bg-commuter-point-ring' },
      { figma: 'point/stop', kind: 'bg', cls: 'bg-commuter-point-stop' },
    ],
  },
  {
    title: 'Locator',
    colours: [
      { figma: 'locator/me', kind: 'bg', cls: 'bg-commuter-locator-me' },
      { figma: 'locator/area', kind: 'bg', cls: 'bg-commuter-locator-area' },
    ],
  },
  {
    title: 'Mode',
    colours: [
      { figma: 'mode/jeep', kind: 'bg', cls: 'bg-commuter-mode-jeep' },
      { figma: 'mode/jeep-line', kind: 'bg', cls: 'bg-commuter-mode-jeep-line' },
      {
        figma: 'mode/on-jeep',
        kind: 'text',
        cls: 'text-commuter-mode-on-jeep',
        ground: 'bg-commuter-mode-jeep',
      },
      { figma: 'mode/bus', kind: 'bg', cls: 'bg-commuter-mode-bus' },
      { figma: 'mode/bus-line', kind: 'bg', cls: 'bg-commuter-mode-bus-line' },
      {
        figma: 'mode/on-bus',
        kind: 'text',
        cls: 'text-commuter-mode-on-bus',
        ground: 'bg-commuter-mode-bus',
      },
      { figma: 'mode/uv', kind: 'bg', cls: 'bg-commuter-mode-uv' },
      { figma: 'mode/uv-line', kind: 'bg', cls: 'bg-commuter-mode-uv-line' },
      {
        figma: 'mode/on-uv',
        kind: 'text',
        cls: 'text-commuter-mode-on-uv',
        ground: 'bg-commuter-mode-uv',
      },
      { figma: 'mode/ejeep', kind: 'bg', cls: 'bg-commuter-mode-ejeep' },
      { figma: 'mode/ejeep-line', kind: 'bg', cls: 'bg-commuter-mode-ejeep-line' },
      {
        figma: 'mode/on-ejeep',
        kind: 'text',
        cls: 'text-commuter-mode-on-ejeep',
        ground: 'bg-commuter-mode-ejeep',
      },
      { figma: 'mode/carousel', kind: 'bg', cls: 'bg-commuter-mode-carousel' },
      { figma: 'mode/carousel-line', kind: 'bg', cls: 'bg-commuter-mode-carousel-line' },
      {
        figma: 'mode/on-carousel',
        kind: 'text',
        cls: 'text-commuter-mode-on-carousel',
        ground: 'bg-commuter-mode-carousel',
      },
      { figma: 'mode/lrt-1', kind: 'bg', cls: 'bg-commuter-mode-lrt-1' },
      { figma: 'mode/lrt-1-line', kind: 'bg', cls: 'bg-commuter-mode-lrt-1-line' },
      {
        figma: 'mode/on-lrt-1',
        kind: 'text',
        cls: 'text-commuter-mode-on-lrt-1',
        ground: 'bg-commuter-mode-lrt-1',
      },
      { figma: 'mode/lrt-2', kind: 'bg', cls: 'bg-commuter-mode-lrt-2' },
      { figma: 'mode/lrt-2-line', kind: 'bg', cls: 'bg-commuter-mode-lrt-2-line' },
      {
        figma: 'mode/on-lrt-2',
        kind: 'text',
        cls: 'text-commuter-mode-on-lrt-2',
        ground: 'bg-commuter-mode-lrt-2',
      },
      { figma: 'mode/mrt-3', kind: 'bg', cls: 'bg-commuter-mode-mrt-3' },
      { figma: 'mode/mrt-3-line', kind: 'bg', cls: 'bg-commuter-mode-mrt-3-line' },
      {
        figma: 'mode/on-mrt-3',
        kind: 'text',
        cls: 'text-commuter-mode-on-mrt-3',
        ground: 'bg-commuter-mode-mrt-3',
      },
      { figma: 'mode/ferry', kind: 'bg', cls: 'bg-commuter-mode-ferry' },
      { figma: 'mode/ferry-line', kind: 'bg', cls: 'bg-commuter-mode-ferry-line' },
      {
        figma: 'mode/on-ferry',
        kind: 'text',
        cls: 'text-commuter-mode-on-ferry',
        ground: 'bg-commuter-mode-ferry',
      },
    ],
  },
  {
    title: 'Signboard',
    colours: [
      { figma: 'sign/board', kind: 'bg', cls: 'bg-commuter-sign-board' },
      { figma: 'sign/edge', kind: 'border', cls: 'border-commuter-sign-edge' },
      { figma: 'sign/green', kind: 'bg', cls: 'bg-commuter-sign-green' },
      { figma: 'sign/orange', kind: 'bg', cls: 'bg-commuter-sign-orange' },
      { figma: 'sign/yellow', kind: 'bg', cls: 'bg-commuter-sign-yellow' },
    ],
  },
  {
    title: 'Art',
    colours: [
      { figma: 'art/band', kind: 'bg', cls: 'bg-commuter-art-band' },
      { figma: 'art/shape', kind: 'bg', cls: 'bg-commuter-art-shape' },
    ],
  },
  {
    title: 'Brand',
    colours: [
      { figma: 'brand/logo', kind: 'bg', cls: 'bg-commuter-brand-logo' },
      { figma: 'brand/google-surface', kind: 'bg', cls: 'bg-commuter-brand-google-surface' },
      { figma: 'brand/google-line', kind: 'border', cls: 'border-commuter-brand-google-line' },
      {
        figma: 'brand/google-text',
        kind: 'text',
        cls: 'text-commuter-brand-google-text',
        ground: 'bg-commuter-brand-google-surface',
      },
    ],
  },
];

function Swatch({ figma, kind, cls, ground = '' }: Colour) {
  return (
    <div className="w-40">
      <div
        className={
          'grid h-12 place-items-center rounded-lg border ' +
          (kind === 'border' ? 'border-4 ' : 'border-commuter-border-default ') +
          cls +
          ' ' +
          ground
        }
      >
        {kind === 'text' && <span className="text-lg font-semibold">Aa</span>}
      </div>
      <p className="mt-1.5 text-xs font-medium break-all text-commuter-text-primary">{figma}</p>
      <p className="text-xs break-all text-commuter-text-secondary">{cls}</p>
    </div>
  );
}

interface PanelProps {
  appearance: 'light' | 'dark';
}

function Panel({ appearance }: PanelProps) {
  return (
    <div data-appearance={appearance} className="flex-1 bg-commuter-surface-default p-6">
      <h1 className="mb-6 text-xl font-bold text-commuter-text-primary">
        {appearance === 'light' ? 'Light' : 'Dark'}
      </h1>
      {GROUPS.map(({ title, colours }) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-commuter-text-primary">{title}</h2>
          <div className="flex flex-wrap gap-4">
            {colours.map((colour) => (
              <Swatch key={colour.figma} {...colour} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const meta = { title: 'DesignSystem/Foundation/CommuterColours' } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const LightAndDark: Story = {
  render: () => (
    <div className="flex">
      <Panel appearance="light" />
      <Panel appearance="dark" />
    </div>
  ),
};
