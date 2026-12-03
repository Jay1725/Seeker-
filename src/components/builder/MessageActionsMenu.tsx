import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  MoreHorizontal,
  Pencil,
  RotateCw,
  Send,
  X,
} from 'lucide-react';
import { AIMessage } from '../../types/seeker';

interface UserMessageBubbleProps {
  message: AIMessage;
  isProcessing: boolean;
  onResend: (messageId: string) => Promise<void>;
  onEditAndResend: (messageId: string, nextContent: string) => Promise<void>;
}

export function UserMessageBubble({
  message,
  isProcessing,
  onResend,
  onEditAndResend,
}: UserMessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(message.content);
  const [copied, setCopied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setDraftText(message.content);
    }
  }, [message.content, isEditing]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (isEditing) {
      window.setTimeout(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }, 20);
    }
  }, [isEditing]);

  const toggleMenu = (triggerEl: HTMLElement | null) => {
    if (!menuOpen && triggerEl) {
      const rect = triggerEl.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 210);
    }
    setMenuOpen((prev) => !prev);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setMenuOpen(false);
      }, 900);
    } catch {
      setMenuOpen(false);
    }
  };

  const handleStartEdit = () => {
    setDraftText(message.content);
    setMenuOpen(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraftText(message.content);
    setIsEditing(false);
  };

  const handleSaveAndResend = async () => {
    const trimmed = draftText.trim();
    if (!trimmed || isProcessing) return;
    setIsEditing(false);
    await onEditAndResend(message.id, trimmed);
  };

  const handleResendClick = async () => {
    if (isProcessing) return;
    setMenuOpen(false);
    await onResend(message.id);
  };

  const hasError = Boolean(message.deliveryError);

  return (
    <div ref={containerRef} className="flex flex-col items-end max-w-[90%] sm:max-w-2xl">
      <div
        className={`relative rounded-xl px-4 py-3 text-sm leading-relaxed transition-colors ${
          isEditing ? 'w-full min-w-[260px] sm:min-w-[420px]' : ''
        } ${
          hasError
            ? 'bg-[#142B4A] text-white ring-2 ring-[#DC2626]/70'
            : 'bg-[#142B4A] text-white'
        }`}
      >
        <div className="flex items-center justify-between gap-4 mb-1 text-xs">
          <span className="font-medium opacity-80">You</span>
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums opacity-75">
              {new Date(message.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>

            {!isEditing && (
              <button
                type="button"
                onClick={(e) => toggleMenu(e.currentTarget)}
                aria-label="Message options"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title="Copy, edit, or resend message"
                className="inline-flex items-center justify-center rounded-md p-1 text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {message.attachmentName && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{message.attachmentName}</span>
          </div>
        )}

        {isEditing ? (
          <div className="mt-1 space-y-2.5">
            <label htmlFor={`edit-msg-${message.id}`} className="sr-only">
              Edit your message
            </label>
            <textarea
              id={`edit-msg-${message.id}`}
              ref={textareaRef}
              rows={3}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveAndResend();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  handleCancelEdit();
                }
              }}
              disabled={isProcessing}
              className="w-full resize-y rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/60 focus:border-white/60 focus:outline-none"
              placeholder="Update your message..."
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isProcessing}
                className="inline-flex items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1.5 text-xs font-medium text-white/90 hover:bg-white/10 cursor-pointer disabled:opacity-50"
              >
                <X className="h-3 w-3" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAndResend()}
                disabled={!draftText.trim() || isProcessing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#EEF3F8] cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                <span>Save &amp; Resend</span>
              </button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        )}

        {menuOpen && !isEditing && (
          <div
            role="menu"
            aria-label="Message actions"
            className={`absolute right-0 z-30 w-56 rounded-xl border border-[#E3E8EF] bg-white p-1.5 text-[#172536] shadow-lg ${
              openUpward ? 'bottom-full mb-1.5' : 'top-9'
            }`}
          >
            <p className="px-2.5 py-1.5 text-[11px] font-medium text-[#6B7280] border-b border-[#F1F5F9] mb-1">
              What would you like to do?
            </p>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopy()}
              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#172536] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#15803D] shrink-0" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#34577D] shrink-0" />
              )}
              <span>{copied ? 'Copied to clipboard' : 'Copy message'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleStartEdit}
              disabled={isProcessing}
              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#172536] hover:bg-[#F8FAFC] cursor-pointer transition-colors disabled:opacity-50"
            >
              <Pencil className="h-3.5 w-3.5 text-[#34577D] shrink-0" />
              <span>Edit message</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleResendClick()}
              disabled={isProcessing}
              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#142B4A] hover:bg-[#EEF3F8] cursor-pointer transition-colors disabled:opacity-50"
            >
              <RotateCw className="h-3.5 w-3.5 text-[#142B4A] shrink-0" />
              <span>Resend message</span>
            </button>
          </div>
        )}
      </div>

      {hasError && !isEditing && (
        <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2 text-xs text-[#B91C1C]">
          <span className="inline-flex items-center gap-1 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Message didn&apos;t go through</span>
          </span>
          <button
            type="button"
            onClick={(e) => toggleMenu(e.currentTarget)}
            disabled={isProcessing}
            className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <span>Copy, edit, or resend</span>
          </button>
        </div>
      )}
    </div>
  );
}
