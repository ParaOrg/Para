import type { ReactNode } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

import { BackArrow } from '../common/back-arrow';

interface PanelHeadingProps {
  id: string;
  title: string;
  /** What its arrow goes back to, to a screen reader. */
  backLabel: string;
  onBack: () => void;
  /** At its right: a recording's ⋮. */
  children?: ReactNode;
}

/** What the panel is on, with the way back: it takes the focus as it opens. */
export function PanelHeading({ id, title, backLabel, onBack, children }: PanelHeadingProps) {
  const headingRef = useFocusHeading();
  return (
    <div className="flex items-center gap-2">
      <IconButton
        variant="plain"
        size="small"
        icon={<BackArrow />}
        label={backLabel}
        tooltip="bottom"
        onClick={onBack}
      />
      <h2
        ref={headingRef}
        id={id}
        tabIndex={-1}
        className="min-w-0 flex-1 text-xl/7 font-bold wrap-break-word text-para-text-primary outline-none"
      >
        {title}
      </h2>
      {children}
    </div>
  );
}
