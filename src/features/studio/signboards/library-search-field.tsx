import { cn } from '@/shared/utils/cn';

import { SearchIcon } from '../osm-routes/osm-table-icons';
import { FIELD_BOX } from '../panels/field-look';

interface LibrarySearchFieldProps {
  value: string;
  onChange: (search: string) => void;
}

/** The library's search (Figma 5485:10315), by a signboard's name or its hotspots'. */
export function LibrarySearchField({ value, onChange }: LibrarySearchFieldProps) {
  return (
    <div
      className={cn(
        FIELD_BOX,
        'flex h-9 w-full items-center gap-2 rounded-xl px-3 text-text-secondary',
      )}
    >
      <span aria-hidden className="size-4 shrink-0 *:size-full">
        <SearchIcon />
      </span>
      <input
        type="search"
        aria-label="Search signboards"
        placeholder="Search a name or a hotspot"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // 16 px on a phone: iOS zooms in on a smaller field.
        className="min-w-0 flex-1 bg-transparent text-base/5 text-text-primary outline-none placeholder:text-text-secondary lg:text-sm/5"
      />
    </div>
  );
}
