import type { ReactNode } from 'react';

interface AuthHeadingProps {
  /** The dialog is labelled by it. */
  id: string;
  title: string;
  /** The line under it. */
  children: ReactNode;
}

/** An account dialog's heading and the line under it. */
export function AuthHeading({ id, title, children }: AuthHeadingProps) {
  return (
    <>
      <h2 id={id} className="text-xl/7 font-bold text-para-text-primary">
        {title}
      </h2>
      <p className="mt-1 text-base font-medium text-para-text-secondary">{children}</p>
    </>
  );
}
