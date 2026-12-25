interface NumberGridProps {
  numbers: readonly { label: string; value: string }[];
}

/** A recording's numbers over their names, three across (5455:8547). */
export function NumberGrid({ numbers }: NumberGridProps) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {numbers.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm/5 text-text-tertiary">{label}</dt>
          <dd className="text-xl/7 font-bold text-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
