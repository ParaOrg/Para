// The studio's draft payloads (src/features/studio/data/route-draft-*.ts), built
// by the studio's own code from rows studio-drafts.sh reads out of the
// disposable database, so the SQL side checks exactly what the studio sends.
//   node --experimental-strip-types --import ./scripts/node/ts-resolve.mjs supabase/verify/studio-drafts.mjs <op> < state.json
import { readFileSync } from 'node:fs';
import {
  hotspotPayloadOf,
  NOTHING_KEPT,
} from '../../src/features/studio/data/hotspot-draft-state.ts';
import { hintuanLinksFor } from '../../src/features/studio/data/hintuan-links.ts';
import {
  withDirectionEmptied,
  withDirectionSaved,
  withSignboards,
} from '../../src/features/studio/data/route-draft-edits.ts';
import {
  newRouteState,
  routePayloadOf,
  routeStateFromLive,
  servedRouteOf,
} from '../../src/features/studio/data/route-draft-state.ts';

const [op] = process.argv.slice(2);
const s = JSON.parse(readFileSync(0, 'utf8'));
const lineInput = (over) => ({
  routeId: null,
  directionId: null,
  signboard: '',
  mode: 'jeepney',
  fareNote: '',
  headHotspotId: null,
  tailHotspotId: null,
  isLoop: false,
  via: '',
  reversed: false,
  controlPoints: s.line,
  segments: [{ mode: 'freehand', coordinates: s.line }],
  borrowedFrom: null,
  borrowedPart: null,
  borrowedMetres: null,
  ...over,
});

let payload;
if (op === 'hotspot') {
  const kept = { ...NOTHING_KEPT, line: s.line_name ?? null };
  payload = hotspotPayloadOf({ hotspots: s.hotspots ?? [], ...s.input }, kept);
} else if (op === 'new') {
  const state = newRouteState(s.route_id);
  const input = lineInput({ headHotspotId: s.head, tailHotspotId: s.tail, signboard: 'New' });
  const ids = [...s.direction_ids];
  const links = hintuanLinksFor(s.line, s.hotspots, servedRouteOf(state, input), undefined);
  payload = routePayloadOf(withDirectionSaved(state, input, links, () => ids.shift()).state);
} else {
  const state = routeStateFromLive(s.route, s.variants, s.links);
  if (op === 'edit') {
    const input = lineInput({ routeId: state.subjectId, directionId: s.direction });
    const links = hintuanLinksFor(s.line, s.hotspots, servedRouteOf(state), undefined);
    payload = routePayloadOf(withDirectionSaved(state, input, links).state);
  } else if (op === 'signboards') {
    payload = routePayloadOf(withSignboards(state, s.direction, s.names));
  } else if (op === 'delete') {
    payload = routePayloadOf(withDirectionEmptied(state, s.direction));
  } else {
    throw new Error(`unknown op ${op}`);
  }
}
process.stdout.write(JSON.stringify(payload));
