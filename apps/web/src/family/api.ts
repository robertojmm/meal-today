import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { FamilyLinkView, FamilyView, SharedLink } from '@meal-today/meals-application';

import { getJson, post, postJson } from '../api/client';
import { MEALS } from '../meals/meals';
import { pushBeforeLeaving, syncNow } from '../meals/sync';

const familyKey = (userId: string) => ['family', userId];

export function useFamily(userId: string) {
  return useQuery({
    queryKey: familyKey(userId),
    queryFn: ({ signal }) => getJson<FamilyView>('family', signal),
    retry: false,
  });
}

export function useShareLink(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => postJson<SharedLink>('family/link', {}),
    onSuccess: link =>
      queryClient.setQueryData<FamilyView>(familyKey(userId), family =>
        family ? { ...family, link } : family,
      ),
  });
}

export function useFamilyLink(token: string, enabled: boolean) {
  return useQuery({
    queryKey: ['family-link', token],
    queryFn: ({ signal }) => getJson<FamilyLinkView>(`family/links/${token}`, signal),
    enabled,
    retry: false,
  });
}

/**
 * Joining or leaving: what is waiting goes first, then the device pulls the fields of its new
 * family, as the sync notices the change.
 */
function useFamilyChange<Input>(change: (input: Input) => Promise<void>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Input) => {
      await pushBeforeLeaving().catch(() => undefined);
      await change(input);
      await syncNow();
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ['family'] });
      await queryClient.invalidateQueries({ queryKey: MEALS, refetchType: 'all' });
    },
  });
}

export function useJoinFamily() {
  return useFamilyChange((token: string) => post(`family/links/${token}/join`, {}));
}

export function useLeaveFamily() {
  return useFamilyChange((keepCopy: boolean) => post('family/leave', { keepCopy }));
}

export function linkTo(token: string): string {
  return `${window.location.origin}/family/${token}`;
}
