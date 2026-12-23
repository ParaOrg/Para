import { createPortal } from 'react-dom';

import { haversine } from '@/shared/utils/geo';

import { GoHereMessage } from './go-here-message';
import { saidOfPlan } from './option-words';
import type { GoHerePlanned } from './use-go-here-ends';
import { nameInWords } from '../model/nearest-para-places';
import { walkInWords } from '../model/walk-words';

const NEARLY_THERE = 'You’re almost there';

interface GoHereNearlyThereProps {
  plan: GoHerePlanned;
  /** The live region that says it (GoHereBody). */
  aloudAt: HTMLElement | null;
}

/**
 * Planned again within a fix's reach of where they are going: no ride from there is worth listing,
 * and what is left is the trip's own last step, the walk.
 */
export function GoHereNearlyThere({ plan, aloudAt }: GoHereNearlyThereProps) {
  const { here, there, count } = plan;
  return (
    <>
      {aloudAt && createPortal(saidOfPlan(NEARLY_THERE, count), aloudAt)}
      <GoHereMessage title={NEARLY_THERE}>
        {`Walk to ${nameInWords(there)}. ${walkInWords(haversine(here.at, there.at))}.`}
      </GoHereMessage>
    </>
  );
}
