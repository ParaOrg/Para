/**
 * The proposals' placeholder external link (Studio search, 5114:2753; Go here's trip, frame 11),
 * until the owner draws one into the Icons page: a 24 square, its strokes 1.75 wide, in
 * currentColor. Here in the cards, as both the cards and the searches draw it.
 */
export function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g transform="translate(3.125 3.125)">
        <path d="M10.875 0.875H16.875V6.875" />
        <path d="M16.875 0.875L7.875 9.875" />
        <path d="M14.875 10.875V15.875C14.875 16.4273 14.4273 16.875 13.875 16.875H1.875C1.32272 16.875 0.875 16.4273 0.875 15.875V3.875C0.875 3.32272 1.32272 2.875 1.875 2.875H6.875" />
      </g>
    </svg>
  );
}
