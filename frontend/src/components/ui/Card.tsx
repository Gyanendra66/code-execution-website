import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Card({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('panel relative', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  right,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="panel-header">
      <div className="flex items-baseline gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-ink-strong">
          {title}
        </div>
        {subtitle && (
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
            {subtitle}
          </div>
        )}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-4', className)}>{children}</div>;
}
