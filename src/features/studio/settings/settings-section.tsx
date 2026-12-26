import { useId, type ReactNode } from 'react';

interface SettingsSectionProps {
  title: string;
  children: ReactNode;
}

/** One group of Settings under its heading, with a line over it unless it is the first. */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-para-border-subtle not-first:border-t not-first:pt-4"
    >
      <h3 id={headingId} className="text-sm/5 font-semibold text-para-text-secondary">
        {title}
      </h3>
      {children}
    </section>
  );
}
