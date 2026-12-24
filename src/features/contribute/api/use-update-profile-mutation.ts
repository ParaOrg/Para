import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountKeys } from './account-keys';
import { accountShown } from './account-shown';
import { saveProfile, type ProfileInput } from './sign-up';

/** Stores a new name and number through set_profile, then shows them as the profile. */
export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    onMutate: () => ({ accountId: accountShown(queryClient)?.id ?? null }),
    mutationFn: (fields: ProfileInput) =>
      saveProfile(accountShown(queryClient)?.id ?? null, fields),
    onSuccess: (_account, fields, { accountId }) => {
      // Another account signed in meanwhile: this name and number are not theirs to see.
      if (accountShown(queryClient)?.id !== accountId) return;
      queryClient.setQueryData(accountKeys.profile(), fields);
    },
    networkMode: 'always',
  });
}
