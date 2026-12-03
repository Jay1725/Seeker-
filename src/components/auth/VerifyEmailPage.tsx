import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, MailCheck, RefreshCw, Send } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SeekerLogo } from '../ui/SeekerLogo';
import { StatusBanner } from '../ui/StatusBanner';

interface VerifyEmailPageProps {
  oobCode?: string | null;
  onContinueToWorkspace?: () => void;
  onNavigateToLogin?: () => void;
  onBackToHome?: () => void;
}

export function VerifyEmailPage({
  oobCode = null,
  onContinueToWorkspace,
  onNavigateToLogin,
  onBackToHome,
}: VerifyEmailPageProps) {
  const {
    user,
    isVerified,
    verificationSendWarning,
    applyEmailVerificationCode,
    resendVerificationEmail,
    refreshVerificationStatus,
    signOutUser,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [applyingCode, setApplyingCode] = useState(Boolean(oobCode));
  const [codeVerified, setCodeVerified] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!oobCode) {
      setApplyingCode(false);
      return;
    }

    let cancelled = false;
    const verifyCode = async () => {
      setApplyingCode(true);
      setErrorMessage(null);
      try {
        await applyEmailVerificationCode(oobCode);
        if (!cancelled) {
          setCodeVerified(true);
          setStatusMessage('Your email address has been verified.');
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(formatAuthError(error));
        }
      } finally {
        if (!cancelled) {
          setApplyingCode(false);
        }
      }
    };

    void verifyCode();
    return () => {
      cancelled = true;
    };
  }, [oobCode, applyEmailVerificationCode]);

  const handleCheckVerified = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const verified = await refreshVerificationStatus();
      if (!verified) {
        setStatusMessage(
          'Your email address has not been verified yet. Please open the verification link in your inbox and try again.'
        );
      }
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await resendVerificationEmail();
      setStatusMessage(
        `A fresh verification email has been sent to ${user?.email ?? 'your email address'}.`
      );
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col justify-between">
      <header className="w-full border-b border-[#E3E8EF] bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center cursor-pointer"
          >
            <SeekerLogo />
          </button>
          {user && (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <Card padding="lg" className="w-full max-w-lg space-y-5 shadow-xs">
          {applyingCode ? (
            <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
              <div className="h-7 w-7 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin" />
              <p className="text-sm text-[#6B7280]">Verifying your email link...</p>
            </div>
          ) : codeVerified || isVerified ? (
            <>
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF6F2] text-[#287653] border border-[#C1DFD0]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-[#172536]">
                    Email verified
                  </h1>
                  <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                    Your email address has been confirmed. Your Seeker workspace is ready.
                  </p>
                </div>
              </div>

              {user && onContinueToWorkspace ? (
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={onContinueToWorkspace}
                >
                  Open Seeker Workspace
                </Button>
              ) : (
                onNavigateToLogin && (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={onNavigateToLogin}
                  >
                    Sign In to Continue
                  </Button>
                )
              )}
            </>
          ) : (
            <>
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0F4F8] text-[#142B4A] border border-[#CBD8E6]">
                  <MailCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-[#172536]">
                    Verify your email address to continue
                  </h1>
                  <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                    {user?.email ? (
                      <>
                        We sent a verification link to{' '}
                        <span className="font-medium text-[#172536]">{user.email}</span>. For
                        your security, resumes and personal workspace features stay locked until
                        your email is verified.
                      </>
                    ) : (
                      'Open the verification link sent to your email address, or sign in to resend a verification email.'
                    )}
                  </p>
                </div>
              </div>

              {verificationSendWarning && !statusMessage && !errorMessage && (
                <StatusBanner
                  tone="info"
                  title="Verification email pending"
                  description={verificationSendWarning}
                />
              )}

              {statusMessage && (
                <StatusBanner tone="info" title="Verification status" description={statusMessage} />
              )}

              {errorMessage && (
                <StatusBanner
                  tone="error"
                  title="Unable to complete verification"
                  description={errorMessage}
                />
              )}

              {user ? (
                <>
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <Button
                      variant="primary"
                      onClick={handleCheckVerified}
                      isLoading={busy}
                      leftIcon={<RefreshCw className="h-4 w-4" />}
                      className="flex-1"
                    >
                      I&apos;ve verified my email
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleResend}
                      disabled={busy}
                      leftIcon={<Send className="h-4 w-4" />}
                    >
                      Resend email
                    </Button>
                  </div>

                  <div className="pt-3 border-t border-[#E3E8EF] flex items-center justify-between text-xs text-[#6B7280]">
                    <span className="truncate">Signed in as {user.email}</span>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="inline-flex items-center gap-1.5 font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer shrink-0"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Use another account</span>
                    </button>
                  </div>
                </>
              ) : (
                onNavigateToLogin && (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={onNavigateToLogin}
                  >
                    Go to Sign In
                  </Button>
                )
              )}
            </>
          )}
        </Card>
      </main>

      <footer className="py-5 text-center text-xs text-[#6B7280]">
        Seeker CV &amp; Career Platform
      </footer>
    </div>
  );
}
