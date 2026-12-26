import type { ReactNode } from 'react';

interface SearchListHeadingProps {
  /** What the rows under it are labelled by. */
  id?: string;
  title: string;
  /** A heading of the page's own, where it stands outside the list of options. */
  as?: 'span' | 'h3';
  /** What it offers at its right: Clear all, View all. */
  children?: ReactNode;
}

/** A heading in the studio search's list (Figma 65:420). Its rows are named by it; it is no option. */
export function SearchListHeading({
  id,
  title,
  as: Title = 'span',
  children,
}: SearchListHeadingProps) {
  return (
    <div
      role="presentation"
      className="flex items-center justify-between gap-3 px-2 pt-2 pb-1 text-sm/5"
    >
      <Title id={id} className="font-semibold text-para-text-primary">
        {title}
      </Title>
      {children && <span className="flex font-medium text-para-text-action">{children}</span>}
    </div>
  );
}
