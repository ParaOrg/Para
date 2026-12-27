import { Button } from '@/design-system/primitives/button';

interface ContinueWithGoogleProps {
  /** On the way to Google: the request has gone, or the page is leaving. */
  isOpening: boolean;
  /** Another request of the page is out. */
  isDisabled: boolean;
  onClick: () => void;
}

/**
 * Sign in with Google, in the words Google's brand rules give a sign-in button. A stand-in in the
 * page's own Secondary button until the owner draws it; Google's logo waits for that design.
 */
export function ContinueWithGoogle({ isOpening, isDisabled, onClick }: ContinueWithGoogleProps) {
  return (
    <Button
      variant="secondary"
      label={isOpening ? 'Opening Google…' : 'Continue with Google'}
      disabled={isDisabled || isOpening}
      onClick={onClick}
    />
  );
}
