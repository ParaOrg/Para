import { cn } from '@/shared/utils/cn';

import { Skeleton } from '../common/skeleton';
import { useIsSlowLoad } from '../common/use-is-slow-load';

/** The name and number fields while the profile loads (profile-form.tsx), in their sizes. */
export function ProfileFormSkeleton() {
  const isShown = useIsSlowLoad(true);
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <p role="status" className="sr-only">
        Loading your account
      </p>
      {FIELD_LABEL_WIDTHS.map((width) => (
        <span key={width} aria-hidden className="flex flex-col gap-1.5">
          <span className="flex h-5 items-center">
            <Skeleton isShown={isShown} className={cn('h-3.5 rounded-full', width)} />
          </span>
          <Skeleton isShown={isShown} className="h-11 rounded-xl" />
        </span>
      ))}
    </div>
  );
}

/** Name, then Phone number: each label's length, roughly. */
const FIELD_LABEL_WIDTHS = ['w-12', 'w-28'];
