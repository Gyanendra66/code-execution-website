import { useEffect, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { Spinner } from './Spinner';
import { StatusBadge } from './StatusBadge';
import { Button } from './ui/Button';
import { useSubmission } from '@/hooks/useSubmissions';
import { formatDuration, formatRelative } from '@/lib/format';

export interface SubmissionDetailProps {
  id: string | null;
  onClose: () => void;
}

export function SubmissionDetail({ id, onClose }: SubmissionDetailProps) {
  const { data, isLoading, isError } = useSubmission(id);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, onClose]);

  if (!id) return null;

  const copy = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.source_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-stretch justify-end bg-black/55 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-surface-border bg-surface-panel animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-surface-border px-5 py-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-ink-strong">
              Submission
            </div>
            {data && (
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-ink-dim">
                <span>{data.id}</span> · {formatRelative(data.created_at)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {data && <StatusBadge status={data.status} />}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-5">
          {isLoading && (
            <div className="flex h-32 items-center justify-center">
              <Spinner />
            </div>
          )}
          {isError && (
            <div className="rounded-md border border-bad/40 bg-bad/10 p-3 font-mono text-xs text-bad">
              Failed to load submission.
            </div>
          )}
          {data && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3 text-sm">
                <Stat label="Status" value={data.status} />
                <Stat label="Exit code" value={String(data.exit_code)} />
                <Stat label="Duration" value={formatDuration(data.execution_time_ms)} />
              </div>

              <Section
                title="Source"
                right={
                  <Button variant="ghost" onClick={copy} className="!py-1 text-[11px]">
                    <Copy className="h-3 w-3" /> {copied ? 'Copied' : 'Copy'}
                  </Button>
                }
              >
                <pre className="max-h-72 overflow-auto rounded-md border border-surface-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed">
                  {data.source_code}
                </pre>
              </Section>

              <Section title="stdout">
                <pre className="max-h-60 overflow-auto rounded-md border border-surface-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed">
                  {data.stdout || <span className="italic text-ink-dim">(empty)</span>}
                </pre>
              </Section>

              <Section title="stderr">
                <pre className="max-h-60 overflow-auto rounded-md border border-surface-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed">
                  {data.stderr || <span className="italic text-ink-dim">(empty)</span>}
                </pre>
              </Section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
          {title}
        </h3>
        {right}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-surface-border bg-surface p-3">
      <div className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
        {label}
      </div>
      <div className="mt-0.5 font-mono text-sm text-ink">{value}</div>
    </div>
  );
}
