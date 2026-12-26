interface MapProblemBannerProps {
  /** What is wrong with the studio's settings, if anything. */
  config: string | null;
  /** Why the saved routes could not be loaded, if they could not. */
  load: string | null;
}

/** A config or load problem over the map's top, never a blank page; under the drawing's strip and its note while they stand there. */
export function MapProblemBanner({ config, load }: MapProblemBannerProps) {
  if (!config && !load) return null;
  return (
    <div className="absolute top-[calc(1rem+var(--map-safe-top))] left-1/2 z-20 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-para-status-warning px-4 py-2 text-xs text-para-text-warning shadow ring-1 ring-studio-border-warning @wide:group-has-data-draw-strip/map:top-[calc(8.25rem+var(--map-safe-top))]">
      {config ?? `Couldn't load saved routes: ${load}`}
    </div>
  );
}
