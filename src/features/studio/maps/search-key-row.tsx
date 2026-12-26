interface KeyProps {
  label: string;
}

function Key({ label }: KeyProps) {
  return <kbd className="rounded-md bg-para-surface-sunken px-1.5 py-0.5 font-sn-pro">{label}</kbd>;
}

/**
 * The keys at the foot of the studio search's card (Figma 65:420). Hidden from a screen reader,
 * which hears the combobox's own keys and the recent searches' description.
 */
export function SearchKeyRow() {
  return (
    <p
      aria-hidden
      className="flex flex-wrap items-center gap-1.5 px-2 py-1 text-xs/4 font-medium text-para-text-secondary"
    >
      <Key label="↑" />
      <Key label="↓" />
      to move
      <Key label="Enter" />
      to open
      <Key label="Esc" />
      to close
    </p>
  );
}
