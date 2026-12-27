/** How far below the map's top a raised search sheet stands, under the status bar (Figma 5388:2784). */
export const RAISED_TOP_PX = 56;

/**
 * The map's top and bottom safe areas as `host` sees them: the status bar the page runs behind, and
 * a phone's home bar, which a sheet's share of the map is measured above (sheet-gesture.ts's slide).
 */
function safeAreasOf(host: HTMLElement): { top: number; bottom: number } {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;visibility:hidden;' +
    'padding-top:var(--map-safe-top,env(safe-area-inset-top));' +
    'padding-bottom:var(--map-safe-bottom,env(safe-area-inset-bottom))';
  host.appendChild(probe);
  const style = getComputedStyle(probe);
  const areas = {
    top: parseFloat(style.paddingTop) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
  };
  probe.remove();
  return areas;
}

/**
 * The share of the map a sheet on `host` shows with its top RAISED_TOP_PX under the status bar:
 * the numeric snap BottomSheet slides to, `(1 - snap)` of the map less the home bar. Read when the
 * field is tapped; null with no map measured yet.
 */
export function raisedSnapOn(host: HTMLElement | null): number | null {
  if (!host || host.clientHeight === 0) return null;
  const safe = safeAreasOf(host);
  return 1 - (RAISED_TOP_PX + safe.top + safe.bottom) / host.clientHeight;
}
