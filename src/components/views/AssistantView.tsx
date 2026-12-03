import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Copy,
  FileText,
  History,
  MessageSquarePlus,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import {
  AIConversation,
  AIModelId,
  AIProviderStatus,
  AppRoute,
  ResumeRecord,
} from '../../types/seeker';
import { AI_MODEL_OPTIONS } from '../../lib/aiClient';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { ModelSelector, ModelSetupNotice } from '../builder/ModelSelector';
import { UserMessageBubble } from '../builder/MessageActionsMenu';
import { StreamingAssistantBubble } from '../builder/StreamingAssistantBubble';
import { VoiceStatusPanel } from '../builder/VoiceStatusPanel';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface AssistantViewProps {
  resumes: ResumeRecord[];
  conversationsList: Array<{
    id: string;
    title: string;
    status: 'in_progress' | 'completed';
    messageCount: number;
    updatedAt: string;
  }>;
  activeConversation: AIConversation;
  isProcessing: boolean;
  streamingReply?: string | null;
  aiError: string | null;
  fallbackNotice?: string | null;
  onDismissFallbackNotice?: () => void;
  selectedModel: AIModelId;
  onChangeModel: (model: AIModelId) => void;
  providerStatus: AIProviderStatus;
  onSelectConversation: (conversationId: string) => void;
  onStartNewConversation: () => void;
  onSendMessage: (content: string, attachedResume: ResumeRecord | null) => Promise<void>;
  onRetryLastMessage: (attachedResume: ResumeRecord | null) => Promise<void>;
  onResendMessage: (
    messageId: string,
    attachedResume: ResumeRecord | null
  ) => Promise<void>;
  onEditAndResendMessage: (
    messageId: string,
    nextContent: string,
    attachedResume: ResumeRecord | null
  ) => Promise<void>;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

const FOCUS_TOPICS = [
  {
    title: 'Cover letter drafting',
    description: 'Draft a tailored cover letter grounded strictly in your verified CV details.',
    starter:
      'Help me draft a concise, professional cover letter for a role I am applying to. Let me know what role details you need.',
  },
  {
    title: 'Interview preparation',
    description: 'Practice realistic interview questions and structure clear answers from your experience.',
    starter:
      'Help me prepare for an upcoming interview with relevant questions and guidance on framing my real experience.',
  },
  {
    title: 'Career transition guidance',
    description: 'Identify transferable skills and frame academic, project, or prior experience effectively.',
    starter:
      'I am transitioning into a new area and would like advice on highlighting my transferable skills.',
  },
  {
    title: 'Professional communication',
    description: 'Write clear application follow-ups, thank-you notes, and recruiter replies.',
    starter:
      'Help me write a polite, concise follow-up email after submitting a job application.',
  },
];

export function AssistantView({
  resumes,
  conversationsList,
  activeConversation,
  isProcessing,
  streamingReply = null,
  aiError,
  fallbackNotice = null,
  onDismissFallbackNotice,
  selectedModel,
  onChangeModel,
  providerStatus,
  onSelectConversation,
  onStartNewConversation,
  onSendMessage,
  onRetryLastMessage,
  onResendMessage,
  onEditAndResendMessage,
  onDeleteConversation,
  onNavigate,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const voice = useVoiceInput((transcript) => {
    setInput((prev) => {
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

  const attachedResume = resumes.find((r) => r.id === selectedResumeId) ?? null;

  useEffect(() => {
    if (selectedResumeId && !attachedResume) {
      setSelectedResumeId('');
    }
  }, [selectedResumeId, attachedResume]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation.messages.length, isProcessing, streamingReply]);

  const submitAssistantMessage = async () => {
    if (isProcessing || isVoiceBusy) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    voice.resetFeedback();
    setInput('');
    await onSendMessage(trimmed, attachedResume);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitAssistantMessage();
  };

  const handleTextareaKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void submitAssistantMessage();
    }
  };

  const handleMicToggle = () => {
    if (isProcessing) return;
    if (voice.state === 'listening') {
      voice.stopListening();
    } else if (voice.state === 'permission' || voice.state === 'transcribing') {
      voice.cancelListening();
    } else {
      voice.startListening();
    }
  };

  const handleSelectTopic = (starter: string) => {
    setInput(starter);
    textareaRef.current?.focus();
  };

  const handleCopyReply = async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Career Assistant"
        description="Get dedicated guidance on cover letters, interview preparation, career transitions, and professional communication."
        actions={
          <>
            {conversationsList.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<History className="h-4 w-4" />}
                onClick={() => setHistoryOpen((prev) => !prev)}
              >
                Sessions ({conversationsList.length})
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MessageSquarePlus className="h-4 w-4" />}
              onClick={onStartNewConversation}
              disabled={isProcessing}
            >
              New Session
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MessageSquareText className="h-4 w-4" />}
              onClick={() => onNavigate('builder')}
            >
              Open CV Builder
            </Button>
          </>
        }
      />

      {historyOpen && conversationsList.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#172536]">Saved Career Sessions</h2>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="text-xs text-[#6B7280] hover:text-[#172536] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="divide-y divide-[#E3E8EF]">
            {conversationsList.map((conv) => {
              const isCurrent = conv.id === activeConversation.id;
              return (
                <div
                  key={conv.id}
                  className="py-2.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#172536] truncate">{conv.title}</p>
                    <p className="text-xs text-[#6B7280] font-mono tabular-nums">
                      {conv.messageCount} message{conv.messageCount === 1 ? '' : 's'} ·{' '}
                      {new Date(conv.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant={isCurrent ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        setHistoryOpen(false);
                      }}
                    >
                      {isCurrent ? 'Active' : 'Open'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void onDeleteConversation(conv.id)}
                      aria-label={`Delete ${conv.title}`}
                      className="p-1.5 rounded-md text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {aiError && (
        <StatusBanner
          tone="error"
          title="Career Assistant could not reply"
          description={aiError}
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => void onRetryLastMessage(attachedResume)}
              disabled={isProcessing}
            >
              Retry
            </Button>
          }
        />
      )}

      {fallbackNotice && (
        <StatusBanner
          tone="info"
          title="Switched automatically to Gemini Flash-Lite"
          description={fallbackNotice}
          onDismiss={onDismissFallbackNotice}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Conversation Panel */}
        <Card padding="none" className="lg:col-span-8 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E3E8EF] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="h-4 w-4 text-[#142B4A] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#172536] truncate">
                {activeConversation.messages.length > 0
                  ? activeConversation.title
                  : 'New Career Advice Session'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ModelSelector
                id="assistant-ai-model"
                selectedModel={selectedModel}
                onChangeModel={onChangeModel}
                providerStatus={providerStatus}
                disabled={isProcessing}
              />

              {resumes.length > 0 && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="assistant-cv-context"
                    className="text-xs text-[#6B7280] whitespace-nowrap"
                  >
                    Reference CV:
                  </label>
                  <select
                    id="assistant-cv-context"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="rounded-lg border border-[#E3E8EF] bg-white px-2.5 py-1.5 text-xs text-[#172536] max-w-[160px] focus:border-[#142B4A] focus:outline-none"
                  >
                    <option value="">None attached</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeConversation.id !== 'pending' && activeConversation.messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onDeleteConversation(activeConversation.id)}
                  disabled={isProcessing}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-4 h-[46dvh] min-h-[240px] sm:min-h-[320px] max-h-[540px] overflow-y-auto bg-white">
            <div className="flex justify-start">
              <div className="max-w-2xl rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] px-4 py-3.5 text-sm text-[#172536] leading-relaxed">
                <p className="text-xs font-semibold text-[#142B4A] mb-1">
                  Seeker Career Assistant
                </p>
                <p>
                  Ask me about writing a tailored cover letter, preparing for interviews,
                  navigating a career switch, or polishing application outreach. Optionally attach
                  one of your saved CVs above so every draft stays grounded in your real
                  background.
                </p>
              </div>
            </div>

            {activeConversation.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'user' ? (
                  <UserMessageBubble
                    message={msg}
                    isProcessing={isProcessing}
                    onResend={(messageId) => onResendMessage(messageId, attachedResume)}
                    onEditAndResend={(messageId, nextContent) =>
                      onEditAndResendMessage(messageId, nextContent, attachedResume)
                    }
                  />
                ) : (
                  <div className="max-w-2xl rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] px-4 py-3.5 text-sm leading-relaxed text-[#172536]">
                    <div className="flex items-center justify-between gap-4 mb-1.5 text-xs opacity-75">
                      <span className="font-medium">Career Assistant</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyReply(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[#34577D] hover:text-[#142B4A] font-medium cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                )}
              </div>
            ))}

            {(isProcessing || streamingReply !== null) && (
              <StreamingAssistantBubble
                speakerLabel="Career Assistant"
                modelLabel={
                  AI_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.shortLabel
                }
                content={streamingReply ?? ''}
                phase={streamingReply ? 'streaming' : 'thinking'}
                contextMode="assistant"
              />
            )}

            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-[#E3E8EF] bg-[#F8FAFC] p-4 sm:p-5 space-y-3"
          >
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
              <label htmlFor="career-assistant-input" className="sr-only">
                Ask the AI Career Assistant
              </label>
              <textarea
                ref={textareaRef}
                id="career-assistant-input"
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                disabled={isProcessing}
                placeholder="Type or tap Voice to ask about cover letters, interview practice, skills development, or recruiter messages..."
                className="w-full rounded-t-xl bg-transparent px-4 pt-3 pb-2 text-sm text-[#172536] placeholder:text-[#9CA3AF] focus:outline-none resize-y disabled:opacity-60"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleMicToggle}
                    disabled={isProcessing}
                    aria-label={
                      voice.state === 'listening'
                        ? 'Stop voice recording'
                        : voice.engineMode === 'unsupported'
                          ? 'Voice input unavailable in this browser'
                          : 'Speak using microphone'
                    }
                    aria-pressed={voice.state === 'listening'}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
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
                        <span>Voice</span>
                      </>
                    )}
                  </button>

                  <span className="text-xs text-[#6B7280] truncate max-w-[220px] sm:max-w-none">
                    {attachedResume
                      ? `Grounded in "${attachedResume.title}"`
                      : 'No CV attached'}
                  </span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isProcessing}
                  disabled={!input.trim() || isProcessing || isVoiceBusy}
                  rightIcon={<Send className="h-3.5 w-3.5" />}
                  className="min-h-[38px] px-4"
                >
                  Send
                </Button>
              </div>
            </div>
          </form>
        </Card>

        {/* Starter Topics & Reference Context */}
        <div className="lg:col-span-4 space-y-4">
          {attachedResume && (
            <Card padding="md" className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#34577D]">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Attached CV Context</span>
              </div>
              <p className="text-sm font-semibold text-[#172536] truncate">
                {attachedResume.title}
              </p>
              <p className="text-xs text-[#6B7280] font-mono tabular-nums">
                {attachedResume.data.experience.length} role
                {attachedResume.data.experience.length === 1 ? '' : 's'} ·{' '}
                {attachedResume.data.education.length} education ·{' '}
                {attachedResume.data.skills.reduce((acc, g) => acc + g.items.length, 0)} skills
              </p>
            </Card>
          )}

          <Card padding="md" className="space-y-3">
            <h2 className="text-sm font-semibold text-[#172536]">Career Guidance Topics</h2>
            <div className="divide-y divide-[#E3E8EF]">
              {FOCUS_TOPICS.map((topic) => (
                <div key={topic.title} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                  <h3 className="text-sm font-medium text-[#172536]">{topic.title}</h3>
                  <p className="text-xs text-[#6B7280] leading-relaxed">{topic.description}</p>
                  <button
                    type="button"
                    onClick={() => handleSelectTopic(topic.starter)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
                  >
                    <span>Use starter</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
