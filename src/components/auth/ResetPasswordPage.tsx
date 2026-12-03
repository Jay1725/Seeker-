import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { StatusBanner } from '../ui/StatusBanner';
import { AuthLayout } from './AuthLayout';

interface ResetPasswordPageProps {
  oobCode: string | null;
  onNavigateToLogin: () => void;
  onNavigateToForgotPassword: () => void;
  onBackToHome: () => void;
}

export function ResetPasswordPage({
  oobCode,
  onNavigateToLogin,
  onNavigateToForgotPassword,
  onBackToHome,
}: ResetPasswordPageProps) {
  const { verifyResetCode, completePasswordReset } = useAuth();
  const [checkingCode, setCheckingCode] = useState(true);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const validateCode = async () => {
      if (!oobCode) {
        setCodeError(
          'This password reset link is missing a verification code. Request a new password reset link to continue.'
        );
        setCheckingCode(false);
        return;
      }

      try {
        const email = await verifyResetCode(oobCode);
        if (!cancelled) {
          setAccountEmail(email);
          setCheckingCode(false);
        }
      } catch (error) {
        if (!cancelled) {
          setCodeError(formatAuthError(error));
          setCheckingCode(false);
        }
      }
    };

    void validateCode();
    return () => {
      cancelled = true;
    };
  }, [oobCode, verifyResetCode]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    if (!oobCode) {
      setSubmitError('Missing reset code. Please request a new reset link.');
      return;
    }
    if (newPassword.length < 8) {
      setSubmitError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await completePasswordReset(oobCode, newPassword);
      setCompleted(true);
    } catch (error) {
      setSubmitError(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset Your Password"
      subtitle={
        accountEmail
          ? `Choose a new password for ${accountEmail}.`
          : 'Confirm your new Seeker account password.'
      }
      onBackToHome={onBackToHome}
    >
      {checkingCode ? (
        <div className="py-6 flex flex-col items-center justify-center gap-3 text-center">
          <div className="h-7 w-7 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin" />
          <p className="text-sm text-[#6B7280]">Verifying your reset link...</p>
        </div>
      ) : codeError ? (
        <div className="space-y-5">
          <StatusBanner
            tone="error"
            title="Reset link unavailable"
            description={codeError}
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="primary"
              className="flex-1"
              onClick={onNavigateToForgotPassword}
            >
              Request New Reset Link
            </Button>
            <Button variant="outline" onClick={onNavigateToLogin}>
              Back to Sign In
            </Button>
          </div>
        </div>
      ) : completed ? (
        <div className="space-y-5">
          <StatusBanner
            tone="success"
            title="Password updated"
            description="Your password has been changed. You can now sign in with your new password."
          />
          <Button
            variant="primary"
            className="w-full"
            onClick={onNavigateToLogin}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            Continue to Sign In
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && (
            <StatusBanner
              tone="error"
              title="Unable to update password"
              description={submitError}
            />
          )}

          <div>
            <label
              htmlFor="reset-new-password"
              className="block text-sm font-medium text-[#172536]"
            >
              New password
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="reset-new-password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-10 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#172536] cursor-pointer"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-medium text-[#172536]"
            >
              Confirm new password
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-10 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#172536] cursor-pointer"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Update Password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
