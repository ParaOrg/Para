/**
 * What a Button and a ButtonLink look like, in one place so the two cannot
 * drift: the same variants, sizes and card fills, state for state. States
 * are written with `usable:` (global.css), which a link always is and a
 * `<button>` is until it is disabled.
 */

export type Size = 'large' | 'base' | 'small';

/** The sizes of the voices with no Large: it is drawn for Secondary, Primary and Error. */
type BaseOrSmall = Exclude<Size, 'large'>;

/**
 * Small exists only where the set draws it — the types keep code from
 * getting ahead of the design: Special, Secondary and Primary (Default, Hover,
 * Pressed and Disabled: 3742:1196, for the timeline's "Set as start",
 * 4147:11947); Primary Small is Primary's fills and shadows at Small's sizes.
 * `size="small"` on error is a compile error until it is designed. Large is
 * Secondary's, the commuter map's floating pills (Vice Versa, 4885:42130), and
 * Primary's beside it on the contributor's recording card (Resume, 5448:5775), and Error's under
 * Primary's in its discard question (5449:8815).
 */
export type VariantAndSize =
  | { variant: 'special'; size?: BaseOrSmall; fill?: never; tone?: never }
  | { variant: 'secondary'; size?: Size; fill?: never; tone?: never }
  | { variant: 'primary'; size?: Size; fill?: 'brand'; tone?: never }
  // A card's fill only as the design draws it, Primary Small and enabled
  // (4147:11947): its Base and its Disabled are compile errors until they are
  // designed.
  | { variant: 'primary'; size: 'small'; fill: CardFill; disabled?: never; tone?: never }
  | { variant: 'error'; size?: 'base' | 'large'; fill?: never; tone?: never }
  // Plain (4451:14022): the words alone, as Sign in's "Forgot password". Base Default is drawn,
  // and Small in the studio sidebar's Exit (4591:9746); disabled takes the set's opacity/60, as
  // every voice does. Its words in Content/error (`tone`) are how Account settings' Delete account
  // overrides it (4540:4316).
  | { variant: 'plain'; size?: BaseOrSmall; fill?: never; tone?: PlainTone };

/** Plain's words: Content/primary, or Content/error for a destructive one. */
export type PlainTone = 'default' | 'error';

const PLAIN_TONE = {
  default: 'text-content-primary',
  error: 'text-content-error',
} satisfies Record<PlainTone, string>;

const VARIANT = {
  special:
    'bg-surface-tertiary font-sn-pro font-bold text-content-primary shadow-special-button-rest ' +
    'usable:hover:shadow-special-button-hover ' +
    'usable:active:bg-surface-quaternary usable:active:shadow-special-button-pressed',
  secondary:
    'bg-surface-tertiary font-sn-pro font-medium text-content-primary shadow-special-button-rest ' +
    'usable:hover:shadow-special-button-hover ' +
    'usable:active:bg-surface-quaternary usable:active:shadow-special-button-pressed',
  // Primary's fill and words are its PRIMARY_FILL's.
  primary:
    'font-sn-pro font-medium shadow-primary-button-rest ' +
    'usable:hover:shadow-primary-button-hover usable:active:shadow-primary-button-pressed',
  error:
    'bg-error-surface font-sn-pro font-medium text-content-inverse shadow-primary-button-rest ' +
    'usable:hover:shadow-primary-button-hover ' +
    'usable:active:bg-error-surface-secondary usable:active:shadow-primary-button-pressed',
  // No fill and no shadow; the set draws no Hover or Pressed for it yet. Its words are its tone's.
  plain: 'bg-transparent font-sn-pro font-medium',
} satisfies Record<VariantAndSize['variant'], string>;

/**
 * Primary's fill: brand blue, or the card it sits on (for the timeline's Set
 * as start, which sits on top of its card: the Figma instance, 4147:11947,
 * overrides the fill to Card/red/surface). On a card it is the card's
 * surface, pressed down to its darker step as a pressed row of it is: a mode's
 * Card/<Mode>/…-surface-secondary, a train's line's own Map/Rail/<line>/…
 * Timeline/surface. A card's fill sets no words: they are the card's own,
 * inherited (white, and dark on the light cards and MRT-3's yellow), so they
 * read as the card's do.
 */
type PrimaryFill = keyof typeof PRIMARY_FILL;

/** The cards' fills: every PRIMARY_FILL but brand blue. */
export type CardFill = Exclude<PrimaryFill, 'brand'>;

const PRIMARY_FILL = {
  brand: 'bg-brand-surface text-content-inverse usable:active:bg-brand-surface-secondary',
  'card-red': 'bg-card-red-surface usable:active:bg-card-red-timeline-surface',
  'card-jeep': 'bg-card-jeep-surface usable:active:bg-card-jeep-surface-secondary',
  'card-uv-express':
    'bg-card-uv-express-surface usable:active:bg-card-uv-express-surface-secondary',
  'card-ejeep': 'bg-card-ejeep-surface usable:active:bg-card-ejeep-surface-secondary',
  'card-bus': 'bg-card-bus-surface usable:active:bg-card-bus-surface-secondary',
  'map-rail-light-rail-way-one':
    'bg-map-rail-light-rail-way-one-surface usable:active:bg-map-rail-light-rail-way-one-timeline-surface',
  'map-rail-light-rail-way-two':
    'bg-map-rail-light-rail-way-two-surface usable:active:bg-map-rail-light-rail-way-two-timeline-surface',
  'map-rail-metro-rail-way-three':
    'bg-map-rail-metro-rail-way-three-surface usable:active:bg-map-rail-metro-rail-way-three-timeline-surface',
  'map-ferry': 'bg-map-ferry-surface usable:active:bg-map-ferry-timeline-surface',
} satisfies Record<string, string>;

// The weight is each voice's own (VARIANT): Special's Small is bold; Secondary's and Primary's, medium.
// Large is 48 tall: 20 across and 12 above and below 16/24 words (text-base-lower/Medium).
const SIZE = {
  large: 'gap-1 px-5 py-3 text-base-lower/6',
  base: 'gap-1 px-4 py-2 text-base/6',
  small: 'gap-1 px-3 py-1.5 text-sm/5',
} satisfies Record<Size, string>;

export const ICON = {
  large: 'size-5',
  base: 'size-5',
  small: 'size-4',
} satisfies Record<Size, string>;

/** The classes of a Button or ButtonLink for these props. */
export function buttonClasses({
  variant,
  size = 'base',
  fill = 'brand',
  tone = 'default',
}: {
  variant: VariantAndSize['variant'];
  size?: Size;
  fill?: PrimaryFill;
  tone?: PlainTone;
}): string {
  return (
    'inline-flex items-center justify-center rounded-full disabled:opacity-60 aria-disabled:opacity-60 ' +
    VARIANT[variant] +
    ' ' +
    (variant === 'primary' ? PRIMARY_FILL[fill] + ' ' : '') +
    (variant === 'plain' ? PLAIN_TONE[tone] + ' ' : '') +
    SIZE[size]
  );
}
