import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { PlacePicker } from './place-picker';
import type { Place } from './places';

/** A place as the picker lists it: sample data, no boxes needed to show its name. */
const place = (label: string): Place => ({
  key: label.toLowerCase(),
  label,
  boxes: [],
  terminals: [],
});

const places = [place('SM Fairview'), place('Tala'), place('Lagro')];

const meta = {
  title: 'Features/Studio/PlacePicker',
  component: PlacePicker,
  // Half the save panel's card, where the two ends sit side by side. The
  // `phone` parameter puts it at a handset's width, as the panel stacks them.
  decorators: [
    (Story, ctx) => (
      <div className={ctx.parameters.phone ? 'w-[390px] bg-surface p-6' : 'w-56 bg-surface p-6'}>
        <Story />
      </div>
    ),
  ],
  parameters: { layout: 'padded' },
  args: {
    label: 'Origin',
    places,
    value: '',
    isDisabled: false,
    onChange: fn(),
    testId: 'save-head',
  },
} satisfies Meta<typeof PlacePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing guessed: "Pick a place…", and picking one hands back its key. */
export const Empty: Story = {
  play: async ({ args, canvasElement }) => {
    const select = within(canvasElement).getByTestId('save-head');
    await expect(select).toHaveValue('');
    await expect(select).toBeRequired();
    await userEvent.selectOptions(select, 'Tala');
    await expect(args.onChange).toHaveBeenCalledWith('tala');
  },
};

/** The Destination, with a place picked. */
export const Picked: Story = {
  args: { label: 'Destination', value: 'tala', testId: 'save-tail' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('save-tail')).toHaveDisplayValue('Tala');
  },
};

/** A return trip's ends: the route's, shown and locked. */
export const Disabled: Story = {
  args: { value: 'sm fairview', isDisabled: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('save-head')).toBeDisabled();
  },
};

/** A city's worth of places, some with long names. */
export const ManyPlaces: Story = {
  args: {
    value: 'sm city fairview public transport terminal',
    places: [
      place('SM City Fairview Public Transport Terminal'),
      place('Novaliches Bayan'),
      place('Bagong Silang Kanan 5'),
      place('Deparo'),
      place('Lagro'),
      place('Quezon City Hall'),
      place('Tala'),
      place('Zabarte'),
    ],
  },
};

/**
 * At phone width, where the two ends stack and the field reads 16 px: both
 * follow the viewport, not this box — hence the phone viewport as well.
 */
export const Phone: Story = {
  args: ManyPlaces.args,
  parameters: { phone: true },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

/** A terminal at Cubao, as the studio saves one: sample data, no area needed. */
const cubaoTerminal = (id: string, name: string, lng: number): HotspotRow => ({
  id,
  name,
  informal: 'Cubao',
  aliases: [],
  kind: 'terminal',
  point: { type: 'Point', coordinates: [lng, 14.62] },
  area: null,
  note: null,
  createdAt: '2026-12-15T00:00:00Z',
});

/**
 * A place with two terminals: the place, then each by its ground name, so the route can end at
 * the one its jeeps use. Picking one hands back its id; the place alone, its key.
 */
export const TwoTerminals: Story = {
  args: {
    value: 'sample-mercury',
    places: [
      {
        ...place('Cubao'),
        terminals: [
          cubaoTerminal('sample-mercury', 'Cubao Mercury', 121.053),
          cubaoTerminal('sample-ejeep', 'EJeep Cubao Terminal', 121.051),
        ],
      },
      place('Tala'),
    ],
  },
  play: async ({ args, canvasElement }) => {
    const select = within(canvasElement).getByTestId('save-head');
    await expect(select).toHaveDisplayValue('Cubao · Cubao Mercury');
    await userEvent.selectOptions(select, 'Cubao · EJeep Cubao Terminal');
    await expect(args.onChange).toHaveBeenCalledWith('sample-ejeep');
    await userEvent.selectOptions(select, 'Cubao');
    await expect(args.onChange).toHaveBeenCalledWith('cubao');
  },
};
