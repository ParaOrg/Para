import { SearchIcon } from './osm-table-icons';

interface OsmSearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

/**
 * The table's search (Figma's SearchField draft, 4995:2711: no search field exists in the design
 * system yet). Its 10px corners are bound to no Figma radius variable: rounded-lg (8px), the
 * nearest, is used.
 */
export function OsmSearchField({ value, onChange }: OsmSearchFieldProps) {
  return (
    <div className="flex h-9 w-85 items-center gap-2 rounded-lg bg-bg-fill-secondary px-3 text-text-tertiary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-stroke-dark">
      <span aria-hidden className="size-4 shrink-0 *:size-full">
        <SearchIcon />
      </span>
      <input
        type="search"
        aria-label="Search OSM routes"
        placeholder="Name, ref, from or to, operator, relation id"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm/5 text-text-primary outline-none placeholder:text-text-tertiary"
      />
    </div>
  );
}
