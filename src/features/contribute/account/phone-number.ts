const LOCAL_MOBILE = /^09\d{9}$/;
const INTERNATIONAL_MOBILE = /^\+639\d{9}$/;
/** What PhoneField takes: the number after its +63, 9XXXXXXXXX. */
const AFTER_COUNTRY_CODE = /^9\d{9}$/;

/**
 * A Philippine mobile number in the form the database stores, +639XXXXXXXXX, or null when the
 * text is not one. Takes 9XXXXXXXXX (typed after PhoneField's +63), 09XXXXXXXXX or
 * +639XXXXXXXXX; spaces, dashes and brackets are ignored.
 */
export function normalisePhoneNumber(text: string): string | null {
  const digits = text.replace(/[\s\-()]/g, '');
  if (AFTER_COUNTRY_CODE.test(digits)) return `+63${digits}`;
  if (LOCAL_MOBILE.test(digits)) return `+63${digits.slice(1)}`;
  return INTERNATIONAL_MOBILE.test(digits) ? digits : null;
}

/**
 * What a phone field's text is stored as: null when it is empty, as a number is never required. Text
 * that is no number stays as typed, for the field's own check to refuse.
 */
export function storedPhoneOf(text: string): string | null {
  const typed = text.trim();
  return typed === '' ? null : (normalisePhoneNumber(typed) ?? typed);
}

/** A stored +639XXXXXXXXX as PhoneField shows it, after its +63; anything else as it is, and none as nothing. */
export function numberAfterCountryCode(stored: string | null): string {
  if (stored === null) return '';
  return stored.startsWith('+63') ? stored.slice(3) : stored;
}
