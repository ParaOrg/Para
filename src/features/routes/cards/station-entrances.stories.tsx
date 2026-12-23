import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { StationEntrances } from './station-entrances';
import type { EntryPoint } from '../model/hotspot-schema';
import type { Hotspot } from '../model/hotspots';

/** Sample data only: a station with its entrances so many metres east and north of its middle. */
const station = (
  line: string,
  name: string,
  informal: string,
  entrances: readonly [EntryPoint['bound'], number, number][],
): Hotspot => ({
  id: name,
  name,
  informal,
  aliases: [],
  kind: 'hintuan',
  point: { type: 'Point', coordinates: [121.05, 14.6] },
  area: null,
  note: null,
  createdAt: '2026-12-23T00:00:00Z',
  line,
  entryPoints: entrances.map(([bound, east, north]) => ({
    bound,
    at: [121.05 + east / 107_600, 14.6 + north / 111_200],
  })),
});

const MRT3_CUBAO = station('MRT-3', 'MRT-3 Cubao Station', 'Cubao', [
  ['Southbound', -42, -42],
  ['Both', 40, 0],
]);
const LRT2_CUBAO = station('LRT-2', 'LRT-2 Araneta Center - Cubao Station', 'Cubao', [
  ['Westbound', 0, 70],
  ['Both', -90, 0],
]);
const RECTO = station('LRT-2', 'LRT-2 Recto Station', 'Recto', [['Eastbound', 30, 30]]);
const LEGARDA = station('LRT-2', 'LRT-2 Legarda Station', 'Legarda', [['Both', 0, 40]]);
const ESCOLTA = station('PRFS', 'PRFS Escolta Station', 'Escolta', [['Both', 0, -20]]);

const meta = {
  title: 'Features/Routes/StationEntrances',
  component: StationEntrances,
  decorators: [
    (Story) => (
      <div className="@container relative w-98.25 bg-bg-surface">
        <Story />
      </div>
    ),
  ],
  args: { stations: [MRT3_CUBAO], trip: null },
} satisfies Meta<typeof StationEntrances>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma's own (5419:3280): the sign beside its words, a picture only for a screen reader. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('region', { name: 'Entrances at Cubao' });
    await expect(
      within(list)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      'Southbound entrance, about 60 m south-west of the middle of the station',
      'Entrance for both ways, about 40 m east of the middle of the station',
    ]);
    await expect(within(list).queryByRole('img')).toBeNull();
  },
};

/** The ferry's, which always serves both ways. */
export const Ferry: Story = { args: { stations: [ESCOLTA] } };

/** A place with two lines' stations: each called by its name with the line. */
export const TwoLines: Story = {
  args: { stations: [LRT2_CUBAO, MRT3_CUBAO] },
  play: async ({ canvasElement }) => {
    const names = within(canvasElement)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    await expect(names).toEqual([
      'Entrances at LRT-2 Araneta Center - Cubao Station',
      'Entrances at MRT-3 Cubao Station',
    ]);
  },
};

/** The rest of a trip's stations: one list a screen reader hears, not drawn. */
export const HeardOnly: Story = {
  args: { stations: [LRT2_CUBAO], heardOnly: [RECTO, LEGARDA] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('region')).toHaveLength(1);
    const heard = canvas.getByRole('list', { name: 'Entrances at the other stations' });
    await expect(heard.parentElement).toHaveClass('sr-only');
    await expect(
      within(heard)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      'Recto: Eastbound entrance, about 40 m north-east of the middle of the station',
      'Legarda: Entrance for both ways, about 40 m north of the middle of the station',
    ]);
  },
};

/** No entrance marked: nothing. */
export const None: Story = {
  args: { stations: [{ ...RECTO, entryPoints: [] }] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('region')).toBeNull();
  },
};
