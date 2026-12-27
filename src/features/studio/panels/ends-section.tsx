import { endChoices } from './end-choices';
import { EndField } from './end-field';
import type { RefusedField, SaveRefusal } from './save-checks';
import type { EndKind, useSaveEnds } from './use-save-ends';

interface EndsSectionProps {
  ends: ReturnType<typeof useSaveEnds>;
  refusal: SaveRefusal | null;
  /** The ends belong to the route, so a return trip and a retried new route keep them. */
  isLocked: boolean;
  onChoose: (kind: EndKind) => void;
}

const PLACEHOLDER = { start: 'Where does it start?', end: 'Where does it end?' } as const;

/** The route's two ends among its details (the studio's Figma, E1), its Origin first. */
export function EndsSection({ ends, refusal, isLocked, onChoose }: EndsSectionProps) {
  const head: EndKind = ends.isFromTail ? 'end' : 'start';
  const tail: EndKind = ends.isFromTail ? 'start' : 'end';
  const field = (kind: EndKind, name: Extract<RefusedField, 'origin' | 'destination'>) => {
    const { choice, place, isChosen } = ends[kind];
    const picked = place && endChoices([place]).find((offer) => offer.value === choice);
    return (
      <EndField
        fieldRef={kind === 'start' ? ends.startSelect : ends.endSelect}
        label={name === 'origin' ? 'Origin' : 'Destination'}
        place={picked?.label ?? null}
        choice={choice}
        placeholder={PLACEHOLDER[kind]}
        hint={
          picked && !isChosen
            ? `The place nearest the line’s ${kind}. Change it if it’s wrong.`
            : null
        }
        isLocked={isLocked}
        isInvalid={refusal?.fields.includes(name) ?? false}
        error={refusal?.fields.at(-1) === name ? refusal.text : undefined}
        onOpen={() => onChoose(kind)}
      />
    );
  };
  return (
    <div className="flex flex-col gap-3">
      {field(head, 'origin')}
      {field(tail, 'destination')}
      {isLocked && (
        <p className="text-sm/5 text-para-text-secondary">
          The ends belong to the route, so both directions share them.
        </p>
      )}
    </div>
  );
}
