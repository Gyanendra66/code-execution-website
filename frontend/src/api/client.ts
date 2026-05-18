import axios, { AxiosError } from 'axios';
import type {
  ApiErrorPayload,
  ExecutionResult,
  HealthResponse,
  Page,
  SubmissionListItem,
  SubmissionRead,
  SubmitRejected,
} from '@/types/api';

const baseURL = import.meta.env.VITE_API_BASE ?? '/api';

export const http = axios.create({
  baseURL,
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});

export class ApiError extends Error {
  status: number;
  code: string;
  payload: ApiErrorPayload | SubmitRejected | undefined;

  constructor(message: string, status: number, code = 'unknown', payload?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.payload = payload as ApiErrorPayload | SubmitRejected | undefined;
  }
}

function toApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as ApiErrorPayload | SubmitRejected | undefined;
    if (data && 'error' in data) {
      return new ApiError(data.error.message, status, data.error.code, data);
    }
    if (data && 'message' in data) {
      return new ApiError(data.message, status, 'submission_rejected', data);
    }
    return new ApiError(error.message, status);
  }
  return new ApiError(error instanceof Error ? error.message : 'Network error', 0);
}

export async function executeCode(source_code: string): Promise<ExecutionResult> {
  try {
    const { data } = await http.post<ExecutionResult>('/execute', { source_code });
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}

export async function submitCode(source_code: string): Promise<SubmissionRead> {
  try {
    const { data } = await http.post<SubmissionRead>('/submit', { source_code });
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}

export async function listSubmissions(
  limit = 20,
  offset = 0,
): Promise<Page<SubmissionListItem>> {
  try {
    const { data } = await http.get<Page<SubmissionListItem>>('/submissions', {
      params: { limit, offset },
    });
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}

export async function getSubmission(id: string): Promise<SubmissionRead> {
  try {
    const { data } = await http.get<SubmissionRead>(`/submissions/${id}`);
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  try {
    const { data } = await http.get<HealthResponse>('/health');
    return data;
  } catch (err) {
    throw toApiError(err);
  }
}
