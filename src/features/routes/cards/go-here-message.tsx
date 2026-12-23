import type { ReactNode } from 'react';

interface GoHereMessageProps {
  title: string;
  /** What there is to do about it. */
  children: ReactNode;
}

/** What Go here says where it has no ways to list (Figma frame 10's "No one-ride way there yet"). */
export function GoHereMessage({ title, children }: GoHereMessageProps) {
  return (
    <div className="flex flex-col gap-1.5 px-4 py-3">
      <h3 className="text-base-lower font-semibold text-text-primary">{title}</h3>
      <p className="text-sm/5 wrap-break-word text-text-secondary">{children}</p>
    </div>
  );
}
