import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { AvatarPrimitives } from '@meal-today/account-domain';

import { getJson, putJson } from '../api/client';
import { type Profile, readRememberedProfile, rememberProfile } from './remembered-profile';

const profileKey = (userId: string) => ['account', userId, 'profile'];

/** The profile of the user signed in: the one remembered at once, then the server's. */
export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: profileKey(userId ?? ''),
    enabled: Boolean(userId),
    initialData: () => (userId ? readRememberedProfile(localStorage, userId) : undefined),
    initialDataUpdatedAt: 0,
    queryFn: async ({ signal }) => {
      const profile = await getJson<Profile>('account/profile', signal);

      rememberProfile(localStorage, userId ?? '', profile);

      return profile;
    },
    retry: false,
  });
}

export function useChangeAvatar(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (avatar: AvatarPrimitives) => {
      await putJson('account/profile/avatar', avatar);

      return { avatar };
    },
    onSuccess: profile => {
      rememberProfile(localStorage, userId, profile);
      queryClient.setQueryData<Profile>(profileKey(userId), profile);
    },
  });
}
