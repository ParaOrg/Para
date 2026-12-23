interface PointListProps {
  points: readonly string[];
}

/** Plain points, one under the other, each after its dot (Figma 5425:3676). */
export function PointList({ points }: PointListProps) {
  return (
    <ul className="flex flex-col gap-3 text-base/6 text-content-secondary">
      {points.map((point) => (
        <li key={point} className="flex gap-2.5">
          <span aria-hidden className="mt-2.25 size-1.5 shrink-0 rounded-full bg-current" />
          <span className="min-w-0 flex-1">{point}</span>
        </li>
      ))}
    </ul>
  );
}
