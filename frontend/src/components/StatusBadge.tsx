import { cn } from '@/lib/cn';
import type { SubmissionStatus } from '@/types/api';

const CFG: Record<
  SubmissionStatus,
  { label: string; dot: string; ring: string; text: string }
> = {
  success: {
    label: 'ok',
    dot: 'bg-ok',
    ring: 'border-ok/30 bg-ok/10',
    text: 'text-ok',
  },
  failed: {
    label: 'fail',
    dot: 'bg-bad',
    ring: 'border-bad/35 bg-bad/10',
    text: 'text-bad',
  },
  timeout: {
    label: 'timeout',
    dot: 'bg-warn',
    ring: 'border-warn/35 bg-warn/10',
    text: 'text-warn',
  },
  error: {
    label: 'error',
    dot: 'bg-warn',
    ring: 'border-warn/35 bg-warn/10',
    text: 'text-warn',
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: SubmissionStatus;
  className?: string;
}) {
  const cfg = CFG[status];
  return (
    <span className={cn('badge', cfg.ring, cfg.text, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
