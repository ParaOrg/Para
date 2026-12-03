import { OsmEditedPicker } from './osm-edited-picker';
import { OsmFacetList } from './osm-facet-list';
import { FACET_LABELS, NEEDS_WORK_LABELS, NO_NETWORK, type Facet } from './osm-filter-labels';
import type { FacetCounts } from './osm-table-filter';
import { NEEDS_WORK, type OsmTableQuery } from './osm-table-query';

interface OsmFacetEditorProps {
  facet: Facet;
  query: OsmTableQuery;
  /** The facets' counts; null while the index loads. */
  counts: FacetCounts | null;
  /** Today in Manila, for the date presets. */
  today: string;
  /** The table with this facet changed, back on its first page. */
  onChange: (next: OsmTableQuery) => void;
  /** The date popover is done once applied; the lists stay open for more. */
  onApplied: () => void;
}

/** One facet's editor, in its chip's popover or the filter menu's right side. */
export function OsmFacetEditor({
  facet,
  query,
  counts,
  today,
  onChange,
  onApplied,
}: OsmFacetEditorProps) {
  if (facet === 'edited') {
    return (
      <OsmEditedPicker
        value={query.edited}
        today={today}
        onApply={(edited) => {
          onChange({ ...query, edited, page: 1 });
          onApplied();
        }}
      />
    );
  }
  if (facet === 'needsWork') {
    return (
      <OsmFacetList
        title={FACET_LABELS.needsWork}
        choices={
          counts &&
          NEEDS_WORK.map((reason) => ({
            value: reason,
            label: NEEDS_WORK_LABELS[reason],
            count: counts.needsWork[reason],
          }))
        }
        chosen={query.needsWork}
        onChange={(chosen) =>
          onChange({
            ...query,
            needsWork: NEEDS_WORK.filter((reason) => chosen.includes(reason)),
            page: 1,
          })
        }
      />
    );
  }
  return (
    <OsmFacetList
      title={FACET_LABELS.networks}
      choices={
        counts &&
        counts.networks.map(({ network, count }) => ({
          value: network,
          label: network === '' ? NO_NETWORK : network,
          count,
        }))
      }
      chosen={query.networks}
      onChange={(networks) => onChange({ ...query, networks, page: 1 })}
    />
  );
}
