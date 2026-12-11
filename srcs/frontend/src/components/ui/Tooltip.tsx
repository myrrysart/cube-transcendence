import { useState, type ReactNode } from 'react';

export function Tooltip({ text, children }: { readonly text: string; readonly children: ReactNode }) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setIsVisible(true)}
      onMouseLeave={() => setIsVisible(false)}
    >
      {children}
      {isVisible && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded bg-surface-raised px-2 py-1 text-xs text-foreground whitespace-nowrap shadow-lg z-50 border border-border">
          {text}
        </div>
      )}
    </div>
  );
}
