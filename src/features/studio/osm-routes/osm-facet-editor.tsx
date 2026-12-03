import { OsmEditedPicker } from './osm-edited-picker';
import type { FacetCounts, InParaCounts } from './osm-facet-counts';
import { OsmFacetList } from './osm-facet-list';
import {
  FACET_LABELS,
  IN_PARA_LABELS,
  NEEDS_WORK_LABELS,
  NO_NETWORK,
  type Facet,
} from './osm-filter-labels';
import { IN_PARA, NEEDS_WORK, type OsmTableQuery } from './osm-table-query';

interface OsmFacetEditorProps {
  facet: Facet;
  query: OsmTableQuery;
  /** The facets' counts; null while the index loads. */
  counts: FacetCounts | null;
  /** The In Para facet's counts, or why there are none yet. */
  inParaCounts: InParaCounts;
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
  inParaCounts,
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
  if (facet === 'inPara') {
    const inPara = inParaCounts;
    return (
      <OsmFacetList
        title={FACET_LABELS.inPara}
        choices={
          inPara.status === 'ready'
            ? IN_PARA.map((answer) => ({
                value: answer,
                label: IN_PARA_LABELS[answer],
                count: inPara.counts[answer],
              }))
            : null
        }
        failure={
          inPara.status === 'error'
            ? { text: 'Couldn’t read which routes are in Para.', onRetry: inPara.onRetry }
            : null
        }
        chosen={query.inPara}
        onChange={(chosen) =>
          onChange({
            ...query,
            inPara: IN_PARA.filter((answer) => chosen.includes(answer)),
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
