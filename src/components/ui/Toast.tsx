import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'> & { durationMs?: number }) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const toneClasses: Record<ToastTone, { card: string; icon: string }> = {
  info: {
    card: 'bg-white border-[#CBD8E6] text-[#172536]',
    icon: 'text-[#34577D]',
  },
  success: {
    card: 'bg-white border-[#C1DFD0] text-[#172536]',
    icon: 'text-[#287653]',
  },
  warning: {
    card: 'bg-white border-[#F3DCAC] text-[#172536]',
    icon: 'text-[#B45309]',
  },
  error: {
    card: 'bg-white border-[#FECACA] text-[#7F1D1D]',
    icon: 'text-[#B91C1C]',
  },
};

function ToastIcon({ tone, className }: { tone: ToastTone; className: string }) {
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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({
      tone,
      title,
      description,
      durationMs = 4500,
    }: Omit<ToastItem, 'id'> & { durationMs?: number }) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
      if (durationMs > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm"
      >
        {toasts.map((toast) => {
          const styles = toneClasses[toast.tone];
          return (
            <div
              key={toast.id}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${styles.card}`}
            >
              <div className="mt-0.5">
                <ToastIcon tone={toast.tone} className={styles.icon} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#6B7280] leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6B7280] hover:bg-[#F3F5F8] hover:text-[#172536] cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
