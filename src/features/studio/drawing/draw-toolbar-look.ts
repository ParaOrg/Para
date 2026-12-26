/**
 * The strip's groups (Figma 5448:3118): one white strip on shadow-large on a wide map, its groups
 * parted by thin lines; on a narrow one, a phone's, each group is a strip of its own and they wrap.
 */
export const STRIP =
  'pointer-events-auto flex flex-wrap items-stretch justify-center gap-2 ' +
  '@wide:flex-nowrap @wide:gap-0 @wide:rounded-xl @wide:bg-bg-surface @wide:shadow-large';

export const STRIP_GROUP =
  'flex items-center gap-1 rounded-xl bg-bg-surface p-1.5 shadow-large ' +
  '@wide:rounded-none @wide:bg-transparent @wide:shadow-none ' +
  '@wide:not-first:border-l @wide:not-first:border-stroke-default';

/** An icon alone in the strip: Undo, Redo and the ✕. */
export const ICON_TOOL =
  'flex size-8 items-center justify-center rounded-lg text-para-text-primary hover:bg-para-surface-hover disabled:cursor-not-allowed disabled:bg-transparent disabled:text-para-text-disabled';

/** The thin line before Done, where the tools and Done share a group. */
export const STRIP_RULE = '-my-1.5 mx-0.5 hidden w-px self-stretch bg-stroke-default @wide:block';

/**
 * The hint over the map while a drawing came from another line (an OSM route's, an old Para
 * route's, an upload's), at the map's top left, past a panel over it. The strip and its note stand
 * over the top too, in the middle: the hint goes under them where the map is too narrow for both,
 * 68 rem, and on a phone, whose strip is at the foot, back up.
 */
export const LINE_SOURCE_HINT =
  'absolute left-[calc(var(--hint-gap,1rem)+var(--panel-room,0px))] z-10 flex w-72 max-w-[calc(100%-5.75rem-var(--panel-room,0px))] flex-col gap-2 overflow-y-auto ' +
  'top-[calc(1rem+var(--map-safe-top)+var(--hint-drop,0px))] max-h-[calc(100%-2rem)] ' +
  '@wide:top-[calc(8.25rem+var(--map-safe-top))] @wide:max-h-[calc(100%-9.25rem)] ' +
  '@min-[68rem]:top-[calc(1rem+var(--map-safe-top)+var(--hint-drop,0px))] @min-[68rem]:max-h-[calc(100%-2rem)] ' +
  'rounded-2xl bg-surface p-4 text-sm text-content-secondary shadow-large';
