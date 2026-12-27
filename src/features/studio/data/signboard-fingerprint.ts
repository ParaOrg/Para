/**
 * What makes two signboard files the same picture: the SHA-256 of the cleaned SVG
 * (`cleanSignboardSvg`), in hex, as `signboard.fingerprint` keeps it.
 */
export async function signboardFingerprint(cleanSvg: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cleanSvg));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
