/** OpenStreetMap's credit, once, under the commuter's results while any row is its (frame 3). */
export function CommuterOsmCredit() {
  return (
    <p className="px-4 py-2 text-xs/4 text-text-tertiary">
      Places, areas and streets{' '}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-surface"
      >
        © OpenStreetMap contributors
      </a>
    </p>
  );
}
