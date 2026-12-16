import React from 'react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-xl border border-purple-500/20 bg-[#190f2b]/80 p-6 shadow-[0_4px_25px_rgba(0,0,0,0.2)] backdrop-blur-sm ${className}`}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{
  title: string;
  description?: string;
}> = ({ title, description }) => (
  <div className="mb-4">
    <h3 className="text-lg font-bold tracking-wide text-pink-100">
      {title}
    </h3>
    {description && (
      <p className="mt-1 text-sm text-purple-200/60">
        {description}
      </p>
    )}
  </div>
);
