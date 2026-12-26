import paraLogo from '../auth/para-logo.svg';

/**
 * Where the editor is, at the Studio bar's left (StudioBrand, Figma 5245:2743): the Para logo and
 * "Studio", a link to the studio's own start, read out as "Para Studio".
 */
export function StudioBrand() {
  return (
    <a
      href="/studio/"
      className="flex shrink-0 items-center gap-2 rounded-sm font-sn-pro text-base-lower font-semibold text-content-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
    >
      <img src={paraLogo} alt="Para" className="h-6 w-auto" />
      Studio
    </a>
  );
}
