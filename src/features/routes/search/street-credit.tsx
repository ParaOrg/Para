interface StreetCreditProps {
  /** "© OpenStreetMap contributors", from the street index. */
  attribution: string;
}

/** The OpenStreetMap credit while a street is listed, in the studio's store credit line's look. */
export function StreetCredit({ attribution }: StreetCreditProps) {
  return (
    <p className="px-4 pt-1 pb-2 text-xs text-content-tertiary">
      Streets{' '}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        {attribution}
      </a>
    </p>
  );
}
