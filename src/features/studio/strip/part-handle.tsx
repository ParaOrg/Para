/** What an end of a part is held by: a white disc with a brand rim and two grips (5459:8983). */
export function PartHandle() {
  return (
    <span className="flex size-7 items-center justify-center gap-0.75 rounded-full border-3 border-para-border-selected bg-bg-surface shadow-large">
      <span className="h-2.5 w-0.5 rounded-full bg-para-action-primary" />
      <span className="h-2.5 w-0.5 rounded-full bg-para-action-primary" />
    </span>
  );
}
