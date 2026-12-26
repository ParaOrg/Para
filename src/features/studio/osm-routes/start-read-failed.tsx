import { Button } from '@/design-system/primitives/button';

import { BackArrow } from '../common/back-arrow';
import { PanelNote } from '../common/panel-note';

interface StartReadFailedProps {
  /** "Relation 10183711 didn’t load." */
  children: string;
  onRetry: () => void;
  onBack: () => void;
}

/** A chosen route's file that did not load: again, or another route (Figma 72:900). */
export function StartReadFailed({ children, onRetry, onBack }: StartReadFailedProps) {
  return (
    <>
      <PanelNote tone="problem" action={{ label: 'Try again', onPress: onRetry }}>
        {children}
      </PanelNote>
      <div>
        <Button
          variant="secondary"
          size="small"
          label="Back to the list"
          firstIcon={<BackArrow />}
          onClick={onBack}
        />
      </div>
    </>
  );
}
