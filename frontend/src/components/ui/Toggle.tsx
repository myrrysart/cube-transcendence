import React from 'react';

export const Toggle: React.FC<{checked: boolean; onChange: (checked: boolean) => void; label?: string}> = ({ checked, onChange, label }) => (
  <label className="flex items-center cursor-pointer gap-3">
    <div className="relative">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <div className={`block h-6 w-10 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-slate-700'}`}></div>
      <div className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-4' : ''}`}></div>
    </div>
    {label && <span className="text-sm font-medium text-slate-300">{label}</span>}
  </label>
);
