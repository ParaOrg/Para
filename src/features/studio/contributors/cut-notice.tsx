import { CUT_WORDS } from './along-the-way';
import { PanelNote } from '../common/panel-note';

/** On a recording exactly as long as Para takes: there may be more of it on the phone. */
export function CutNotice() {
  return (
    <PanelNote tone="cut">
      <p className="font-semibold">{CUT_WORDS}</p>
      <p className="text-para-text-secondary">
        Para takes the first 6 hours of a recording. If there is more, it stayed on the phone, so
        the last ride may not reach its terminal.
      </p>
    </PanelNote>
  );
}
