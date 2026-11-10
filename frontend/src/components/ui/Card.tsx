import React from 'react';

export const Card: React.FC<{children: React.ReactNode; className?: string}> = ({ children, className = '' }) => (
  <div className={`rounded-xl border border-slate-800 bg-slate-950/60 p-6 ${className}`}>{children}</div>
);

export const CardHeader: React.FC<{title: string; description?: string}> = ({ title, description }) => (
  <div className="mb-4">
    <h3 className="text-lg font-bold text-white">{title}</h3>
    {description && <p className="text-sm text-slate-400 mt-1">{description}</p>}
  </div>
);
