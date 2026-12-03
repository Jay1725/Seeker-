import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { StatusBanner } from '../ui/StatusBanner';
import { AuthLayout } from './AuthLayout';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SignupPageProps {
  onNavigateToLogin: () => void;
  onBackToHome: () => void;
}

export function SignupPage({
  onNavigateToLogin,
  onBackToHome,
}: SignupPageProps) {
  const { signInWithGoogle, registerWithEmail } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogle = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle(true);
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMessage(
        'Please confirm that you accept the Seeker Terms and Privacy Notice before creating an account.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await registerWithEmail(fullName, email, password);
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create Your Account"
      subtitle="Set up your private Seeker workspace to build, edit, and export your CVs."
      onBackToHome={onBackToHome}
    >
      <div className="space-y-5">
        <GoogleSignInButton onClick={handleGoogle} disabled={isSubmitting} />

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[#E3E8EF]" />
          <span className="mx-3 text-xs text-[#6B7280] shrink-0">
            or sign up with email
          </span>
          <div className="flex-grow border-t border-[#E3E8EF]" />
        </div>

        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Unable to create account"
            description={errorMessage}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="signup-full-name"
              className="block text-sm font-medium text-[#172536]"
            >
              Full name
            </label>
            <div className="relative mt-1.5">
              <UserIcon
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="signup-full-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Okonkwo"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-3.5 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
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
                id="signup-email"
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
            <label
              htmlFor="signup-password"
              className="block text-sm font-medium text-[#172536]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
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
            <p className="mt-1 text-xs text-[#6B7280]">
              Use at least 8 characters. We&apos;ll send a verification link to your email.
            </p>
          </div>

          <div>
            <label
              htmlFor="signup-confirm-password"
              className="block text-sm font-medium text-[#172536]"
            >
              Confirm password
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="signup-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-10 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#172536] cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#6B7280] leading-relaxed cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#142B4A] focus:ring-[#142B4A]"
              required
            />
            <span>
              I understand that my resume drafts and profile details are stored privately in my
              account, and I agree to Seeker&apos;s workspace terms and privacy practices.
            </span>
          </label>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Create Account
          </Button>
        </form>

        <div className="pt-4 border-t border-[#E3E8EF] text-center text-sm text-[#6B7280]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onNavigateToLogin}
            className="font-semibold text-[#142B4A] hover:text-[#34577D] hover:underline cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
