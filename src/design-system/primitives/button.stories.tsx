import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';

import { Button } from './button';
import type { CardFill } from './button-look';

/** The set's default icon is a navigation arrow; any square SVG in currentColor works. */
const NavIcon = (
  <svg viewBox="0 0 20 20" fill="currentColor">
    <path d="M17.8 2.2a.75.75 0 0 1 .17.8l-5.6 14.4a.75.75 0 0 1-1.4-.03l-2.03-5.55-5.55-2.03a.75.75 0 0 1-.03-1.4L17 2.03a.75.75 0 0 1 .8.17Z" />
  </svg>
);

/** Each card fill on the card it belongs to: the card's surface, and its words. */
const CARD_FILLS = [
  { fill: 'card-red', card: 'bg-card-red-surface text-content-inverse' },
  { fill: 'card-jeep', card: 'bg-card-jeep-surface text-card-jeep-on-surface' },
  { fill: 'card-uv-express', card: 'bg-card-uv-express-surface text-card-uv-express-on-surface' },
  { fill: 'card-ejeep', card: 'bg-card-ejeep-surface text-card-ejeep-on-surface' },
  { fill: 'card-bus', card: 'bg-card-bus-surface text-card-bus-on-surface' },
  {
    fill: 'map-rail-light-rail-way-one',
    card: 'bg-map-rail-light-rail-way-one-surface text-content-inverse',
  },
  {
    fill: 'map-rail-light-rail-way-two',
    card: 'bg-map-rail-light-rail-way-two-surface text-content-inverse',
  },
  {
    fill: 'map-rail-metro-rail-way-three',
    card: 'bg-map-rail-metro-rail-way-three-surface text-content-primary',
  },
  { fill: 'map-ferry', card: 'bg-map-ferry-surface text-content-inverse' },
] as const satisfies readonly { fill: CardFill; card: string }[];

const meta = {
  title: 'DesignSystem/Primitives/Button',
  component: Button,
  args: {
    variant: 'special',
    label: 'Button',
    firstIcon: NavIcon,
    lastIcon: NavIcon,
    onClick: fn(),
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The jeepney pill: Livvic Bold on the quiet surface, lit from above with a
 * hairline edge. Hover deepens the glow; press sinks it. The three shadows
 * sit side by side on Foundation/Tokens.
 */
export const Special: Story = {};

/** Special's surface and shadows in Livvic Medium: the quieter of a pair, beside a Primary (3732:2512). */
export const Secondary: Story = { args: { variant: 'secondary' } };

/**
 * Secondary's Large, 48 tall (Vice Versa, 4885:42130): 20 across and 12 above and below 16/24
 * Medium words, a 20px icon. The commuter map's floating pills.
 */
export const SecondaryLarge: Story = {
  args: { variant: 'secondary', size: 'large', label: 'Vice Versa', firstIcon: undefined },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Vice Versa' });
    const { height } = button.getBoundingClientRect();
    const { fontSize, lineHeight, paddingLeft } = getComputedStyle(button);
    await expect({ height, fontSize, lineHeight, paddingLeft }).toEqual({
      height: 48,
      fontSize: '16px',
      lineHeight: '24px',
      paddingLeft: '20px',
    });
  },
};

/** Secondary Large disabled: its Rest look at opacity/60. */
export const SecondaryLargeDisabled: Story = {
  args: {
    variant: 'secondary',
    size: 'large',
    label: 'Vice Versa',
    firstIcon: undefined,
    disabled: true,
  },
};

/** Secondary Large with a long label: one line, the pill grows to hold it. */
export const SecondaryLargeLongLabel: Story = {
  args: {
    variant: 'secondary',
    size: 'large',
    label: 'Papunta at Pabalik sa Novaliches Bayan',
    firstIcon: undefined,
  },
};

/** Brand blue, Livvic Medium, bevelled. Hover lights it from the top; press darkens and sinks it. */
export const Primary: Story = { args: { variant: 'primary' } };

/** The destructive red, on Primary's shadows. Press darkens to Error/surface-secondary. */
export const Error: Story = { args: { variant: 'error' } };

/** The words alone, no fill or shadow (4451:14022): Sign in's "Forgot password". */
export const Plain: Story = {
  args: { variant: 'plain', firstIcon: undefined, lastIcon: undefined, label: 'Forgot password' },
};

/** Plain in Content/error, as Account settings' "Delete account" (4540:4316). */
export const PlainError: Story = {
  args: {
    variant: 'plain',
    tone: 'error',
    firstIcon: undefined,
    lastIcon: undefined,
    label: 'Delete account',
  },
};

/** Small exists for Special, Secondary, Primary and Error. */
export const SpecialSmall: Story = { args: { variant: 'special', size: 'small' } };

export const SecondarySmall: Story = { args: { variant: 'secondary', size: 'small' } };

/** Error at Small's sizes, in the studio's questions (5460:9652). */
export const ErrorSmall: Story = { args: { variant: 'error', size: 'small' } };

export const PrimaryLarge: Story = { args: { variant: 'primary', size: 'large' } };

/**
 * Primary at Small's sizes (3742:1196); the timeline's "Set as start" wears it
 * on cards (PrimarySmallOnCards).
 */
export const PrimarySmall: Story = { args: { variant: 'primary', size: 'small' } };

/** Primary Small's Disabled (3742:1208): Primary's Rest look at the set's opacity/60. */
export const PrimarySmallDisabled: Story = {
  args: { variant: 'primary', size: 'small', disabled: true },
};

/**
 * Primary Small's states side by side: Default and Disabled. Hover (3742:1200)
 * and Pressed (3742:1204) are the pointer's own — hover or press the first —
 * since this Storybook has no addon to force a pseudo-class.
 */
export const PrimarySmallStates: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button
        variant="primary"
        size="small"
        label="Button"
        firstIcon={NavIcon}
        lastIcon={NavIcon}
      />
      <Button
        variant="primary"
        size="small"
        label="Button"
        firstIcon={NavIcon}
        lastIcon={NavIcon}
        disabled
      />
    </div>
  ),
};

/**
 * Primary Small on a card, in the card's colours since it sits on top of the
 * card (4147:11947): each fill on its own card, its words the card's. Press
 * one: it darkens to the card's Timeline/surface.
 */
export const PrimarySmallOnCards: Story = {
  render: () => (
    <div className="grid w-[390px] grid-cols-2 gap-2">
      {CARD_FILLS.map(({ fill, card }) => (
        <div key={fill} className={'flex items-center rounded-2xl p-4 ' + card}>
          <Button
            variant="primary"
            size="small"
            fill={fill}
            label="Set as start"
            firstIcon={NavIcon}
          />
        </div>
      ))}
    </div>
  ),
};

/** The set's opacity/60, communicated to the browser too, not just greyed. */
export const Disabled: Story = {
  render: () => (
    <div className="flex gap-3">
      <Button variant="special" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} disabled />
      <Button variant="secondary" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} disabled />
      <Button variant="primary" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} disabled />
      <Button variant="error" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} disabled />
      <Button variant="plain" label="Button" disabled />
    </div>
  ),
};

/** Both icon slots are optional; the label alone is a complete button. */
export const LabelOnly: Story = {
  args: { variant: 'special', firstIcon: undefined, lastIcon: undefined },
};

/** One of each, side by side, as the set's sheet shows them. */
export const AllVariants: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button variant="special" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} />
      <Button variant="secondary" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} />
      <Button variant="primary" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} />
      <Button variant="error" label="Button" firstIcon={NavIcon} lastIcon={NavIcon} />
      <Button variant="plain" label="Button" />
    </div>
  ),
};

/**
 * A real specimen: the studio's card-actions row, at phone width over a
 * map-coloured box, the way CardActions lays out Edit, Extend and Delete —
 * Primary, Secondary and Error.
 */
export const CardActionsSpecimen: Story = {
  render: () => (
    <div className="@container relative h-56 w-[390px] overflow-hidden bg-neutral-200">
      <div className="absolute inset-x-3 bottom-3 rounded-xl bg-surface p-4 shadow-xl">
        <p className="mb-3 font-sn-pro text-sm text-content-tertiary">Tala → SM Fairview</p>
        <div className="flex gap-2">
          <Button variant="primary" label="Edit route" />
          <Button variant="secondary" label="Extend" />
          <Button variant="error" label="Delete" />
        </div>
      </div>
    </div>
  ),
};
