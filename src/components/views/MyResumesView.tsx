import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  LayoutTemplate,
  MessageSquareText,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppRoute, ResumeRecord } from '../../types/seeker';
import { SEEKER_TEMPLATES } from '../../data/templates';
import { generateResumePdf } from '../../lib/pdfGenerator';
import {
  ScaledResumeModalPreview,
  ScaledResumeThumbnail,
} from '../templates/ScaledResumeThumbnail';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { Modal } from '../ui/Modal';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface MyResumesViewProps {
  resumes: ResumeRecord[];
  onOpenResume: (resumeId: string) => void;
  onRenameResume: (resumeId: string, newTitle: string) => Promise<void>;
  onDuplicateResume: (resume: ResumeRecord) => Promise<void>;
  onDeleteResume: (resumeId: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function MyResumesView({
  resumes,
  onOpenResume,
  onRenameResume,
  onDuplicateResume,
  onDeleteResume,
  onNavigate,
}: MyResumesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'ready'>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<ResumeRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResumeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    title: string;
    description: string;
  } | null>(null);

  const handleDownloadResume = async (resume: ResumeRecord) => {
    setExportingId(resume.id);
    setFeedback(null);
    try {
      await generateResumePdf({
        title: resume.title,
        templateId: resume.templateId,
        data: resume.data,
        design: resume.design,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'PDF download failed',
        description:
          err instanceof Error ? err.message : 'Unable to generate PDF for that resume.',
      });
    } finally {
      setExportingId(null);
    }
  };

  const startRename = (resume: ResumeRecord) => {
    setFeedback(null);
    setRenamingId(resume.id);
    setRenameValue(resume.title);
  };

  const cancelRename = () => {
    setRenamingId(null);
    setRenameValue('');
  };

  const submitRename = async (resumeId: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setFeedback({
        tone: 'error',
        title: 'Title required',
        description: 'Please enter a name for your CV before saving.',
      });
      return;
    }

    setSavingRename(true);
    setFeedback(null);
    try {
      await onRenameResume(resumeId, trimmed);
      setRenamingId(null);
      setRenameValue('');
      setFeedback({
        tone: 'success',
        title: 'CV renamed',
        description: `Updated title to "${trimmed}".`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'Unable to rename CV',
        description:
          err instanceof Error ? err.message : 'Please try saving the new name again.',
      });
    } finally {
      setSavingRename(false);
    }
  };

  const handleDuplicate = async (resume: ResumeRecord) => {
    setDuplicatingId(resume.id);
    setFeedback(null);
    try {
      await onDuplicateResume(resume);
      setFeedback({
        tone: 'success',
        title: 'CV duplicated',
        description: `Created an editable copy of "${resume.title}".`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'Unable to duplicate CV',
        description:
          err instanceof Error ? err.message : 'Please try duplicating this CV again.',
      });
    } finally {
      setDuplicatingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const removedTitle = deleteTarget.title;
      await onDeleteResume(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback({
        tone: 'success',
        title: 'CV deleted',
        description: `"${removedTitle}" has been removed from your workspace.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'Unable to delete CV',
        description:
          err instanceof Error ? err.message : 'Please try deleting this CV again.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const filteredResumes = resumes.filter((resume) => {
    const matchesQuery = resume.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || resume.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Resumes"
        description="Manage your saved CVs—preview, rename, duplicate, download PDFs, or open any draft in the editor."
        actions={
          <Button
            variant="primary"
            leftIcon={<MessageSquareText className="h-4 w-4" />}
            onClick={() => onNavigate('builder')}
          >
            Create New CV
          </Button>
        }
      />

      {feedback && (
        <StatusBanner
          tone={feedback.tone}
          title={feedback.title}
          description={feedback.description}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Search and Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved resumes..."
            aria-label="Search saved resumes"
            className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white pl-10 pr-4 text-sm text-[#172536] placeholder:text-[#9CA3AF] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
          />
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#E9EEF4] p-1 self-start"
          role="group"
          aria-label="Filter resumes by status"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'draft', label: 'Drafts' },
              { id: 'ready', label: 'Ready' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-[#172536] shadow-xs'
                  : 'text-[#6B7280] hover:text-[#172536]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredResumes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title={resumes.length === 0 ? 'No resumes created yet' : 'No matching resumes found'}
          description={
            resumes.length === 0
              ? 'Start by telling Seeker about your background in the AI Resume Builder. Once you review your details and pick a template, your saved CVs will appear here.'
              : 'Try adjusting your search term or status filter.'
          }
          primaryAction={{
            label: 'Build My Resume with AI',
            onClick: () => onNavigate('builder'),
            icon: <MessageSquareText className="h-4 w-4" />,
          }}
          secondaryAction={{
            label: 'Browse Templates',
            onClick: () => onNavigate('templates'),
            icon: <LayoutTemplate className="h-4 w-4" />,
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredResumes.map((resume) => {
            const tplDef = SEEKER_TEMPLATES.find((t) => t.id === resume.templateId);
            const templateName = tplDef?.name ?? resume.templateId;
            const isRenaming = renamingId === resume.id;

            return (
              <Card
                key={resume.id}
                padding="none"
                interactive
                className="flex flex-col overflow-hidden"
              >
                <div className="relative bg-[#F3F5F8] border-b border-[#E3E8EF] p-3">
                  <ScaledResumeThumbnail
                    templateId={resume.templateId}
                    data={resume.data}
                    design={resume.design}
                    accentFallback={tplDef?.defaultAccent}
                    aspectClass="aspect-[4/3]"
                  />
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(resume)}
                    className="absolute bottom-5 right-5 inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium text-[#172536] shadow-xs hover:bg-white cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#34577D]" />
                    <span>Preview</span>
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-[#6B7280] min-w-0">
                        <span className="truncate">{templateName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            resume.status === 'ready'
                              ? 'font-medium text-[#287653] shrink-0'
                              : 'text-[#34577D] shrink-0'
                          }
                        >
                          {resume.status === 'ready' ? 'Reviewed' : 'Draft'}
                        </span>
                      </div>

                      {!isRenaming && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startRename(resume)}
                            aria-label={`Rename ${resume.title}`}
                            title="Rename CV"
                            className="p-1.5 rounded-md text-[#6B7280] hover:text-[#142B4A] hover:bg-[#F3F5F8] transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(resume)}
                            disabled={duplicatingId === resume.id}
                            aria-label={`Duplicate ${resume.title}`}
                            title="Duplicate CV"
                            className="p-1.5 rounded-md text-[#6B7280] hover:text-[#142B4A] hover:bg-[#F3F5F8] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(resume)}
                            aria-label={`Delete ${resume.title}`}
                            title="Delete CV"
                            className="p-1.5 rounded-md text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitRename(resume.id);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') cancelRename();
                          }}
                          maxLength={140}
                          autoFocus
                          aria-label="New CV title"
                          className="flex-1 min-w-0 rounded-lg border border-[#142B4A] bg-white px-2.5 py-1.5 text-sm font-medium text-[#172536] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                        />
                        <button
                          type="submit"
                          disabled={savingRename}
                          aria-label="Save new CV title"
                          className="p-2 rounded-lg bg-[#142B4A] text-white hover:bg-[#1D3A61] cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          disabled={savingRename}
                          aria-label="Cancel rename"
                          className="p-2 rounded-lg border border-[#E3E8EF] text-[#6B7280] hover:text-[#172536] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <h2 className="text-base font-semibold text-[#172536] truncate">
                        {resume.title}
                      </h2>
                    )}

                    <p className="text-xs text-[#6B7280] font-mono tabular-nums">
                      Updated {new Date(resume.updatedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E3E8EF]">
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
                      onClick={() => void handleDownloadResume(resume)}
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

      {/* Preview CV Modal */}
      <Modal
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title={previewTarget?.title ?? 'CV Preview'}
        description={
          previewTarget
            ? `${
                SEEKER_TEMPLATES.find((t) => t.id === previewTarget.templateId)?.name ??
                previewTarget.templateId
              } · Last updated ${new Date(previewTarget.updatedAt).toLocaleDateString()}`
            : undefined
        }
        maxWidth="2xl"
        footer={
          previewTarget && (
            <>
              <Button variant="outline" onClick={() => setPreviewTarget(null)}>
                Close
              </Button>
              <Button
                variant="secondary"
                isLoading={exportingId === previewTarget.id}
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => void handleDownloadResume(previewTarget)}
              >
                Download PDF
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const id = previewTarget.id;
                  setPreviewTarget(null);
                  onOpenResume(id);
                }}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Open in Editor
              </Button>
            </>
          )
        }
      >
        {previewTarget && (
          <div className="rounded-lg border border-[#E3E8EF] bg-[#F3F5F8] p-3 sm:p-4">
            <ScaledResumeModalPreview
              templateId={previewTarget.templateId}
              data={previewTarget.data}
              design={previewTarget.design}
              accentFallback={
                SEEKER_TEMPLATES.find((t) => t.id === previewTarget.templateId)?.defaultAccent
              }
            />
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Delete this CV?"
        description="This action permanently removes the saved CV from your Seeker workspace."
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleting}
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => void confirmDelete()}
            >
              Delete CV
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5869] leading-relaxed">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-[#172536]">{deleteTarget?.title}</span>? This
          cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
