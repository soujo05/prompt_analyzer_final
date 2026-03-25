import React from 'react';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'primary' | 'neutral';
}

export const Badge = ({ className = '', variant = 'primary', children, ...props }: BadgeProps) => {
  const variants = {
    primary: 'bg-primary-500 text-white',
    success: 'bg-success text-white',
    warning: 'bg-warning text-white',
    error: 'bg-error text-white',
    neutral: 'bg-neutral-500 text-white',
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold ${variants[variant]} ${className}`} {...props}>
      {children}
    </span>
  );
};
