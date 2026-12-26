import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { LINE_SOURCE_HINT } from '../drawing/draw-toolbar-look';

interface LineSourceHintProps {
  /** Where the line came from: "From an OSM route". */
  title: string;
  /** The route's own name there. */
  name: string;
  children: ReactNode;
}

/** The drawing's tools stand at a phone's foot: the hint scrolls above them. */
const ABOVE_THE_TOOLS = 'max-sm:max-h-[calc(100%-11.5rem)]';

/** Over the Playground while a drawing came from another map's route (Figma 72:955): which, and what to do about it. */
export function LineSourceHint({ title, name, children }: LineSourceHintProps) {
  return (
    <section aria-label={title} className={cn(LINE_SOURCE_HINT, ABOVE_THE_TOOLS)}>
      <div className="flex flex-col gap-3 font-sn-pro text-sm/5 text-para-text-secondary">
        <h2 className="text-xl/7 font-bold text-para-text-primary">{title}</h2>
        <h3 className="text-base/6 font-semibold break-words text-para-text-primary">{name}</h3>
        {children}
      </div>
    </section>
  );
}
