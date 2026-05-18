import { useQuery } from '@tanstack/react-query';
import { getSubmission, listSubmissions } from '@/api/client';

export function useSubmissions(limit = 20, offset = 0) {
  return useQuery({
    queryKey: ['submissions', { limit, offset }],
    queryFn: () => listSubmissions(limit, offset),
  });
}

export function useSubmission(id: string | null) {
  return useQuery({
    queryKey: ['submission', id],
    queryFn: () => getSubmission(id as string),
    enabled: !!id,
  });
}
