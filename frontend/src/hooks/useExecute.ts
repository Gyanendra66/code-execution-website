import { useMutation } from '@tanstack/react-query';
import { executeCode, ApiError } from '@/api/client';
import type { ExecutionResult } from '@/types/api';

export function useExecute() {
  return useMutation<ExecutionResult, ApiError, string>({
    mutationFn: (sourceCode) => executeCode(sourceCode),
  });
}
