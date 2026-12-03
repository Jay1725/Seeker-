import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Something went wrong while loading your workspace. Please reload the page to continue.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error?.includes('Quota exceeded')) {
          friendlyMessage =
            'Daily database quota has been reached. Quota resets the next day (see the Firebase Enterprise Spark plan limits in the Firebase console).';
        } else if (parsed.error?.includes('Missing or insufficient permissions')) {
          friendlyMessage =
            'You do not have permission to access this resource. Please verify your email or sign in again.';
        }
      } catch {
        // Keep friendly fallback message.
      }

      return (
        <div className="min-h-screen bg-[#F3F5F8] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-xl bg-white border border-[#E3E8EF] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-[#172536]">
                  Workspace unavailable
                </h1>
                <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                  {friendlyMessage}
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                variant="primary"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => window.location.reload()}
              >
                Reload Seeker
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
