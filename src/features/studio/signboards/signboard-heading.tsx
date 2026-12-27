interface SignboardHeadingProps {
  id: string;
  /** All signboards; absent while nothing can be switched. */
  onOpenLibrary?: () => void;
}

/** The route panel's Signboards heading, with the way into the library at its right. */
export function SignboardHeading({ id, onOpenLibrary }: SignboardHeadingProps) {
  return (
    <div className="flex w-full items-center justify-between gap-3">
      <h3 id={id} className="text-base/6 font-bold text-para-text-primary">
        Signboards
      </h3>
      {onOpenLibrary && (
        <button
          type="button"
          onClick={onOpenLibrary}
          className="rounded-sm text-sm/5 font-semibold text-para-text-action hover:underline"
        >
          All signboards
        </button>
      )}
    </div>
  );
}
