import React, { useState } from 'react';

export const Tooltip: React.FC<{text: string; children: React.ReactNode}> = ({ text, children }) => {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <div className="relative inline-block" onMouseEnter={() => setIsVisible(true)} onMouseLeave={() => setIsVisible(false)}>
      {children}
      {isVisible && (
        <div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded bg-slate-800 px-2 py-1 text-xs text-white whitespace-nowrap shadow-lg z-50 border border-slate-700">
          {text}
        </div>
      )}
    </div>
  );
};
