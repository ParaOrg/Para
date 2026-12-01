/*
 * The drawer's two missing icons (answer 8): the design system has neither an external link nor
 * a link. Drafted here in the approved search icon's style (16 across, 1.33 strokes, round ends),
 * in currentColor, for the owner to approve or redraw.
 */

/** Drafted: a box with an arrow leaving it, for "Open in OSM" (osm.org, a new tab). */
export function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.33}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 9.33v2.67A1.33 1.33 0 0 1 10.67 13.33H4A1.33 1.33 0 0 1 2.67 12V5.33A1.33 1.33 0 0 1 4 4h2.67" />
      <path d="M10 2.67h3.33V6M7.33 8.67l6-6" />
    </svg>
  );
}

/** Drafted: two chain links, for "Copy link" (the studio's link to the route). */
export function LinkIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.33}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6.67 8.67a3.33 3.33 0 0 0 5.02.36l2-2a3.33 3.33 0 0 0-4.71-4.71l-1.15 1.14" />
      <path d="M9.33 7.33a3.33 3.33 0 0 0-5.02-.36l-2 2a3.33 3.33 0 0 0 4.71 4.71l1.14-1.14" />
    </svg>
  );
}
