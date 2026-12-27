/** A button's sign that it is at work, beside words that say at what; still for those who ask for less motion. */
export function BusySpinner() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="motion-safe:animate-spin">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="2" opacity="0.32" />
      <path
        d="M10 2.5a7.5 7.5 0 0 1 7.5 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
