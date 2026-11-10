import React from 'react';
import { AlertCircle, Info } from 'lucide-react';

export const Alert: React.FC<{type?: 'error' | 'info'; title: string; children: React.ReactNode}> = ({ type = 'info', title, children }) => {
  const isError = type === 'error';
  return (
    <div className={`relative w-full rounded-lg border p-4 [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-slate-950 ${isError ? 'border-red-500/50 text-red-500 [&>svg]:text-red-500 bg-red-500/10' : 'border-cyan-500/50 text-cyan-400 [&>svg]:text-cyan-400 bg-cyan-500/10'}`}>
      {isError ? <AlertCircle size={18} /> : <Info size={18} />}
      <h5 className="mb-1 font-medium leading-none tracking-tight ml-7">{title}</h5>
      <div className="text-sm opacity-90 ml-7">{children}</div>
    </div>
  );
};
