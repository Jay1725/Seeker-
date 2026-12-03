import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import type { VoiceEngineMode, VoiceInputState } from '../../hooks/useVoiceInput';

interface VoiceStatusPanelProps {
  state: VoiceInputState;
  engineMode: VoiceEngineMode;
  interimText: string;
  errorMessage: string | null;
  frameBlocked?: boolean;
  elapsedSeconds: number;
  audioLevel: number;
  onStop: () => void;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VoiceStatusPanel({
  state,
  engineMode,
  interimText,
  errorMessage,
  frameBlocked = false,
  elapsedSeconds,
  audioLevel,
  onStop,
  onCancel,
  onRetry,
  onDismiss,
}: VoiceStatusPanelProps) {
  if (state === 'idle') return null;

  if (state === 'permission') {
    return (
      <div
        role="status"
        className="rounded-lg border border-[#D4DFEB] bg-[#F3F5F8] px-3.5 py-2.5 text-xs text-[#142B4A] flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="h-3.5 w-3.5 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin shrink-0"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Microphone permission is required to capture voice input. Please allow access in your
            browser prompt.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-[#34577D] hover:text-[#142B4A] shrink-0 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (state === 'listening') {
    const barMultipliers = [0.45, 0.8, 1.0, 0.72, 0.5];
    return (
      <div
        role="status"
        className="rounded-lg border border-[#142B4A]/35 bg-[#F0F4F8] px-3.5 py-3 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#142B4A] text-white">
              <span
                className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#DC2626] ring-2 ring-[#F0F4F8] animate-pulse"
                aria-hidden="true"
              />
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            </span>

            {/* Real-time Audio Activity Meter */}
            <div className="flex items-end gap-0.5 h-4 px-1" aria-hidden="true">
              {barMultipliers.map((mult, idx) => {
                const heightPct = Math.max(
                  25,
                  Math.min(100, Math.round((0.2 + audioLevel * 0.8) * mult * 100))
                );
                return (
                  <span
                    key={idx}
                    className="w-1 rounded-full bg-[#142B4A] transition-all duration-100"
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#142B4A]">
                Listening{' '}
                <span className="font-mono tabular-nums font-normal text-[#34577D]">
                  · {formatDuration(elapsedSeconds)}
                </span>
              </p>
              <p className="text-[11px] text-[#6B7280]">
                {engineMode === 'server-audio'
                  ? 'Microphone active only until you stop. Audio is transcribed securely and never stored.'
                  : 'Microphone active only until you stop. Review and edit the text before sending.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B4A] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#1D3A61] cursor-pointer whitespace-nowrap"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Stop &amp; Transcribe</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel voice recording"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E3E8EF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B7280] hover:text-[#172536] cursor-pointer whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>

        {interimText && (
          <p className="text-xs text-[#172536] bg-white rounded-lg px-3 py-2 border border-[#E3E8EF] italic">
            {interimText}
          </p>
        )}
      </div>
    );
  }

  if (state === 'transcribing') {
    return (
      <div
        role="status"
        className="rounded-lg border border-[#D4DFEB] bg-[#F3F5F8] px-3.5 py-2.5 text-xs text-[#142B4A] flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <span
            className="h-3.5 w-3.5 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin shrink-0"
            aria-hidden="true"
          />
          <span>
            {engineMode === 'server-audio'
              ? 'Processing audio with transcription service...'
              : 'Finalising speech transcription...'}
          </span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer shrink-0"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (state === 'ready') {
    return (
      <div
        role="status"
        className="rounded-lg border border-[#BFE0D0] bg-[#EDF7F2] px-3.5 py-2 text-xs text-[#1D593E] flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-4 w-4 text-[#287653] shrink-0" aria-hidden="true" />
          <span>
            Transcription placed in the message box. Review and edit any details before pressing
            Send.
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss transcription notice"
          className="text-[#1D593E] hover:opacity-75 p-1 cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  if (state === 'cancelled') {
    return (
      <div
        role="status"
        className="rounded-lg border border-[#E3E8EF] bg-white px-3.5 py-2 text-xs text-[#6B7280] flex flex-wrap items-center justify-between gap-2"
      >
        <span>Voice recording cancelled. Nothing was transcribed or sent.</span>
        <div className="flex items-center gap-2 shrink-0">
          {engineMode !== 'unsupported' && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-md border border-[#E3E8EF] bg-[#F3F5F8] px-2.5 py-1 text-xs font-medium text-[#172536] hover:bg-[#E8EDF3] cursor-pointer"
            >
              <Mic className="h-3 w-3" aria-hidden="true" />
              <span>Record again</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notice"
            className="text-[#6B7280] hover:text-[#172536] p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (state === 'permission-denied') {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[#F5C2C7] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <ShieldAlert className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">Microphone permission denied</p>
            <p className="leading-relaxed">
              {errorMessage ||
                'Allow microphone access in your browser site settings (click the lock or mic icon in the address bar), then try again.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {frameBlocked && typeof window !== 'undefined' && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[#F5C2C7] bg-white px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              <span>Open in new tab</span>
            </a>
          )}
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-md border border-[#F5C2C7] bg-white px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss permission message"
            className="text-[#991B1B] hover:opacity-75 p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (state === 'unsupported') {
    return (
      <div
        role="status"
        className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <MicOff className="h-4 w-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">
            {errorMessage ||
              'Voice recognition is unavailable in this browser. You can type your details directly or upload a PDF or DOCX CV.'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss voice notice"
          className="text-[#92400E] hover:opacity-75 p-1 cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-lg border border-[#F5C2C7] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
        <span className="leading-relaxed">{errorMessage || 'Voice input failed.'}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {engineMode !== 'unsupported' && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-md border border-[#F5C2C7] bg-white px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss voice error"
          className="text-[#991B1B] hover:opacity-75 p-1 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
