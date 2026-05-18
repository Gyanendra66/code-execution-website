import { RefreshCw } from 'lucide-react';
import { Card, CardHeader } from './ui/Card';
import { Spinner } from './Spinner';
import { StatusBadge } from './StatusBadge';
import { useSubmissions } from '@/hooks/useSubmissions';
import { formatDuration, formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';

export interface SubmissionHistoryProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function SubmissionHistory({ selectedId, onSelect }: SubmissionHistoryProps) {
  const { data, isLoading, isError, refetch, isFetching } = useSubmissions(50, 0);

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden">
      <CardHeader
        title="History"
        subtitle={data ? `${data.total} runs` : 'loading…'}
        right={
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded p-1 text-ink-muted hover:bg-surface-subtle hover:text-ink"
            aria-label="Refresh"
          >
            <RefreshCw className={cn('h-3 w-3', isFetching && 'animate-spin')} />
          </button>
        }
      />

      <div className="min-h-0 flex-1 overflow-auto">
        {isLoading && (
          <div className="flex h-full items-center justify-center text-ink-muted">
            <Spinner />
          </div>
        )}
        {isError && (
          <div className="p-4 font-mono text-xs text-bad">
            Failed to load submissions.
          </div>
        )}
        {data && data.items.length === 0 && (
          <div className="p-6 text-center text-sm text-ink-muted">
            <div className="mx-auto mb-3 flex h-8 w-8 items-center justify-center rounded-md border border-surface-border bg-surface-subtle">
              <span className="font-mono text-[10px] text-ink-dim">∅</span>
            </div>
            No saved submissions yet.
            <div className="mt-1 text-xs text-ink-dim">
              A successful <em>Submit</em> stores its source &amp; output here.
            </div>
          </div>
        )}
        {data && data.items.length > 0 && (
          <ul className="divide-y divide-surface-border">
            {data.items.map((s, i) => (
              <li key={s.id} style={{ animationDelay: `${Math.min(i, 8) * 22}ms` }}>
                <button
                  type="button"
                  onClick={() => onSelect(s.id)}
                  className={cn(
                    'block w-full px-3.5 py-3 text-left transition hover:bg-surface-subtle/70 animate-fade-in',
                    selectedId === s.id && 'bg-surface-subtle',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
                      {s.id.slice(0, 8)}
                    </span>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 font-mono text-[12px] text-ink">
                    {s.source_preview || <span className="italic text-ink-dim">(empty)</span>}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-ink-dim">
                    <span>{formatRelative(s.created_at)}</span>
                    <span>
                      {formatDuration(s.execution_time_ms)} · exit {s.exit_code}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
