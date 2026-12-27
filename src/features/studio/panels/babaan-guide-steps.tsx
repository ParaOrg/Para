import { NEW_PLACE_SIDE_M } from './new-place';
import { PanelNote } from '../common/panel-note';

interface Step {
  id: string;
  text: string;
}

/**
 * How a route's last stop gets its box, where riders get off: the destination's places, or New place
 * here among them (new-place-form.tsx), which leaves the line alone. The box's size is read from
 * the form's own, so the words follow the code.
 */
const LAST_STOP_STEPS: Step[] = [
  {
    id: 'destination',
    text: 'End the line where riders get off, then pick that place as the destination.',
  },
  {
    id: 'new-place',
    text: `No box there yet? Choose New place here: it puts a ${NEW_PLACE_SIDE_M} m box at the line’s end and leaves the line alone.`,
  },
  {
    id: 'save',
    text: 'Name it, keep Hintuan, and press Save place. Then save the route.',
  },
];

/**
 * A hintuan along the way: traced with + once the route is saved (the + is hidden while a line is
 * drawn), on the babaan side, the right of travel (right-of-line.ts). Said for road routes only,
 * and without the rule's fine print (pass.ts, beside.ts): a line stops only at its own stations.
 */
const ALONG_THE_WAY =
  'Save the route first, then press + and choose Hintuan. Trace the box along the kerb on the riders’ right. A route that passes close beside it stops there.';

/** The babaan guide's words (the studio's Figma, E9): the last stop, then a hintuan on the way. */
export function BabaanGuideSteps() {
  return (
    <>
      <p className="text-sm/5 text-para-text-secondary">
        The last stop is a box beside the road where riders get off. Drawing it never moves or
        removes the route’s line.
      </p>
      <ol className="flex flex-col gap-3">
        {LAST_STOP_STEPS.map((step, index) => (
          <li key={step.id} className="flex items-start gap-2 text-sm/5 text-para-text-primary">
            <span
              aria-hidden
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-para-surface-selected text-xs/4 font-bold text-para-text-action"
            >
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">{step.text}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-1.5">
        <h4 className="text-sm/5 font-semibold text-para-text-primary">A hintuan along the way</h4>
        <PanelNote tone="info">{ALONG_THE_WAY}</PanelNote>
      </div>
    </>
  );
}
