import React, { useState } from 'react';

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  side?: 'right' | 'top' | 'bottom';
  disabled?: boolean;
}

export function Tooltip({
  label,
  children,
  side = 'top',
  disabled = false,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);

  if (disabled) {
    return <>{children}</>;
  }

  const positionClasses =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2.5'
      : side === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-2'
      : 'bottom-full left-1/2 -translate-x-1/2 mb-2';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-[#142B4A] px-2.5 py-1 text-xs font-medium text-white shadow-md ${positionClasses}`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
