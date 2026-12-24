interface NoMatchWordsProps {
  /** What was looked for, trimmed. */
  typed: string;
  /** What to try instead. */
  tip: string;
}

/** That nothing matched, and what to try (Figma frame 4a, 5389:3096). */
export function NoMatchWords({ typed, tip }: NoMatchWordsProps) {
  return (
    <div className="flex flex-col gap-1.5 p-4">
      <p className="text-base-lower font-semibold wrap-anywhere text-text-primary">
        No place called “{typed}” yet
      </p>
      <p className="text-sm/5 text-text-secondary">{tip}</p>
    </div>
  );
}
