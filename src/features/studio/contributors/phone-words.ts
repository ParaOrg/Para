import { manilaTime } from './contribution-format';
import type { ContributorInfo } from '../data/contributor-read';

/** "It has sent 4 recordings". */
export const sentWords = (sent: number): string =>
  `It has sent ${sent} ${sent === 1 ? 'recording' : 'recordings'}`;

/** A phone as far as it is known: what was last read, and whether a read is under way or failed. */
export interface PhoneRead {
  info: ContributorInfo | undefined;
  isFetching: boolean;
  hasFailed: boolean;
}

/** What the menu's phone item does, by what is known of the phone; one still unread does nothing. */
export type PhoneAction = 'block' | 'unblock' | 'retry' | null;

interface PhoneItem {
  label: string;
  detail: string;
  action: PhoneAction;
}

/** The menu's phone item: Block with how many it sent, Unblock with when and why, or a read again. */
export function phoneItem(
  phoneCode: string,
  { info, isFetching, hasFailed }: PhoneRead,
): PhoneItem {
  if (!info) {
    return hasFailed && !isFetching
      ? {
          label: `Read phone ${phoneCode} again`,
          detail: 'The phone could not be read',
          action: 'retry',
        }
      : { label: `Block phone ${phoneCode}`, detail: 'Reading the phone…', action: null };
  }
  const stale = hasFailed ? ', as last read' : '';
  if (info.blockedAt !== null) {
    const why = info.blockNote ? `: ${info.blockNote}` : '';
    return {
      label: `Unblock phone ${phoneCode}`,
      detail: `Blocked ${manilaTime(info.blockedAt)}${why}${stale}`,
      action: 'unblock',
    };
  }
  return {
    label: `Block phone ${phoneCode}`,
    detail: sentWords(info.uploadCount) + stale,
    action: 'block',
  };
}
