import type { ReactNode, Ref } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useEscape } from '@/shared/hooks/use-escape';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { BackArrow } from './back-arrow';
import { FoldTab } from './fold-tab';
import { useFold } from './use-fold';

interface ReadingSheetProps {
  /** The suites find the route list as `chooser`, and every other card as `card`. */
  testId: 'chooser' | 'card';
  /** What a screen reader calls it. */
  label: string;
  title: string;
  /** Under the title: a second name, or what kind of place it is. */
  detail?: ReactNode;
  /** What its arrow does, to a screen reader: back to the card behind, or closed. */
  backLabel: string;
  /** The arrow, Escape and a phone's pull down. */
  onBack: () => void;
  /** ⋮, at the title's right. */
  menu?: ReactNode;
  /** Kept but not shown, behind the card opened from it. */
  hidden?: boolean;
  height?: SheetHeight;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

/**
 * What the studio reads over the map (Figma F and G): the routes on a road, one route, a hotspot.
 * A panel at the map's left on a computer and a tablet, folded away by its tab, and a sheet on a
 * phone; its title, however long, stands whole beside the way back.
 */
export function ReadingSheet({
  testId,
  label,
  title,
  detail,
  backLabel,
  onBack,
  menu,
  hidden = false,
  height,
  ref,
  children,
}: ReadingSheetProps) {
  const { isFolded, topPx, tabRef, fold, unfold } = useFold();
  const isWaiting = isFolded && !hidden;
  // Folded, the sheet is out of the way and hears no Escape of its own.
  useEscape(() => {
    if (!tabRef.current?.closest('[inert]')) onBack();
  }, isWaiting);
  return (
    <>
      <BottomSheet
        ref={ref}
        testId={testId}
        label={label}
        floats="card"
        hidden={hidden || isFolded}
        height={height}
        onClose={onBack}
        header={
          <div className="flex items-center gap-2 px-4 pt-3 pb-1 font-sn-pro @wide:pt-4 @float:px-5 @float:pt-5">
            <IconButton
              variant="plain"
              size="small"
              label={backLabel}
              tooltip="top"
              icon={<BackArrow />}
              onClick={onBack}
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-xl/7 font-bold text-pretty break-words text-para-text-primary">
                {title}
              </h2>
              {detail}
            </div>
            {menu}
            {!isFolded && <FoldTab ref={tabRef} isFolded={false} onPress={fold} />}
          </div>
        }
      >
        <div className="flex flex-col gap-4 px-4 pt-3 pb-4 font-sn-pro text-para-text-primary @float:gap-6 @float:px-5 @float:pt-5 @float:pb-5">
          {children}
        </div>
      </BottomSheet>
      {isWaiting && <FoldTab ref={tabRef} isFolded topPx={topPx} onPress={unfold} />}
    </>
  );
}
