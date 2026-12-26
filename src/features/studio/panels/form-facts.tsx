import type { ReactNode } from 'react';

interface FormFactsProps {
  pill: ReactNode;
  /** How big it is: a line's points and length, a box's corners. */
  children: ReactNode;
}

/** What stands of the route or the hotspot in a form, under the heading of its panel. */
export function FormFacts({ pill, children }: FormFactsProps) {
  return (
    <div className="flex items-center gap-2">
      {pill}
      <p className="text-sm/5 text-para-text-secondary">{children}</p>
    </div>
  );
}
