import { CONSENT_TEXT } from './consent-words';

/** What an account agrees to, section by section: the consent step's text, and Your agreement's. */
export function ConsentSections() {
  return CONSENT_TEXT.sections.map(({ title, text }) => (
    <div key={title} className="flex flex-col gap-0.5 text-sm/5">
      <h2 className="font-bold">{title}</h2>
      <p className="text-content-secondary">{text}</p>
    </div>
  ));
}
