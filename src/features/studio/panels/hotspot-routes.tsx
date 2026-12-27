import { useId, type ComponentProps } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { SwitchIcon } from '@/features/routes/cards/switch-icon';
import type { HotspotKind } from '@/features/routes/model/hotspots';
import type { Direction } from '@/features/routes/model/routes';

import { DirectionRow } from './direction-row';

const NONE = {
  terminal: 'None recorded yet.',
  hintuan: 'No saved route passes through here yet.',
} satisfies Record<HotspotKind, string>;

interface HotspotRoutesProps<V extends Direction> {
  kind: HotspotKind;
  /** Each route through here once, the way round shown. */
  routes: readonly V[];
  hotspots: ComponentProps<typeof DirectionRow>['hotspots'];
  isBack: boolean;
  /** The other way round; absent where they are drawn through here one way only. */
  onFlip?: () => void;
  onRoute: (direction: V) => void;
  /** A row pointed at, or let go: its line is lit alone. */
  onPoint: (direction: V | null) => void;
}

/** The routes a hotspot is linked to (Figma 52:1498), and ⇄ to list them the other way round. */
export function HotspotRoutes<V extends Direction>({
  kind,
  routes,
  hotspots,
  isBack,
  onFlip,
  onRoute,
  onPoint,
}: HotspotRoutesProps<V>) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex w-full flex-col gap-1">
      <div className="flex min-h-10 items-center justify-between gap-2">
        <h3 id={heading} className="text-sm/5 font-bold text-para-text-primary">
          Routes here{routes.length > 0 && ` · ${routes.length}`}
        </h3>
        {onFlip && (
          <IconButton
            variant="special"
            label={isBack ? 'Show the way there' : 'Show the way back'}
            tooltip="top"
            icon={<SwitchIcon />}
            data-testid="card-flip"
            data-back={isBack}
            onClick={onFlip}
          />
        )}
      </div>
      {routes.length === 0 && <p className="text-sm/5 text-para-text-secondary">{NONE[kind]}</p>}
      <ul className="flex flex-col gap-1 empty:hidden">
        {routes.map((v) => (
          <li key={v.id}>
            <DirectionRow
              data-testid="card-item"
              direction={v}
              hotspots={hotspots}
              onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(v)}
              onPointerLeave={() => onPoint(null)}
              onFocus={(event) => event.target.matches(':focus-visible') && onPoint(v)}
              onBlur={() => onPoint(null)}
              onClick={() => {
                onPoint(null);
                onRoute(v);
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
