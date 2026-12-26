/** Google's own search page for a text: a link out, so nothing Google finds comes into Para. */
export const googleMapsSearchUrl = (text: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
