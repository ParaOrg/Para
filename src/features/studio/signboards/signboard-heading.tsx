import { Button } from '@/design-system/primitives/button';

interface SignboardHeadingProps {
  id: string;
  /** All signboards; absent while nothing can be switched. */
  onOpenLibrary?: () => void;
}

/** The route card's Signboard heading, with the way into the library at its right. */
export function SignboardHeading({ id, onOpenLibrary }: SignboardHeadingProps) {
  return (
    <div className="flex h-8 w-full items-center justify-between">
      <h3 id={id} className="text-base-lower/6 font-bold text-text-primary">
        Signboard
      </h3>
      {onOpenLibrary && (
        <Button variant="plain" size="small" label="All signboards" onClick={onOpenLibrary} />
      )}
    </div>
  );
}
