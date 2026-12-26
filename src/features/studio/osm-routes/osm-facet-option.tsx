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
 * One value in a facet's list, with what choosing it would show (Figma 71:815). A real checkbox
 * under the drawn box, so Space and a screen reader work as on any other.
 */
export function OsmFacetOption({
  label,
  count,
  isChecked,
  onChange,
  isAutofocus = false,
}: OsmFacetOptionProps) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg text-para-text-primary hover:bg-para-surface-hover has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-para-border-focus">
      <span className="relative flex size-5 shrink-0">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={(event) => onChange(event.target.checked)}
          data-autofocus={isAutofocus ? true : undefined}
          className="peer size-5 cursor-pointer appearance-none rounded-md border-2 border-para-border-control bg-para-surface-default checked:border-para-border-selected checked:bg-para-action-primary focus-visible:outline-none"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0.5 hidden text-para-icon-on-action *:size-full peer-checked:block"
        >
          <CheckIcon />
        </span>
      </span>
      <span className="min-w-0 flex-1 truncate text-base/6">{label}</span>
      <span className="shrink-0 text-sm/5 text-para-text-secondary">{formatCount(count)}</span>
    </label>
  );
}
