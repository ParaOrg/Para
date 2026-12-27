/** Where a delete or a take-down stands, for the panel of what it takes away. */
export interface DeleteStanding {
  /** The direction or the hotspot it is about. */
  subjectId: string;
  /** Under way; stopped by something that may pass; or not allowed while something else stands. */
  state: 'busy' | 'stopped' | 'blocked';
  text: string;
  /** Goes on from where it stopped. */
  onRetry?: () => void;
}
