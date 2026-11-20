import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading,
  className = '',
  ...props
}) => {
  const baseStyle =
    'inline-flex items-center justify-center rounded-md font-semibold tracking-wide transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:opacity-50 disabled:pointer-events-none';

  const variants = {
    primary:
      'bg-pink-600 text-white shadow-[0_0_15px_rgba(255,45,149,0.2)] hover:bg-pink-500 hover:shadow-[0_0_22px_rgba(255,45,149,0.4)]',
    secondary:
      'bg-slate-800/80 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/10 hover:border-cyan-400',
    danger:
      'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/30',
    ghost:
      'text-slate-300 hover:text-pink-300 hover:bg-pink-500/10',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 py-2 text-sm',
    lg: 'h-12 px-6 text-base',
  };

  return (
    <button
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={isLoading || props.disabled}
      {...props}
    >
      {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
};
