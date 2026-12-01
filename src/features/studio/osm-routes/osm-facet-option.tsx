import type { ReactNode } from 'react';

import { CheckIcon } from './osm-table-icons';
import { formatCount } from './osm-table-paging';

interface OsmFacetOptionProps {
  label: string;
  count: number;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  /** An icon before the words, as Mode's vehicles were drawn. */
  icon?: ReactNode;
  isAutofocus?: boolean;
}

/**
 * One value in a facet's list, with what choosing it would show (Figma's FacetOption and
 * Checkbox, 4995:2742 and 4995:2720: no checkbox exists in the design system yet). A real
 * checkbox under the drawn box, so Space and a screen reader work as on any other. Its border
 * and the count's grey are Figma's border-quarternary and text-quarternary, which have no token
 * here: the neutral-400 primitive stands in.
 */
export function OsmFacetOption({
  label,
  count,
  isChecked,
  onChange,
  icon,
  isAutofocus = false,
}: OsmFacetOptionProps) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2.5 hover:bg-surface-tertiary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-content-primary">
      <span className="relative flex size-4 shrink-0">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(event) => onChange(event.target.checked)}
          data-autofocus={isAutofocus ? true : undefined}
          className="peer size-4 cursor-pointer appearance-none rounded border-[1.5px] border-neutral-400 bg-surface checked:border-parabrand-800 checked:bg-parabrand-800 focus-visible:outline-none"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0.5 hidden text-content-inverse *:size-full peer-checked:block"
        >
          <CheckIcon />
        </span>
      </span>
      {icon}
      <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-content-primary">
        {label}
      </span>
      <span className="shrink-0 text-xs/4 font-medium text-neutral-400">{formatCount(count)}</span>
    </label>
  );
}
