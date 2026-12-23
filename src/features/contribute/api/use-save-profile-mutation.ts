import { useMutation, useQueryClient } from '@tanstack/react-query';

import { accountShown } from './account-shown';
import { saveProfile, type ProfileInput } from './sign-up';
import { useSessionWriter } from './use-session-writer';

export function useSaveProfileMutation() {
  const write = useSessionWriter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fields: ProfileInput) =>
      saveProfile(accountShown(queryClient)?.id ?? null, fields),
    onSuccess: write,
    networkMode: 'always',
  });
}
