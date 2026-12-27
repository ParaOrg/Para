import type { ReactNode } from 'react';

interface StoryMapBoxProps {
  /** A handset's width, where a panel is a sheet; else a computer's. */
  isPhone: boolean;
  children: ReactNode;
}

/** For stories: the box a panel stands in, as the map's is, with no map in it. */
export function StoryMapBox({ isPhone, children }: StoryMapBoxProps) {
  return (
    <div
      data-map-box
      data-dock-host
      className={`@container relative h-200 overflow-hidden bg-para-surface-sunken ${isPhone ? 'w-[390px]' : 'w-[1100px]'}`}
    >
      {children}
    </div>
  );
}
