import { useId, useState, type ReactNode } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

interface LineSourceHintProps {
  /** Where the line came from: "From an OSM route". */
  title: string;
  /** The route's own name there. */
  name: string;
  children: ReactNode;
}

/**
 * At the head of the drawing's panel while its line came from another map's route (Figma 72:955):
 * which, and what to do about it. Its heading folds it, so that the points under it have the room.
 */
export function LineSourceHint({ title, name, children }: LineSourceHintProps) {
  const bodyId = useId();
  const [isFolded, setIsFolded] = useState(false);
  return (
    <section
      aria-label={title}
      className="flex shrink-0 flex-col gap-3 font-sn-pro text-sm/5 text-para-text-secondary"
    >
      <h3 className="text-base/6 font-bold text-para-text-primary max-sm:text-xl/7">
        <button
          type="button"
          aria-expanded={!isFolded}
          aria-controls={bodyId}
          onClick={() => setIsFolded(!isFolded)}
          className="flex w-full items-center justify-between gap-2 rounded-lg text-left"
        >
          {title}
          <span
            aria-hidden
            className={cn(
              'flex size-5 shrink-0 text-para-icon-secondary *:size-full',
              !isFolded && 'rotate-180',
            )}
          >
            <ChevronDownIcon />
          </span>
        </button>
      </h3>
      <p className="text-base/6 font-semibold break-words text-para-text-primary">{name}</p>
      <div id={bodyId} hidden={isFolded} className="flex flex-col gap-3 [&[hidden]]:hidden">
        {children}
      </div>
    </section>
  );
}
