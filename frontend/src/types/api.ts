/**
 * API DTOs — mirror the Pydantic schemas served by the backend.
 * Keep this file in sync with backend/app/schemas/*.
 */

export type SubmissionStatus = 'success' | 'failed' | 'timeout' | 'error';

export interface ExecutionResult {
  status: SubmissionStatus;
  stdout: string;
  stderr: string;
  exit_code: number;
  execution_time_ms: number;
  stdout_truncated: boolean;
  stderr_truncated: boolean;
}

export interface SubmissionListItem {
  id: string;
  status: SubmissionStatus;
  exit_code: number;
  execution_time_ms: number;
  created_at: string;
  source_preview: string;
}

export interface SubmissionRead {
  id: string;
  status: SubmissionStatus;
  exit_code: number;
  execution_time_ms: number;
  created_at: string;
  source_code: string;
  stdout: string;
  stderr: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface SubmitRejected {
  message: string;
  execution: ExecutionResult;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: { status: string; reason?: string };
  executor: { status: string; image?: string; reason?: string };
}
