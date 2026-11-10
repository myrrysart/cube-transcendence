import React from 'react';
import { User } from 'lucide-react';

interface AvatarProps {
  src?: string;
  fallback?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  fallback,
  size = 'md',
  className = '',
}) => {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
  };

  return (
    <div
      className={`relative flex shrink-0 overflow-hidden rounded-full bg-slate-800 items-center justify-center border border-slate-700 ${sizes[size]} ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt="Avatar"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-slate-300 font-medium">
          {fallback || <User size={16} />}
        </span>
      )}
    </div>
  );
};