import { useEffect, useRef } from 'react';

import { ModeTile } from './osm-route-modes';
import type { OsmRouteKind } from './osm-route-schema';

interface StartPickerTitleProps {
  kind: OsmRouteKind;
  name: string;
  /** "Jeepney · T110 · LTFRB". */
  detail: string;
}

/** The route chosen in a picker. It takes the focus: the row that was pressed is gone. */
export function StartPickerTitle({ kind, name, detail }: StartPickerTitleProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex items-center gap-3">
      <ModeTile kind={kind} size="title" />
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h3
          ref={ref}
          tabIndex={-1}
          className="text-lg/6.5 font-bold text-para-text-primary outline-none"
        >
          {name}
        </h3>
        <p className="text-sm/5 text-para-text-secondary">{detail}</p>
      </div>
    </div>
  );
}
