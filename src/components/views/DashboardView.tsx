import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Compass,
  Download,
  FilePlus2,
  FileText,
  LayoutTemplate,
  MessageSquareText,
  Mic,
  MicOff,
  Square,
} from 'lucide-react';
import {
  AIConversation,
  AIModelId,
  AIProviderStatus,
  AppRoute,
  ResumeRecord,
} from '../../types/seeker';
import { SEEKER_TEMPLATES } from '../../data/templates';
import { generateResumePdf } from '../../lib/pdfGenerator';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { ModelSelector, ModelSetupNotice } from '../builder/ModelSelector';
import { VoiceStatusPanel } from '../builder/VoiceStatusPanel';
import { ScaledResumeThumbnail } from '../templates/ScaledResumeThumbnail';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { StatusBanner } from '../ui/StatusBanner';

interface DashboardViewProps {
  userName: string;
  resumes: ResumeRecord[];
  conversations: AIConversation[];
  selectedModel: AIModelId;
  onChangeModel: (model: AIModelId) => void;
  providerStatus: AIProviderStatus;
  onNavigate: (route: AppRoute) => void;
  onOpenResume: (resumeId: string) => void;
  onStartBuilderWithPrompt: (initialPrompt: string) => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Recent graduate',
    text: "I recently graduated and have academic projects, coursework, and an internship I'd like to turn into a CV.",
  },
  {
    label: 'Experienced professional',
    text: 'I have several years of work experience and want to structure my roles, responsibilities, and skills clearly.',
  },
  {
    label: 'Career changer',
    text: "I'm transitioning into a new field and need help highlighting my transferable skills and relevant projects.",
  },
];

export function DashboardView({
  userName,
  resumes,
  conversations,
  selectedModel,
  onChangeModel,
  providerStatus,
  onNavigate,
  onOpenResume,
  onStartBuilderWithPrompt,
}: DashboardViewProps) {
  const [draftInput, setDraftInput] = useState('');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const voice = useVoiceInput((transcript) => {
    setDraftInput((prev) => {
      const cleanPrev = prev.trim();
      return cleanPrev ? `${cleanPrev} ${transcript}` : transcript;
    });
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  });

  const isVoiceBusy =
    voice.state === 'permission' ||
    voice.state === 'listening' ||
    voice.state === 'transcribing';

  const handleSubmitPrompt = () => {
    if (isVoiceBusy) return;
    voice.resetFeedback();
    onStartBuilderWithPrompt(draftInput.trim());
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    handleSubmitPrompt();
  };

  const handleTextareaKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      handleSubmitPrompt();
    }
  };

  const handleMicToggle = () => {
    if (voice.state === 'listening') {
      voice.stopListening();
    } else if (voice.state === 'permission' || voice.state === 'transcribing') {
      voice.cancelListening();
    } else {
      voice.startListening();
    }
  };

  const handleDownloadPdf = async (resume: ResumeRecord) => {
    setExportingId(resume.id);
    setExportError(null);
    try {
      await generateResumePdf({
        title: resume.title,
        templateId: resume.templateId,
        data: resume.data,
        design: resume.design,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate PDF for that resume.'
      );
    } finally {
      setExportingId(null);
    }
  };

  const unfinishedConversation = conversations.find((c) => c.status === 'in_progress');
  const firstName = userName.trim().split(/\s+/)[0];

  return (
    <div className="space-y-8">
      {/* Welcome Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#34577D]">
            Your Career. Your Next Opportunity.
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#172536]">
            {firstName ? `Welcome back, ${firstName}` : 'Welcome to Seeker'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="md"
            leftIcon={<FilePlus2 className="h-4 w-4" />}
            onClick={() => {
              voice.cancelListening();
              onStartBuilderWithPrompt('');
            }}
          >
            Start a New CV
          </Button>
          <Button
            variant="outline"
            size="md"
            leftIcon={<LayoutTemplate className="h-4 w-4" />}
            onClick={() => {
              voice.cancelListening();
              onNavigate('templates');
            }}
          >
            Browse Templates
          </Button>
        </div>
      </div>

      {/* Prominent AI Resume Builder Entry Area (Primary Focal Anchor) */}
      <Card padding="lg" className="border-[#CBD5E1]">
        <div className="flex flex-col gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#142B4A] text-white">
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                  <span className="font-medium text-[#34577D]">AI Resume Builder</span>
                  <span aria-hidden="true">·</span>
                  <span>Text or voice input</span>
                </div>
                <ModelSelector
                  id="dashboard-ai-model"
                  selectedModel={selectedModel}
                  onChangeModel={onChangeModel}
                  providerStatus={providerStatus}
                />
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-semibold text-[#172536]">
                Build Your CV with AI
              </h2>
              <p className="mt-2 max-w-3xl text-[15px] text-[#4B5869] leading-relaxed">
                &ldquo;Let&apos;s build your professional CV. Tell me about yourself by typing or
                tapping the microphone—share your education, experience, skills and achievements,
                and I&apos;ll help organise everything into a professional CV.&rdquo;
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <ModelSetupNotice
              selectedModel={selectedModel}
              providerStatus={providerStatus}
            />

            <VoiceStatusPanel
              state={voice.state}
              engineMode={voice.engineMode}
              interimText={voice.interimText}
              errorMessage={voice.errorMessage}
              frameBlocked={voice.frameBlocked}
              elapsedSeconds={voice.elapsedSeconds}
              audioLevel={voice.audioLevel}
              onStop={voice.stopListening}
              onCancel={voice.cancelListening}
              onRetry={voice.startListening}
              onDismiss={voice.resetFeedback}
            />

            <div
              className={`rounded-xl border bg-white transition-all ${
                voice.state === 'listening'
                  ? 'border-[#142B4A] ring-2 ring-[#142B4A]/15'
                  : 'border-[#E3E8EF] focus-within:border-[#142B4A] focus-within:ring-2 focus-within:ring-[#142B4A]/15'
              }`}
            >
              <label htmlFor="dashboard-ai-prompt" className="sr-only">
                Tell Seeker about your background, education, experience, or skills
              </label>
              <textarea
                ref={textareaRef}
                id="dashboard-ai-prompt"
                rows={3}
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Type or tap Speak to dictate: My name is Ada. I studied Accounting at the University of Lagos, completed an internship at a financial consulting firm, and work with Excel and financial reporting..."
                className="w-full rounded-t-xl bg-transparent px-4 pt-3 pb-2 text-sm text-[#172536] placeholder:text-[#9CA3AF] focus:outline-none resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] bg-[#F8FAFC]/60 rounded-b-xl px-3 py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMicToggle}
                    aria-label={
                      voice.state === 'listening'
                        ? 'Stop voice recording'
                        : voice.engineMode === 'unsupported'
                          ? 'Voice input unavailable in this browser'
                          : 'Speak using microphone'
                    }
                    aria-pressed={voice.state === 'listening'}
                    title={
                      voice.state === 'listening'
                        ? 'Stop recording and insert transcription'
                        : voice.engineMode === 'unsupported'
                          ? 'Voice input unavailable in this browser'
                          : 'Speak to fill the prompt box (review before starting)'
                    }
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      voice.state === 'listening'
                        ? 'border-[#142B4A] bg-[#142B4A] text-white'
                        : voice.engineMode === 'unsupported'
                          ? 'border-[#E3E8EF] bg-[#F8FAFC] text-[#6B7280] hover:bg-[#F3F5F8]'
                          : 'border-[#E3E8EF] bg-white text-[#172536] hover:bg-[#F3F5F8]'
                    }`}
                  >
                    {voice.state === 'listening' ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Stop Mic</span>
                      </>
                    ) : voice.engineMode === 'unsupported' ? (
                      <>
                        <MicOff className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        <span>Voice N/A</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4 text-[#142B4A]" aria-hidden="true" />
                        <span>Speak</span>
                      </>
                    )}
                  </button>

                  <span className="hidden md:inline text-xs text-[#6B7280]">
                    {voice.state === 'listening'
                      ? 'Listening — tap Stop Mic when finished'
                      : 'Voice speech is inserted here for review before starting'}
                  </span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isVoiceBusy}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Start Building
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6B7280] mr-1">Quick starters:</span>
              {STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => {
                    setDraftInput(starter.text);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#34577D] hover:bg-[#EEF2F7] hover:border-[#CBD5E1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {starter.label}
                </button>
              ))}
            </div>
          </form>
        </div>
      </Card>

      {/* Unfinished Drafts & Recent Resumes */}
      <section aria-labelledby="recent-resumes-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="recent-resumes-heading" className="text-lg font-semibold text-[#172536]">
            Recent Resumes &amp; Drafts
          </h2>
          {resumes.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('resumes')}
              className="text-sm font-medium text-[#34577D] hover:text-[#142B4A] hover:underline cursor-pointer whitespace-nowrap"
            >
              View all resumes
            </button>
          )}
        </div>

        {exportError && (
          <StatusBanner
            tone="error"
            title="PDF download failed"
            description={exportError}
            onDismiss={() => setExportError(null)}
          />
        )}

        {unfinishedConversation && (
          <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                <span className="font-medium text-[#287653]">Draft in progress</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {unfinishedConversation.messages.length} message
                  {unfinishedConversation.messages.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-[#172536] truncate">
                {unfinishedConversation.title}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('builder')}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Continue Conversation
            </Button>
          </Card>
        )}

        {resumes.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No saved resumes yet"
            description="Your completed CVs and drafts will appear here once you begin building with Seeker. Start a conversation with the AI builder or explore our eight templates."
            primaryAction={{
              label: 'Build My Resume with AI',
              onClick: () => onStartBuilderWithPrompt(''),
              icon: <MessageSquareText className="h-4 w-4" />,
            }}
            secondaryAction={{
              label: 'Explore Templates',
              onClick: () => onNavigate('templates'),
              icon: <LayoutTemplate className="h-4 w-4" />,
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {resumes.slice(0, 6).map((resume) => {
              const tplDef = SEEKER_TEMPLATES.find((t) => t.id === resume.templateId);
              const templateName = tplDef?.name ?? resume.templateId;
              return (
                <Card
                  key={resume.id}
                  padding="none"
                  interactive
                  className="flex flex-col overflow-hidden"
                >
                  <div className="bg-[#F3F5F8] border-b border-[#E3E8EF] p-3">
                    <ScaledResumeThumbnail
                      templateId={resume.templateId}
                      data={resume.data}
                      design={resume.design}
                      accentFallback={tplDef?.defaultAccent}
                      aspectClass="aspect-[4/3]"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[#6B7280] truncate">
                        {templateName} ·{' '}
                        <span
                          className={
                            resume.status === 'ready' ? 'text-[#287653] font-medium' : 'text-[#34577D]'
                          }
                        >
                          {resume.status === 'ready' ? 'Reviewed' : 'Draft'}
                        </span>
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[#172536] truncate">
                        {resume.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#6B7280] font-mono tabular-nums">
                        Updated {new Date(resume.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[#E3E8EF]">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => onOpenResume(resume.id)}
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={exportingId === resume.id}
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() => void handleDownloadPdf(resume)}
                      >
                        PDF
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Secondary Workspace Areas */}
      <section aria-labelledby="tools-heading" className="space-y-4">
        <h2 id="tools-heading" className="text-lg font-semibold text-[#172536]">
          Career Tools
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card padding="md" interactive className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#142B4A] border border-[#E3E8EF]">
                <LayoutTemplate className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#172536]">
                Eight CV Templates
              </h3>
              <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                Distinct layouts for corporate, academic, technical, executive, creative, and
                graduate applications with optional photo support.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#142B4A] hover:text-[#34577D] cursor-pointer"
              >
                <span>Browse template gallery</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </Card>

          <Card padding="md" interactive className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#142B4A] border border-[#E3E8EF]">
                <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#172536]">Job Matching</h3>
              <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                Compare any saved CV against a target job description to spot aligned skills and
                gaps before applying.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('job-matching')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#142B4A] hover:text-[#34577D] cursor-pointer"
              >
                <span>Open Job Matching</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </Card>

          <Card padding="md" interactive className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F5F8] text-[#142B4A] border border-[#E3E8EF]">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#172536]">
                AI Career Assistant
              </h3>
              <p className="mt-1 text-sm text-[#6B7280] leading-relaxed">
                Get support with cover letters, interview preparation, career transitions, and
                professional communication.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#142B4A] hover:text-[#34577D] cursor-pointer"
              >
                <span>Open Career Assistant</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
