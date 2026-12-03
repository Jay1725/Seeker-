import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AIConversation,
  AIModelId,
  AIProviderStatus,
  AppRoute,
  ResumeData,
  TemplateId,
} from '../../types/seeker';
import { SEEKER_TEMPLATES } from '../../data/templates';
import { AI_MODEL_OPTIONS } from '../../lib/aiClient';
import { countCapturedSections } from '../../lib/resumeDefaults';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { ModelSelector, ModelSetupNotice } from '../builder/ModelSelector';
import { UserMessageBubble } from '../builder/MessageActionsMenu';
import { StreamingAssistantBubble } from '../builder/StreamingAssistantBubble';
import { VoiceStatusPanel } from '../builder/VoiceStatusPanel';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface BuilderViewProps {
  conversationsList: Array<{
    id: string;
    title: string;
    status: 'in_progress' | 'completed';
    messageCount: number;
    updatedAt: string;
  }>;
  activeConversation: AIConversation;
  draftResumeData: ResumeData;
  selectedTemplateId: TemplateId | null;
  isProcessingAi: boolean;
  streamingReply?: {
    content: string;
    phase: 'thinking' | 'streaming' | 'updating_cv';
  } | null;
  aiError: string | null;
  fallbackNotice?: string | null;
  onDismissFallbackNotice?: () => void;
  readyForReview: boolean;
  missingHighlights: string[];
  selectedModel: AIModelId;
  onChangeModel: (model: AIModelId) => void;
  providerStatus: AIProviderStatus;
  onSelectConversation: (conversationId: string) => void;
  onStartNewConversation: () => Promise<void>;
  onSendMessage: (content: string, file?: File | null) => Promise<void>;
  onRetryLastMessage: () => Promise<void>;
  onResendMessage: (messageId: string) => Promise<void>;
  onEditAndResendMessage: (messageId: string, nextContent: string) => Promise<void>;
  onClearConversation: () => Promise<void>;
  onOpenReview: () => void;
  onNavigate: (route: AppRoute) => void;
}

const WORKFLOW_STEPS = [
  { label: '1. Provide Information', active: true },
  { label: '2. Review & Confirm', active: false },
  { label: '3. Select Template', active: false },
  { label: '4. Edit & Download PDF', active: false },
];

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];

export function BuilderView({
  conversationsList,
  activeConversation,
  draftResumeData,
  selectedTemplateId,
  isProcessingAi,
  streamingReply = null,
  aiError,
  fallbackNotice = null,
  onDismissFallbackNotice,
  readyForReview,
  missingHighlights,
  selectedModel,
  onChangeModel,
  providerStatus,
  onSelectConversation,
  onStartNewConversation,
  onSendMessage,
  onRetryLastMessage,
  onResendMessage,
  onEditAndResendMessage,
  onClearConversation,
  onOpenReview,
  onNavigate,
}: BuilderViewProps) {
  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceInput((transcript) => {
    setInput((prev) => {
      const cleanPrev = prev.trim();
      return cleanPrev ? `${cleanPrev} ${transcript}` : transcript;
    });
    window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 40);
  });

  const selectedTemplate = selectedTemplateId
    ? SEEKER_TEMPLATES.find((t) => t.id === selectedTemplateId)
    : null;

  const progress = countCapturedSections(draftResumeData);
  const isVoiceBusy =
    voice.state === 'permission' ||
    voice.state === 'listening' ||
    voice.state === 'transcribing';

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation.messages.length, isProcessingAi, streamingReply?.content, streamingReply?.phase]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

    if (!validExt) {
      setUploadError('Unsupported file format. Please upload a PDF or DOCX file.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError('File exceeds the 5 MB limit. Please upload a smaller document.');
      event.target.value = '';
      return;
    }

    setAttachedFile(file);
  };

  const submitMessage = async () => {
    if (isProcessingAi || isVoiceBusy) return;
    const trimmed = input.trim();
    if (!trimmed && !attachedFile) return;

    const fileToSend = attachedFile;
    const textToSend = trimmed || `Uploaded existing CV: ${fileToSend?.name}`;

    voice.resetFeedback();
    setInput('');
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    await onSendMessage(textToSend, fileToSend);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitMessage();
  };

  const handleTextareaKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void submitMessage();
    }
  };

  const handleMicToggle = () => {
    if (isProcessingAi) return;
    if (voice.state === 'listening') {
      voice.stopListening();
    } else if (voice.state === 'permission' || voice.state === 'transcribing') {
      voice.cancelListening();
    } else {
      voice.startListening();
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="AI Resume Builder"
        description="Share your education, experience, internships, projects, and skills by typing, speaking with voice input, or uploading an existing PDF or DOCX CV."
        actions={
          <>
            {conversationsList.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<History className="h-4 w-4" />}
                onClick={() => setHistoryOpen((prev) => !prev)}
              >
                Conversations ({conversationsList.length})
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              leftIcon={<MessageSquarePlus className="h-4 w-4" />}
              onClick={() => {
                voice.cancelListening();
                void onStartNewConversation();
              }}
              disabled={isProcessingAi}
            >
              New CV Chat
            </Button>
            {progress.hasAnyContent && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<ClipboardCheck className="h-4 w-4" />}
                onClick={onOpenReview}
              >
                Review Info
              </Button>
            )}
          </>
        }
      />

      {/* Workflow Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {WORKFLOW_STEPS.map((step) => (
          <div
            key={step.label}
            className={`rounded-lg border px-3 py-2 text-xs font-medium truncate ${
              step.active
                ? 'border-[#142B4A] bg-[#142B4A] text-white'
                : 'border-[#E3E8EF] bg-white text-[#6B7280]'
            }`}
          >
            {step.label}
          </div>
        ))}
      </div>

      {/* Saved Conversations Switcher */}
      {historyOpen && conversationsList.length > 0 && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#172536]">Saved Conversations</h2>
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
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#172536] truncate">
                      {conv.title}
                    </p>
                    <p className="text-xs text-[#6B7280] font-mono tabular-nums">
                      {conv.messageCount} message{conv.messageCount === 1 ? '' : 's'} ·{' '}
                      {conv.status === 'completed' ? 'Reviewed' : 'In progress'}
                    </p>
                  </div>
                  <Button
                    variant={isCurrent ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => {
                      voice.cancelListening();
                      onSelectConversation(conv.id);
                      setHistoryOpen(false);
                    }}
                  >
                    {isCurrent ? 'Active' : 'Continue'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Compact Mobile & Tablet Progress Summary Bar */}
      <div className="lg:hidden rounded-xl border border-[#E3E8EF] bg-white px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#172536]">
            Captured Progress:{' '}
            <span className="font-mono tabular-nums text-[#34577D]">
              {progress.completedCount}/{progress.totalCore}
            </span>
          </p>
          <p className="text-xs text-[#6B7280] truncate">
            {progress.hasAnyContent
              ? progress.sectionsPresent.join(', ')
              : 'Share your details by typing, speaking, or uploading a CV'}
          </p>
        </div>
        {progress.hasAnyContent && (
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenReview}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
          >
            Review
          </Button>
        )}
      </div>

      {uploadError && (
        <StatusBanner
          tone="error"
          title="Unable to attach document"
          description={uploadError}
          onDismiss={() => setUploadError(null)}
        />
      )}

      {aiError && (
        <StatusBanner
          tone="error"
          title="AI processing could not complete"
          description={aiError}
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => void onRetryLastMessage()}
              disabled={isProcessingAi}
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

      {readyForReview && progress.hasAnyContent && (
        <StatusBanner
          tone="success"
          title="Your CV information is ready for review"
          description="You can inspect, edit, add, or remove any extracted section before choosing a template."
          action={
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={onOpenReview}
            >
              Review &amp; Confirm
            </Button>
          }
        />
      )}

      {/* Main Split: Conversation + Live Structured Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Conversation Panel */}
        <Card padding="none" className="lg:col-span-8 overflow-hidden flex flex-col">
          <div className="px-4 sm:px-5 py-3 border-b border-[#E3E8EF] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#6B7280] min-w-0 truncate">
              <span className="font-semibold text-[#172536]">Seeker Assistant</span>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span>
                {selectedTemplate
                  ? `Template: ${selectedTemplate.name}`
                  : 'Text, voice, or document input'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <ModelSelector
                id="builder-ai-model"
                selectedModel={selectedModel}
                onChangeModel={onChangeModel}
                providerStatus={providerStatus}
                disabled={isProcessingAi}
              />

              {activeConversation.messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onClearConversation()}
                  disabled={isProcessingAi}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete chat</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-4 h-[46dvh] min-h-[240px] sm:min-h-[280px] max-h-[520px] overflow-y-auto bg-white">
            {/* Introductory Assistant Message */}
            <div className="flex justify-start">
              <div className="max-w-2xl rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] px-4 py-3.5 text-sm text-[#172536] leading-relaxed">
                <p className="text-xs font-semibold text-[#142B4A] mb-1">Seeker</p>
                <p>
                  Let&apos;s build your professional CV. Tell me about yourself, your education,
                  experience, skills, and achievements—type below, tap the microphone to speak, or
                  upload an existing PDF or DOCX CV.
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
                    isProcessing={isProcessingAi}
                    onResend={onResendMessage}
                    onEditAndResend={onEditAndResendMessage}
                  />
                ) : (
                  <div className="max-w-[90%] sm:max-w-2xl rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] px-4 py-3 text-sm leading-relaxed text-[#172536]">
                    <div className="flex items-center justify-between gap-4 mb-1 text-xs opacity-75">
                      <span className="font-medium">Seeker</span>
                      <span className="font-mono tabular-nums">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                )}
              </div>
            ))}

            {(isProcessingAi || streamingReply) && (
              <StreamingAssistantBubble
                speakerLabel="Seeker"
                modelLabel={
                  AI_MODEL_OPTIONS.find((m) => m.id === selectedModel)?.shortLabel
                }
                content={streamingReply?.content ?? ''}
                phase={streamingReply?.phase ?? 'thinking'}
                hasAttachment={Boolean(
                  attachedFile ||
                    activeConversation.messages[activeConversation.messages.length - 1]
                      ?.attachmentName
                )}
                contextMode="builder"
              />
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Unified AI Message Composer (Text, Voice Mic, Upload & Send) */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#E3E8EF] bg-[#F8FAFC] p-3.5 sm:p-5 space-y-3"
          >
            <ModelSetupNotice
              selectedModel={selectedModel}
              providerStatus={providerStatus}
              hasPdfAttachment={Boolean(attachedFile?.name.toLowerCase().endsWith('.pdf'))}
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

            {attachedFile && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E3E8EF] bg-white px-3 py-2 text-xs text-[#172536]">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 text-[#34577D] shrink-0" />
                  <span className="font-medium truncate">{attachedFile.name}</span>
                  <span className="text-[#6B7280] font-mono tabular-nums shrink-0">
                    ({Math.max(1, Math.round(attachedFile.size / 1024))} KB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAttachedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-[#6B7280] hover:text-[#172536] cursor-pointer p-1"
                  aria-label="Remove attached file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div
              className={`rounded-xl border bg-white transition-all ${
                voice.state === 'listening'
                  ? 'border-[#142B4A] ring-2 ring-[#142B4A]/15'
                  : 'border-[#E3E8EF] focus-within:border-[#142B4A] focus-within:ring-2 focus-within:ring-[#142B4A]/15'
              }`}
            >
              <label htmlFor="builder-message-input" className="sr-only">
                Enter or dictate your career information
              </label>
              <textarea
                ref={textareaRef}
                id="builder-message-input"
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                disabled={isProcessingAi}
                placeholder="Type or tap the microphone to share your education, jobs, internships, skills, or paste an existing CV..."
                className="w-full rounded-t-xl bg-transparent px-3.5 sm:px-4 pt-3 pb-2 text-sm text-[#172536] placeholder:text-[#8A94A6] focus:outline-none resize-y disabled:opacity-60"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] px-3 py-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="hidden"
                    id="cv-file-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isProcessingAi || isVoiceBusy}
                    leftIcon={<FileUp className="h-4 w-4" />}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[38px]"
                  >
                    <span className="hidden sm:inline">Upload PDF/DOCX</span>
                    <span className="sm:hidden">Attach</span>
                  </Button>

                  <button
                    type="button"
                    onClick={handleMicToggle}
                    disabled={isProcessingAi}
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
                          : 'Speak to fill the message box (review before sending)'
                    }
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
                </div>

                <div className="flex items-center gap-3">
                  <span className="hidden xl:inline text-[11px] text-[#6B7280]">
                    Ctrl/Cmd + Enter to send
                  </span>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isProcessingAi}
                    disabled={(!input.trim() && !attachedFile) || isProcessingAi || isVoiceBusy}
                    rightIcon={<Send className="h-3.5 w-3.5" />}
                    className="min-h-[38px] px-4"
                  >
                    Send
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </Card>

        {/* Live Structured Capture Panel */}
        <Card padding="md" className="lg:col-span-4 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#172536]">Captured CV Progress</h2>
              <span className="text-xs font-mono tabular-nums text-[#34577D]">
                {progress.completedCount}/{progress.totalCore} core areas
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#E3E8EF] overflow-hidden">
              <div
                className="h-full bg-[#142B4A] transition-all duration-300"
                style={{
                  width: `${Math.round((progress.completedCount / progress.totalCore) * 100)}%`,
                }}
              />
            </div>
          </div>

          {!progress.hasAnyContent ? (
            <p className="text-sm text-[#6B7280] leading-relaxed">
              As you chat, dictate, or upload an existing CV, your extracted sections will appear
              here for verification before choosing a template.
            </p>
          ) : (
            <div className="space-y-3 text-sm border-t border-[#E3E8EF] pt-4">
              {draftResumeData.personal.fullName && (
                <div>
                  <p className="text-xs text-[#6B7280]">Name</p>
                  <p className="font-medium text-[#172536]">
                    {draftResumeData.personal.fullName}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs text-[#6B7280] mb-1.5">Sections captured</p>
                <ul className="space-y-1.5">
                  {progress.sectionsPresent.map((sec) => (
                    <li
                      key={sec}
                      className="flex items-center gap-2 text-xs text-[#172536]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#287653] shrink-0" />
                      <span>{sec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {missingHighlights.length > 0 && (
                <div className="pt-2 border-t border-[#E3E8EF]">
                  <p className="text-xs text-[#6B7280] mb-1">Optional details to consider</p>
                  <p className="text-xs text-[#4B5869] leading-relaxed">
                    {missingHighlights.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[#E3E8EF] space-y-2.5">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              disabled={!progress.hasAnyContent || isProcessingAi}
              onClick={onOpenReview}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Review &amp; Confirm Info
            </Button>
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="w-full text-center text-xs font-medium text-[#34577D] hover:text-[#142B4A] py-1 cursor-pointer"
            >
              Browse eight CV templates
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
