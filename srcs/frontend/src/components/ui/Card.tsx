import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-border bg-surface/85 p-6 shadow-[0_4px_25px_rgba(0,0,0,0.2)] backdrop-blur-sm ${className}`}
    >
      {children}
    </div>
  );
}
