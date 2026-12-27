/** What the Contributors map says once: something done, which goes by itself, or a problem, which stays. */
export interface ContributorsNotice {
  kind: 'done' | 'problem';
  text: string;
}
