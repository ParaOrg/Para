interface SearchKeycapProps {
  /** The key's sign: "/", "↑", "↵", "Esc". */
  label: string;
}

/** A key drawn as a keycap (the Studio search proposal's Keycap, 5114:2770). Decorative. */
export function SearchKeycap({ label }: SearchKeycapProps) {
  return (
    <kbd
      aria-hidden
      className="rounded-sm border border-stroke-secondary bg-bg-surface px-1.25 font-sans text-xs/4 font-semibold text-text-secondary"
    >
      {label}
    </kbd>
  );
}
