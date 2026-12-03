import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  Lightbulb,
  MessageSquareText,
  Trash2,
} from 'lucide-react';
import {
  AIModelId,
  AIProviderStatus,
  AppRoute,
  JobAnalysisRecord,
  ResumeRecord,
} from '../../types/seeker';
import { MAX_JOB_DESCRIPTION_LENGTH } from '../../lib/firebase';
import { ModelSelector, ModelSetupNotice } from '../builder/ModelSelector';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface JobMatchingViewProps {
  resumes: ResumeRecord[];
  analyses: JobAnalysisRecord[];
  isAnalysing: boolean;
  analysisError: string | null;
  selectedModel: AIModelId;
  onChangeModel: (model: AIModelId) => void;
  providerStatus: AIProviderStatus;
  onRunAnalysis: (params: {
    resume: ResumeRecord;
    jobTitle: string;
    jobDescription: string;
  }) => Promise<string | null>;
  onDeleteAnalysis: (analysisId: string) => Promise<void>;
  onOpenResume: (resumeId: string) => void;
  onNavigate: (route: AppRoute) => void;
}

export function JobMatchingView({
  resumes,
  analyses,
  isAnalysing,
  analysisError,
  selectedModel,
  onChangeModel,
  providerStatus,
  onRunAnalysis,
  onDeleteAnalysis,
  onOpenResume,
  onNavigate,
}: JobMatchingViewProps) {
  const [selectedResumeId, setSelectedResumeId] = useState<string>(resumes[0]?.id ?? '');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(
    analyses[0]?.id ?? null
  );
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedResumeId && resumes.length > 0) {
      setSelectedResumeId(resumes[0].id);
    } else if (selectedResumeId && !resumes.some((r) => r.id === selectedResumeId)) {
      setSelectedResumeId(resumes[0]?.id ?? '');
    }
  }, [resumes, selectedResumeId]);

  useEffect(() => {
    if (!activeAnalysisId && analyses.length > 0) {
      setActiveAnalysisId(analyses[0].id);
    } else if (activeAnalysisId && !analyses.some((a) => a.id === activeAnalysisId)) {
      setActiveAnalysisId(analyses[0]?.id ?? null);
    }
  }, [analyses, activeAnalysisId]);

  const selectedResume = resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;
  const activeAnalysis = analyses.find((a) => a.id === activeAnalysisId) ?? analyses[0] ?? null;
  const activeLinkedResume = activeAnalysis
    ? resumes.find((r) => r.id === activeAnalysis.resumeId) ?? null
    : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (!selectedResume) {
      setLocalError('Please select a saved CV to compare.');
      return;
    }

    const trimmedJd = jobDescription.trim();
    if (trimmedJd.length < 20) {
      setLocalError('Please paste a job description of at least 20 characters.');
      return;
    }

    const createdId = await onRunAnalysis({
      resume: selectedResume,
      jobTitle: jobTitle.trim(),
      jobDescription: trimmedJd,
    });

    if (createdId) {
      setActiveAnalysisId(createdId);
      setJobTitle('');
      setJobDescription('');
    }
  };

  const alignmentTextColor = (level: string) => {
    if (level === 'Strong Fit') return 'text-[#287653]';
    if (level === 'Developing Fit') return 'text-[#B45309]';
    return 'text-[#34577D]';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Matching"
        description="Compare any saved CV against a real job description to inspect matched qualifications, missing requirements, and honest tailoring suggestions."
        actions={
          <ModelSelector
            id="job-matching-ai-model"
            selectedModel={selectedModel}
            onChangeModel={onChangeModel}
            providerStatus={providerStatus}
            disabled={isAnalysing}
          />
        }
      />

      <ModelSetupNotice
        selectedModel={selectedModel}
        providerStatus={providerStatus}
      />

      <StatusBanner
        tone="info"
        title="Recommendations only — not hiring guarantees"
        description="Alignment insights and tailoring suggestions are generated to help you highlight real, relevant experience. Always verify your CV wording before submitting an application."
      />

      {(localError || analysisError) && (
        <StatusBanner
          tone="error"
          title="Unable to run job match"
          description={localError || analysisError || 'Please try again.'}
        />
      )}

      {resumes.length === 0 ? (
        <EmptyState
          icon={<BriefcaseBusiness className="h-5 w-5" />}
          title="Create a CV first to run a job match"
          description="Once you have at least one saved CV in Seeker, you can select it here, paste a target job description, and review matched skills and missing requirements."
          primaryAction={{
            label: 'Build My Resume with AI',
            onClick: () => onNavigate('builder'),
            icon: <MessageSquareText className="h-4 w-4" />,
          }}
          secondaryAction={{
            label: 'View My Resumes',
            onClick: () => onNavigate('resumes'),
            icon: <FileText className="h-4 w-4" />,
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Match Form + Saved Analyses */}
          <div className="lg:col-span-5 space-y-6">
            <Card padding="lg">
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-base font-semibold text-[#172536]">
                  Compare CV &amp; Job Description
                </h2>

                <div>
                  <label
                    htmlFor="match-resume-select"
                    className="block text-xs font-medium text-[#4B5869] mb-1.5"
                  >
                    Select saved CV
                  </label>
                  <select
                    id="match-resume-select"
                    value={selectedResume?.id ?? ''}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    disabled={isAnalysing}
                    className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.status === 'ready' ? 'Reviewed' : 'Draft'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="match-job-title"
                    className="block text-xs font-medium text-[#4B5869] mb-1.5"
                  >
                    Target role title (optional)
                  </label>
                  <input
                    id="match-job-title"
                    type="text"
                    maxLength={140}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    disabled={isAnalysing}
                    placeholder="e.g. Junior Financial Analyst"
                    className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] placeholder:text-[#9CA3AF] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="match-job-description"
                      className="text-xs font-medium text-[#4B5869]"
                    >
                      Job description
                    </label>
                    <span className="text-xs text-[#6B7280] font-mono tabular-nums">
                      {jobDescription.length.toLocaleString()}/
                      {MAX_JOB_DESCRIPTION_LENGTH.toLocaleString()}
                    </span>
                  </div>
                  <textarea
                    id="match-job-description"
                    rows={7}
                    maxLength={MAX_JOB_DESCRIPTION_LENGTH}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    disabled={isAnalysing}
                    placeholder="Paste the full job posting—responsibilities, required skills, and qualifications..."
                    className="w-full rounded-xl border border-[#E3E8EF] bg-[#F8FAFC] px-3.5 py-3 text-sm text-[#172536] placeholder:text-[#9CA3AF] focus:bg-white focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15 resize-y"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full"
                  isLoading={isAnalysing}
                  disabled={!jobDescription.trim() || isAnalysing}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Analyse Match
                </Button>
              </form>
            </Card>

            {analyses.length > 0 && (
              <Card padding="md" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#172536]">
                    Saved Comparisons
                  </h2>
                  <span className="text-xs text-[#6B7280] font-mono tabular-nums">
                    {analyses.length}
                  </span>
                </div>
                <div className="divide-y divide-[#E3E8EF]">
                  {analyses.map((item) => {
                    const isActive = activeAnalysis?.id === item.id;
                    const linkedName =
                      resumes.find((r) => r.id === item.resumeId)?.title ?? 'Saved CV';
                    return (
                      <div
                        key={item.id}
                        className={`py-2.5 flex items-center justify-between gap-3 ${
                          isActive ? 'bg-[#F8FAFC] -mx-2 px-2 rounded-lg' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveAnalysisId(item.id)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="text-sm font-medium text-[#172536] truncate">
                            {item.jobTitle}
                          </p>
                          <p className="text-xs text-[#6B7280] truncate">
                            <span className={alignmentTextColor(item.parsedResult.alignmentLevel)}>
                              {item.parsedResult.alignmentLevel}
                            </span>{' '}
                            · {linkedName} ·{' '}
                            <span className="font-mono tabular-nums">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAnalysis(item.id)}
                          aria-label={`Delete analysis for ${item.jobTitle}`}
                          className="p-1.5 rounded-md text-[#6B7280] hover:text-[#B91C1C] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>

          {/* Right Column: Analysis Results */}
          <div className="lg:col-span-7">
            {isAnalysing ? (
              <Card padding="lg" className="space-y-4">
                <div className="flex items-center gap-3 text-sm font-medium text-[#172536]">
                  <span
                    className="h-4 w-4 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin"
                    aria-hidden="true"
                  />
                  <span>Comparing your CV qualifications against the job requirements...</span>
                </div>
                <div className="space-y-2.5 animate-pulse">
                  <div className="h-4 bg-[#E3E8EF] rounded w-2/3" />
                  <div className="h-4 bg-[#E3E8EF] rounded w-full" />
                  <div className="h-4 bg-[#E3E8EF] rounded w-5/6" />
                </div>
              </Card>
            ) : !activeAnalysis ? (
              <Card padding="lg" className="space-y-3">
                <h2 className="text-base font-semibold text-[#172536]">
                  Ready to evaluate your CV alignment
                </h2>
                <p className="text-sm text-[#4B5869] leading-relaxed">
                  Select a saved CV and paste a target job description on the left. Seeker will
                  highlight qualifications you already demonstrate, point out missing
                  requirements honestly, and suggest ways to tailor your phrasing without
                  inventing experience.
                </p>
              </Card>
            ) : (
              <Card padding="lg" className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E3E8EF]">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                      <span
                        className={`font-semibold ${alignmentTextColor(
                          activeAnalysis.parsedResult.alignmentLevel
                        )}`}
                      >
                        {activeAnalysis.parsedResult.alignmentLevel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeLinkedResume?.title ?? 'Saved CV'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(activeAnalysis.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h2 className="text-xl font-semibold text-[#172536]">
                      {activeAnalysis.jobTitle}
                    </h2>
                  </div>

                  {activeLinkedResume && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenResume(activeLinkedResume.id)}
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      Open CV in Editor
                    </Button>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#6B7280] mb-1.5">
                    Alignment Overview
                  </h3>
                  <p className="text-sm text-[#172536] leading-relaxed">
                    {activeAnalysis.parsedResult.overview}
                  </p>
                </div>

                {activeAnalysis.parsedResult.matchedQualifications.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E3E8EF]">
                    <h3 className="text-sm font-semibold text-[#172536]">
                      Matched Qualifications &amp; Evidence
                    </h3>
                    <ul className="space-y-2">
                      {activeAnalysis.parsedResult.matchedQualifications.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#172536] leading-relaxed"
                        >
                          <CheckCircle2
                            className="h-4 w-4 text-[#287653] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeAnalysis.parsedResult.missingRequirements.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E3E8EF]">
                    <h3 className="text-sm font-semibold text-[#172536]">
                      Missing or Under-Emphasized Requirements
                    </h3>
                    <ul className="space-y-2">
                      {activeAnalysis.parsedResult.missingRequirements.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#4B5869] leading-relaxed"
                        >
                          <AlertCircle
                            className="h-4 w-4 text-[#B45309] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeAnalysis.parsedResult.tailoringSuggestions.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#E3E8EF]">
                    <h3 className="text-sm font-semibold text-[#172536]">
                      Honest Tailoring Recommendations
                    </h3>
                    <ul className="space-y-2">
                      {activeAnalysis.parsedResult.tailoringSuggestions.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-[#172536] leading-relaxed"
                        >
                          <Lightbulb
                            className="h-4 w-4 text-[#34577D] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeAnalysis.parsedResult.keyTerms.length > 0 && (
                  <div className="pt-2 border-t border-[#E3E8EF]">
                    <h3 className="text-xs font-semibold text-[#6B7280] mb-1.5">
                      Key Terms in Job Description
                    </h3>
                    <p className="text-sm text-[#34577D] leading-relaxed">
                      {activeAnalysis.parsedResult.keyTerms.join(' · ')}
                    </p>
                  </div>
                )}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
