import type { ReactNode } from 'react';

interface SettingsRowProps {
  /** The id of the row's name, for the control beside it to be named by. */
  titleId: string;
  title: string;
  detail?: string;
  /** The row's one control. */
  children: ReactNode;
}

/** One setting: its name and what it means, and the control at the right. */
export function SettingsRow({ titleId, title, detail, children }: SettingsRowProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-base/6 font-medium text-para-text-primary">
          {title}
        </p>
        {detail && <p className="text-sm/5 text-para-text-secondary">{detail}</p>}
      </div>
      {children}
    </div>
  );
}
