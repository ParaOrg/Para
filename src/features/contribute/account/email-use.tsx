import { EMAIL_USE, POLICY_ACCEPTED, POLICY_NAME } from './create-account-words';

interface EmailUseProps {
  /** The privacy policy's address, or null while it has no page: then nothing is said of it. */
  policyUrl: string | null;
}

/** What the email is for, over Create an account's Continue (Figma 5425:3915). */
export function EmailUse({ policyUrl }: EmailUseProps) {
  return (
    <p className="text-sm/5 text-content-secondary">
      {EMAIL_USE}
      {policyUrl && (
        <>
          {' '}
          {POLICY_ACCEPTED}{' '}
          <a href={policyUrl} target="_blank" rel="noreferrer" className="underline">
            {POLICY_NAME}
          </a>
          .
        </>
      )}
    </p>
  );
}
