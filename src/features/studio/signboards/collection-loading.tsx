/** The collection while the library, or the cities it is put in order by, are read. */
export function CollectionLoading() {
  return (
    <div role="status" className="min-h-0 flex-1 overflow-hidden px-2 pt-1 sm:p-5">
      <span className="sr-only">Loading signboards…</span>
      <div
        aria-hidden
        className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]"
      >
        {Array.from({ length: 8 }, (_, card) => (
          <div key={card} className="flex flex-col gap-2 p-2 motion-safe:animate-pulse">
            <span className="h-16.5 rounded-md bg-para-surface-sunken sm:h-20" />
            <span className="h-3 w-3/5 rounded-full bg-para-surface-sunken" />
            <span className="h-2.5 w-4/5 rounded-full bg-para-surface-sunken" />
          </div>
        ))}
      </div>
    </div>
  );
}
