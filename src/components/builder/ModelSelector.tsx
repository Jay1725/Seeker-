import { AlertCircle, Cpu } from 'lucide-react';
import { AI_MODEL_OPTIONS } from '../../lib/aiClient';
import type { AIModelId, AIProviderStatus } from '../../types/seeker';

interface ModelSelectorProps {
  id?: string;
  selectedModel: AIModelId;
  onChangeModel: (model: AIModelId) => void;
  providerStatus: AIProviderStatus;
  disabled?: boolean;
}

export function ModelSelector({
  id = 'seeker-ai-model-select',
  selectedModel,
  onChangeModel,
  providerStatus,
  disabled = false,
}: ModelSelectorProps) {
  return (
    <div className="inline-flex items-center gap-1.5 min-w-0">
      <label
        htmlFor={id}
        className="inline-flex items-center gap-1 text-xs text-[#6B7280] whitespace-nowrap shrink-0"
      >
        <Cpu className="h-3.5 w-3.5 text-[#34577D]" aria-hidden="true" />
        <span className="hidden sm:inline">Model:</span>
      </label>
      <select
        id={id}
        value={selectedModel}
        onChange={(e) => onChangeModel(e.target.value as AIModelId)}
        disabled={disabled}
        aria-label="Choose AI model"
        className="rounded-lg border border-[#E3E8EF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#172536] focus:border-[#142B4A] focus:outline-none disabled:opacity-50 max-w-[205px] truncate cursor-pointer"
      >
        {AI_MODEL_OPTIONS.map((opt) => {
          const needsKey = opt.provider === 'openai' && !providerStatus.openaiConfigured;
          return (
            <option key={opt.id} value={opt.id}>
              {opt.label}
              {needsKey ? ' (Needs Key)' : ''}
            </option>
          );
        })}
      </select>
    </div>
  );
}

interface ModelSetupNoticeProps {
  selectedModel: AIModelId;
  providerStatus: AIProviderStatus;
  hasPdfAttachment?: boolean;
}

export function ModelSetupNotice({
  selectedModel,
  providerStatus,
  hasPdfAttachment = false,
}: ModelSetupNoticeProps) {
  const isOpenAi = selectedModel.startsWith('gpt-');
  const missingOpenAiKey = isOpenAi && !providerStatus.openaiConfigured;
  const pdfWithOpenAi = isOpenAi && hasPdfAttachment;

  if (!missingOpenAiKey && !pdfWithOpenAi) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]"
    >
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
      <p className="leading-relaxed">
        {missingOpenAiKey
          ? 'OpenAI key not set on server. Add OPENAI_API_KEY in AI Studio Settings > Secrets to run ChatGPT models, or switch back to Gemini Flash-Lite for instant responses.'
          : 'PDF uploads require a Gemini model. Switch to Gemini Flash-Lite or attach a DOCX file.'}
      </p>
    </div>
  );
}
