import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Download,
  Eye,
  FilePenLine,
  FolderKanban,
  LayoutTemplate,
  Lock,
  Menu,
  MessageSquareText,
  Mic,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { SEEKER_TEMPLATES } from '../../data/templates';
import { createDefaultDesignSettings } from '../../lib/resumeDefaults';
import type { ResumeData, TemplateDefinition, TemplateId } from '../../types/seeker';
import { SAMPLE_LAYOUT_DATA } from '../templates/ResumeDocumentRenderer';
import {
  ScaledResumeModalPreview,
  ScaledResumeThumbnail,
} from '../templates/ScaledResumeThumbnail';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SeekerLogo } from '../ui/SeekerLogo';

interface LandingPageProps {
  onSignIn: () => void;
  onGetStarted: () => void;
  onSelectTemplate: (templateId: TemplateId) => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenTerms?: () => void;
}

const HERO_PREVIEW_DATA: ResumeData = {
  personal: {
    fullName: 'Amara Okafor',
    headline: 'Operations & Financial Analyst',
    email: 'amara.okafor@example.com',
    phone: '+44 7700 900412',
    location: 'Manchester, UK',
    website: '',
    linkedin: 'linkedin.com/in/amara-okafor',
    photoUrl: '',
  },
  summary:
    'Analytical operations and finance graduate with hands-on experience in budget reconciliation, spreadsheet modelling, and cross-functional project coordination.',
  experience: [
    {
      id: 'hero_exp_1',
      jobTitle: 'Finance & Operations Intern',
      company: 'Northbridge Advisory',
      location: 'Manchester',
      startDate: 'Jun 2024',
      endDate: 'Dec 2024',
      isCurrent: false,
      summary: '',
      highlights: [
        'Prepared weekly cash-flow summaries and reconciled monthly expense logs across three client accounts.',
        'Built structured Excel tracking templates to streamline quarterly reporting handovers.',
      ],
    },
  ],
  education: [
    {
      id: 'hero_edu_1',
      institution: 'University of Manchester',
      degree: 'B.Sc.',
      fieldOfStudy: 'Accounting & Finance',
      location: 'Manchester',
      startDate: '2021',
      endDate: '2024',
      details: 'First-Class Honours · Relevant modules: Corporate Finance, Data Analysis.',
    },
  ],
  skills: [
    {
      id: 'hero_skill_1',
      category: 'Core Skills',
      items: ['Financial Reporting', 'Excel Modelling', 'SQL', 'Stakeholder Coordination'],
    },
  ],
  projects: [],
  certifications: [],
  languages: [{ id: 'hero_lang_1', language: 'English', proficiency: 'Native' }],
  volunteer: [],
  referencesNote: '',
  customSections: [],
  sectionOrder: [
    'personal',
    'summary',
    'experience',
    'education',
    'skills',
    'projects',
    'certifications',
    'languages',
    'volunteer',
    'references',
  ],
  hiddenSections: ['projects', 'certifications', 'volunteer', 'references'],
};

const HOW_IT_WORKS_STEPS = [
  {
    step: '01. Tell Your Story',
    description:
      'Share your education, work experience, skills and achievements with the Seeker AI assistant. Type your information or use voice input.',
  },
  {
    step: '02. Let AI Organise It',
    description:
      'Seeker helps structure your information, improve clarity and arrange your experience into professional CV sections.',
  },
  {
    step: '03. Choose Your Design',
    description:
      'Explore eight professionally designed templates and select the style that suits your career and industry.',
  },
  {
    step: '04. Edit and Download',
    description:
      'Customise your CV, make changes directly on the platform and download your finished document as a PDF.',
  },
];

const FEATURE_ITEMS = [
  {
    title: 'AI-Powered CV Creation',
    description:
      'Build your CV through a natural conversation. Share your information and let AI help organise it.',
    icon: MessageSquareText,
  },
  {
    title: 'Voice and Text Input',
    description:
      'Speak naturally or type your information. Choose whichever way is more convenient.',
    icon: Mic,
  },
  {
    title: 'Professional Templates',
    description:
      'Choose from eight professionally designed CV templates for different careers and professional backgrounds.',
    icon: LayoutTemplate,
  },
  {
    title: 'Easy CV Editing',
    description:
      'Edit your information, rearrange sections and customise your document directly on the platform.',
    icon: FilePenLine,
  },
  {
    title: 'Live Document Preview',
    description: 'See how your CV looks as you make changes.',
    icon: Eye,
  },
  {
    title: 'PDF Downloads',
    description: 'Download your completed CV as a professionally formatted PDF.',
    icon: Download,
  },
  {
    title: 'Multiple CVs',
    description:
      'Create and manage different CV versions for different roles and opportunities.',
    icon: FolderKanban,
  },
  {
    title: 'AI Career Assistance',
    description:
      'Get additional help with career guidance, job descriptions, professional summaries and applications.',
    icon: Compass,
  },
];

const PRIVACY_COMMITMENTS = [
  {
    title: 'Private account workspace',
    description:
      'Your CVs, drafts, conversations, and job match analyses stay isolated inside your verified Seeker account.',
  },
  {
    title: 'Full review before applying edits',
    description:
      'Transcribed voice notes appear in the input box for you to edit first, and AI writing suggestions never apply without your approval.',
  },
  {
    title: 'Explicit microphone control',
    description:
      'Your microphone only listens when you start it, shows clear active feedback, and stops immediately when you press Stop or Cancel.',
  },
  {
    title: 'True to your real background',
    description:
      'Seeker organises and clarifies the experience you share rather than inventing job titles, dates, degrees, or metrics.',
  },
  {
    title: 'Manage or delete anytime',
    description:
      'Rename, duplicate, export as PDF, or permanently delete any CV or your entire account whenever you choose.',
  },
];

export function LandingPage({
  onSignIn,
  onGetStarted,
  onSelectTemplate,
  onOpenPrivacyPolicy,
  onOpenTerms,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inspectedTemplate, setInspectedTemplate] = useState<TemplateDefinition | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contact' | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navLinks = [
    { label: 'Home', id: 'home' },
    { label: 'Features', id: 'features' },
    { label: 'How It Works', id: 'how-it-works' },
    { label: 'Templates', id: 'templates' },
  ];

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#172536] flex flex-col overflow-x-hidden">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E3E8EF] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="flex items-center text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] cursor-pointer"
          >
            <SeekerLogo />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Landing navigation">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-sm font-medium text-[#4B5869] hover:text-[#142B4A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {item.label}
              </button>
            ))}

            <div className="h-4 w-px bg-[#E3E8EF]" aria-hidden="true" />

            <button
              type="button"
              onClick={onSignIn}
              className="text-sm font-medium text-[#172536] hover:text-[#142B4A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <Button variant="primary" size="sm" onClick={onGetStarted}>
              Get Started
            </Button>
          </nav>

          {/* Mobile Hamburger Trigger */}
          <div className="flex md:hidden items-center gap-2">
            <Button variant="primary" size="sm" onClick={onGetStarted}>
              Get Started
            </Button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E3E8EF] bg-white text-[#172536] hover:bg-[#F3F5F8] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3E8EF] bg-white px-4 py-4 space-y-2 shadow-sm">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#172536] hover:bg-[#F3F5F8] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-[#E3E8EF] flex flex-col gap-2">
              <Button
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignIn();
                }}
              >
                Sign In
              </Button>
              <Button
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onGetStarted();
                }}
              >
                Get Started
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section id="home" className="bg-white border-b border-[#E3E8EF]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Copy */}
              <div className="lg:col-span-6 space-y-6">
                <p className="text-sm font-medium text-[#34577D]">
                  Your experience. Your story. Professionally presented.
                </p>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight text-[#172536] leading-[1.15]">
                  A Better CV Starts With Your Story.
                </h1>

                <p className="text-base sm:text-[17px] text-[#4B5869] leading-relaxed max-w-xl">
                  Creating a professional CV shouldn&apos;t be complicated. Tell Seeker about your
                  experience, education and skills. Our AI helps organise your information into a
                  polished CV that you can customise, edit and download.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={onGetStarted}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Build My CV
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => scrollToSection('templates')}
                  >
                    Explore Templates
                  </Button>
                </div>

                <div className="pt-2 border-t border-[#E3E8EF] grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs text-[#6B7280]">
                  <div className="flex items-center gap-2">
                    <MessageSquareText
                      className="h-4 w-4 text-[#142B4A] shrink-0"
                      aria-hidden="true"
                    />
                    <span>Conversational AI &amp; voice</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <LayoutTemplate className="h-4 w-4 text-[#142B4A] shrink-0" aria-hidden="true" />
                    <span>8 distinct CV templates</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                    <Download className="h-4 w-4 text-[#142B4A] shrink-0" aria-hidden="true" />
                    <span>Clean, editable PDF export</span>
                  </div>
                </div>
              </div>

              {/* Hero Product Interface Visual: AI Chat -> Structured CV Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#E3E8EF] bg-[#F3F5F8] p-3 sm:p-4 shadow-xs">
                  <div className="flex items-center justify-between px-2 pb-3 text-xs text-[#6B7280]">
                    <span className="font-medium text-[#142B4A]">Seeker Workspace Preview</span>
                    <span className="font-mono">Conversation → Live CV</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                    {/* Left: AI Conversation Representation */}
                    <div className="sm:col-span-6 rounded-xl border border-[#E3E8EF] bg-white p-3.5 flex flex-col justify-between gap-3">
                      <div className="space-y-2.5 text-xs leading-relaxed">
                        <div className="rounded-lg bg-[#F8FAFC] border border-[#E3E8EF] p-2.5 text-[#4B5869]">
                          <p className="font-semibold text-[#142B4A] mb-1">Seeker Assistant</p>
                          <p>
                            Tell me about your recent role, education, and core skills in your own
                            words.
                          </p>
                        </div>

                        <div className="rounded-lg bg-[#142B4A] text-white p-2.5 ml-3">
                          <p>
                            I graduated in Accounting &amp; Finance from Manchester and interned at
                            Northbridge Advisory preparing cash-flow summaries in Excel.
                          </p>
                        </div>

                        <div className="rounded-lg bg-[#EEF6F2] border border-[#C1DFD0] p-2.5 text-[#1B4D36]">
                          <div className="flex items-center gap-1.5 font-semibold mb-1">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Organised into CV sections</span>
                          </div>
                          <p className="text-[11px] text-[#273445]">
                            Added Summary, Work Experience, Education, and Skills — ready to review
                            or refine.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                        <span className="truncate">Type or tap microphone to speak...</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="h-6 w-6 rounded-md border border-[#E3E8EF] bg-white flex items-center justify-center text-[#142B4A]">
                            <Mic className="h-3 w-3" aria-hidden="true" />
                          </span>
                          <span className="h-6 w-6 rounded-md bg-[#142B4A] text-white flex items-center justify-center">
                            <Send className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Real Rendered CV Preview */}
                    <div className="sm:col-span-6 rounded-xl border border-[#E3E8EF] bg-[#EEF2F7] p-2.5 flex flex-col justify-between gap-2">
                      <ScaledResumeThumbnail
                        templateId={SEEKER_TEMPLATES[1].id}
                        data={HERO_PREVIEW_DATA}
                        design={createDefaultDesignSettings(SEEKER_TEMPLATES[1].defaultAccent)}
                        aspectClass="aspect-[3/4]"
                      />
                      <div className="flex items-center justify-between text-[11px] text-[#4B5869] px-0.5">
                        <span className="font-medium text-[#172536]">Modern Corporate</span>
                        <span>Ready for editing &amp; PDF</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW SEEKER WORKS */}
        <section id="how-it-works" className="py-16 sm:py-20 bg-[#F3F5F8]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-[#34577D]">How It Works</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
                Your CV, Made Simpler.
              </h2>
              <p className="text-base text-[#4B5869] leading-relaxed">
                From sharing your experience to downloading your finished CV, Seeker helps you
                through every step.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[#E3E8EF] bg-white p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <h3 className="text-base font-semibold text-[#172536]">{item.step}</h3>
                    <p className="text-sm text-[#4B5869] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section id="features" className="py-16 sm:py-20 bg-white border-y border-[#E3E8EF]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-[#34577D]">Features</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
                Everything You Need to Build a Better CV.
              </h2>
              <p className="text-base text-[#4B5869] leading-relaxed">
                Tools that help you organise your experience and present your professional story.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURE_ITEMS.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] p-5 space-y-3"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white border border-[#E3E8EF] text-[#142B4A]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-[#172536]">{feature.title}</h3>
                    <p className="text-sm text-[#4B5869] leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* TEMPLATE SHOWCASE */}
        <section id="templates" className="py-16 sm:py-20 bg-[#F3F5F8]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-3">
                <p className="text-sm font-medium text-[#34577D]">Templates</p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
                  A Professional Look for Every Career.
                </h2>
                <p className="text-base text-[#4B5869] leading-relaxed">
                  Choose from eight designs created for different industries, career stages and
                  professional needs.
                </p>
              </div>
              <Button
                variant="outline"
                size="md"
                onClick={onGetStarted}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Explore All Templates
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {SEEKER_TEMPLATES.map((template) => (
                <div
                  key={template.id}
                  className="rounded-xl border border-[#E3E8EF] bg-white overflow-hidden flex flex-col"
                >
                  <div className="relative bg-[#EEF2F7] border-b border-[#E3E8EF] p-3">
                    <ScaledResumeThumbnail
                      templateId={template.id}
                      data={SAMPLE_LAYOUT_DATA}
                      design={createDefaultDesignSettings(template.defaultAccent)}
                      showPhotoPlaceholder
                    />
                    <button
                      type="button"
                      onClick={() => setInspectedTemplate(template)}
                      className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium text-[#172536] shadow-xs hover:bg-white cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#34577D]" />
                      <span>Preview</span>
                    </button>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#6B7280]">
                        {template.supportsPhoto ? 'Photo optional' : 'Text-only layout'}
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-[#172536]">
                        {template.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#4B5869] leading-relaxed line-clamp-2">
                        {template.intendedUse}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => onSelectTemplate(template.id)}
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      Use Template
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* VOICE INPUT PROMOTION SECTION */}
        <section className="py-16 sm:py-20 bg-white border-y border-[#E3E8EF]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <p className="text-sm font-medium text-[#34577D]">Voice &amp; Text Input</p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
                  Your Words. Your Voice. Your CV.
                </h2>
                <p className="text-base text-[#4B5869] leading-relaxed">
                  Don&apos;t want to type everything? Simply speak to Seeker. Share your experience
                  naturally and let the AI assistant help turn your information into a professional
                  CV.
                </p>
                <ul className="space-y-2.5 text-sm text-[#4B5869]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Review and edit recognised speech directly inside the chat input before
                      sending.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      Switch seamlessly anytime between speaking, typing, or uploading an existing
                      PDF or DOCX CV.
                    </span>
                  </li>
                </ul>
                <div className="pt-1">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={onGetStarted}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Start Building with AI
                  </Button>
                </div>
              </div>

              {/* Clean Voice Interaction Preview */}
              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#E3E8EF] bg-[#F3F5F8] p-5 sm:p-6 space-y-4">
                  <div className="rounded-xl border border-[#CBD8E6] bg-white p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-white">
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#142B4A]">
                          Voice capture active · Stop anytime
                        </p>
                        <p className="text-xs text-[#6B7280] truncate">
                          Only listens when you tap the microphone
                        </p>
                      </div>
                    </div>
                    <div className="flex items-end gap-1 h-5 shrink-0" aria-hidden="true">
                      <span className="w-1 h-2 rounded-full bg-[#34577D]" />
                      <span className="w-1 h-4 rounded-full bg-[#142B4A]" />
                      <span className="w-1 h-5 rounded-full bg-[#142B4A]" />
                      <span className="w-1 h-3 rounded-full bg-[#34577D]" />
                      <span className="w-1 h-2 rounded-full bg-[#7BA0C7]" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E3E8EF] bg-white p-4 space-y-3">
                    <p className="text-xs font-medium text-[#6B7280]">
                      Recognised speech — review or edit before sending
                    </p>
                    <div className="rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] p-3 text-sm text-[#172536] leading-relaxed">
                      &ldquo;I worked for two years as a customer operations coordinator handling
                      onboarding, weekly team schedules, and client support escalation.&rdquo;
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[#6B7280]">
                        Type to refine, or tap Send when ready
                      </span>
                      <div className="inline-flex items-center gap-2 rounded-lg bg-[#142B4A] px-3 py-1.5 text-xs font-medium text-white">
                        <span>Send</span>
                        <Send className="h-3 w-3" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PRIVACY AND CONTROL SECTION */}
        <section className="py-16 sm:py-20 bg-[#F3F5F8]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#34577D]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Privacy &amp; Control</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
                Your Information. Your Control.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {PRIVACY_COMMITMENTS.map((item, idx) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#E3E8EF] bg-white p-5 space-y-2"
                >
                  <div className="flex items-center gap-2 text-[#142B4A]">
                    {idx === 0 ? (
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : idx === 1 ? (
                      <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="text-sm font-semibold text-[#172536]">{item.title}</h3>
                  </div>
                  <p className="text-sm text-[#4B5869] leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FINAL CALL TO ACTION */}
        <section className="py-16 sm:py-20 bg-[#142B4A] text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight">
              Ready to Create Your Next CV?
            </h2>
            <p className="text-base text-white/80 max-w-xl mx-auto leading-relaxed">
              Start a conversation with Seeker, choose a template that suits your industry, and
              export a polished PDF you control from start to finish.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white text-[#142B4A] hover:bg-[#F3F5F8] px-6 min-h-[46px] text-base font-semibold transition-colors cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('how-it-works')}
                className="inline-flex items-center justify-center rounded-lg border border-white/30 text-white hover:bg-white/10 px-6 min-h-[46px] text-base font-medium transition-colors cursor-pointer"
              >
                Explore How It Works
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-[#E3E8EF] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#E3E8EF]">
            <div className="md:col-span-5 space-y-3">
              <SeekerLogo />
              <p className="text-sm text-[#4B5869] max-w-sm leading-relaxed">
                AI-powered CV and resume builder that turns natural conversation and voice input
                into structured, editable, professionally designed PDF documents.
              </p>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#6B7280]">Product</p>
                <ul className="space-y-2 text-[#4B5869]">
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('home')}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Home
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('features')}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Features
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('how-it-works')}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      How It Works
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => scrollToSection('templates')}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Templates
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#6B7280]">Account</p>
                <ul className="space-y-2 text-[#4B5869]">
                  <li>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Sign In
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Get Started
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#6B7280]">Legal &amp; Support</p>
                <ul className="space-y-2 text-[#4B5869]">
                  <li>
                    <button
                      type="button"
                      onClick={() => (onOpenPrivacyPolicy ? onOpenPrivacyPolicy() : setLegalModal('privacy'))}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => (onOpenTerms ? onOpenTerms() : setLegalModal('terms'))}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Terms of Service
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setLegalModal('contact')}
                      className="hover:text-[#142B4A] cursor-pointer"
                    >
                      Contact
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
            <p>© {new Date().getFullYear()} Seeker. All rights reserved.</p>
            <p>Your experience. Your story. Professionally presented.</p>
          </div>
        </div>
      </footer>

      {/* Inspect Template Modal */}
      <Modal
        isOpen={Boolean(inspectedTemplate)}
        onClose={() => setInspectedTemplate(null)}
        title={inspectedTemplate?.name ?? ''}
        description={inspectedTemplate?.intendedUse}
        maxWidth="2xl"
        footer={
          inspectedTemplate && (
            <>
              <Button variant="outline" onClick={() => setInspectedTemplate(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const id = inspectedTemplate.id;
                  setInspectedTemplate(null);
                  onSelectTemplate(id);
                }}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Use This Template
              </Button>
            </>
          )
        }
      >
        {inspectedTemplate && (
          <div className="space-y-3">
            <div className="rounded-lg border border-[#E3E8EF] bg-[#F3F5F8] p-3">
              <ScaledResumeModalPreview
                templateId={inspectedTemplate.id}
                data={SAMPLE_LAYOUT_DATA}
                design={createDefaultDesignSettings(inspectedTemplate.defaultAccent)}
                showPhotoPlaceholder
              />
            </div>
            <p className="text-xs text-[#4B5869]">
              <span className="font-semibold text-[#172536]">Layout guidance: </span>
              {inspectedTemplate.description} {inspectedTemplate.photoGuidance}
            </p>
          </div>
        )}
      </Modal>

      {/* Privacy / Terms / Contact Modal */}
      <Modal
        isOpen={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={
          legalModal === 'privacy'
            ? 'Seeker Privacy Policy'
            : legalModal === 'terms'
              ? 'Seeker Terms of Service'
              : 'Contact Seeker'
        }
        footer={
          <Button variant="primary" size="sm" onClick={() => setLegalModal(null)}>
            Close
          </Button>
        }
      >
        {legalModal === 'privacy' && (
          <div className="space-y-3 text-sm text-[#4B5869] leading-relaxed">
            <p>
              Your Seeker CVs, conversations, job match analyses, and preferences are stored under
              your verified account and are never shared with or visible to other users.
            </p>
            <p>
              Voice input only listens when explicitly activated by you. Where browser speech
              recognition is unavailable and server-side transcription is used, audio is processed
              solely to return text to your chat input and is not stored permanently.
            </p>
            <p>
              You may export your CVs as PDFs or permanently delete individual documents or your
              entire account anytime from Privacy &amp; Security settings.
            </p>
          </div>
        )}
        {legalModal === 'terms' && (
          <div className="space-y-3 text-sm text-[#4B5869] leading-relaxed">
            <p>
              Seeker provides conversational AI assistance, template formatting, job matching
              insights, and PDF export tools to help you prepare your own career materials.
            </p>
            <p>
              You retain full ownership and responsibility for the accuracy of your CV content.
              Always review AI-organised sections and transcriptions before submitting job
              applications.
            </p>
          </div>
        )}
        {legalModal === 'contact' && (
          <div className="space-y-3 text-sm text-[#4B5869] leading-relaxed">
            <p>
              Need help setting up your account, exporting a CV, or managing your saved data?
            </p>
            <div className="rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] p-3.5 text-sm text-[#172536] space-y-1.5">
              <p className="font-medium">Support &amp; Account Assistance</p>
              <p className="text-xs text-[#4B5869]">
                Email{' '}
                <a
                  href="mailto:support@seekercv.app"
                  className="font-medium text-[#142B4A] hover:underline"
                >
                  support@seekercv.app
                </a>{' '}
                for account, privacy, or export assistance, or sign in to access the Help Centre
                and Privacy &amp; Security controls directly inside Seeker.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Check className="h-4 w-4 text-[#287653]" aria-hidden="true" />
              <span className="text-xs text-[#287653] font-medium">
                In-app Privacy &amp; Help controls included with every account
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
