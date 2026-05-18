import { Play, Send } from 'lucide-react';
import { Button } from './ui/Button';
import { formatBytes } from '@/lib/format';

export interface ActionBarProps {
  source: string;
  onRun: () => void;
  onSubmit: () => void;
  running: boolean;
  submitting: boolean;
}

export function ActionBar({ source, onRun, onSubmit, running, submitting }: ActionBarProps) {
  const bytes = new Blob([source]).size;
  const lines = source.split('\n').length;
  const disabled = running || submitting || source.trim().length === 0;

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-surface-border bg-surface-panel/80 px-4 py-2.5 backdrop-blur">
      <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-widest text-ink-dim">
        <span>
          <span className="text-ink-muted">size</span>{' '}
          <span className="text-ink">{formatBytes(bytes)}</span>
        </span>
        <span className="text-surface-border-strong">·</span>
        <span>
          <span className="text-ink-muted">lines</span>{' '}
          <span className="text-ink">{lines}</span>
        </span>
        <span className="text-surface-border-strong">·</span>
        <span className="text-ink-muted">autosaved</span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={onRun} loading={running} disabled={disabled}>
          <Play className="h-3.5 w-3.5" /> Test Code
        </Button>
        <Button variant="primary" onClick={onSubmit} loading={submitting} disabled={disabled}>
          <Send className="h-3.5 w-3.5" /> Submit
        </Button>
      </div>
    </div>
  );
}
