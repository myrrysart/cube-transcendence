import { User } from 'lucide-react';

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
} as const;

export function Avatar({
  src,
  fallback,
  size = 'md',
  className = '',
}: {
  readonly src?: string;
  readonly fallback?: string;
  readonly size?: keyof typeof SIZES;
  readonly className?: string;
}) {
  return (
    <div
      className={`relative flex shrink-0 overflow-hidden rounded-full bg-surface-raised items-center justify-center border border-border ${SIZES[size]} ${className}`}
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="text-foreground font-semibold">
          {fallback || <User size={16} />}
        </span>
      )}
    </div>
  );
}
