import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useSmoothedStream } from '../../hooks/useSmoothedStream';

interface StreamingAssistantBubbleProps {
  speakerLabel?: string;
  modelLabel?: string;
  content: string;
  phase: 'thinking' | 'streaming' | 'updating_cv';
  hasAttachment?: boolean;
  contextMode?: 'builder' | 'assistant';
}

export function StreamingAssistantBubble({
  speakerLabel = 'Seeker',
  modelLabel,
  content,
  phase,
  hasAttachment = false,
  contextMode = 'builder',
}: StreamingAssistantBubbleProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  const isWaitingForFirstToken = !content;

  useEffect(() => {
    setElapsedMs(0);
    if (!isWaitingForFirstToken) return;

    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 150);

    return () => window.clearInterval(interval);
  }, [isWaitingForFirstToken]);

  const smoothedContent = useSmoothedStream(content, Boolean(content));

  const waitingStatusText = (() => {
    if (hasAttachment) {
      if (elapsedMs < 900) return 'Opening your uploaded CV...';
      if (elapsedMs < 2400) return 'Reading your CV details...';
      return 'Extracting structured CV sections...';
    }
    if (contextMode === 'assistant') {
      if (elapsedMs < 650) return 'Reading your question...';
      if (elapsedMs < 1800) return 'Reviewing your career context...';
      return 'Drafting tailored guidance...';
    }
    if (elapsedMs < 600) return 'Reading your message...';
    if (elapsedMs < 1600) return 'Reviewing what you shared...';
    return 'Composing response...';
  })();

  return (
    <div className="flex justify-start" aria-live="polite">
      <div className="max-w-[90%] sm:max-w-2xl rounded-xl border border-[#D4DFEB] bg-[#F8FAFC] px-4 py-3.5 text-sm text-[#172536] leading-relaxed shadow-[0_1px_2px_rgba(20,43,74,0.04)]">
        <div className="flex items-center justify-between gap-4 mb-1.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-[#142B4A] animate-pulse" aria-hidden="true" />
            <span className="font-semibold text-[#142B4A]">{speakerLabel}</span>
            {modelLabel && (
              <span className="text-[11px] font-normal text-[#6B7280]">· {modelLabel}</span>
            )}
          </div>
          {phase === 'updating_cv' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#34577D]">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Syncing CV sections...</span>
            </span>
          )}
        </div>

        {content ? (
          <div className="space-y-2">
            <p className="whitespace-pre-wrap break-words">
              {smoothedContent}
              {(phase === 'streaming' || smoothedContent.length < content.length) && (
                <span
                  className="inline-block w-1.5 h-4 ml-0.5 align-text-bottom bg-[#142B4A] animate-pulse"
                  aria-hidden="true"
                />
              )}
            </p>
            {phase === 'updating_cv' && smoothedContent.length >= content.length && (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-white border border-[#E3E8EF] px-2.5 py-1 text-[11px] font-medium text-[#34577D]">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>Updating Captured CV Progress...</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-[#4B5869] py-0.5">
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-[#142B4A] animate-bounce [animation-delay:-0.25s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#34577D] animate-bounce [animation-delay:-0.12s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#142B4A] animate-bounce" />
            </span>
            <span className="text-xs font-medium">{waitingStatusText}</span>
          </div>
        )}
      </div>
    </div>
  );
}
