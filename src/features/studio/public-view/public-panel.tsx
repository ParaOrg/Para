import type { ReactNode, Ref } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useEscape } from '@/shared/hooks/use-escape';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';

import { BackArrow } from '../common/back-arrow';
import { FoldTab } from '../common/fold-tab';
import { SMALL_SHAPE } from '../common/sheet-rests';
import { SmallBar } from '../common/small-bar';
import type { useFold } from '../common/use-fold';
import { useSmallSnap } from '../common/use-small-snap';

interface PublicPanelProps {
  title: string;
  /** What a phone's small bar says of it, in one line. */
  smallLine: string;
  /** Back to the panel behind this one, by the arrow and Escape; none on the first, which stays. */
  onBack?: () => void;
  /** Kept behind the panel opened from it. */
  hidden?: boolean;
  fold: ReturnType<typeof useFold>;
  height: SheetHeight;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

const STAYS = () => undefined;

/** The Public map's panel (Figma 73:1172): at the map's left with its fold tab, on a phone a sheet. */
export function PublicPanel({
  title,
  smallLine,
  onBack,
  hidden = false,
  fold,
  height,
  ref,
  children,
}: PublicPanelProps) {
  const { isFolded, topPx, tabRef } = fold;
  const { isPhone, isSmall, height: stood, open } = useSmallSnap(height, !hidden);
  // Folded, the sheet is out of the way and hears no Escape of its own.
  useEscape(() => onBack?.(), isFolded && !hidden && onBack !== undefined);
  return (
    <>
      <BottomSheet
        ref={ref}
        testId="card"
        label={title}
        floats="card"
        hidden={hidden || isFolded}
        isResting={onBack === undefined}
        height={stood}
        closesOnPull={false}
        shape={isPhone ? SMALL_SHAPE : undefined}
        onClose={onBack ?? STAYS}
        header={
          <>
            <div
              hidden={isSmall}
              className="flex items-center gap-2 px-4 pt-3 pb-1 font-sn-pro @wide:pt-4 @float:px-5 @float:pt-5"
            >
              {onBack && (
                <IconButton
                  variant="plain"
                  size="small"
                  label="Back"
                  tooltip="top"
                  icon={<BackArrow />}
                  onClick={onBack}
                />
              )}
              <h2 className="min-w-0 flex-1 text-xl/7 font-bold text-pretty text-para-text-primary">
                {title}
              </h2>
              {!isFolded && !hidden && (
                <FoldTab ref={tabRef} isFolded={false} onPress={fold.fold} />
              )}
            </div>
            <SmallBar title={title} detail={smallLine} isShown={isSmall} onClick={open} />
          </>
        }
      >
        <div
          inert={isSmall}
          className="flex flex-col gap-4 px-4 pt-2 pb-4 font-sn-pro text-para-text-primary @float:px-5 @float:pb-5"
        >
          {children}
        </div>
      </BottomSheet>
      {isFolded && !hidden && <FoldTab ref={tabRef} isFolded topPx={topPx} onPress={fold.unfold} />}
    </>
  );
}
