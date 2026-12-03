import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, eyebrow, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#E3E8EF] pb-5">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-medium text-[#34577D] mb-1">{eyebrow}</p>
        )}
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#172536]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm sm:text-[15px] text-[#6B7280] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
}
