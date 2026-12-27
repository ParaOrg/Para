// The map-data check's part on boxes with a bound and stations' entry points
// (ADR 0021), for check-map-data.mjs: what an editor can mend is a warning,
// what is as decided but worth knowing is a note.
import { wayPast } from '../../src/features/routes/geo/box-bound.ts';
import { passesAlong } from '../../src/features/routes/geo/passes-along.ts';
import { distanceToRingM } from '../../src/features/routes/geo/ring.ts';
import { travelEndsOf } from '../../src/features/routes/model/beside-source.ts';
import { hotspotLabel, hotspotRing } from '../../src/features/routes/model/hotspots.ts';
import { lineBounds } from '../../src/features/routes/model/rail-codes.ts';
import { travelLine } from '../../src/features/routes/model/ride.ts';
import {
  FERRY_LINES,
  RAIL_LINES,
  directionLine,
  isLoop,
  servedBy,
} from '../../src/features/routes/model/routes.ts';
import { besideIndex } from '../../src/features/routes/model/stops-along.ts';
import { haversine } from '../../src/shared/utils/geo.ts';

/** How far an entry point may be from its station's box before it looks misplaced. */
export const ENTRY_WITHIN_M = 150;
/** Two entry points of one bound nearer than this look like one marked twice. */
export const ENTRY_TWICE_M = 5;

/** The bounds a box's entry points may have: its train line's two or Both, a ferry station's Both, any other box's none. */
function entryBounds({ line }) {
  if (RAIL_LINES.includes(line)) return [...lineBounds(line), 'Both'];
  return FERRY_LINES.includes(line) ? ['Both'] : [];
}

/** What is odd about the stations' entry points; nothing of a station with none marked. */
export function entryPointWarnings(hotspots) {
  const warnings = [];
  for (const s of hotspots) {
    const entries = s.entryPoints ?? [];
    if (entries.length === 0) continue;
    const station = `station "${hotspotLabel(s)}"`;
    const ring = hotspotRing(s);
    for (const [i, { bound, at }] of entries.entries()) {
      if (!entryBounds(s).includes(bound))
        warnings.push(
          `"${hotspotLabel(s)}": entry point ${i + 1} says ${bound}, which no entrance of this box can, so the app may leave its entrances out`,
        );
      const away = ring.length >= 3 ? distanceToRingM(at, ring) : 0;
      if (away > ENTRY_WITHIN_M)
        warnings.push(
          `${station}: entry point ${i + 1} (${bound}) is ${Math.round(away)} m from its box`,
        );
      const twin = entries.findIndex(
        (e, j) => j < i && e.bound === bound && haversine(e.at, at) < ENTRY_TWICE_M,
      );
      if (twin >= 0)
        warnings.push(
          `${station}: entry points ${twin + 1} and ${i + 1} (${bound}) are within ${ENTRY_TWICE_M} m of each other`,
        );
    }
    if (!RAIL_LINES.includes(s.line) || entries.some((e) => e.bound === 'Both')) continue;
    for (const bound of lineBounds(s.line))
      if (!entries.some((e) => e.bound === bound))
        warnings.push(`${station} has no entry point for ${bound}`);
  }
  return warnings;
}

/** Whether the direction stops at the hintuan beside its line (ADR 0013), going the box's way. */
function isBeside(v, box, hotspots) {
  const line = directionLine(v);
  if (box.kind !== 'hintuan' || line.length < 2) return false;
  const ends = travelEndsOf(v, hotspots);
  return besideIndex(line, hotspotRing(box), box, hotspots, v.route, ends) >= 0;
}

/**
 * What each box's bound makes of the lines past it; `nameOf` names a
 * direction. No direction going the box's way, on its line or beside it, is a
 * warning. A line that passes it both ways, or starts or ends there going the
 * other way, is a note: both stop there by the rule.
 */
export function boundFindings(directions, hotspots, nameOf) {
  const warnings = [];
  const notes = [];
  for (const box of hotspots.filter((s) => s.bound)) {
    const label = `"${hotspotLabel(box)}"`;
    let isUsed = false;
    for (const v of directions) {
      if (!v.route || !servedBy(box, v.route)) continue;
      const ride = travelLine(v, hotspots);
      const riding = { sense: 1, isLoop: isLoop(v) };
      const ways = passesAlong(ride, hotspotRing(box)).map((pass) =>
        wayPast(ride, pass, box.bound, riding),
      );
      isUsed ||= ways.includes('its-way') || isBeside(v, box, hotspots);
      if (!ways.includes('other-way')) continue;
      if (ways.includes('its-way'))
        notes.push(
          `${nameOf(v)}: passes the ${box.bound} box of ${label} both ways; it stops going ${box.bound}, and the green shows on both passes`,
        );
      else if ([v.route.headHotspotId, v.route.tailHotspotId].includes(box.id))
        notes.push(
          `${nameOf(v)}: starts or ends at the ${box.bound} box of ${label} going the other way; it still stops there`,
        );
    }
    if (!isUsed)
      warnings.push(
        `the box of ${label} is ${box.bound}, but no saved route goes ${box.bound} past it`,
      );
  }
  return { warnings, notes };
}
