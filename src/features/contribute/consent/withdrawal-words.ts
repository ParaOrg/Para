import { dayText } from '../common/format';

/*
 * Every word of Your agreement, in Account settings: what the account agreed to, its two choices,
 * and withdrawing. Apart from consent-words.ts, which the page's opening carries.
 *
 * TODO: waiting for the owner's and the lawyer's OK, as consent-words.ts is.
 */

export const AGREEMENT_TITLE = 'Your agreement';

/** The one line that says where the account stands: Account settings' row, and Your agreement's lead. */
export const STANDING_WORDS = {
  unknown: 'Para hasn’t answered yet',
  none: 'You haven’t agreed yet',
  agreed: (at: number): string => `You agreed on ${dayText(at)}`,
  withdrawn: (at: number): string => `You withdrew on ${dayText(at)}`,
} as const;

export const AGREEMENT_WORDS = {
  agreed: 'You let Para record your rides, to draw and check routes and to study how people ride.',
  none: 'Para records nothing until you agree. If you sent rides before, you can still withdraw your consent for them here.',
  readText: 'Read what you agreed to',
  hideText: 'Hide what you agreed to',
  choicesNote:
    'You can change these at any time. A yes covers rides you start after Para receives it. A no also covers the rides you already sent.',
  choicesSaved: 'Saved.',
  checking: 'Checking with Para whether this was saved…',
  unconfirmed: 'Couldn’t confirm this with Para. The box shows the last answer Para gave.',
  checkAgain: 'Check again',
  withdraw: {
    title: 'Changed your mind?',
    text: 'You can withdraw at any time. Your account stays open and you can keep using the map.',
    button: 'Withdraw my consent',
  },
  withdrawn: [
    'Recording is off. Rides not sent yet stay on this phone.',
    'Routes already drawn from your rides stay on the map.',
    'The rides you sent are not sold, not used for training, and not used to draw new routes.',
  ],
  ridesDeleted: 'The rides you sent are deleted from Para.',
  read: 'Read the agreement',
  readAgain: 'Read and agree again',
  deleteRides: 'Delete the rides I sent',
  asking: 'Asking Para…',
  tryAgain: 'Try again',
} as const;

export const WITHDRAW_QUESTION = {
  title: 'Withdraw your consent?',
  points: [
    'Recording stops until you agree again.',
    'Routes already drawn from your rides stay on the map.',
    'From now on, your rides are not sold, not used for training, and not used to draw new routes.',
    'Rides not sent yet stay on this phone. They are sent only if you agree again.',
  ],
  deleteRides: 'Also delete the rides I sent',
  deleteRidesNote:
    'Ticked, they are deleted from Para for good, and from its backups within 60 days. Leave this empty to keep them there; nothing new is drawn from them.',
  confirm: 'Withdraw my consent',
  confirmWithRides: 'Withdraw and delete my rides',
  busy: 'Withdrawing…',
  cancel: 'Keep my consent',
} as const;

export const DELETE_RIDES_QUESTION = {
  title: 'Delete the rides you sent?',
  text: 'They are deleted from Para for good, and from its backups within 60 days. Routes already drawn stay on the map, and the copies on your phone stay there.',
  confirm: 'Delete the rides I sent',
  busy: 'Deleting…',
  cancel: 'Keep them',
} as const;

/** Why a change did not go through, and what to do. */
export const CONSENT_CHANGE_PROBLEMS = {
  'ride-open':
    'A ride is still open on this phone. Save or discard it first, then withdraw. Nothing has changed.',
  offline: 'No signal, so this wasn’t sent. Try again when you’re online.',
  'no-answer': 'Para didn’t answer, so this may not have gone through. Try again.',
  refused: 'Para can’t take this right now. Try again later.',
} as const;
