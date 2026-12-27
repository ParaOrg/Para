import { useId, type ReactNode } from 'react';

interface CollectionGroupProps {
  groupKey: string;
  name: string;
  count: number;
  /** Its cards. */
  children: ReactNode;
}

/** A city's boards under its name, or those that fit the route (Figma 184:65). */
export function CollectionGroup({ groupKey, name, count, children }: CollectionGroupProps) {
  const headingId = useId();
  return (
    <section
      data-collection-group={groupKey}
      data-testid="collection-group"
      aria-labelledby={headingId}
      className="flex flex-col gap-2"
    >
      <h3 id={headingId} className="flex gap-2 px-2 text-sm/5 font-semibold">
        {name} <span className="font-normal text-para-text-secondary">{count}</span>
      </h3>
      <ul
        aria-labelledby={headingId}
        className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]"
      >
        {children}
      </ul>
    </section>
  );
}
