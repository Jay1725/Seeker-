import React from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { SeekerLogo } from '../ui/SeekerLogo';
import { Card } from '../ui/Card';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  onBackToHome: () => void;
  children: React.ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  onBackToHome,
  children,
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#172536] flex flex-col justify-between">
      <header className="w-full border-b border-[#E3E8EF] bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] rounded-lg"
            aria-label="Seeker home"
          >
            <SeekerLogo />
          </button>

          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#34577D] hover:text-[#142B4A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Branding & Workflow Overview */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#34577D]">
                Your Career. Your Next Opportunity.
              </p>
              <h1 className="text-3xl sm:text-[34px] font-semibold tracking-tight text-[#172536] leading-tight">
                Structured, accurate CVs built from your own experience.
              </h1>
              <p className="text-[15px] text-[#6B7280] leading-relaxed max-w-lg">
                Describe your background by typing or speaking. Review every detail, tailor for
                specific roles, and export polished PDF documents across eight templates.
              </p>
            </div>

            <div className="border-t border-[#E3E8EF] pt-5 space-y-3.5 text-sm">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-[#172536]">Grounded in what you share</p>
                  <p className="text-[#6B7280] leading-relaxed">
                    Every role, skill, and qualification stays strictly true to your input.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-[#172536]">Eight print-ready layouts</p>
                  <p className="text-[#6B7280] leading-relaxed">
                    Switch cleanly between corporate, academic, technical, executive, and graduate
                    designs.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-[#172536]">Private user workspace</p>
                  <p className="text-[#6B7280] leading-relaxed">
                    Resumes, job match analyses, and drafts remain scoped to your verified account.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Dedicated Auth Card */}
          <div className="lg:col-span-6">
            <Card padding="lg" className="w-full max-w-md mx-auto shadow-xs">
              <div className="mb-6">
                <h2 className="text-xl font-semibold tracking-tight text-[#172536]">{title}</h2>
                <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">{subtitle}</p>
              </div>
              {children}
            </Card>
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-[#6B7280]">
        Seeker CV &amp; Career Platform
      </footer>
    </div>
  );
}
