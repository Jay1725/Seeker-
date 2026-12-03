import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SeekerLogo } from '../ui/SeekerLogo';

export function PublicLegalPage({
  mode,
  onBackHome,
  onNavigateOther,
}: {
  mode: 'privacy' | 'terms';
  onBackHome: () => void;
  onNavigateOther: () => void;
}) {
  const isPrivacy = mode === 'privacy';

  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col justify-between">
      <header className="w-full border-b border-[#E3E8EF] bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center cursor-pointer"
          >
            <SeekerLogo />
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onNavigateOther}
              className="text-sm font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
            >
              {isPrivacy ? 'Terms of Service' : 'Privacy Policy'}
            </button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={onBackHome}
            >
              Back
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12">
        <Card padding="lg" className="space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F0F4F8] text-[#142B4A] border border-[#CBD8E6]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#172536]">
                {isPrivacy ? 'Seeker Privacy Policy' : 'Seeker Terms of Service'}
              </h1>
              <p className="mt-1 text-xs text-[#6B7280]">
                Last updated: December 2026
              </p>
            </div>
          </div>

          {isPrivacy ? (
            <div className="space-y-4 text-sm text-[#4B5869] leading-relaxed">
              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">1. Data We Store</h2>
                <p>
                  Seeker stores your verified account identifier, email address (isolated in a
                  private user record), workspace preferences, saved resumes, AI conversations,
                  and job match analyses solely to provide your private workspace across sessions.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">2. AI &amp; Voice Processing</h2>
                <p>
                  When you send prompts, uploaded CV files (PDF/DOCX), or voice recordings (when
                  server audio transcription fallback is used), that content is transmitted
                  securely through Seeker&apos;s backend to the selected AI provider (Google Gemini
                  or OpenAI) strictly to generate your response or transcript. Audio recordings are
                  processed in memory for transcription and are not saved permanently.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">
                  3. Retention, Deletion &amp; Your Controls
                </h2>
                <p>
                  You can edit or delete individual resumes, conversations, and job match analyses
                  at any time, configure automated retention (90 days, 12 months, or keep until
                  deleted) under Privacy &amp; Security, or permanently delete your entire account
                  and all associated records.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">4. Security &amp; Contact</h2>
                <p>
                  Workspace documents are isolated per verified user account via Firebase
                  Authentication and Firestore Security Rules. For privacy inquiries or support,
                  contact{' '}
                  <a
                    href="mailto:support@seekercv.app"
                    className="font-medium text-[#142B4A] hover:underline"
                  >
                    support@seekercv.app
                  </a>
                  .
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-4 text-sm text-[#4B5869] leading-relaxed">
              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">1. Service Scope</h2>
                <p>
                  Seeker provides conversational AI CV structuring, template formatting, job
                  description comparison, career assistance, voice dictation, and PDF export tools
                  for personal career preparation.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">
                  2. User Responsibility &amp; Accuracy
                </h2>
                <p>
                  You retain full ownership of and responsibility for all CV content and materials
                  exported from Seeker. Always review AI-structured entries, phrasing suggestions,
                  and voice transcriptions for accuracy before submitting job applications.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">3. Acceptable Use</h2>
                <p>
                  You agree not to abuse API rate limits, upload malicious payloads, or attempt to
                  access workspace resources belonging to other users.
                </p>
              </section>

              <section className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#172536]">4. Support Contact</h2>
                <p>
                  Questions regarding these terms or your account can be sent to{' '}
                  <a
                    href="mailto:support@seekercv.app"
                    className="font-medium text-[#142B4A] hover:underline"
                  >
                    support@seekercv.app
                  </a>
                  .
                </p>
              </section>
            </div>
          )}
        </Card>
      </main>

      <footer className="py-5 text-center text-xs text-[#6B7280]">
        © {new Date().getFullYear()} Seeker · AI CV &amp; Career Platform
      </footer>
    </div>
  );
}

export function NotFoundPage({
  isAuthenticated,
  onGoHome,
}: {
  isAuthenticated: boolean;
  onGoHome: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#F3F5F8] flex flex-col justify-between">
      <header className="w-full border-b border-[#E3E8EF] bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center cursor-pointer"
          >
            <SeekerLogo />
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <Card padding="lg" className="w-full max-w-md text-center space-y-4">
          <p className="text-xs font-mono uppercase tracking-wider text-[#34577D]">404</p>
          <h1 className="text-xl font-semibold text-[#172536]">Page not found</h1>
          <p className="text-sm text-[#6B7280] leading-relaxed">
            The page you requested does not exist or may have moved.
          </p>
          <div className="pt-2 flex justify-center">
            <Button variant="primary" onClick={onGoHome}>
              {isAuthenticated ? 'Return to Dashboard' : 'Return to Home'}
            </Button>
          </div>
        </Card>
      </main>

      <footer className="py-5 text-center text-xs text-[#6B7280]">
        Seeker · AI CV &amp; Career Platform
      </footer>
    </div>
  );
}
