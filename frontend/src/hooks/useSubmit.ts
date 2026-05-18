import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitCode, ApiError } from '@/api/client';
import type { SubmissionRead } from '@/types/api';

export function useSubmit() {
  const qc = useQueryClient();
  return useMutation<SubmissionRead, ApiError, string>({
    mutationFn: (sourceCode) => submitCode(sourceCode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['submissions'] });
    },
  });
}
