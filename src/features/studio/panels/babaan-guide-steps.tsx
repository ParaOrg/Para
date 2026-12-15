import { NEW_PLACE_SIDE_M } from './new-place';

interface Step {
  id: string;
  text: string;
}

/**
 * How a route's last stop gets its box, where riders get off: the Destination picker, or its
 * + New place here… (new-place-form.tsx), which leaves the line alone. The box's size is read from
 * the form's own, so the words follow the code.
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
 * A hintuan along the way: traced with + once the route is saved (the + is hidden while a line is
 * drawn), on the babaan side, the right of travel (right-of-line.ts). Said for road routes only,
 * and without the rule's fine print (pass.ts, beside.ts): a line stops only at its own stations.
 */
const ALONG_THE_WAY =
  'A hintuan along the way (jeeps and buses): save the route first, then press + and choose Hintuan. Trace the box along the kerb on the riders’ right; a route that passes close beside it stops there.';

/**
 * The babaan guide's words (Figma 5135:2890): that the route's points stay, the last stop's
 * steps, numbered, and a hintuan along the way after them.
 */
export function BabaanGuideSteps() {
  return (
    <>
      <div className="flex flex-col gap-1 rounded-xl bg-brand-surface-pale px-3 py-2.5 text-sm/5">
        <p className="font-semibold text-brand-surface">Your route’s points stay.</p>
        <p className="text-text-secondary">
          The last stop is a box beside the road where riders get off; drawing it never moves or
          removes the route’s line.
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
