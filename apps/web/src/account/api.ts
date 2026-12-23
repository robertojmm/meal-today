import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, getJson, postJson } from '../api/client';

export interface RecoveryCodeStatus {
  hasCode: boolean;
  createdAt?: string;
}

export type RecoveryProblem = 'refused' | 'badCode' | 'tooManyAttempts' | 'offline' | 'unexpected';

const statusKey = (userId: string) => ['account', userId, 'recovery-code'];

export function useRecoveryCodeStatus(userId: string) {
  return useQuery({
    queryKey: statusKey(userId),
    queryFn: ({ signal }) => getJson<RecoveryCodeStatus>('account/recovery-code', signal),
    retry: false,
  });
}

export function useCreateRecoveryCode(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => postJson<{ code: string }>('account/recovery-code', {}),
    onSuccess: () =>
      queryClient.setQueryData<RecoveryCodeStatus>(statusKey(userId), {
        hasCode: true,
        createdAt: new Date().toISOString(),
      }),
  });
}

export async function recoverAccount(request: {
  username: string;
  code: string;
  newPassword: string;
}): Promise<{ code: string }> {
  return postJson<{ code: string }>('account/recover', request);
}

export function recoveryProblemOf(error: unknown): RecoveryProblem {
  if (!(error instanceof ApiError)) {
    return 'offline';
  }
  if (error.status === 401) {
    return 'refused';
  }
  if (error.status === 400 || error.status === 422) {
    return 'badCode';
  }

  return error.status === 429 ? 'tooManyAttempts' : 'unexpected';
}

export function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');

  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
