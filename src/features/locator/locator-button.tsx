import type { ComponentPropsWithoutRef } from 'react';

import { SPECIAL_SHADOW_LAYER } from '@/design-system/primitives/icon-button-look';

import { LocatorSign } from './locator-sign';

/**
 * Figma's "Property 1" on LocatorButton (3870:5437), its values verbatim:
 * no location yet (LocationOff: a tap asks for it), the camera somewhere
 * else, the camera on the commuter, and the camera on the commuter turned
 * the way the phone faces.
 */
export type LocatorMode =
  'LocationOff' | 'TrackOwnLocation' | 'TrackedLocation' | 'TracksTheMapBasedOnCompassFacing';

/**
 * Round on its own (3870:5437); only its bottom when the map-style button
 * sits on it in LocationAndMap (4245:1966).
 */
export type LocatorButtonCorners = 'all' | 'bottom';

const CORNERS = {
  all: 'rounded-full',
  bottom: 'rounded-b-full',
} satisfies Record<LocatorButtonCorners, string>;

type Props = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children' | 'className' | 'style' | 'dangerouslySetInnerHTML' | 'type' | 'aria-label'
> & {
  mode: LocatorMode;
  corners?: LocatorButtonCorners;
  /**
   * TrackedLocation's arrow turns the way the phone faces, on the screen
   * (Figma 3870:5408): degrees clockwise from the screen's up.
   * Null, it points up.
   */
  heading?: number | null;
  /** No words on it: what a screen reader says it does. */
  'aria-label': string;
};

/**
 * LocatorButton (Figma 3870:5437, its three located looks 5576:2708): a 48 px
 * Special pill showing where the camera is with the commuter — a
 * struck-through compass while there is no location (LocationOff), an arrow in
 * grey outline when it is elsewhere (TrackOwnLocation), a filled Brand/surface
 * arrow when it follows them (TrackedLocation), and that arrow small in a ring
 * with a north mark when it also turns with the phone
 * (TracksTheMapBasedOnCompassFacing): each told by its shape, not its colour alone. Pressed is
 * InnerShadow/SpecialButtonPressed while touched, nothing else changing, as
 * drawn; hovered, the Special voice's hover, as the map's other buttons
 * (SPECIAL_SHADOW_LAYER).
 */
export function LocatorButton({
  mode,
  corners = 'all',
  heading = null,
  'aria-label': label,
  ...rest
}: Props) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      // No Tooltip here, as IconButton has: a mouse's hover hint is the browser's.
      title={label}
      data-mode={mode}
      className={
        'group relative grid size-12 shrink-0 place-items-center bg-surface-tertiary ' +
        'outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-brand-surface ' +
        CORNERS[corners]
      }
    >
      <LocatorSign mode={mode} heading={heading} />
      {/* Figma's shadow lies over what the button holds, so nothing on it hides the inner light. */}
      <span
        aria-hidden
        className={
          'pointer-events-none absolute inset-0 ' + SPECIAL_SHADOW_LAYER + ' ' + CORNERS[corners]
        }
      />
    </button>
  );
}
