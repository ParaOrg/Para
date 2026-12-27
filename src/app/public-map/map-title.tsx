import type { Ref } from 'react';

interface MapTitleProps {
  /** For focus to land on, from a page a link opened over the map. */
  titleRef: Ref<HTMLHeadingElement>;
}

/** The page's one h1, for a screen reader to move to by heading; nothing is drawn. */
export function MapTitle({ titleRef }: MapTitleProps) {
  return (
    <h1 ref={titleRef} tabIndex={-1} className="sr-only">
      Para
    </h1>
  );
}
