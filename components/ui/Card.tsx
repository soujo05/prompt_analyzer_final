import React from 'react';

export const Card = ({ className = '', children, ...props }: React.HTMLAttributes<HTMLDivElement>) => {
  return (
    <div className={`bg-white border border-neutral-200 rounded-lg shadow-sm p-4 ${className}`} {...props}>
      {children}
    </div>
  );
};
