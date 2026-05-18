import { useMemo, useState } from 'react';
import { Card, CardHeader } from './ui/Card';
import { StatusBadge } from './StatusBadge';
import { Spinner } from './Spinner';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/format';
import type { ExecutionResult } from '@/types/api';

type Tab = 'stdout' | 'stderr';

export interface OutputConsoleProps {
  result: ExecutionResult | null;
  isRunning: boolean;
  errorMessage?: string | null;
}

export function OutputConsole({ result, isRunning, errorMessage }: OutputConsoleProps) {
  const [tab, setTab] = useState<Tab>('stdout');

  const effectiveTab = useMemo<Tab>(() => {
    if (!result) return tab;
    if (result.status === 'success' && result.stdout) return 'stdout';
    if ((result.status === 'failed' || result.status === 'timeout') && result.stderr)
      return 'stderr';
    return tab;
  }, [result, tab]);

  const body = result ? (effectiveTab === 'stdout' ? result.stdout : result.stderr) : '';

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden">
      <CardHeader
        title="Output"
        subtitle={
          result ? (
            <span className="inline-flex items-center gap-2">
              <span>{formatDuration(result.execution_time_ms)}</span>
              <span className="text-surface-border-strong">·</span>
              <span>exit {result.exit_code}</span>
            </span>
          ) : (
            'idle'
          )
        }
        right={
          <>
            {isRunning && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                <Spinner className="h-2.5 w-2.5" /> running
              </span>
            )}
            {result && <StatusBadge status={result.status} />}
          </>
        }
      />

      <div className="flex items-center gap-1 border-b border-surface-border px-2 py-1">
        <TabBtn active={effectiveTab === 'stdout'} onClick={() => setTab('stdout')}>
          stdout
          {result?.stdout && (
            <span className="ml-1.5 font-mono text-[10px] text-ink-dim">
              {result.stdout.length}
            </span>
          )}
          {result?.stdout_truncated && (
            <span className="ml-1.5 rounded-sm border border-warn/40 px-1 py-px text-[9px] uppercase tracking-widest text-warn">
              trunc
            </span>
          )}
        </TabBtn>
        <TabBtn active={effectiveTab === 'stderr'} onClick={() => setTab('stderr')}>
          stderr
          {result?.stderr && (
            <span className="ml-1.5 font-mono text-[10px] text-ink-dim">
              {result.stderr.length}
            </span>
          )}
          {result?.stderr_truncated && (
            <span className="ml-1.5 rounded-sm border border-warn/40 px-1 py-px text-[9px] uppercase tracking-widest text-warn">
              trunc
            </span>
          )}
        </TabBtn>
      </div>

      <div className="relative min-h-0 flex-1 overflow-auto bg-surface/40 font-mono text-[12.5px] leading-relaxed">
        {errorMessage && (
          <div className="m-3 rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-bad">
            {errorMessage}
          </div>
        )}
        {!result && !errorMessage && (
          <div className="flex h-full items-center justify-center px-6">
            <div className="text-center">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-ink-dim">
                ready
              </div>
              <div className="text-sm text-ink-muted">
                Run the editor to see output here.
              </div>
              <div className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink-dim">
                <kbd className="kbd">⌘/Ctrl ↵</kbd> to test
              </div>
            </div>
          </div>
        )}
        {result && (
          <pre className="whitespace-pre-wrap break-words p-4 text-ink">
            {body || (
              <span className="italic text-ink-dim">
                {effectiveTab === 'stdout' ? '(no stdout)' : '(no stderr)'}
              </span>
            )}
          </pre>
        )}
      </div>
    </Card>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-sm px-2 py-1 font-mono text-[10px] uppercase tracking-widest transition',
        active
          ? 'bg-surface-subtle text-ink'
          : 'text-ink-muted hover:bg-surface-subtle hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}
