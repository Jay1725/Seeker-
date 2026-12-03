import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { StatusBanner } from '../ui/StatusBanner';
import { AuthLayout } from './AuthLayout';
import { GoogleSignInButton } from './GoogleSignInButton';

interface LoginPageProps {
  onNavigateToSignup: () => void;
  onNavigateToForgotPassword: () => void;
  onBackToHome: () => void;
}

export function LoginPage({
  onNavigateToSignup,
  onNavigateToForgotPassword,
  onBackToHome,
}: LoginPageProps) {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogle = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle(rememberMe);
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmail(email, password, rememberMe);
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to continue working on your CVs and career tools."
      onBackToHome={onBackToHome}
    >
      <div className="space-y-5">
        <GoogleSignInButton onClick={handleGoogle} disabled={isSubmitting} />

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[#E3E8EF]" />
          <span className="mx-3 text-xs text-[#6B7280] shrink-0">
            or sign in with email
          </span>
          <div className="flex-grow border-t border-[#E3E8EF]" />
        </div>

        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Unable to sign in"
            description={errorMessage}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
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
                id="login-email"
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

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[#172536]"
              >
                Password
              </label>
              <button
                type="button"
                onClick={onNavigateToForgotPassword}
                className="text-xs font-medium text-[#34577D] hover:text-[#142B4A] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative mt-1.5">
              <Lock
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-10 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#172536] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#6B7280] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#142B4A] focus:ring-[#142B4A]"
            />
            <span>Remember me on this browser</span>
          </label>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign In
          </Button>
        </form>

        <div className="pt-4 border-t border-[#E3E8EF] text-center text-sm text-[#6B7280]">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onNavigateToSignup}
            className="font-semibold text-[#142B4A] hover:text-[#34577D] hover:underline cursor-pointer"
          >
            Create account
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
