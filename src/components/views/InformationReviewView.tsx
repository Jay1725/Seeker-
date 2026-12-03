import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AIModelId,
  CertificationEntry,
  CustomSection,
  EducationEntry,
  LanguageEntry,
  ProjectEntry,
  ResumeData,
  SkillGroup,
  VolunteerEntry,
  WorkExperienceEntry,
} from '../../types/seeker';
import { requestTextRefinement } from '../../lib/aiClient';
import { Button } from '../ui/Button';
import { Card, CardHeader } from '../ui/Card';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface InformationReviewViewProps {
  resumeTitle: string;
  resumeData: ResumeData;
  saveState: 'idle' | 'saving' | 'saved' | 'error';
  selectedModel?: AIModelId;
  onChangeTitle: (title: string) => void;
  onChangeData: (nextData: ResumeData) => void;
  onBackToChat: () => void;
  onConfirmAndSelectTemplate: () => Promise<void>;
}

interface AiSuggestionState {
  targetKey: string;
  suggestion: string;
  onApply: (text: string) => void;
}

const INPUT_CLASS =
  'min-h-[38px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] placeholder:text-[#8A94A6] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15';

export function InformationReviewView({
  resumeTitle,
  resumeData,
  saveState,
  selectedModel = 'gemini-3.1-flash-lite',
  onChangeTitle,
  onChangeData,
  onBackToChat,
  onConfirmAndSelectTemplate,
}: InformationReviewViewProps) {
  const [confirming, setConfirming] = useState(false);
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingSuggestion, setPendingSuggestion] = useState<AiSuggestionState | null>(null);

  const handleRequestAiSuggestion = async (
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
      setAiError(err instanceof Error ? err.message : 'Unable to generate suggestion.');
    } finally {
      setAiLoadingKey(null);
    }
  };

  const renderSuggestionBox = (targetKey: string) => {
    if (!pendingSuggestion || pendingSuggestion.targetKey !== targetKey) return null;
    return (
      <div className="mt-3 rounded-lg border border-[#D4DFEB] bg-[#F3F5F8] p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-[#142B4A]">
          Reviewable AI suggestion (only applied if you accept)
        </p>
        <p className="text-sm text-[#172536] whitespace-pre-wrap leading-relaxed">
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
            Accept suggestion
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

  const updatePersonal = (field: keyof ResumeData['personal'], value: string) => {
    onChangeData({
      ...resumeData,
      personal: { ...resumeData.personal, [field]: value },
    });
  };

  const addExperience = () => {
    const next: WorkExperienceEntry = {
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
    onChangeData({ ...resumeData, experience: [...resumeData.experience, next] });
  };

  const updateExperience = (id: string, patch: Partial<WorkExperienceEntry>) => {
    onChangeData({
      ...resumeData,
      experience: resumeData.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const removeExperience = (id: string) => {
    onChangeData({
      ...resumeData,
      experience: resumeData.experience.filter((e) => e.id !== id),
    });
  };

  const addEducation = () => {
    const next: EducationEntry = {
      id: `edu_${Date.now()}`,
      institution: '',
      degree: '',
      fieldOfStudy: '',
      location: '',
      startDate: '',
      endDate: '',
      details: '',
    };
    onChangeData({ ...resumeData, education: [...resumeData.education, next] });
  };

  const updateEducation = (id: string, patch: Partial<EducationEntry>) => {
    onChangeData({
      ...resumeData,
      education: resumeData.education.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const removeEducation = (id: string) => {
    onChangeData({
      ...resumeData,
      education: resumeData.education.filter((e) => e.id !== id),
    });
  };

  const addSkillGroup = () => {
    const next: SkillGroup = {
      id: `skill_${Date.now()}`,
      category: 'Core Skills',
      items: [],
    };
    onChangeData({ ...resumeData, skills: [...resumeData.skills, next] });
  };

  const addProject = () => {
    const next: ProjectEntry = {
      id: `proj_${Date.now()}`,
      name: '',
      role: '',
      dateRange: '',
      url: '',
      description: '',
      highlights: [],
    };
    onChangeData({ ...resumeData, projects: [...resumeData.projects, next] });
  };

  const addCertification = () => {
    const next: CertificationEntry = {
      id: `cert_${Date.now()}`,
      name: '',
      issuer: '',
      issueDate: '',
      credentialId: '',
    };
    onChangeData({
      ...resumeData,
      certifications: [...resumeData.certifications, next],
    });
  };

  const addLanguage = () => {
    const next: LanguageEntry = {
      id: `lang_${Date.now()}`,
      language: '',
      proficiency: '',
    };
    onChangeData({ ...resumeData, languages: [...resumeData.languages, next] });
  };

  const addVolunteer = () => {
    const next: VolunteerEntry = {
      id: `vol_${Date.now()}`,
      role: '',
      organization: '',
      dateRange: '',
      description: '',
    };
    onChangeData({ ...resumeData, volunteer: [...resumeData.volunteer, next] });
  };

  const addCustomSection = () => {
    const next: CustomSection = {
      id: `custom_${Date.now()}`,
      title: '',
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
      customSections: [...(resumeData.customSections ?? []), next],
    });
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirmAndSelectTemplate();
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Review Your CV Information"
        description="Verify every detail Seeker organised from your conversation. Edit, add, or remove anything before selecting a template."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={onBackToChat}
            >
              Back to AI Chat
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={confirming}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => void handleConfirm()}
            >
              Confirm &amp; Choose Template
            </Button>
          </>
        }
      />

      {/* Save Status & Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
        <span>Step 2 of 4 · Information Review</span>
        <span>
          {saveState === 'saving'
            ? 'Saving changes...'
            : saveState === 'saved'
              ? 'All changes saved to your account'
              : saveState === 'error'
                ? 'Save failed — changes will retry on next edit'
                : 'Ready'}
        </span>
      </div>

      {aiError && (
        <StatusBanner
          tone="error"
          title="Suggestion unavailable"
          description={aiError}
          onDismiss={() => setAiError(null)}
        />
      )}

      {/* Resume Document Title */}
      <Card padding="md">
        <label htmlFor="review-resume-title" className="block text-sm font-semibold text-[#172536]">
          CV Title
        </label>
        <input
          id="review-resume-title"
          type="text"
          maxLength={140}
          value={resumeTitle}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="e.g., Graduate Accounting CV"
          className={`mt-1.5 w-full max-w-md min-h-[40px] ${INPUT_CLASS}`}
        />
      </Card>

      {/* 1. Personal Information */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Personal Information"
          description="Contact details shown at the top of your CV. Leave any optional fields blank if you prefer."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">Full Name</label>
            <input
              type="text"
              value={resumeData.personal.fullName}
              onChange={(e) => updatePersonal('fullName', e.target.value)}
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">
              Target Role / Headline
            </label>
            <input
              type="text"
              value={resumeData.personal.headline}
              onChange={(e) => updatePersonal('headline', e.target.value)}
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">Email</label>
            <input
              type="email"
              value={resumeData.personal.email}
              onChange={(e) => updatePersonal('email', e.target.value)}
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">Phone</label>
            <input
              type="text"
              value={resumeData.personal.phone}
              onChange={(e) => updatePersonal('phone', e.target.value)}
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">Location</label>
            <input
              type="text"
              value={resumeData.personal.location}
              onChange={(e) => updatePersonal('location', e.target.value)}
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">
              LinkedIn URL
            </label>
            <input
              type="text"
              value={resumeData.personal.linkedin}
              onChange={(e) => updatePersonal('linkedin', e.target.value)}
              placeholder="linkedin.com/in/your-name"
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#6B7280]">
              Portfolio / Website URL
            </label>
            <input
              type="text"
              value={resumeData.personal.website}
              onChange={(e) => updatePersonal('website', e.target.value)}
              placeholder="yourportfolio.com"
              className={`mt-1 w-full min-h-[40px] ${INPUT_CLASS}`}
            />
          </div>
        </div>
      </Card>

      {/* 2. Professional Summary */}
      <Card padding="lg" className="space-y-3">
        <CardHeader
          title="Professional Summary"
          action={
            resumeData.summary.trim() ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  isLoading={aiLoadingKey === 'summary'}
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() =>
                    void handleRequestAiSuggestion(
                      'summary',
                      'Professional Summary',
                      resumeData.summary,
                      'improve',
                      (suggested) => onChangeData({ ...resumeData, summary: suggested })
                    )
                  }
                >
                  Improve with AI
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={aiLoadingKey === 'summary'}
                  onClick={() =>
                    void handleRequestAiSuggestion(
                      'summary',
                      'Professional Summary',
                      resumeData.summary,
                      'concise',
                      (suggested) => onChangeData({ ...resumeData, summary: suggested })
                    )
                  }
                >
                  Make concise
                </Button>
              </div>
            ) : undefined
          }
        />
        <textarea
          rows={3}
          value={resumeData.summary}
          onChange={(e) => onChangeData({ ...resumeData, summary: e.target.value })}
          placeholder="Concise overview of your background, strengths, and career focus..."
          className={`w-full py-2.5 ${INPUT_CLASS}`}
        />
        {renderSuggestionBox('summary')}
      </Card>

      {/* 3. Work Experience & Internships */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Work Experience & Internships"
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addExperience}
            >
              Add Experience
            </Button>
          }
        />
        {resumeData.experience.length === 0 ? (
          <p className="text-sm text-[#6B7280]">
            No work experience entries yet. Students and recent graduates can leave this blank or
            add internships.
          </p>
        ) : (
          <div className="divide-y divide-[#E3E8EF] space-y-5">
            {resumeData.experience.map((exp, idx) => (
              <div key={exp.id} className={idx > 0 ? 'pt-5 space-y-3' : 'space-y-3'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#34577D]">
                    Role {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeExperience(exp.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={exp.jobTitle}
                    onChange={(e) => updateExperience(exp.id, { jobTitle: e.target.value })}
                    placeholder="Job title / Intern role"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.company}
                    onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                    placeholder="Organization / Company"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.startDate}
                    onChange={(e) => updateExperience(exp.id, { startDate: e.target.value })}
                    placeholder="Start date (e.g., Jun 2023)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={exp.endDate}
                    onChange={(e) => updateExperience(exp.id, { endDate: e.target.value })}
                    placeholder="End date or Present"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#6B7280]">
                      Responsibilities &amp; Highlights (one per line)
                    </label>
                    {(exp.summary || exp.highlights.length > 0) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        isLoading={aiLoadingKey === exp.id}
                        leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                        onClick={() => {
                          const combined = [exp.summary, ...exp.highlights]
                            .filter(Boolean)
                            .join('\n');
                          void handleRequestAiSuggestion(
                            exp.id,
                            `Work Experience (${exp.jobTitle || 'Role'})`,
                            combined,
                            'clarity',
                            (suggested) =>
                              updateExperience(exp.id, {
                                summary: '',
                                highlights: suggested
                                  .split('\n')
                                  .map((line) => line.replace(/^[-•*]\s*/, '').trim())
                                  .filter(Boolean),
                              })
                          );
                        }}
                      >
                        Improve clarity
                      </Button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={[exp.summary, ...exp.highlights].filter(Boolean).join('\n')}
                    onChange={(e) =>
                      updateExperience(exp.id, {
                        summary: '',
                        highlights: e.target.value
                          .split('\n')
                          .map((l) => l.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Key responsibilities and verified achievements..."
                    className={`w-full py-2 ${INPUT_CLASS}`}
                  />
                  {renderSuggestionBox(exp.id)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Education */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Education"
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addEducation}
            >
              Add Education
            </Button>
          }
        />
        {resumeData.education.length === 0 ? (
          <p className="text-sm text-[#6B7280]">No education entries added yet.</p>
        ) : (
          <div className="divide-y divide-[#E3E8EF] space-y-4">
            {resumeData.education.map((edu, idx) => (
              <div key={edu.id} className={idx > 0 ? 'pt-4 space-y-3' : 'space-y-3'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#34577D]">
                    Education {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeEducation(edu.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={edu.institution}
                    onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                    placeholder="University / Institution"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.degree}
                    onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                    placeholder="Degree or qualification (e.g., B.Sc.)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.fieldOfStudy}
                    onChange={(e) => updateEducation(edu.id, { fieldOfStudy: e.target.value })}
                    placeholder="Field of study (e.g., Accounting)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={edu.endDate}
                    onChange={(e) => updateEducation(edu.id, { endDate: e.target.value })}
                    placeholder="Graduation year or date range"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 5. Skills */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Skills"
          description="Separate individual skills with commas."
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addSkillGroup}
            >
              Add Skill Group
            </Button>
          }
        />
        {resumeData.skills.length === 0 ? (
          <p className="text-sm text-[#6B7280]">No skills added yet.</p>
        ) : (
          <div className="space-y-3">
            {resumeData.skills.map((group) => (
              <div
                key={group.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
              >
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
                  placeholder="Category"
                  className={`sm:col-span-4 ${INPUT_CLASS}`}
                />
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
                  placeholder="Excel, Bookkeeping, Financial Reporting"
                  className={`sm:col-span-7 ${INPUT_CLASS}`}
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
                  className="sm:col-span-1 flex items-center justify-center h-9 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 6. Projects, Certifications, Languages & Volunteer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Projects"
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={addProject}
              >
                Add
              </Button>
            }
          />
          {resumeData.projects.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No projects added.</p>
          ) : (
            <div className="space-y-3">
              {resumeData.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="space-y-2 border-t border-[#E3E8EF] pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={proj.name}
                      onChange={(e) =>
                        onChangeData({
                          ...resumeData,
                          projects: resumeData.projects.map((p) =>
                            p.id === proj.id ? { ...p, name: e.target.value } : p
                          ),
                        })
                      }
                      placeholder="Project name"
                      className={`flex-1 ${INPUT_CLASS}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeData({
                          ...resumeData,
                          projects: resumeData.projects.filter((p) => p.id !== proj.id),
                        })
                      }
                      className="px-2 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                      aria-label="Remove project"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={proj.description}
                    onChange={(e) =>
                      onChangeData({
                        ...resumeData,
                        projects: resumeData.projects.map((p) =>
                          p.id === proj.id ? { ...p, description: e.target.value } : p
                        ),
                      })
                    }
                    placeholder="Project summary"
                    className={`w-full py-2 ${INPUT_CLASS}`}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Certifications"
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={addCertification}
              >
                Add
              </Button>
            }
          />
          {resumeData.certifications.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No certifications added.</p>
          ) : (
            <div className="space-y-3">
              {resumeData.certifications.map((cert) => (
                <div
                  key={cert.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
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
                    placeholder="Certification name"
                    className={`sm:col-span-6 ${INPUT_CLASS}`}
                  />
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
                    className={`sm:col-span-5 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({
                        ...resumeData,
                        certifications: resumeData.certifications.filter((c) => c.id !== cert.id),
                      })
                    }
                    className="col-span-1 flex justify-center text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                    aria-label="Remove certification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Languages"
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={addLanguage}
              >
                Add
              </Button>
            }
          />
          {resumeData.languages.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No languages added.</p>
          ) : (
            <div className="space-y-2.5">
              {resumeData.languages.map((lang) => (
                <div
                  key={lang.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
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
                    className={`sm:col-span-6 ${INPUT_CLASS}`}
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
                    className={`sm:col-span-5 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({
                        ...resumeData,
                        languages: resumeData.languages.filter((l) => l.id !== lang.id),
                      })
                    }
                    className="col-span-1 flex justify-center text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                    aria-label="Remove language"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card padding="lg" className="space-y-4">
          <CardHeader
            title="Volunteer Experience"
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={addVolunteer}
              >
                Add
              </Button>
            }
          />
          {resumeData.volunteer.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No volunteer experience added.</p>
          ) : (
            <div className="space-y-3">
              {resumeData.volunteer.map((vol) => (
                <div
                  key={vol.id}
                  className="space-y-2 border-t border-[#E3E8EF] pt-3 first:border-t-0 first:pt-0"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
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
                      placeholder="Role"
                      className={`sm:col-span-5 ${INPUT_CLASS}`}
                    />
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
                      className={`sm:col-span-6 ${INPUT_CLASS}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChangeData({
                          ...resumeData,
                          volunteer: resumeData.volunteer.filter((v) => v.id !== vol.id),
                        })
                      }
                      className="col-span-1 flex justify-center text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                      aria-label="Remove volunteer entry"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* 7. Custom Sections */}
      <Card padding="lg" className="space-y-4">
        <CardHeader
          title="Additional Sections"
          description="Optional custom sections such as Publications, Awards, Teaching, or Professional Memberships."
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={addCustomSection}
            >
              Add Custom Section
            </Button>
          }
        />
        {(resumeData.customSections ?? []).length === 0 ? (
          <p className="text-sm text-[#6B7280]">No additional sections added.</p>
        ) : (
          <div className="space-y-4">
            {(resumeData.customSections ?? []).map((sec) => (
              <div
                key={sec.id}
                className="space-y-2 border-t border-[#E3E8EF] pt-3 first:border-t-0 first:pt-0"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sec.title}
                    onChange={(e) =>
                      onChangeData({
                        ...resumeData,
                        customSections: (resumeData.customSections ?? []).map((s) =>
                          s.id === sec.id ? { ...s, title: e.target.value } : s
                        ),
                      })
                    }
                    placeholder="Section heading (e.g., Publications or Awards)"
                    className={`flex-1 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeData({
                        ...resumeData,
                        customSections: (resumeData.customSections ?? []).filter(
                          (s) => s.id !== sec.id
                        ),
                      })
                    }
                    className="px-2 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                    aria-label="Remove custom section"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-2.5">
                  {sec.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={entry.heading}
                          onChange={(e) =>
                            onChangeData({
                              ...resumeData,
                              customSections: (resumeData.customSections ?? []).map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      entries: s.entries.map((en) =>
                                        en.id === entry.id ? { ...en, heading: e.target.value } : en
                                      ),
                                    }
                                  : s
                              ),
                            })
                          }
                          placeholder="Title / Heading"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={entry.subheading}
                          onChange={(e) =>
                            onChangeData({
                              ...resumeData,
                              customSections: (resumeData.customSections ?? []).map((s) =>
                                s.id === sec.id
                                  ? {
                                      ...s,
                                      entries: s.entries.map((en) =>
                                        en.id === entry.id
                                          ? { ...en, subheading: e.target.value }
                                          : en
                                      ),
                                    }
                                  : s
                              ),
                            })
                          }
                          placeholder="Organization / Date"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={entry.description}
                        onChange={(e) =>
                          onChangeData({
                            ...resumeData,
                            customSections: (resumeData.customSections ?? []).map((s) =>
                              s.id === sec.id
                                ? {
                                    ...s,
                                    entries: s.entries.map((en) =>
                                      en.id === entry.id
                                        ? { ...en, description: e.target.value }
                                        : en
                                    ),
                                  }
                                : s
                            ),
                          })
                        }
                        placeholder="Details..."
                        className={`w-full py-2 ${INPUT_CLASS}`}
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() =>
                      onChangeData({
                        ...resumeData,
                        customSections: (resumeData.customSections ?? []).map((s) =>
                          s.id === sec.id
                            ? {
                                ...s,
                                entries: [
                                  ...s.entries,
                                  {
                                    id: `entry_${Date.now()}`,
                                    heading: '',
                                    subheading: '',
                                    dateRange: '',
                                    description: '',
                                  },
                                ],
                              }
                            : s
                        ),
                      })
                    }
                  >
                    Add entry
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Bottom Confirmation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E3E8EF]">
        <Button
          variant="outline"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBackToChat}
        >
          Back to AI Chat
        </Button>
        <Button
          variant="primary"
          size="lg"
          isLoading={confirming}
          rightIcon={<ArrowRight className="h-4 w-4" />}
          onClick={() => void handleConfirm()}
        >
          Confirm &amp; Choose Template
        </Button>
      </div>
    </div>
  );
}
