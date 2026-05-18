import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { Header } from '@/components/Header';
import { CodeEditor, readInitialDraft } from '@/components/CodeEditor';
import { OutputConsole } from '@/components/OutputConsole';
import { ActionBar } from '@/components/ActionBar';
import { SubmissionHistory } from '@/components/SubmissionHistory';
import { SubmissionDetail } from '@/components/SubmissionDetail';
import { GridBackdrop } from '@/components/canvas/GridBackdrop';
import { ParticleField } from '@/components/canvas/ParticleField';
import { useExecute } from '@/hooks/useExecute';
import { useSubmit } from '@/hooks/useSubmit';
import { ApiError } from '@/api/client';
import type { ExecutionResult, SubmitRejected } from '@/types/api';
import { cn } from '@/lib/cn';

type Toast = { kind: 'ok' | 'err'; message: string };

export default function App() {
  const [source, setSource] = useState<string>(() => readInitialDraft());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const execute = useExecute();
  const submit = useSubmit();

  const result: ExecutionResult | null = useMemo(() => {
    if (execute.data) return execute.data;
    const err = submit.error;
    if (err && err.status === 422 && err.payload && 'execution' in err.payload) {
      return (err.payload as SubmitRejected).execution;
    }
    return null;
  }, [execute.data, submit.error]);

  const errorMessage = useMemo(() => {
    if (execute.error) return errorToMessage(execute.error);
    if (submit.error && submit.error.status !== 422) return errorToMessage(submit.error);
    return null;
  }, [execute.error, submit.error]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const onRun = useCallback(() => {
    execute.reset();
    submit.reset();
    execute.mutate(source);
  }, [execute, submit, source]);

  const onSubmit = useCallback(() => {
    execute.reset();
    submit.reset();
    submit.mutate(source, {
      onSuccess: (sub) => {
        setToast({
          kind: 'ok',
          message: `Saved submission ${sub.id.slice(0, 8)} · ${sub.execution_time_ms} ms`,
        });
        setSelectedId(sub.id);
      },
      onError: (err) => {
        if (err.status !== 422) {
          setToast({ kind: 'err', message: err.message || 'Submission failed.' });
        }
      },
    });
  }, [execute, submit, source]);

  return (
    <div className="relative isolate flex h-screen min-h-0 flex-col bg-surface">
      {/* ── Background layers ─────────────────────────────────────────── */}
      <GridBackdrop className="z-0 opacity-90" />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.18]"
      >
        <ParticleField />
      </div>

      {/* ── Foreground ────────────────────────────────────────────────── */}
      <div className="relative z-10 flex h-full min-h-0 flex-col">
        <Header />

        <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
          <div className="grid min-h-0 grid-rows-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3">
            <div className="relative flex min-h-0 flex-col">
              <div className="min-h-0 flex-1">
                <CodeEditor
                  value={source}
                  onChange={setSource}
                  onRun={onRun}
                  onSubmit={onSubmit}
                  disabled={execute.isPending || submit.isPending}
                />
              </div>
              <ActionBar
                source={source}
                onRun={onRun}
                onSubmit={onSubmit}
                running={execute.isPending}
                submitting={submit.isPending}
              />
            </div>

            <OutputConsole
              result={result}
              isRunning={execute.isPending || submit.isPending}
              errorMessage={errorMessage}
            />
          </div>

          <SubmissionHistory selectedId={selectedId} onSelect={setSelectedId} />
        </main>

        <footer className="border-t border-surface-border bg-surface-panel/60 px-4 py-2 text-[10px] font-mono uppercase tracking-widest text-ink-dim backdrop-blur">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between">
            <span>cew · code execution sandbox</span>
            <span>
              ⌘/Ctrl ↵ run · ⌘/Ctrl ⇧ ↵ submit · esc close drawer
            </span>
          </div>
        </footer>
      </div>

      <SubmissionDetail id={selectedId} onClose={() => setSelectedId(null)} />

      {toast && (
        <div
          className={cn(
            'pointer-events-auto fixed bottom-5 right-5 z-40 flex max-w-sm items-start gap-2 rounded-md border bg-surface-panel px-3 py-2 font-mono text-[12px] shadow-soft animate-rise-in backdrop-blur',
            toast.kind === 'ok'
              ? 'border-ok/35 text-ok'
              : 'border-bad/35 text-bad',
          )}
          role="status"
        >
          {toast.kind === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

function errorToMessage(err: ApiError | null): string {
  if (!err) return '';
  if (err.status === 429) return 'Rate limit exceeded. Try again in a moment.';
  if (err.status === 503) return 'The sandbox is currently unavailable. Please try again shortly.';
  if (err.status === 0) return 'Network error — is the backend reachable?';
  return err.message || 'An unexpected error occurred.';
}
