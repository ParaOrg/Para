import { BESIDE_ALONG_M, BESIDE_WITHIN_M } from '@/features/routes/geo/beside';
import { PASS_WITHIN_M } from '@/features/routes/geo/pass';

import { NEW_PLACE_SIDE_M } from './new-place';

interface Step {
  id: string;
  text: string;
}

/**
 * How a route's last stop gets its box, where riders get off: the Destination picker, or its
 * + New place here… (new-place-form.tsx), which leaves the line alone. Each number is read from
 * the rule it names, so the words follow the code.
 */
const LAST_STOP_STEPS: Step[] = [
  {
    id: 'destination',
    text: 'End the line where riders get off. In the save panel, pick that place as Destination.',
  },
  {
    id: 'new-place',
    text: `No box there yet? Choose + New place here… under Destination: it puts a ${NEW_PLACE_SIDE_M} m box at the line’s end and leaves the line alone.`,
  },
  {
    id: 'save',
    text: 'Name it, keep Hintuan, and press Save place. Then save the route.',
  },
];

/**
 * A stop along the way: a hintuan traced with + once the route is saved (the + is hidden while a
 * line is drawn), on the babaan side, the right of travel (right-of-line.ts); stopped at when the
 * line passes it (pass.ts) or runs beside it (beside.ts).
 */
const ALONG_THE_WAY = `A stop along the way: save the route first, then press + and choose Hintuan. Trace the box along the kerb, on the riders’ right as the jeep travels. The route stops there when its line enters the box or comes within ${PASS_WITHIN_M} m of its edge, or runs beside it on its right, within ${BESIDE_WITHIN_M} m for ${BESIDE_ALONG_M} m or more.`;

/**
 * The babaan guide's words (Figma 5135:2890): that the route's points stay, the last stop's
 * steps, numbered, and a stop along the way after them.
 */
export function BabaanGuideSteps() {
  return (
    <>
      <div className="flex flex-col gap-1 rounded-xl bg-brand-surface-pale px-3 py-2.5 text-sm/5">
        <p className="font-semibold text-brand-surface">Your route’s points stay.</p>
        <p className="text-text-secondary">
          A babaan is a box beside the road where riders get off. Drawing it never moves or removes
          the route’s line.
        </p>
      </div>
      <ol className="flex flex-col gap-3">
        {LAST_STOP_STEPS.map((step, index) => (
          <li key={step.id} className="flex items-start gap-2 text-sm/5 text-text-secondary">
            <span
              aria-hidden
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-inverse text-xs/4 font-bold text-content-inverse"
            >
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">{step.text}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs/4 text-text-tertiary">{ALONG_THE_WAY}</p>
    </>
  );
}
