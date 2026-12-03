import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

type BannerTone = 'info' | 'success' | 'warning' | 'error';

interface StatusBannerProps {
  tone?: BannerTone;
  title: string;
  description?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const toneStyles: Record<BannerTone, { wrapper: string; iconColor: string; label: string }> = {
  info: {
    wrapper: 'bg-[#F0F4F8] border-[#CBD8E6] text-[#142B4A]',
    iconColor: 'text-[#34577D]',
    label: 'Information',
  },
  success: {
    wrapper: 'bg-[#EEF6F2] border-[#C1DFD0] text-[#1B4D36]',
    iconColor: 'text-[#287653]',
    label: 'Success',
  },
  warning: {
    wrapper: 'bg-[#FEF8EC] border-[#F3DCAC] text-[#784F09]',
    iconColor: 'text-[#B45309]',
    label: 'Notice',
  },
  error: {
    wrapper: 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]',
    iconColor: 'text-[#B91C1C]',
    label: 'Error',
  },
};

function ToneIcon({ tone, className }: { tone: BannerTone; className: string }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className={`h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={`h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />;
    case 'error':
      return <AlertCircle className={`h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />;
    default:
      return <Info className={`h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />;
  }
}

export function StatusBanner({
  tone = 'info',
  title,
  description,
  action,
  onDismiss,
  className = '',
}: StatusBannerProps) {
  const styles = toneStyles[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3.5 ${styles.wrapper} ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="mt-0.5">
          <ToneIcon tone={tone} className={styles.iconColor} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug">{title}</p>
          {description && (
            <p className="mt-0.5 text-sm opacity-90 leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {(action || onDismiss) && (
        <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
          {action}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
