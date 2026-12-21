import { Button } from '@/design-system/primitives/button';

import { OsmFacetOption } from './osm-facet-option';

export interface FacetChoice {
  value: string;
  label: string;
  count: number;
}

interface OsmFacetListProps {
  /** The facet's name, over its values. */
  title: string;
  /** Its values; null while the index they are counted from loads. */
  choices: readonly FacetChoice[] | null;
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
  /** Its values could not be counted: what went wrong, and the read to try again. */
  failure?: { text: string; onRetry: () => void } | null;
}

/**
 * A facet's values as checkboxes with their counts (the filter menu's right side,
 * 4999:3476). A long list (Network's) scrolls inside the menu.
 */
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
    <div role="group" aria-label={title} className="flex w-64 flex-col gap-0.5 p-2">
      <p
        aria-hidden
        className="px-2.5 pt-1 pb-0.5 text-xs/4 font-semibold text-text-tertiary uppercase"
      >
        {title}
      </p>
      <FacetValues choices={choices} chosen={chosen} failure={failure} onToggle={toggle} />
      {!failure && (
        <p className="px-2.5 pt-1 text-xs/4 text-text-tertiary">Counts follow the other filters.</p>
      )}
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
      <div role="alert" className="flex flex-col items-start gap-2 px-2.5 py-1.5">
        <p className="text-sm/5 text-text-primary">{failure.text}</p>
        <Button variant="secondary" size="small" label="Try again" onClick={failure.onRetry} />
      </div>
    );
  }
  if (choices === null) {
    return (
      <p role="status" className="px-2.5 py-1.5 text-sm/5 text-text-tertiary">
        Loading…
      </p>
    );
  }
  return (
    <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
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
