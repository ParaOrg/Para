/**
 * The strip's groups (Figma 5448:3118): one white pill on shadow-large on a wide map, its groups
 * parted by thin lines; on a narrow one, a phone's, each group is a pill of its own and they wrap.
 */
export const STRIP =
  'pointer-events-auto flex flex-wrap items-stretch justify-center gap-2 ' +
  '@wide:flex-nowrap @wide:gap-0 @wide:rounded-full @wide:bg-bg-surface @wide:shadow-large';

export const STRIP_GROUP =
  'flex items-center gap-1 rounded-full bg-bg-surface p-1.5 shadow-large ' +
  '@wide:rounded-none @wide:bg-transparent @wide:shadow-none ' +
  '@wide:not-first:border-l @wide:not-first:border-stroke-default';

/** An icon alone in the strip: Undo, Redo and the ✕. */
export const ICON_TOOL =
  'flex size-8 items-center justify-center rounded-full text-text-primary hover:bg-bg-fill-secondary disabled:cursor-not-allowed disabled:opacity-40';

/** The thin line before Done, where the tools and Done share a group. */
export const STRIP_RULE = '-my-1.5 mx-0.5 hidden w-px self-stretch bg-stroke-default @wide:block';
