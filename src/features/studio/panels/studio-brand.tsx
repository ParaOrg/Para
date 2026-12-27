/**
 * Where the editor is, at the Studio bar's left (Figma 66:4930 and 66:6527): "Para Studio", and on
 * a phone "Studio" alone; a link to the studio's own start, read out in full on both.
 */
export function StudioBrand() {
  return (
    <a
      href="/studio/"
      aria-label="Para Studio"
      className="shrink-0 rounded-sm font-sn-pro text-base font-bold text-para-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
    >
      <span className="hidden @bar-wide/bar:inline">Para </span>Studio
    </a>
  );
}
