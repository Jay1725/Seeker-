import React, { useState } from 'react';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { StatusBanner } from '../ui/StatusBanner';
import { AuthLayout } from './AuthLayout';

interface ForgotPasswordPageProps {
  onNavigateToLogin: () => void;
  onBackToHome: () => void;
}

export function ForgotPasswordPage({
  onNavigateToLogin,
  onBackToHome,
}: ForgotPasswordPageProps) {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSubmitted(true);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      // Do not leak whether an email address is registered
      if (code === 'auth/user-not-found') {
        setSubmitted(true);
      } else {
        setErrorMessage(formatAuthError(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot Password"
      subtitle="Enter the email address associated with your account and we'll send password reset instructions."
      onBackToHome={onBackToHome}
    >
      <div className="space-y-5">
        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Unable to send reset email"
            description={errorMessage}
          />
        )}

        {submitted && (
          <StatusBanner
            tone="success"
            title="Check your inbox"
            description="If an account matches that email address, a password reset link has been sent. Open the link in your email to choose a new password."
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[#172536]"
            >
              Email address
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-3.5 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isSubmitting}
            leftIcon={<Send className="h-4 w-4" />}
          >
            Send Reset Link
          </Button>
        </form>

        <div className="pt-4 border-t border-[#E3E8EF] flex items-center justify-center">
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Sign In</span>
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
