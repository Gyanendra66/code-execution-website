import { useQuery } from '@tanstack/react-query';
import { Github } from 'lucide-react';
import { getHealth } from '@/api/client';
import { cn } from '@/lib/cn';
import { LogoMark } from './LogoMark';
import { Lissajous } from './canvas/Lissajous';

export function Header() {
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 30_000,
    retry: false,
  });

  const ok = health?.status === 'ok';
  const detail = health
    ? `db: ${health.db.status} · sandbox: ${health.executor.status}`
    : 'awaiting status…';

  return (
    <header className="relative z-10 border-b border-surface-border bg-surface-panel/70 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <LogoMark size={26} />
          <div className="leading-tight">
            <div className="text-[13px] font-semibold tracking-wide text-ink-strong">
              Code Execution
              <span className="ml-1 text-ink-muted">/</span>
              <span className="ml-1 font-mono text-[11px] text-accent">/run</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-ink-dim">
              Sandboxed&nbsp;·&nbsp;Python&nbsp;3.11&nbsp;·&nbsp;pandas&nbsp;·&nbsp;scipy
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Tiny physics oscillator — the "alive" indicator. */}
          <div
            className="hidden items-center gap-2 rounded-md border border-surface-border bg-surface-subtle px-2.5 py-1 sm:flex"
            title="Phase-drifting Lissajous oscillator (decorative)"
          >
            <Lissajous size={20} />
            <div className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
              osc
            </div>
          </div>

          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest',
              ok
                ? 'border-ok/30 bg-ok/10 text-ok'
                : 'border-warn/30 bg-warn/10 text-warn',
            )}
            title={detail}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                ok ? 'bg-ok' : 'bg-warn',
                'animate-soft-pulse',
              )}
            />
            {health ? (ok ? 'sandbox · ready' : 'sandbox · degraded') : 'sandbox · …'}
          </span>

          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer noopener"
            className="hidden items-center gap-1.5 rounded-md border border-surface-border px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-ink-muted hover:border-surface-border-strong hover:text-ink sm:inline-flex"
            aria-label="Source on GitHub"
          >
            <Github className="h-3 w-3" /> Source
          </a>
        </div>
      </div>
    </header>
  );
}
