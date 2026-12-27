import { useState, type ReactNode, type Ref } from 'react';

import { IconButton } from '@/design-system/primitives/icon-button';
import { useEscape } from '@/shared/hooks/use-escape';
import { BottomSheet, type SheetHeight } from '@/shared/ui/bottom-sheet';
import { cn } from '@/shared/utils/cn';

import { BackArrow } from './back-arrow';
import { FoldTab } from './fold-tab';
import { HALF, SMALL_SHAPE } from './sheet-rests';
import { SmallBar } from './small-bar';
import { useFold } from './use-fold';
import { useSmallSnap } from './use-small-snap';

interface ReadingSheetProps {
  /** The suites find the route list as `chooser`, and every other card as `card`. */
  testId: 'chooser' | 'card';
  /** What a screen reader calls it. */
  label: string;
  title: string;
  /** Under the title: a second name, or what kind of place it is. */
  detail?: ReactNode;
  /** What a phone's small bar says of it: one line, under its title or a shorter one. */
  smallLine: string;
  smallTitle?: string;
  /** What its arrow does, to a screen reader: back to the card behind, or closed. */
  backLabel: string;
  /** The arrow and Escape; a phone's pull down only makes it small. */
  onBack: () => void;
  /** ⋮, at the title's right. */
  menu?: ReactNode;
  /** Kept but not shown, behind the card opened from it. */
  hidden?: boolean;
  height?: SheetHeight;
  /** A new value each time it is chosen on the map: a small sheet opens on it, the same again too. */
  chosen?: unknown;
  /** Where a phone's sheet first stands, when it keeps its own height: half by default. */
  opensAt?: SheetHeight['snap'];
  ref?: Ref<HTMLDivElement>;
  /** Buttons that stay in sight at the foot, whatever the height and however far it is scrolled. */
  foot?: ReactNode;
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
  smallLine,
  smallTitle = title,
  backLabel,
  onBack,
  menu,
  hidden = false,
  opensAt = HALF,
  height,
  chosen,
  ref,
  foot,
  children,
}: ReadingSheetProps) {
  const { isFolded, topPx, tabRef, fold, unfold } = useFold();
  const [ownSnap, setOwnSnap] = useState(opensAt);
  const isWaiting = isFolded && !hidden;
  const stands = height ?? { snap: ownSnap, onSnap: setOwnSnap };
  const { isPhone, isSmall, height: stood, open } = useSmallSnap(stands, !hidden, chosen);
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
        height={stood}
        closesOnPull={false}
        shape={isPhone ? SMALL_SHAPE : undefined}
        onClose={onBack}
        header={
          <>
            <div
              hidden={isSmall}
              className="flex items-center gap-2 px-4 pt-3 pb-1 font-sn-pro @wide:pt-4 @float:px-5 @float:pt-5"
            >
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
            <SmallBar title={smallTitle} detail={smallLine} isShown={isSmall} onClick={open} />
          </>
        }
      >
        <div
          inert={isSmall}
          className={cn(
            'flex flex-col gap-4 px-4 pt-3 font-sn-pro text-para-text-primary @wide:pb-4 @float:gap-6 @float:px-5 @float:pt-5 @float:pb-5',
            // Its last row scrolls clear of the foot, which stands over it on a phone.
            foot ? 'pb-20' : 'pb-4',
          )}
        >
          {children}
        </div>
        {foot && (
          // A phone's sheet runs on below the screen by as much as it is lowered, which it writes
          // here as `--dock-y`: the foot stands that much higher, on the screen's own edge.
          <div
            data-dock-follower
            hidden={isSmall}
            className="absolute inset-x-0 bottom-[max(var(--dock-y,0px),0px)] bg-para-surface-default px-4 pt-3 pb-[calc(1rem+var(--map-safe-bottom,env(safe-area-inset-bottom)))] font-sn-pro transition-[bottom] duration-sheet ease-enter group-data-dock-dragging/map:transition-none motion-reduce:transition-none @wide:sticky @wide:bottom-0 @wide:rounded-b-2xl @wide:pb-4 @wide:transition-none @float:px-5 @float:pb-5"
          >
            {foot}
          </div>
        )}
      </BottomSheet>
      {isWaiting && <FoldTab ref={tabRef} isFolded topPx={topPx} onPress={unfold} />}
    </>
  );
}
