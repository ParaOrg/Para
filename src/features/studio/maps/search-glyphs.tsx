/*
 * The two signs the studio search needs that no shared icon draws, by hand on a grid of 24, solid
 * and in the text's colour as the vehicle signs beside them are. Each fills what it sits in.
 */

/** A city or a barangay: a map folded in three. */
export function FoldedMapGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M3 6.9c0-.6.35-1.1.9-1.3l3.35-1.35c.3-.1.6.1.6.4v13c0 .2-.1.35-.3.45l-3 1.2A1.1 1.1 0 0 1 3 18.25zM9.5 4.7c0-.35.35-.55.65-.4l4.05 2c.2.1.3.25.3.45v12.6c0 .35-.35.55-.65.4l-4.05-2a.5.5 0 0 1-.3-.45zM16.15 6.75c0-.2.1-.35.3-.45l3-1.2A1.1 1.1 0 0 1 21 6.15v10.95c0 .6-.35 1.1-.9 1.3l-3.35 1.35c-.3.1-.6-.1-.6-.4z" />
    </svg>
  );
}

/** A pasted spot: the cross a point is aimed with. */
export function CrosshairGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="5.75" />
      <path d="M12 2.75v7M12 14.25v7M2.75 12h7M14.25 12h7" />
    </svg>
  );
}
