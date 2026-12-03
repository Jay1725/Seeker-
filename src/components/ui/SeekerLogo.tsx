import React from 'react';

interface SeekerLogoProps {
  compact?: boolean;
  tone?: 'dark' | 'light';
  className?: string;
}

export function SeekerLogo({
  compact = false,
  tone = 'dark',
  className = '',
}: SeekerLogoProps) {
  const wordmarkClass =
    tone === 'light'
      ? 'text-white'
      : 'text-[#142B4A]';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          tone === 'light'
            ? 'bg-white/15 text-white border border-white/20'
            : 'bg-[#142B4A] text-white'
        }`}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M7 3.75H14.5L18.25 7.5V19.25C18.25 19.9404 17.6904 20.5 17 20.5H7C6.30964 20.5 5.75 19.9404 5.75 19.25V5C5.75 4.30964 6.30964 3.75 7 3.75Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M14.25 3.75V7.75H18.25"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M9 11.75H15M9 15.25H13"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span
          className={`font-display text-lg font-bold tracking-tight whitespace-nowrap ${wordmarkClass}`}
        >
          Seeker
        </span>
      )}
    </span>
  );
}
