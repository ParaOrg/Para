interface NumberGridProps {
  numbers: readonly { label: string; value: string }[];
}

/** A recording's numbers over their names, three across (the studio's Figma, J3). */
export function NumberGrid({ numbers }: NumberGridProps) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      {numbers.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm/5 text-para-text-secondary">{label}</dt>
          <dd className="text-base/6 font-bold text-para-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
