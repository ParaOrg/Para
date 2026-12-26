import { CheckIcon } from './osm-table-icons';
import { formatCount } from './osm-table-paging';

interface OsmFacetOptionProps {
  label: string;
  count: number;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
  isAutofocus?: boolean;
}

/**
 * One value in a facet's list, with what choosing it would show (Figma's FacetOption and
 * Checkbox, 4995:2742 and 4995:2720; the design system has no checkbox yet). A real checkbox
 * under the drawn box, so Space and a screen reader work as on any other. The outline and the
 * count wear text/tertiary. Figma's 1.5px outline is bound to no border-width variable: the 1px
 * default, the nearest, is used.
 */
export function OsmFacetOption({
  label,
  count,
  isChecked,
  onChange,
  isAutofocus = false,
}: OsmFacetOptionProps) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 hover:bg-bg-fill-secondary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-para-border-focus">
      <span className="relative flex size-4 shrink-0">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(event) => onChange(event.target.checked)}
          data-autofocus={isAutofocus ? true : undefined}
          className="peer size-4 cursor-pointer appearance-none rounded border border-para-border-control bg-bg-surface checked:border-para-border-selected checked:bg-para-action-primary focus-visible:outline-none"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0.5 hidden text-text-on-fill *:size-full peer-checked:block"
        >
          <CheckIcon />
        </span>
      </span>
      <span className="min-w-0 flex-1 truncate text-sm/5 font-medium text-text-primary">
        {label}
      </span>
      <span className="shrink-0 text-xs/4 font-medium text-text-tertiary">
        {formatCount(count)}
      </span>
    </label>
  );
}
