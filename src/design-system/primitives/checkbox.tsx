import { useId, type ComponentPropsWithRef } from 'react';

/**
 * PalimosPoDesignSystem's Checkbox, from the Figma set (node 5417:4038): a 24
 * square box beside its words, which are part of the target. A real checkbox
 * underneath, so the keyboard, forms and `required` work as the browser has
 * them. Unticked it is outlined, ticked it is the brand fill with a white
 * check, and from the keyboard its outline thickens to brand.
 *
 * That thicker outline cannot show on a ticked box, which is brand already, so
 * a ticked one wears a ring outside it too. No disabled look is designed:
 * opacity/60, as Switch and Button wear it. `aria-disabled` looks the same and
 * keeps the focus, as IconButton has it; whoever sets it ignores the ticks. Nor
 * is a refused one designed, so `aria-invalid` is left out: the screen says what
 * is missing, and points here with `aria-describedby`.
 *
 * A link about the same thing goes beside the Checkbox, never in its label: a
 * tap on the words ticks the box.
 */

type Props = Omit<
  ComponentPropsWithRef<'input'>,
  | 'type'
  | 'children'
  | 'className'
  | 'style'
  | 'dangerouslySetInnerHTML'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-invalid'
> & {
  /** The words beside the box, which name it. */
  label: string;
  /** A second, smaller line under them. A screen reader hears it after the name. */
  description?: string;
};

const BOX =
  'block size-6 appearance-none rounded-md border-2 border-text-tertiary bg-bg-surface ' +
  'checked:border-brand-surface checked:bg-brand-surface ' +
  'focus-visible:border-3 focus-visible:border-brand-surface focus-visible:outline-none ' +
  'checked:focus-visible:ring-2 checked:focus-visible:ring-brand-surface checked:focus-visible:ring-offset-2';

export function Checkbox({ label, description, 'aria-describedby': describedBy, ...rest }: Props) {
  const id = useId();
  const labelId = `${id}label`;
  const descriptionId = `${id}description`;
  const describedByAll = [description && descriptionId, describedBy].filter(Boolean).join(' ');

  return (
    <label className="flex items-start gap-3 font-sn-pro has-disabled:opacity-60 has-aria-disabled:opacity-60">
      <span className="relative shrink-0">
        <input
          {...rest}
          type="checkbox"
          aria-labelledby={labelId}
          aria-describedby={describedByAll || undefined}
          className={'peer ' + BOX}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0.5 hidden text-text-on-fill peer-checked:block"
        >
          <CheckIcon />
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="text-base-lower/6 font-semibold text-text-primary">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="text-sm/5 text-text-tertiary">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

/** check: the set's tick (5417:4038), Figma's own path, 20 square. */
function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden className="size-5">
      <path d="M15.8303 4.83744C16.1461 4.50827 16.6691 4.49754 16.9985 4.81323C17.3276 5.12903 17.3384 5.65209 17.0227 5.98143L9.14116 14.2045C8.8515 14.5067 8.57702 14.7946 8.32261 14.9971C8.0507 15.2135 7.7002 15.4167 7.24586 15.4167C6.79151 15.4167 6.44102 15.2135 6.16911 14.9971C5.9147 14.7946 5.6411 14.5058 5.35146 14.2036L2.97741 11.7274C2.66166 11.398 2.67226 10.875 3.00162 10.5592C3.33104 10.2434 3.85404 10.2549 4.16982 10.5843L6.54387 13.0605C6.86626 13.3969 7.05167 13.5875 7.19834 13.7043C7.21615 13.7184 7.23307 13.7274 7.24586 13.7365C7.25865 13.7274 7.27557 13.7184 7.29338 13.7043C7.44006 13.5875 7.62544 13.3969 7.94785 13.0605L15.8303 4.83744Z" />
    </svg>
  );
}
