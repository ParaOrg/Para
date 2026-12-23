/*
 * Every word of the consent step, in one place: the text, the choices, the cards after "Not now"
 * and "I'm under 18", and what a ride says while it waits for the answer.
 *
 * TODO: waiting for the owner's and the lawyer's OK. A word of CONSENT_TEXT changed after someone
 * agreed to it is a new text: bump CONSENT_VERSION with it (consent-version.ts).
 */

/** The privacy policy's address. TODO: null until the page exists; its link is drawn only then. */
export const PRIVACY_POLICY_URL: string | null = null;

export const CONSENT_TEXT = {
  title: 'Before you record',
  intro:
    'Please read this, then choose. If you tap Agree, Para may record and use your rides as described here.',
  sections: [
    {
      title: 'What we record',
      text: 'Your phone’s location about once a second, the times, your stops, and what you type. Only while you are recording.',
    },
    {
      title: 'What it is for',
      text: 'Drawing and checking routes, and studying how people ride.',
    },
    {
      title: 'Who sees it',
      text: 'Para’s editors see your name and rides. The public map never names you.',
    },
    {
      title: 'How long',
      text: 'We keep the exact points for 24 months. Routes drawn from your rides stay on the map.',
    },
    {
      title: 'Changed your mind?',
      text: 'Go to Account settings and choose Withdraw consent, or write to us. Drawn routes stay. We stop all other uses, and we delete your rides if you ask.',
    },
  ],
  policyLink: 'Read the Privacy Policy',
  choices: {
    title: 'Your choice',
    text: 'You can record with or without these. They cover rides you start after you agree.',
    maySell: 'Para may sell or license anonymised data made from my rides.',
    mayTrain: 'Para may use my rides to train machine learning.',
  },
  isAdult: 'I am 18 or older',
  isUnderAge: 'I’m under 18',
  agree: 'Agree',
  notNow: 'Not now',
} as const;

/** Said beside Agree when it could not be taken. */
export const CONSENT_PROBLEMS = {
  notTicked: 'To agree, first tick “I am 18 or older”.',
  notKept:
    'This phone couldn’t keep your answer, so nothing was agreed. Free some space, or leave private browsing, then tap Agree again.',
} as const;

/** In Start tracking's place, once the person said "Not now" or "I'm under 18". */
export const CONSENT_CARDS = {
  'not-now': {
    title: 'Recording is off for now',
    text: 'Para records and sends nothing until you agree. The map, search, your History and your account still work.',
    back: 'Read it again',
  },
  'under-18': {
    title: 'Recording is for people 18 or older',
    text: 'You can still use the map, search and routes. Para records and sends nothing.',
    back: 'I am 18 or older',
  },
  goToMap: 'Go to the map',
} as const;

/** The rides on this phone that wait for the answer, on either card. */
export function ridesWaitingWords(count: number): string {
  return count === 1
    ? '1 recording not sent yet is safe on this phone.'
    : `${count} recordings not sent yet are safe on this phone.`;
}

/** A saved ride that goes once its account agrees: History's card, and the toast at the save. */
export const WAITS_FOR_CONSENT = {
  card: 'Waits until you agree',
  toast: 'Kept on this phone. It sends once you agree to recording.',
} as const;
