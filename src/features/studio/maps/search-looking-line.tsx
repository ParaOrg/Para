import { BusySpinner } from '../common/busy-spinner';

interface SearchLookingLineProps {
  /** "Looking through landmarks…" */
  text: string;
  /** Said as it comes: for a list nothing else announces. */
  role?: 'status';
}

/** Something still on its way in the studio's search, under what is already there (Figma 65:761). */
export function SearchLookingLine({ text, role }: SearchLookingLineProps) {
  return (
    <p role={role} className="flex items-center gap-2 p-2 text-sm/5 text-para-text-secondary">
      <span aria-hidden className="size-4.5 shrink-0 *:size-full">
        <BusySpinner />
      </span>
      {text}
    </p>
  );
}
