import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import type { StudioMapName } from './studio-map';

type PlaceholderMap = Exclude<StudioMapName, 'playground' | 'public'>;

interface MapPlaceholderProps {
  map: PlaceholderMap;
  /** Whether a line is half drawn, waiting in the Playground. */
  hasLine: boolean;
  onOpenPlayground: () => void;
}

const WORDS: Record<PlaceholderMap, { title: string; body: string }> = {
  contributors: {
    title: 'Contributors map',
    body: 'Rides that contributors record will appear here, to look over before anything is drawn from them. None are shown yet.',
  },
};

/** What a map not built yet will hold, said plainly, over the map that stays as it was. */
export function MapPlaceholder({ map, hasLine, onOpenPlayground }: MapPlaceholderProps) {
  const titleId = useId();
  const { title, body } = WORDS[map];
  return (
    <div className="absolute inset-0 z-5 grid place-items-center bg-para-surface-sunken p-4">
      <section
        aria-labelledby={titleId}
        className="flex max-w-sm flex-col gap-3 rounded-2xl bg-para-surface-default p-5 text-sm text-para-text-primary shadow-lg ring-1 ring-para-text-primary/10"
      >
        <h2 id={titleId} className="text-base font-bold text-para-text-primary">
          {title}
        </h2>
        <p>{body}</p>
        <p>
          {hasLine
            ? 'The camera, the basemap and the line you were drawing wait in the Playground.'
            : 'The camera and the basemap wait in the Playground.'}
        </p>
        <Button variant="primary" label="Back to the Playground" onClick={onOpenPlayground} />
      </section>
    </div>
  );
}
