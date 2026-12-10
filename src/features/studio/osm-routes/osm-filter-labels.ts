import { formatDay } from './osm-dates';
import type { EditedFilter, EditedPreset, InPara, NeedsWork } from './osm-table-query';

/** The facets the filter menu offers. The count tabs choose the mode; no facet does. */
export type Facet = 'edited' | 'needsWork' | 'networks' | 'inPara';

export const FACETS: readonly Facet[] = ['edited', 'needsWork', 'networks', 'inPara'];

export const FACET_LABELS: Record<Facet, string> = {
  edited: 'Last edited',
  needsWork: 'Needs work',
  networks: 'Network',
  inPara: 'In Para',
};

export const IN_PARA_LABELS: Record<InPara, string> = {
  yes: 'Yes',
  no: 'No',
};

export const NEEDS_WORK_LABELS: Record<NeedsWork, string> = {
  gaps: 'Has gaps',
  'no-stops': 'No stops',
  clipped: 'Clipped',
};

export const PRESET_LABELS: Record<EditedPreset, string> = {
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  year: 'This year',
};

/** A route with no network tag, as the Network facet lists it. */
export const NO_NETWORK = 'No network';

/** "Last 90 days", "1 Sep 2026 – 30 Nov 2026", or "Any time". */
export function editedLabel(edited: EditedFilter): string {
  if (edited.kind === 'any') return 'Any time';
  if (edited.kind === 'preset') return PRESET_LABELS[edited.preset];
  return `${formatDay(edited.from)} – ${formatDay(edited.to)}`;
}

/** A chosen list as a chip says it: one or two by name, more as a count. */
export function chosenLabel(names: readonly string[]): string {
  return names.length <= 2 ? names.join(', ') : `${names.length} chosen`;
}
