import { OsmFacetOption } from './osm-facet-option';
import { PanelNote } from '../common/panel-note';

export interface FacetChoice {
  value: string;
  label: string;
  count: number;
}

interface OsmFacetListProps {
  /** The facet's name, as a screen reader hears the group. */
  title: string;
  /** Its values; null while the index they are counted from loads. */
  choices: readonly FacetChoice[] | null;
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
  /** Its values could not be counted: what went wrong, and the read to try again. */
  failure?: { text: string; onRetry: () => void } | null;
}

/** A facet's values as checkboxes with their counts. A long list (Network's) scrolls inside. */
export function OsmFacetList({
  title,
  choices,
  chosen,
  onChange,
  failure = null,
}: OsmFacetListProps) {
  const toggle = (value: string, isChecked: boolean) =>
    onChange(isChecked ? [...chosen, value] : chosen.filter((other) => other !== value));
  return (
    <div role="group" aria-label={title}>
      <FacetValues choices={choices} chosen={chosen} failure={failure} onToggle={toggle} />
    </div>
  );
}

interface FacetValuesProps {
  choices: readonly FacetChoice[] | null;
  chosen: readonly string[];
  failure: { text: string; onRetry: () => void } | null;
  onToggle: (value: string, isChecked: boolean) => void;
}

/** The values themselves: why they could not be counted, "Loading…", or the checkboxes. */
function FacetValues({ choices, chosen, failure, onToggle }: FacetValuesProps) {
  if (failure) {
    return (
      <PanelNote tone="problem" action={{ label: 'Try again', onPress: failure.onRetry }}>
        {failure.text}
      </PanelNote>
    );
  }
  if (choices === null) return <PanelNote tone="busy">Loading…</PanelNote>;
  return (
    <div className="-mx-1 flex max-h-72 flex-col gap-1 overflow-y-auto p-1">
      {choices.map((choice, index) => (
        <OsmFacetOption
          key={choice.value}
          label={choice.label}
          count={choice.count}
          isChecked={chosen.includes(choice.value)}
          onChange={(isChecked) => onToggle(choice.value, isChecked)}
          isAutofocus={index === 0}
        />
      ))}
    </div>
  );
}
