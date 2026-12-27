import { PASSWORD_RULE_HINT } from './password-rule';

interface PasswordRuleLineProps {
  /** The new password's field is described by it. */
  id: string;
}

/** The password rule, under the fields before anyone types. */
export function PasswordRuleLine({ id }: PasswordRuleLineProps) {
  return (
    <p id={id} className="text-xs/4 text-para-text-secondary">
      {PASSWORD_RULE_HINT}
    </p>
  );
}
