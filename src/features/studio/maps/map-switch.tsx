import { useId, type ReactNode, type Ref } from 'react';

import { STUDIO_MAPS, type StudioMapName } from './studio-map';
import { askSwitchFocus, goToStudioAddress, osmRoutesAddress } from './studio-view';

/** What the switch offers: the three maps, then the OSM routes page. */
const SWITCH_OPTIONS = [...STUDIO_MAPS, 'osm-routes'] as const;
export type SwitchOption = (typeof SWITCH_OPTIONS)[number];

interface MapSwitchProps {
  ref?: Ref<HTMLDivElement>;
  /** The map shown, or the OSM routes page while it covers the map. */
  value: SwitchOption;
  /** A map chosen; OSM routes opens its page by itself. */
  onChange: (next: StudioMapName) => void;
}

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

const LABELS: Record<SwitchOption, string> = {
  contributors: 'Contributors',
  playground: 'Playground',
  public: 'Public',
  'osm-routes': 'OSM routes',
};

const ICONS: Record<SwitchOption, ReactNode> = {
  contributors: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.3c1.8.8 3 2.7 3 5.7" />
    </>
  ),
  playground: (
    <>
      <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
      <path d="M14.5 6.5l3 3" />
    </>
  ),
  public: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.6 4 5.6 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.6-4-9s1.4-6.4 4-9z" />
    </>
  ),
  // A list, drawn in the maps' own style: the design draws no mark for the page.
  'osm-routes': <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
};

const CHECK = <path d="M5 12.5l4.5 4.5L19 7.5" />;

interface IconProps {
  className?: string;
  children: ReactNode;
}

function Icon({ className, children }: IconProps) {
  return (
    <svg {...ICON_PROPS} className={`size-4 shrink-0 ${className ?? ''}`}>
      {children}
    </svg>
  );
}

const OPTION =
  'flex h-7 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-full px-1 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-content-primary sm:flex-none sm:gap-1.5 sm:px-3';

/**
 * The studio's map switch, in the top band: Contributors, Playground, Public and OSM routes. One
 * radio group, so Tab reaches it once and the arrow keys move across all four. The three maps
 * change what the map shows; OSM routes opens the page that covers it (studio-view.ts), and while
 * that page is open its own copy of the band shows OSM routes checked. Moving from a map to the
 * page or back asks for the focus to stay on the switch (askSwitchFocus), since the copy that
 * shows changes under the keyboard. The current option is filled and carries a check (on a phone
 * the check stands in for its icon), so it does not rest on colour alone. Below the `sm`
 * breakpoint the other options drop their icons too, as the current one does, so the four words
 * fit whole: at 390 px wide they and the check take some 323 px of the pill's 350.
 * The layers button changes how the map looks.
 */
export function MapSwitch({ ref, value, onChange }: MapSwitchProps) {
  const name = useId();
  const choose = (option: SwitchOption) => {
    if (option === 'osm-routes' || value === 'osm-routes') askSwitchFocus();
    if (option !== 'osm-routes') onChange(option);
    // Only a map's switch offers the page as a change; the page's own shows it checked.
    else if (value !== 'osm-routes') goToStudioAddress(osmRoutesAddress(value));
  };
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Map"
      className="flex h-9 w-full items-center rounded-full bg-surface-secondary p-1 sm:w-auto"
    >
      {SWITCH_OPTIONS.map((option) => {
        const isCurrent = option === value;
        return (
          <label
            key={option}
            className={`${OPTION} ${isCurrent ? 'bg-content-primary text-content-inverse' : 'text-content-tertiary hover:bg-surface-tertiary'}`}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={isCurrent}
              onChange={() => choose(option)}
              className="sr-only"
            />
            <Icon className="max-sm:hidden">{ICONS[option]}</Icon>
            {isCurrent && <Icon className="sm:hidden">{CHECK}</Icon>}
            <span className="truncate">{LABELS[option]}</span>
            {isCurrent && <Icon className="max-sm:hidden">{CHECK}</Icon>}
          </label>
        );
      })}
    </div>
  );
}
