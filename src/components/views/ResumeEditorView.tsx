import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileText,
  LayoutTemplate,
  MessageSquareText,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
  Undo2,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SEEKER_TEMPLATES } from '../../data/templates';
import { requestTextRefinement } from '../../lib/aiClient';
import { generateResumePdf } from '../../lib/pdfGenerator';
import { createDefaultDesignSettings } from '../../lib/resumeDefaults';
import type {
  AIModelId,
  AppRoute,
  CertificationEntry,
  CustomSection,
  EducationEntry,
  LanguageEntry,
  ProjectEntry,
  ResumeData,
  ResumeDesignSettings,
  ResumeSectionKey,
  SkillGroup,
  TemplateId,
  VolunteerEntry,
  WorkExperienceEntry,
} from '../../types/seeker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBanner } from '../ui/StatusBanner';
import { PhotoUploadModal } from '../templates/PhotoUploadModal';
import { ResumeDocumentRenderer } from '../templates/ResumeDocumentRenderer';

export type EditorSaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error' | 'offline';

export interface EditorSnapshot {
  title: string;
  data: ResumeData;
  design: ResumeDesignSettings;
  templateId: TemplateId;
}

interface ResumeEditorViewProps {
  resumeId: string | null;
  resumeTitle: string;
  resumeData: ResumeData;
  templateId: TemplateId;
  design: ResumeDesignSettings;
  saveState: EditorSaveState;
  lastSavedAt: string | null;
  autosaveEnabled: boolean;
  allowAiImprovementHints: boolean;
  hasUnsavedChanges: boolean;
  selectedModel?: AIModelId;
  onChangeTitle: (nextTitle: string) => void;
  onChangeData: (nextData: ResumeData) => void;
  onChangeDesign: (nextDesign: ResumeDesignSettings) => void;
  onChangeTemplate: (nextTemplateId: TemplateId) => void;
  onRestoreSnapshot: (snapshot: EditorSnapshot) => void;
  onManualSave: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

type ActiveSectionTarget = ResumeSectionKey | `custom:${string}`;

interface PendingAiSuggestion {
  targetKey: string;
  suggestion: string;
  onApply: (suggested: string) => void;
}

const SECTION_LABELS: Record<ResumeSectionKey, string> = {
  personal: 'Personal Details',
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  volunteer: 'Volunteer Work',
  references: 'References',
};

const FONT_FAMILY_OPTIONS: Array<{
  id: ResumeDesignSettings['fontFamily'];
  label: string;
  category: 'Sans' | 'Serif';
  previewFont: string;
}> = [
  {
    id: 'sans',
    label: 'DM Sans',
    category: 'Sans',
    previewFont: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'inter',
    label: 'Inter',
    category: 'Sans',
    previewFont: '"Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'mono-accent',
    label: 'Plus Jakarta',
    category: 'Sans',
    previewFont: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'lato',
    label: 'Lato',
    category: 'Sans',
    previewFont: '"Lato", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    category: 'Sans',
    previewFont: '"Manrope", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'source-sans',
    label: 'Source Sans 3',
    category: 'Sans',
    previewFont: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'serif',
    label: 'Classic Georgia',
    category: 'Serif',
    previewFont: 'Georgia, Cambria, serif',
  },
  {
    id: 'lora',
    label: 'Lora',
    category: 'Serif',
    previewFont: '"Lora", Georgia, serif',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    category: 'Serif',
    previewFont: '"Merriweather", Georgia, serif',
  },
  {
    id: 'garamond',
    label: 'EB Garamond',
    category: 'Serif',
    previewFont: '"EB Garamond", Georgia, serif',
  },
  {
    id: 'baskerville',
    label: 'Baskerville',
    category: 'Serif',
    previewFont: '"Libre Baskerville", Georgia, serif',
  },
  {
    id: 'playfair',
    label: 'Playfair',
    category: 'Serif',
    previewFont: '"Playfair Display", Georgia, serif',
  },
];

const ACCENT_SWATCHES = [
  { label: 'Deep Navy', value: '#142B4A' },
  { label: 'Royal Cobalt', value: '#1D4ED8' },
  { label: 'Steel Blue', value: '#34577D' },
  { label: 'Ocean Cerulean', value: '#0369A1' },
  { label: 'Slate Teal', value: '#0F766E' },
  { label: 'Forest Emerald', value: '#15803D' },
  { label: 'Olive Sage', value: '#3F6212' },
  { label: 'Warm Amber', value: '#B45309' },
  { label: 'Terracotta', value: '#C2410C' },
  { label: 'Burgundy Wine', value: '#881337' },
  { label: 'Deep Crimson', value: '#991B1B' },
  { label: 'Royal Plum', value: '#6B21A8' },
  { label: 'Muted Indigo', value: '#3730A3' },
  { label: 'Espresso Brown', value: '#573B26' },
  { label: 'Slate Ink', value: '#182536' },
  { label: 'Charcoal', value: '#475569' },
];

function getSectionCountText(key: ResumeSectionKey, data: ResumeData): string {
  switch (key) {
    case 'personal':
      return data.personal.fullName ? 'Included' : 'Empty';
    case 'summary':
      return data.summary.trim() ? 'Added' : 'Empty';
    case 'experience':
      return `${data.experience.length} ${data.experience.length === 1 ? 'role' : 'roles'}`;
    case 'education':
      return `${data.education.length} ${data.education.length === 1 ? 'entry' : 'entries'}`;
    case 'skills':
      return `${data.skills.length} ${data.skills.length === 1 ? 'group' : 'groups'}`;
    case 'projects':
      return `${data.projects.length}`;
    case 'certifications':
      return `${data.certifications.length}`;
    case 'languages':
      return `${data.languages.length}`;
    case 'volunteer':
      return `${data.volunteer.length}`;
    case 'references':
      return data.referencesNote.trim() ? 'Added' : 'Empty';
  }
}

export function ResumeEditorView({
  resumeId,
  resumeTitle,
  resumeData,
  templateId,
  design,
  saveState,
  lastSavedAt,
  autosaveEnabled,
  allowAiImprovementHints,
  hasUnsavedChanges,
  selectedModel = 'gemini-3.1-flash-lite',
  onChangeTitle,
  onChangeData,
  onChangeDesign,
  onChangeTemplate,
  onRestoreSnapshot,
  onManualSave,
  onNavigate,
}: ResumeEditorViewProps) {
  const [mobileTab, setMobileTab] = useState<'sections' | 'edit' | 'preview'>('edit');
  const [tabletMode, setTabletMode] = useState<'workspace' | 'preview'>('workspace');
  const [centreMode, setCentreMode] = useState<'content' | 'design'>('content');
  const [activeTarget, setActiveTarget] = useState<ActiveSectionTarget>('personal');
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [addingCustomSection, setAddingCustomSection] = useState(false);

  // Undo / Redo history stack
  const [past, setPast] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);
  const baselineRef = useRef<EditorSnapshot>({
    title: resumeTitle,
    data: resumeData,
    design,
    templateId,
  });
  const lastHistoryPushRef = useRef(0);
  const skipHistoryRef = useRef(false);
  const prevResumeIdRef = useRef<string | null>(resumeId);

  // Photo modal
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  // PDF export state
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // AI contextual suggestion state
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingSuggestion, setPendingSuggestion] = useState<PendingAiSuggestion | null>(null);

  // Live preview scaling & pagination state
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [previewViewport, setPreviewViewport] = useState<'a4' | 'compact'>('a4');
  const [currentPage, setCurrentPage] = useState(1);
  const [fitScale, setFitScale] = useState(0.58);
  const [documentHeight, setDocumentHeight] = useState(1123);

  const previewOuterRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const documentMeasureRef = useRef<HTMLDivElement>(null);

  // Reset Undo/Redo history when switching resumes
  useEffect(() => {
    if (prevResumeIdRef.current !== resumeId) {
      prevResumeIdRef.current = resumeId;
      setPast([]);
      setFuture([]);
      baselineRef.current = {
        title: resumeTitle,
        data: resumeData,
        design,
        templateId,
      };
      lastHistoryPushRef.current = 0;
    }
  }, [resumeId, resumeTitle, resumeData, design, templateId]);

  // Track edits for Undo/Redo with 700ms typing-coalesce window
  useEffect(() => {
    const current: EditorSnapshot = {
      title: resumeTitle,
      data: resumeData,
      design,
      templateId,
    };
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      baselineRef.current = current;
      return;
    }
    const base = baselineRef.current;
    if (
      base.title === current.title &&
      base.data === current.data &&
      base.design === current.design &&
      base.templateId === current.templateId
    ) {
      return;
    }

    const now = Date.now();
    if (now - lastHistoryPushRef.current > 700) {
      setPast((prev) => [...prev.slice(-39), base]);
      setFuture([]);
      lastHistoryPushRef.current = now;
    }
    baselineRef.current = current;
  }, [resumeTitle, resumeData, design, templateId]);

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const current: EditorSnapshot = {
      title: resumeTitle,
      data: resumeData,
      design,
      templateId,
    };
    setPast((prev) => prev.slice(0, -1));
    setFuture((prev) => [current, ...prev.slice(0, 39)]);
    skipHistoryRef.current = true;
    lastHistoryPushRef.current = 0;
    onRestoreSnapshot(previous);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const current: EditorSnapshot = {
      title: resumeTitle,
      data: resumeData,
      design,
      templateId,
    };
    setFuture((prev) => prev.slice(1));
    setPast((prev) => [...prev.slice(-39), current]);
    skipHistoryRef.current = true;
    lastHistoryPushRef.current = 0;
    onRestoreSnapshot(next);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const activeTemplate = useMemo(
    () => SEEKER_TEMPLATES.find((t) => t.id === templateId) ?? SEEKER_TEMPLATES[0],
    [templateId]
  );

  const sectionOrder = resumeData.sectionOrder?.length
    ? resumeData.sectionOrder
    : ([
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
      ] as ResumeSectionKey[]);

  const hiddenSet = new Set(resumeData.hiddenSections ?? []);
  const customSections = resumeData.customSections ?? [];

  const targetList: ActiveSectionTarget[] = useMemo(
    () => [...sectionOrder, ...customSections.map((c) => `custom:${c.id}` as const)],
    [sectionOrder, customSections]
  );

  const docBaseWidth = previewViewport === 'a4' ? 794 : 460;
  const pageHeightPx = 1123;
  const totalPages = Math.max(1, Math.ceil(documentHeight / pageHeightPx));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // Measure preview panel width for Fit zoom
  useEffect(() => {
    const outer = previewOuterRef.current;
    if (!outer) return;

    const updateFit = () => {
      const availableWidth = outer.clientWidth - 24;
      if (availableWidth > 0) {
        setFitScale(Math.min(1, Math.max(0.32, availableWidth / docBaseWidth)));
      }
    };

    updateFit();
    const observer = new ResizeObserver(updateFit);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [docBaseWidth, mobileTab, tabletMode]);

  // Measure unscaled document height for multi-page tracking
  useEffect(() => {
    const docEl = documentMeasureRef.current;
    if (!docEl) return;

    const updateHeight = () => {
      const h = docEl.scrollHeight || 1123;
      setDocumentHeight(Math.max(1123, h));
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(docEl);
    return () => observer.disconnect();
  }, [resumeData, design, templateId, previewViewport]);

  const effectiveScale = zoomMode === 'fit' ? fitScale : zoomMode;
  const scaledHeight = Math.round(documentHeight * effectiveScale);
  const scaledWidth = Math.round(docBaseWidth * effectiveScale);

  const jumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(totalPages, pageNum));
    setCurrentPage(clamped);
    if (previewScrollRef.current) {
      const targetTop = (clamped - 1) * pageHeightPx * effectiveScale;
      previewScrollRef.current.scrollTo({ top: targetTop, behavior: 'smooth' });
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setPdfError(null);
    setPdfNotice(null);
    try {
      const { filename } = await generateResumePdf({
        title: resumeTitle,
        templateId,
        data: resumeData,
        design,
      });
      setPdfNotice(`Downloaded ${filename}`);
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : 'Unable to generate PDF right now. Your CV edits remain safely stored.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  // --- Section Management Helpers ---
  const moveStandardSection = (key: ResumeSectionKey, direction: 'up' | 'down') => {
    if (key === 'personal') return;
    const idx = sectionOrder.indexOf(key);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 1 || targetIdx >= sectionOrder.length) return;
    const nextOrder = [...sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    onChangeData({ ...resumeData, sectionOrder: nextOrder });
  };

  const toggleSectionVisibility = (key: ResumeSectionKey) => {
    if (key === 'personal') return;
    const nextHidden = new Set(hiddenSet);
    if (nextHidden.has(key)) {
      nextHidden.delete(key);
    } else {
      nextHidden.add(key);
    }
    onChangeData({ ...resumeData, hiddenSections: Array.from(nextHidden) });
  };

  const handleAddCustomSection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newCustomTitle.trim();
    if (!cleanTitle) return;
    const id = `sec_${Date.now()}`;
    const newSection: CustomSection = {
      id,
      title: cleanTitle,
      hidden: false,
      entries: [
        {
          id: `entry_${Date.now()}`,
          heading: '',
          subheading: '',
          dateRange: '',
          description: '',
        },
      ],
    };
    onChangeData({
      ...resumeData,
      customSections: [...customSections, newSection],
    });
    setNewCustomTitle('');
    setAddingCustomSection(false);
    setActiveTarget(`custom:${id}`);
    setCentreMode('content');
    setMobileTab('edit');
  };

  const moveCustomSection = (id: string, direction: 'up' | 'down') => {
    const idx = customSections.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= customSections.length) return;
    const next = [...customSections];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChangeData({ ...resumeData, customSections: next });
  };

  const toggleCustomVisibility = (id: string) => {
    onChangeData({
      ...resumeData,
      customSections: customSections.map((s) =>
        s.id === id ? { ...s, hidden: !s.hidden } : s
      ),
    });
  };

  const deleteCustomSection = (id: string) => {
    onChangeData({
      ...resumeData,
      customSections: customSections.filter((s) => s.id !== id),
    });
    if (activeTarget === `custom:${id}`) {
      setActiveTarget('personal');
    }
  };

  // --- AI Refinement ---
  const handleAskAi = async (
    targetKey: string,
    fieldLabel: string,
    text: string,
    instruction: 'improve' | 'concise' | 'clarity',
    onApply: (suggested: string) => void
  ) => {
    if (!text.trim()) return;
    setAiLoadingKey(targetKey);
    setAiError(null);
    try {
      const suggestion = await requestTextRefinement({
        modelId: selectedModel,
        fieldLabel,
        text,
        instruction,
      });
      setPendingSuggestion({ targetKey, suggestion, onApply });
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to generate an AI writing suggestion.'
      );
    } finally {
      setAiLoadingKey(null);
    }
  };

  const renderAiSuggestionPanel = (targetKey: string) => {
    if (!pendingSuggestion || pendingSuggestion.targetKey !== targetKey) return null;
    return (
      <div className="mt-2.5 rounded-lg border border-[#CBD8E6] bg-[#F0F4F8] p-3 space-y-2">
        <p className="text-xs font-semibold text-[#142B4A]">
          Suggested edit (review before applying)
        </p>
        <p className="text-sm text-[#182536] whitespace-pre-wrap leading-relaxed">
          {pendingSuggestion.suggestion}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            onClick={() => {
              pendingSuggestion.onApply(pendingSuggestion.suggestion);
              setPendingSuggestion(null);
            }}
          >
            Accept
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPendingSuggestion(null)}
          >
            Reject
          </Button>
        </div>
      </div>
    );
  };

  const renderAiToolbar = (
    targetKey: string,
    fieldLabel: string,
    text: string,
    onApply: (suggested: string) => void
  ) => {
    if (!allowAiImprovementHints || !text.trim()) return null;
    const isBusy = aiLoadingKey === targetKey;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          isLoading={isBusy}
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => void handleAskAi(targetKey, fieldLabel, text, 'improve', onApply)}
        >
          Improve wording
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => void handleAskAi(targetKey, fieldLabel, text, 'concise', onApply)}
        >
          Make concise
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => void handleAskAi(targetKey, fieldLabel, text, 'clarity', onApply)}
        >
          Grammar &amp; clarity
        </Button>
      </div>
    );
  };

  // --- Content Editors ---
  const renderSectionEditor = () => {
    if (activeTarget.startsWith('custom:')) {
      const customId = activeTarget.slice('custom:'.length);
      const section = customSections.find((s) => s.id === customId);
      if (!section) {
        return <p className="text-sm text-[#687586]">Select a section from the list to edit.</p>;
      }

      const updateSection = (patch: Partial<CustomSection>) => {
        onChangeData({
          ...resumeData,
          customSections: customSections.map((s) =>
            s.id === customId ? { ...s, ...patch } : s
          ),
        });
      };

      const addEntry = () => {
        updateSection({
          entries: [
            ...section.entries,
            {
              id: `entry_${Date.now()}`,
              heading: '',
              subheading: '',
              dateRange: '',
              description: '',
            },
          ],
        });
      };

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#182536]">Custom Section</h2>
            <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addEntry}>
              Add Entry
            </Button>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4B5869] mb-1">
              Section Title
            </label>
            <input
              type="text"
              value={section.title}
              onChange={(e) => updateSection({ title: e.target.value })}
              className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
            />
          </div>

          <div className="space-y-4">
            {section.entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#34577D]">Entry {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSection({
                        entries: section.entries.filter((en) => en.id !== entry.id),
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={entry.heading}
                    onChange={(e) =>
                      updateSection({
                        entries: section.entries.map((en) =>
                          en.id === entry.id ? { ...en, heading: e.target.value } : en
                        ),
                      })
                    }
                    placeholder="Title / Heading"
                    className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={entry.subheading}
                    onChange={(e) =>
                      updateSection({
                        entries: section.entries.map((en) =>
                          en.id === entry.id ? { ...en, subheading: e.target.value } : en
                        ),
                      })
                    }
                    placeholder="Organization / Subtitle"
                    className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                  />
                </div>
                <input
                  type="text"
                  value={entry.dateRange}
                  onChange={(e) =>
                    updateSection({
                      entries: section.entries.map((en) =>
                        en.id === entry.id ? { ...en, dateRange: e.target.value } : en
                      ),
                    })
                  }
                  placeholder="Date or year (e.g., 2024)"
                  className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                />
                <textarea
                  rows={2}
                  value={entry.description}
                  onChange={(e) =>
                    updateSection({
                      entries: section.entries.map((en) =>
                        en.id === entry.id ? { ...en, description: e.target.value } : en
                      ),
                    })
                  }
                  placeholder="Description or details..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                />
                {renderAiToolbar(
                  `custom_${entry.id}`,
                  section.title,
                  entry.description,
                  (suggested) =>
                    updateSection({
                      entries: section.entries.map((en) =>
                        en.id === entry.id ? { ...en, description: suggested } : en
                      ),
                    })
                )}
                {renderAiSuggestionPanel(`custom_${entry.id}`)}
              </div>
            ))}
          </div>
        </div>
      );
    }

    switch (activeTarget) {
      case 'personal': {
        const updatePersonal = (field: keyof ResumeData['personal'], value: string) => {
          onChangeData({
            ...resumeData,
            personal: { ...resumeData.personal, [field]: value },
          });
        };

        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#182536]">Personal Information</h2>
              <p className="text-xs text-[#687586] mt-0.5">
                Shown in your CV header. Leave optional fields blank if preferred.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4B5869] mb-1">Full Name</label>
                <input
                  type="text"
                  value={resumeData.personal.fullName}
                  onChange={(e) => updatePersonal('fullName', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4B5869] mb-1">
                  Target Role / Headline
                </label>
                <input
                  type="text"
                  value={resumeData.personal.headline}
                  onChange={(e) => updatePersonal('headline', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5869] mb-1">Email</label>
                <input
                  type="email"
                  value={resumeData.personal.email}
                  onChange={(e) => updatePersonal('email', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5869] mb-1">Phone</label>
                <input
                  type="text"
                  value={resumeData.personal.phone}
                  onChange={(e) => updatePersonal('phone', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5869] mb-1">Location</label>
                <input
                  type="text"
                  value={resumeData.personal.location}
                  onChange={(e) => updatePersonal('location', e.target.value)}
                  placeholder="City, Country"
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4B5869] mb-1">LinkedIn</label>
                <input
                  type="text"
                  value={resumeData.personal.linkedin}
                  onChange={(e) => updatePersonal('linkedin', e.target.value)}
                  placeholder="linkedin.com/in/..."
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4B5869] mb-1">
                  Portfolio / Website
                </label>
                <input
                  type="text"
                  value={resumeData.personal.website}
                  onChange={(e) => updatePersonal('website', e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#182536]">
                    Profile Photograph (Optional)
                  </p>
                  <p className="text-xs text-[#687586] mt-0.5">
                    {activeTemplate.supportsPhoto
                      ? `${activeTemplate.name} includes an optional portrait slot.`
                      : `${activeTemplate.name} is a text-only template. Switch to Modern Corporate, Creative Professional, Executive, or Graduate Resume to display a photo.`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Camera className="h-3.5 w-3.5" />}
                  onClick={() => setPhotoModalOpen(true)}
                >
                  {resumeData.personal.photoUrl ? 'Edit / Remove Photo' : 'Upload Photo'}
                </Button>
              </div>
            </div>
          </div>
        );
      }

      case 'summary':
        return (
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-[#182536]">Professional Summary</h2>
              <p className="text-xs text-[#687586] mt-0.5">
                A concise 2–4 sentence overview of your background and direction.
              </p>
            </div>
            <textarea
              rows={5}
              value={resumeData.summary}
              onChange={(e) => onChangeData({ ...resumeData, summary: e.target.value })}
              placeholder="Summarize your background, key strengths, and career focus..."
              className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm leading-relaxed"
            />
            {renderAiToolbar('editor_summary', 'Professional Summary', resumeData.summary, (suggested) =>
              onChangeData({ ...resumeData, summary: suggested })
            )}
            {renderAiSuggestionPanel('editor_summary')}
          </div>
        );

      case 'experience': {
        const addExp = () => {
          const entry: WorkExperienceEntry = {
            id: `exp_${Date.now()}`,
            jobTitle: '',
            company: '',
            location: '',
            startDate: '',
            endDate: '',
            isCurrent: false,
            summary: '',
            highlights: [],
          };
          onChangeData({ ...resumeData, experience: [...resumeData.experience, entry] });
        };

        const updateExp = (id: string, patch: Partial<WorkExperienceEntry>) => {
          onChangeData({
            ...resumeData,
            experience: resumeData.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)),
          });
        };

        const moveExp = (idx: number, dir: 'up' | 'down') => {
          const target = dir === 'up' ? idx - 1 : idx + 1;
          if (target < 0 || target >= resumeData.experience.length) return;
          const next = [...resumeData.experience];
          const [moved] = next.splice(idx, 1);
          next.splice(target, 0, moved);
          onChangeData({ ...resumeData, experience: next });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#182536]">Work Experience</h2>
                <p className="text-xs text-[#687586]">
                  Roles, internships, freelance projects, or placements.
                </p>
              </div>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addExp}>
                Add Role
              </Button>
            </div>

            {resumeData.experience.length === 0 ? (
              <p className="text-sm text-[#687586]">
                No roles added yet. Add a role or hide this section if focusing on education and projects.
              </p>
            ) : (
              <div className="space-y-4">
                {resumeData.experience.map((exp, idx) => {
                  const combinedText = [exp.summary, ...exp.highlights].filter(Boolean).join('\n');
                  return (
                    <div
                      key={exp.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#34577D]">
                          Role {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveExp(idx, 'up')}
                            aria-label="Move role up"
                            className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === resumeData.experience.length - 1}
                            onClick={() => moveExp(idx, 'down')}
                            aria-label="Move role down"
                            className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onChangeData({
                                ...resumeData,
                                experience: resumeData.experience.filter((e) => e.id !== exp.id),
                              })
                            }
                            aria-label="Remove role"
                            className="p-1 text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={exp.jobTitle}
                          onChange={(e) => updateExp(exp.id, { jobTitle: e.target.value })}
                          placeholder="Job title"
                          className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => updateExp(exp.id, { company: e.target.value })}
                          placeholder="Company / Organization"
                          className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        <input
                          type="text"
                          value={exp.location}
                          onChange={(e) => updateExp(exp.id, { location: e.target.value })}
                          placeholder="Location"
                          className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={exp.startDate}
                            onChange={(e) => updateExp(exp.id, { startDate: e.target.value })}
                            placeholder="Start"
                            className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm"
                          />
                          <input
                            type="text"
                            disabled={exp.isCurrent}
                            value={exp.isCurrent ? 'Present' : exp.endDate}
                            onChange={(e) => updateExp(exp.id, { endDate: e.target.value })}
                            placeholder="End"
                            className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm disabled:bg-[#EEF2F7]"
                          />
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2 text-xs text-[#4B5869] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={exp.isCurrent}
                          onChange={(e) =>
                            updateExp(exp.id, {
                              isCurrent: e.target.checked,
                              endDate: e.target.checked ? 'Present' : exp.endDate,
                            })
                          }
                          className="rounded border-[#CBD5E1] accent-[#142B4A]"
                        />
                        I currently work here
                      </label>

                      <div>
                        <label className="block text-xs font-medium text-[#4B5869] mb-1">
                          Bullet points (one per line)
                        </label>
                        <textarea
                          rows={4}
                          value={combinedText}
                          onChange={(e) =>
                            updateExp(exp.id, {
                              summary: '',
                              highlights: e.target.value
                                .split('\n')
                                .map((l) => l.replace(/^[-•*]\s*/, ''))
                                .filter((l) => l.trim().length > 0),
                            })
                          }
                          placeholder="Key responsibilities and achievements..."
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                        />
                      </div>

                      {renderAiToolbar(
                        `editor_exp_${exp.id}`,
                        `Experience (${exp.jobTitle || 'Role'})`,
                        combinedText,
                        (suggested) =>
                          updateExp(exp.id, {
                            summary: '',
                            highlights: suggested
                              .split('\n')
                              .map((l) => l.replace(/^[-•*]\s*/, '').trim())
                              .filter(Boolean),
                          })
                      )}
                      {renderAiSuggestionPanel(`editor_exp_${exp.id}`)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      case 'education': {
        const addEdu = () => {
          const entry: EducationEntry = {
            id: `edu_${Date.now()}`,
            institution: '',
            degree: '',
            fieldOfStudy: '',
            location: '',
            startDate: '',
            endDate: '',
            details: '',
          };
          onChangeData({ ...resumeData, education: [...resumeData.education, entry] });
        };

        const updateEdu = (id: string, patch: Partial<EducationEntry>) => {
          onChangeData({
            ...resumeData,
            education: resumeData.education.map((e) => (e.id === id ? { ...e, ...patch } : e)),
          });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#182536]">Education</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addEdu}>
                Add Education
              </Button>
            </div>
            {resumeData.education.length === 0 ? (
              <p className="text-sm text-[#687586]">No education entries added yet.</p>
            ) : (
              <div className="space-y-4">
                {resumeData.education.map((edu, idx) => (
                  <div
                    key={edu.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#34577D]">
                        Education {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeData({
                            ...resumeData,
                            education: resumeData.education.filter((e) => e.id !== edu.id),
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) => updateEdu(edu.id, { institution: e.target.value })}
                        placeholder="Institution / University"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={edu.degree}
                        onChange={(e) => updateEdu(edu.id, { degree: e.target.value })}
                        placeholder="Degree (e.g., B.Sc.)"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={edu.fieldOfStudy}
                        onChange={(e) => updateEdu(edu.id, { fieldOfStudy: e.target.value })}
                        placeholder="Field of study"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={edu.startDate}
                          onChange={(e) => updateEdu(edu.id, { startDate: e.target.value })}
                          placeholder="Start year"
                          className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={edu.endDate}
                          onChange={(e) => updateEdu(edu.id, { endDate: e.target.value })}
                          placeholder="End / Grad"
                          className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-sm"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={edu.details}
                      onChange={(e) => updateEdu(edu.id, { details: e.target.value })}
                      placeholder="Relevant coursework, thesis, honours (optional)"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'skills': {
        const addGroup = () => {
          const group: SkillGroup = {
            id: `skill_${Date.now()}`,
            category: 'Core Skills',
            items: [],
          };
          onChangeData({ ...resumeData, skills: [...resumeData.skills, group] });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#182536]">Skills</h2>
                <p className="text-xs text-[#687586]">Separate skills in each group with commas.</p>
              </div>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addGroup}>
                Add Group
              </Button>
            </div>
            {resumeData.skills.length === 0 ? (
              <p className="text-sm text-[#687586]">No skill groups added yet.</p>
            ) : (
              <div className="space-y-3">
                {resumeData.skills.map((group) => (
                  <div
                    key={group.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={group.category}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            skills: resumeData.skills.map((g) =>
                              g.id === group.id ? { ...g, category: e.target.value } : g
                            ),
                          })
                        }
                        placeholder="Category (e.g., Technical Skills)"
                        className="flex-1 min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeData({
                            ...resumeData,
                            skills: resumeData.skills.filter((g) => g.id !== group.id),
                          })
                        }
                        aria-label="Remove skill group"
                        className="p-2 text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={group.items.join(', ')}
                      onChange={(e) =>
                        onChangeData({
                          ...resumeData,
                          skills: resumeData.skills.map((g) =>
                            g.id === group.id
                              ? {
                                  ...g,
                                  items: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : g
                          ),
                        })
                      }
                      placeholder="Excel, Financial Modeling, Communication"
                      className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'projects': {
        const addProject = () => {
          const entry: ProjectEntry = {
            id: `proj_${Date.now()}`,
            name: '',
            role: '',
            dateRange: '',
            url: '',
            description: '',
            highlights: [],
          };
          onChangeData({ ...resumeData, projects: [...resumeData.projects, entry] });
        };

        const updateProject = (id: string, patch: Partial<ProjectEntry>) => {
          onChangeData({
            ...resumeData,
            projects: resumeData.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#182536]">Projects</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addProject}>
                Add Project
              </Button>
            </div>
            {resumeData.projects.length === 0 ? (
              <p className="text-sm text-[#687586]">No projects added yet.</p>
            ) : (
              <div className="space-y-3">
                {resumeData.projects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#34577D]">
                        Project {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeData({
                            ...resumeData,
                            projects: resumeData.projects.filter((p) => p.id !== proj.id),
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={proj.name}
                        onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                        placeholder="Project name"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={proj.role}
                        onChange={(e) => updateProject(proj.id, { role: e.target.value })}
                        placeholder="Role (optional)"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={proj.dateRange}
                      onChange={(e) => updateProject(proj.id, { dateRange: e.target.value })}
                      placeholder="Date range or year"
                      className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                    />
                    <textarea
                      rows={3}
                      value={proj.description}
                      onChange={(e) => updateProject(proj.id, { description: e.target.value })}
                      placeholder="Project overview and outcome..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                    />
                    {renderAiToolbar(
                      `editor_proj_${proj.id}`,
                      `Project (${proj.name || 'Project'})`,
                      proj.description,
                      (suggested) => updateProject(proj.id, { description: suggested })
                    )}
                    {renderAiSuggestionPanel(`editor_proj_${proj.id}`)}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'certifications': {
        const addCert = () => {
          const entry: CertificationEntry = {
            id: `cert_${Date.now()}`,
            name: '',
            issuer: '',
            issueDate: '',
            credentialId: '',
          };
          onChangeData({
            ...resumeData,
            certifications: [...resumeData.certifications, entry],
          });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#182536]">Certifications</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addCert}>
                Add Certification
              </Button>
            </div>
            {resumeData.certifications.length === 0 ? (
              <p className="text-sm text-[#687586]">No certifications added yet.</p>
            ) : (
              <div className="space-y-3">
                {resumeData.certifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            certifications: resumeData.certifications.map((c) =>
                              c.id === cert.id ? { ...c, name: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Certification or license name"
                        className="flex-1 min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeData({
                            ...resumeData,
                            certifications: resumeData.certifications.filter((c) => c.id !== cert.id),
                          })
                        }
                        aria-label="Remove certification"
                        className="p-2 text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={cert.issuer}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            certifications: resumeData.certifications.map((c) =>
                              c.id === cert.id ? { ...c, issuer: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Issuer"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={cert.issueDate}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            certifications: resumeData.certifications.map((c) =>
                              c.id === cert.id ? { ...c, issueDate: e.target.value } : c
                            ),
                          })
                        }
                        placeholder="Year / Date"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'languages': {
        const addLang = () => {
          const entry: LanguageEntry = { id: `lang_${Date.now()}`, language: '', proficiency: '' };
          onChangeData({ ...resumeData, languages: [...resumeData.languages, entry] });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#182536]">Languages</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addLang}>
                Add Language
              </Button>
            </div>
            {resumeData.languages.length === 0 ? (
              <p className="text-sm text-[#687586]">No languages added yet.</p>
            ) : (
              <div className="space-y-2.5">
                {resumeData.languages.map((lang) => (
                  <div key={lang.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={lang.language}
                      onChange={(e) =>
                        onChangeData({
                          ...resumeData,
                          languages: resumeData.languages.map((l) =>
                            l.id === lang.id ? { ...l, language: e.target.value } : l
                          ),
                        })
                      }
                      placeholder="Language"
                      className="col-span-6 min-h-[38px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <input
                      type="text"
                      value={lang.proficiency}
                      onChange={(e) =>
                        onChangeData({
                          ...resumeData,
                          languages: resumeData.languages.map((l) =>
                            l.id === lang.id ? { ...l, proficiency: e.target.value } : l
                          ),
                        })
                      }
                      placeholder="Proficiency"
                      className="col-span-5 min-h-[38px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeData({
                          ...resumeData,
                          languages: resumeData.languages.filter((l) => l.id !== lang.id),
                        })
                      }
                      aria-label="Remove language"
                      className="col-span-1 flex justify-center text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'volunteer': {
        const addVol = () => {
          const entry: VolunteerEntry = {
            id: `vol_${Date.now()}`,
            role: '',
            organization: '',
            dateRange: '',
            description: '',
          };
          onChangeData({ ...resumeData, volunteer: [...resumeData.volunteer, entry] });
        };

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#182536]">Volunteer Experience</h2>
              <Button variant="outline" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={addVol}>
                Add Entry
              </Button>
            </div>
            {resumeData.volunteer.length === 0 ? (
              <p className="text-sm text-[#687586]">No volunteer entries added yet.</p>
            ) : (
              <div className="space-y-3">
                {resumeData.volunteer.map((vol) => (
                  <div
                    key={vol.id}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={vol.role}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            volunteer: resumeData.volunteer.map((v) =>
                              v.id === vol.id ? { ...v, role: e.target.value } : v
                            ),
                          })
                        }
                        placeholder="Volunteer role"
                        className="flex-1 min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeData({
                            ...resumeData,
                            volunteer: resumeData.volunteer.filter((v) => v.id !== vol.id),
                          })
                        }
                        aria-label="Remove volunteer entry"
                        className="p-2 text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={vol.organization}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            volunteer: resumeData.volunteer.map((v) =>
                              v.id === vol.id ? { ...v, organization: e.target.value } : v
                            ),
                          })
                        }
                        placeholder="Organization"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                      <input
                        type="text"
                        value={vol.dateRange}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            volunteer: resumeData.volunteer.map((v) =>
                              v.id === vol.id ? { ...v, dateRange: e.target.value } : v
                            ),
                          })
                        }
                        placeholder="Date range"
                        className="min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={vol.description}
                      onChange={(e) =>
                        onChangeData({
                          ...resumeData,
                          volunteer: resumeData.volunteer.map((v) =>
                            v.id === vol.id ? { ...v, description: e.target.value } : v
                          ),
                        })
                      }
                      placeholder="Contribution details..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'references':
        return (
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-[#182536]">References</h2>
              <p className="text-xs text-[#687586] mt-0.5">
                Leave blank to omit, or include a brief note such as &ldquo;References available upon request.&rdquo;
              </p>
            </div>
            <textarea
              rows={3}
              value={resumeData.referencesNote}
              onChange={(e) => onChangeData({ ...resumeData, referencesNote: e.target.value })}
              placeholder="References available upon request."
              className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm"
            />
            {!resumeData.referencesNote && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  onChangeData({
                    ...resumeData,
                    referencesNote: 'References available upon request.',
                  })
                }
              >
                Use standard note
              </Button>
            )}
          </div>
        );
    }
  };

  // --- Design Customisation Panel ---
  const renderDesignPanel = () => (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#182536]">Template &amp; Design</h2>
          <p className="text-xs text-[#687586]">
            Visual changes update your live CV without altering your written content.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={() => onChangeDesign(createDefaultDesignSettings(activeTemplate.defaultAccent))}
        >
          Reset
        </Button>
      </div>

      {/* Quick In-Editor Template Switcher */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#182536]">
          Switch Template (8 layouts)
        </label>
        <div className="grid grid-cols-2 gap-2">
          {SEEKER_TEMPLATES.map((tpl) => {
            const active = tpl.id === templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChangeTemplate(tpl.id)}
                className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#142B4A] bg-[#F0F4F8] text-[#142B4A]'
                    : 'border-[#E2E8F0] bg-white text-[#4B5869] hover:border-[#CBD5E1]'
                }`}
              >
                <p className="text-xs font-semibold truncate">{tpl.name}</p>
                <p className="text-[11px] text-[#687586] truncate">
                  {tpl.supportsPhoto ? 'Photo optional' : 'Text-only'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        <p className="text-xs font-semibold text-[#182536]">Typography</p>
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs text-[#687586]">Font family</span>
            <span className="text-[11px] font-mono text-[#687586]">
              {FONT_FAMILY_OPTIONS.length} fonts
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {FONT_FAMILY_OPTIONS.map((opt) => {
              const selected = design.fontFamily === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDesign({ ...design, fontFamily: opt.id })}
                  className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                    selected
                      ? 'border-[#142B4A] bg-[#142B4A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#182536] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span
                    className="text-xs font-medium truncate"
                    style={{ fontFamily: opt.previewFont }}
                  >
                    {opt.label}
                  </span>
                  <span
                    className={`text-[10px] shrink-0 ${
                      selected ? 'text-white/80' : 'text-[#687586]'
                    }`}
                  >
                    {opt.category}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-xs text-[#687586] mb-1.5">Text size</span>
            <div className="grid grid-cols-3 gap-1">
              {(['compact', 'standard', 'comfortable'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeDesign({ ...design, fontSize: sz })}
                  className={`min-h-[34px] rounded-md border text-[11px] font-medium capitalize cursor-pointer ${
                    design.fontSize === sz
                      ? 'border-[#142B4A] bg-[#142B4A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#4B5869]'
                  }`}
                >
                  {sz === 'comfortable' ? 'Large' : sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-[#687586] mb-1.5">Heading style</span>
            <div className="grid grid-cols-3 gap-1">
              {(['clean', 'ruled', 'uppercase'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChangeDesign({ ...design, headingStyle: st })}
                  className={`min-h-[34px] rounded-md border text-[11px] font-medium capitalize cursor-pointer ${
                    design.headingStyle === st
                      ? 'border-[#142B4A] bg-[#142B4A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#4B5869]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Accent Color */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#182536]">Accent Color</span>
          <span className="text-[11px] font-mono uppercase text-[#687586]">
            {design.accentColor}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_SWATCHES.map((swatch) => {
            const selected = design.accentColor.toLowerCase() === swatch.value.toLowerCase();
            return (
              <button
                key={swatch.value}
                type="button"
                title={swatch.label}
                aria-label={`Select ${swatch.label} accent color`}
                onClick={() => onChangeDesign({ ...design, accentColor: swatch.value })}
                className={`h-7 w-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform ${
                  selected ? 'border-[#182536] scale-110 ring-2 ring-[#142B4A]/20' : 'border-white shadow-xs hover:scale-105'
                }`}
                style={{ backgroundColor: swatch.value }}
              >
                {selected && <Check className="h-3.5 w-3.5 text-white" />}
              </button>
            );
          })}

          <label
            className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#182536] hover:bg-[#F8FAFC] cursor-pointer"
            title="Pick a custom accent color"
          >
            <input
              type="color"
              aria-label="Choose custom accent color"
              value={/^#[0-9a-fA-F]{6}$/.test(design.accentColor) ? design.accentColor : '#142B4A'}
              onChange={(e) => onChangeDesign({ ...design, accentColor: e.target.value.toUpperCase() })}
              className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span>Custom</span>
          </label>
        </div>
      </div>

      {/* Spacing & Margins */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        <p className="text-xs font-semibold text-[#182536]">Layout &amp; Spacing</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <span className="block text-xs text-[#687586] mb-1">Line spacing</span>
            <select
              value={design.lineSpacing}
              onChange={(e) =>
                onChangeDesign({
                  ...design,
                  lineSpacing: e.target.value as ResumeDesignSettings['lineSpacing'],
                })
              }
              className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
            >
              <option value="tight">Tight</option>
              <option value="normal">Normal</option>
              <option value="relaxed">Relaxed</option>
            </select>
          </div>
          <div>
            <span className="block text-xs text-[#687586] mb-1">Section gap</span>
            <select
              value={design.sectionSpacing}
              onChange={(e) =>
                onChangeDesign({
                  ...design,
                  sectionSpacing: e.target.value as ResumeDesignSettings['sectionSpacing'],
                })
              }
              className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="airy">Airy</option>
            </select>
          </div>
          <div>
            <span className="block text-xs text-[#687586] mb-1">Page margins</span>
            <select
              value={design.pageMargins}
              onChange={(e) =>
                onChangeDesign({
                  ...design,
                  pageMargins: e.target.value as ResumeDesignSettings['pageMargins'],
                })
              }
              className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs"
            >
              <option value="narrow">Narrow</option>
              <option value="standard">Standard</option>
              <option value="wide">Wide</option>
            </select>
          </div>
        </div>
      </div>

      {/* Photo Display Controls */}
      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#182536]">Photograph Display</p>
            <p className="text-[11px] text-[#687586]">
              {activeTemplate.supportsPhoto
                ? 'Optional on this template'
                : 'Not used in text-only templates'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Camera className="h-3.5 w-3.5" />}
            onClick={() => setPhotoModalOpen(true)}
          >
            {resumeData.personal.photoUrl ? 'Manage' : 'Upload'}
          </Button>
        </div>

        {activeTemplate.supportsPhoto && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-[#4B5869] cursor-pointer">
              <input
                type="checkbox"
                checked={design.showPhoto}
                onChange={(e) => onChangeDesign({ ...design, showPhoto: e.target.checked })}
                className="rounded border-[#CBD5E1] accent-[#142B4A]"
              />
              Show photograph when uploaded
            </label>

            {templateId !== 'creative-professional' && design.showPhoto && (
              <div className="inline-flex rounded-lg border border-[#CBD5E1] p-0.5 bg-[#F8FAFC]">
                {(['top-left', 'top-right'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onChangeDesign({ ...design, photoPosition: pos })}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                      design.photoPosition === pos
                        ? 'bg-white text-[#182536] shadow-xs'
                        : 'text-[#687586]'
                    }`}
                  >
                    {pos === 'top-left' ? 'Left' : 'Right'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // --- Save Status Text ---
  const renderSaveStatus = () => {
    if (saveState === 'offline') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
          <WifiOff className="h-3.5 w-3.5" />
          Offline — changes pending sync
        </span>
      );
    }
    if (saveState === 'error') {
      return (
        <span className="text-xs font-medium text-[#B91C1C]">
          Save failed — retry below
        </span>
      );
    }
    if (saveState === 'saving') {
      return <span className="text-xs text-[#34577D]">Saving changes...</span>;
    }
    if (saveState === 'pending' || (!autosaveEnabled && hasUnsavedChanges)) {
      return (
        <span className="text-xs font-medium text-[#B45309]">
          {autosaveEnabled ? 'Pending changes...' : 'Pending changes (Autosave off)'}
        </span>
      );
    }
    if (saveState === 'saved' || lastSavedAt) {
      const formattedTime = lastSavedAt
        ? new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      return (
        <span className="inline-flex items-center gap-1 text-xs text-[#287653] font-medium">
          <Check className="h-3.5 w-3.5" />
          Saved{formattedTime ? ` · ${formattedTime}` : ''}
        </span>
      );
    }
    return <span className="text-xs text-[#6B7280]">Ready to edit</span>;
  };

  const activeTargetIndex = targetList.indexOf(activeTarget);

  return (
    <div className="space-y-4">
      {/* Top Editor Action Bar */}
      <Card padding="sm" className="px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
            <div className="min-w-0 flex-1 max-w-sm">
              <label htmlFor="editor-cv-title" className="sr-only">
                CV Title
              </label>
              <input
                id="editor-cv-title"
                type="text"
                maxLength={140}
                value={resumeTitle}
                onChange={(e) => onChangeTitle(e.target.value)}
                placeholder="Untitled CV"
                className="w-full min-h-[38px] rounded-lg border border-transparent hover:border-[#E3E8EF] focus:border-[#142B4A] bg-transparent focus:bg-white px-2.5 text-base font-semibold text-[#172536] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#6B7280] pl-2.5 lg:border-l lg:border-[#E3E8EF]">
              <span>{activeTemplate.name}</span>
              <span aria-hidden="true">·</span>
              {renderSaveStatus()}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-[#E3E8EF] bg-white"
              role="group"
              aria-label="Edit history"
            >
              <button
                type="button"
                onClick={handleUndo}
                disabled={past.length === 0}
                title="Undo"
                aria-label="Undo last edit"
                className="inline-flex items-center gap-1 px-2.5 min-h-[34px] text-xs font-medium text-[#172536] hover:bg-[#F3F5F8] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed rounded-l-lg"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <span className="h-4 w-px bg-[#E3E8EF]" aria-hidden="true" />
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                title="Redo"
                aria-label="Redo edit"
                className="inline-flex items-center gap-1 px-2.5 min-h-[34px] text-xs font-medium text-[#172536] hover:bg-[#F3F5F8] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed rounded-r-lg"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>

            {(saveState === 'error' ||
              saveState === 'offline' ||
              saveState === 'pending' ||
              !autosaveEnabled ||
              hasUnsavedChanges) && (
              <Button
                variant={saveState === 'error' ? 'danger' : 'primary'}
                size="sm"
                isLoading={saveState === 'saving'}
                leftIcon={
                  saveState === 'error' ? (
                    <RefreshCw className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => void onManualSave()}
              >
                {saveState === 'error' ? 'Retry Save' : 'Save Now'}
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              leftIcon={<LayoutTemplate className="h-3.5 w-3.5" />}
              onClick={() => onNavigate('templates')}
            >
              Gallery
            </Button>

            <Button
              variant="outline"
              size="sm"
              leftIcon={<MessageSquareText className="h-3.5 w-3.5" />}
              onClick={() => onNavigate('builder')}
            >
              AI Builder
            </Button>

            <Button
              variant="primary"
              size="sm"
              isLoading={isExportingPdf}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleDownloadPdf()}
            >
              Download PDF
            </Button>
          </div>
        </div>
      </Card>

      {pdfNotice && (
        <StatusBanner
          tone="success"
          title="PDF exported"
          description={`${pdfNotice} — text remains selectable and searchable.`}
          onDismiss={() => setPdfNotice(null)}
        />
      )}

      {pdfError && (
        <StatusBanner
          tone="error"
          title="PDF export failed"
          description={pdfError}
          onDismiss={() => setPdfError(null)}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleDownloadPdf()}
            >
              Retry PDF
            </Button>
          }
        />
      )}

      {aiError && (
        <StatusBanner
          tone="error"
          title="AI writing hint unavailable"
          description={aiError}
          onDismiss={() => setAiError(null)}
        />
      )}

      {/* Mobile 3-Tab Switcher (< md) */}
      <div
        className="md:hidden grid grid-cols-3 gap-1 rounded-xl bg-[#E9EEF4] p-1"
        role="tablist"
        aria-label="Resume editor panels"
      >
        {(
          [
            { id: 'sections', label: 'Sections' },
            { id: 'edit', label: 'Edit' },
            { id: 'preview', label: 'Preview' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mobileTab === tab.id}
            onClick={() => setMobileTab(tab.id)}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mobileTab === tab.id
                ? 'bg-white text-[#142B4A] shadow-xs'
                : 'text-[#687586] hover:text-[#182536]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tablet 2-Mode Switcher (md to < xl) */}
      <div
        className="hidden md:grid xl:hidden grid-cols-2 gap-1 rounded-xl bg-[#E9EEF4] p-1"
        role="tablist"
        aria-label="Tablet editor view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tabletMode === 'workspace'}
          onClick={() => setTabletMode('workspace')}
          className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            tabletMode === 'workspace'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-[#687586] hover:text-[#182536]'
          }`}
        >
          Sections &amp; Editor
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabletMode === 'preview'}
          onClick={() => setTabletMode('preview')}
          className={`min-h-[42px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            tabletMode === 'preview'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-[#687586] hover:text-[#182536]'
          }`}
        >
          Document Preview
        </button>
      </div>

      {/* Adaptive Workspace: 3-tab mobile, 2-panel tablet, 3-panel desktop */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Sections Navigator, Reorder, Visibility & Custom Sections */}
        <div
          className={`${
            mobileTab === 'sections' ? 'block' : 'hidden'
          } ${
            tabletMode === 'workspace' ? 'md:block md:col-span-4' : 'md:hidden'
          } xl:block xl:col-span-3 space-y-3`}
        >
          <Card padding="sm" className="p-3 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-[#182536]">CV Sections</h2>
              <span className="text-xs text-[#687586] font-mono tabular-nums">
                {sectionOrder.length - hiddenSet.size + customSections.filter((s) => !s.hidden).length} visible
              </span>
            </div>

            <ul className="space-y-1">
              {sectionOrder.map((key, idx) => {
                const isActive = centreMode === 'content' && activeTarget === key;
                const isHidden = hiddenSet.has(key);
                const isPinned = key === 'personal';

                return (
                  <li
                    key={key}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 border transition-colors ${
                      isActive
                        ? 'border-[#142B4A] bg-[#F0F4F8]'
                        : 'border-transparent hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTarget(key);
                        setCentreMode('content');
                        setMobileTab('edit');
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p
                        className={`text-xs font-semibold truncate ${
                          isHidden ? 'text-[#94A3B8] line-through' : 'text-[#182536]'
                        }`}
                      >
                        {SECTION_LABELS[key]}
                      </p>
                      <p className="text-[11px] text-[#687586] font-mono tabular-nums">
                        {isHidden ? 'Hidden' : getSectionCountText(key, resumeData)}
                      </p>
                    </button>

                    {!isPinned && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx <= 1}
                          onClick={() => moveStandardSection(key, 'up')}
                          aria-label={`Move ${SECTION_LABELS[key]} up`}
                          className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sectionOrder.length - 1}
                          onClick={() => moveStandardSection(key, 'down')}
                          aria-label={`Move ${SECTION_LABELS[key]} down`}
                          className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionVisibility(key)}
                          aria-label={
                            isHidden
                              ? `Show ${SECTION_LABELS[key]}`
                              : `Hide ${SECTION_LABELS[key]}`
                          }
                          className="p-1 text-[#687586] hover:text-[#142B4A] cursor-pointer"
                        >
                          {isHidden ? (
                            <EyeOff className="h-3.5 w-3.5 text-[#94A3B8]" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Custom Sections */}
            <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-[#182536]">Custom Sections</span>
                <button
                  type="button"
                  onClick={() => setAddingCustomSection((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {addingCustomSection && (
                <form onSubmit={handleAddCustomSection} className="space-y-2 px-1">
                  <input
                    type="text"
                    value={newCustomTitle}
                    onChange={(e) => setNewCustomTitle(e.target.value)}
                    placeholder="e.g., Publications, Awards"
                    className="w-full min-h-[36px] rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
                  />
                  <div className="flex gap-1.5">
                    <Button type="submit" variant="primary" size="sm" className="flex-1">
                      Create
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAddingCustomSection(false);
                        setNewCustomTitle('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {customSections.length === 0 && !addingCustomSection && (
                <p className="px-1 text-xs text-[#687586]">
                  Add custom sections like Publications, Awards, or Speaking.
                </p>
              )}

              {customSections.length > 0 && (
                <ul className="space-y-1">
                  {customSections.map((sec, idx) => {
                    const target: ActiveSectionTarget = `custom:${sec.id}`;
                    const isActive = centreMode === 'content' && activeTarget === target;
                    return (
                      <li
                        key={sec.id}
                        className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 border ${
                          isActive
                            ? 'border-[#142B4A] bg-[#F0F4F8]'
                            : 'border-transparent hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTarget(target);
                            setCentreMode('content');
                            setMobileTab('edit');
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p
                            className={`text-xs font-semibold truncate ${
                              sec.hidden ? 'text-[#94A3B8] line-through' : 'text-[#182536]'
                            }`}
                          >
                            {sec.title}
                          </p>
                          <p className="text-[11px] text-[#687586] font-mono tabular-nums">
                            {sec.hidden ? 'Hidden' : `${sec.entries.length} entries`}
                          </p>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveCustomSection(sec.id, 'up')}
                            aria-label={`Move ${sec.title} up`}
                            className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === customSections.length - 1}
                            onClick={() => moveCustomSection(sec.id, 'down')}
                            aria-label={`Move ${sec.title} down`}
                            className="p-1 text-[#687586] hover:text-[#182536] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCustomVisibility(sec.id)}
                            aria-label={sec.hidden ? `Show ${sec.title}` : `Hide ${sec.title}`}
                            className="p-1 text-[#687586] hover:text-[#142B4A] cursor-pointer"
                          >
                            {sec.hidden ? (
                              <EyeOff className="h-3.5 w-3.5 text-[#94A3B8]" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCustomSection(sec.id)}
                            aria-label={`Delete ${sec.title}`}
                            className="p-1 text-[#687586] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>

        {/* CENTRE PANEL: Content Editor + Design Customisation */}
        <div
          className={`${
            mobileTab === 'edit' ? 'block' : 'hidden'
          } ${
            tabletMode === 'workspace' ? 'md:block md:col-span-8' : 'md:hidden'
          } xl:block xl:col-span-4`}
        >
          <Card padding="md" className="space-y-5">
            {/* Mode Switcher: Edit Content vs Design & Layout */}
            <div
              className="grid grid-cols-2 gap-1 rounded-lg bg-[#E9EEF4] p-1"
              role="group"
              aria-label="Editor panel mode"
            >
              <button
                type="button"
                onClick={() => setCentreMode('content')}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  centreMode === 'content'
                    ? 'bg-white text-[#142B4A] shadow-xs'
                    : 'text-[#687586] hover:text-[#182536]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Edit Content</span>
              </button>
              <button
                type="button"
                onClick={() => setCentreMode('design')}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  centreMode === 'design'
                    ? 'bg-white text-[#142B4A] shadow-xs'
                    : 'text-[#687586] hover:text-[#182536]'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Design &amp; Template</span>
              </button>
            </div>

            {centreMode === 'content' ? (
              <div className="space-y-5">
                {renderSectionEditor()}

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeTargetIndex <= 0}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (activeTargetIndex > 0) {
                        setActiveTarget(targetList[activeTargetIndex - 1]);
                      }
                    }}
                  >
                    Prev section
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeTargetIndex === -1 || activeTargetIndex >= targetList.length - 1}
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (activeTargetIndex >= 0 && activeTargetIndex < targetList.length - 1) {
                        setActiveTarget(targetList[activeTargetIndex + 1]);
                      }
                    }}
                  >
                    Next section
                  </Button>
                </div>
              </div>
            ) : (
              renderDesignPanel()
            )}
          </Card>
        </div>

        {/* RIGHT PANEL: Live Document Preview with Zoom, Screen Mode & Page Switcher */}
        <div
          className={`${
            mobileTab === 'preview' ? 'block' : 'hidden'
          } ${
            tabletMode === 'preview' ? 'md:block md:col-span-12' : 'md:hidden'
          } xl:block xl:col-span-5 xl:sticky xl:top-20`}
        >
          <Card padding="none" className="overflow-hidden">
            {/* Preview Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EF] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('a4')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    previewViewport === 'a4'
                      ? 'bg-white text-[#142B4A] border border-[#E3E8EF]'
                      : 'text-[#6B7280] hover:text-[#172536]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>A4 Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('compact')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    previewViewport === 'compact'
                      ? 'bg-white text-[#142B4A] border border-[#E3E8EF]'
                      : 'text-[#6B7280] hover:text-[#172536]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Compact</span>
                </button>

                <label htmlFor="preview-template-switcher" className="sr-only">
                  Switch resume template
                </label>
                <select
                  id="preview-template-switcher"
                  value={templateId}
                  onChange={(e) => onChangeTemplate(e.target.value as TemplateId)}
                  className="min-h-[28px] rounded-md border border-[#E3E8EF] bg-white px-2 py-0.5 text-xs font-medium text-[#172536] focus:border-[#142B4A] focus:outline-none cursor-pointer"
                >
                  {SEEKER_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Multi-page Switcher */}
              <div className="flex items-center gap-1 text-xs text-[#4B5869]">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => jumpToPage(currentPage - 1)}
                  aria-label="Previous page"
                  className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono tabular-nums px-1 whitespace-nowrap">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => jumpToPage(currentPage + 1)}
                  aria-label="Next page"
                  className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Zoom Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoomMode((z) => {
                      const curr = z === 'fit' ? fitScale : z;
                      return Math.max(0.35, Number((curr - 0.1).toFixed(2)));
                    })
                  }
                  aria-label="Zoom out"
                  className="p-1.5 rounded hover:bg-[#E2E8F0] text-[#4B5869] cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomMode('fit')}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer ${
                    zoomMode === 'fit'
                      ? 'bg-[#142B4A] text-white'
                      : 'text-[#4B5869] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {zoomMode === 'fit' ? 'Fit' : `${Math.round(effectiveScale * 100)}%`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoomMode((z) => {
                      const curr = z === 'fit' ? fitScale : z;
                      return Math.min(1.1, Number((curr + 0.1).toFixed(2)));
                    })
                  }
                  aria-label="Zoom in"
                  className="p-1.5 rounded hover:bg-[#E2E8F0] text-[#4B5869] cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Live Scaled Resume Sheet */}
            <div ref={previewOuterRef} className="bg-[#EEF2F7] p-3">
              <div
                ref={previewScrollRef}
                className="max-h-[75vh] overflow-auto flex justify-center"
              >
                <div
                  style={{
                    width: `${scaledWidth}px`,
                    height: `${scaledHeight}px`,
                  }}
                  className="relative shrink-0 shadow-sm border border-[#CBD5E1] bg-white"
                >
                  <div
                    ref={documentMeasureRef}
                    className="origin-top-left relative"
                    style={{
                      width: `${docBaseWidth}px`,
                      transform: `scale(${effectiveScale})`,
                    }}
                  >
                    <ResumeDocumentRenderer
                      templateId={templateId}
                      data={resumeData}
                      design={design}
                    />

                    {/* Subtle A4 Page Boundary Indicators when multi-page */}
                    {totalPages > 1 &&
                      Array.from({ length: totalPages - 1 }, (_, i) => (
                        <div
                          key={i}
                          style={{ top: `${(i + 1) * pageHeightPx}px` }}
                          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-[#94A3B8]/80 flex justify-end pr-3"
                        >
                          <span className="-mt-2.5 bg-[#F3F5F8] px-2 text-[10px] font-mono text-[#687586] border border-[#CBD5E1] rounded">
                            Page {i + 2}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <PhotoUploadModal
        isOpen={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        currentPhotoUrl={resumeData.personal.photoUrl}
        onSavePhoto={(photoUrl) =>
          onChangeData({
            ...resumeData,
            personal: { ...resumeData.personal, photoUrl },
          })
        }
        onRemovePhoto={() =>
          onChangeData({
            ...resumeData,
            personal: { ...resumeData.personal, photoUrl: '' },
          })
        }
      />
    </div>
  );
}
