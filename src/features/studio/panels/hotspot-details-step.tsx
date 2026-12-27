import { BoxDetailsStep } from './box-details-step';
import { cornersWords, stationWords } from './box-note';
import { FormFacts } from './form-facts';
import { FormHeader } from './form-header';
import { FormMessages } from './form-messages';
import { hotspotFormWords } from './form-small-words';
import type { HotspotFormOptions } from './hotspot-form-options';
import { HotspotSaves } from './hotspot-saves';
import { RouteStatusPill } from './route-status-pill';
import type { useHotspotForm } from './use-hotspot-form';
import type { useUnpublish } from './use-unpublish';
import { PanelNote } from '../common/panel-note';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';

interface HotspotDetailsStepProps extends Pick<HotspotFormOptions, 'draw' | 'existing'> {
  /** The heading's id: the form is named by it. */
  headingId: string;
  form: ReturnType<typeof useHotspotForm>;
  isPhone: boolean;
  /** Why it can't be saved yet: its box, or the lines near it still being read; null when it can. */
  blocked: string | null;
  isReading: boolean;
  unpublishing: ReturnType<typeof useUnpublish>;
  /** Back to its box, which is kept, and so is what was typed. */
  onBack: () => void;
}

/** The second step of a hotspot's form: its names and what it links (BoxDetailsStep), over its saves. */
export function HotspotDetailsStep({
  headingId,
  draw,
  existing,
  form,
  isPhone,
  blocked,
  isReading,
  unpublishing,
  onBack,
}: HotspotDetailsStepProps) {
  const { kind, status, stored } = form;
  const { name } = form.names;
  const unnamed = name.trim() ? null : 'Fill in the ground name first';
  const isPlacing = isPhone && draw.entryPoints.isPlacing;
  const size = stationWords(form.station) ?? cornersWords(form.corners);
  const pill = <RouteStatusPill status={status} />;
  const small = hotspotFormWords({ name, kind, size, isPlacing });
  return (
    <>
      <SheetBar title={small.title} detail={small.line} hasFull={!isPlacing} />
      <FormHeader
        id={headingId}
        title={existing?.name ?? (kind === 'terminal' ? 'Terminal details' : 'Hintuan details')}
        backLabel="Back to the box"
        onBack={onBack}
        isDisabled={form.busy !== null}
        isPhone={isPhone}
        pill={pill}
      />
      <SheetBody>
        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-4 pt-3 pb-1 lg:px-5 lg:pt-5">
          {!isPhone && <FormFacts pill={pill}>{size}</FormFacts>}
          <BoxDetailsStep draw={draw} existing={existing} form={form} isPhone={isPhone} />
          <FormMessages
            failure={form.error}
            onTryAgain={form.tryAgain}
            isRetryOff={(blocked ?? unnamed) !== null || unpublishing.isBusy}
            stored={stored}
            unpublishError={unpublishing.error}
            onKeep={stored.keeping.onKeep}
          />
          {isReading && <PanelNote tone="busy">Reading the lines near it…</PanelNote>}
        </div>
        {!isPlacing && (
          <HotspotSaves
            busyIntent={form.busy}
            saveBlocked={blocked ?? unnamed}
            isUnpublishing={unpublishing.isBusy}
            onUnpublish={
              status === 'published'
                ? () => void unpublishing.unpublish(existing?.name ?? `this ${kind}`)
                : undefined
            }
            {...stored.footer}
          />
        )}
      </SheetBody>
    </>
  );
}
