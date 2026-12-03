import React, { useState } from 'react';
import { Check, ArrowRight, Eye, Camera } from 'lucide-react';
import { SEEKER_TEMPLATES } from '../../data/templates';
import type {
  AppRoute,
  ResumeData,
  ResumeDesignSettings,
  TemplateDefinition,
  TemplateId,
} from '../../types/seeker';
import { countCapturedSections, createDefaultDesignSettings } from '../../lib/resumeDefaults';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';
import { SAMPLE_LAYOUT_DATA } from '../templates/ResumeDocumentRenderer';
import {
  ScaledResumeModalPreview,
  ScaledResumeThumbnail,
} from '../templates/ScaledResumeThumbnail';
import { PhotoUploadModal } from '../templates/PhotoUploadModal';

interface TemplatesViewProps {
  selectedTemplateId: TemplateId | null;
  activeResumeData: ResumeData;
  activeDesign: ResumeDesignSettings;
  onSelectTemplate: (templateId: TemplateId) => void;
  onUpdatePhoto: (photoUrl: string) => void;
  onNavigate: (route: AppRoute) => void;
}

type PhotoFilter = 'all' | 'photo' | 'no-photo';

export function TemplatesView({
  selectedTemplateId,
  activeResumeData,
  activeDesign,
  onSelectTemplate,
  onUpdatePhoto,
  onNavigate,
}: TemplatesViewProps) {
  const [filter, setFilter] = useState<PhotoFilter>('all');
  const [previewMode, setPreviewMode] = useState<'mine' | 'sample'>('mine');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateDefinition | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const hasUserData = countCapturedSections(activeResumeData).hasAnyContent;
  const effectiveData =
    hasUserData && previewMode === 'mine' ? activeResumeData : SAMPLE_LAYOUT_DATA;

  const visibleTemplates = SEEKER_TEMPLATES.filter((t) => {
    if (filter === 'photo') return t.supportsPhoto;
    if (filter === 'no-photo') return !t.supportsPhoto;
    return true;
  });

  const handleUseTemplate = (id: TemplateId) => {
    onSelectTemplate(id);
    onNavigate(hasUserData ? 'editor' : 'builder');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="CV Templates"
        description="Eight structurally distinct document layouts designed for different industries and career stages. Switching templates preserves all your information."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {hasUserData && (
              <div
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#E9EEF4] p-1"
                role="group"
                aria-label="Preview data source"
              >
                <button
                  type="button"
                  onClick={() => setPreviewMode('mine')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    previewMode === 'mine'
                      ? 'bg-white text-[#172536] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#172536]'
                  }`}
                >
                  My CV Data
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('sample')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    previewMode === 'sample'
                      ? 'bg-white text-[#172536] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#172536]'
                  }`}
                >
                  Sample Structure
                </button>
              </div>
            )}

            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#E9EEF4] p-1"
              role="group"
              aria-label="Filter templates by photograph support"
            >
              {(
                [
                  { id: 'all', label: 'All (8)' },
                  { id: 'photo', label: 'Photo Optional' },
                  { id: 'no-photo', label: 'Text-Only' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFilter(option.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filter === option.id
                      ? 'bg-white text-[#172536] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#172536]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <StatusBanner
          tone="info"
          title="Photograph expectations vary by region and industry"
          description="Uploading a photograph is always optional. Some countries and employers prefer text-only CVs, while others accept a professional headshot."
          className="flex-1"
        />
        <Button
          variant="outline"
          size="md"
          leftIcon={<Camera className="h-4 w-4" />}
          onClick={() => setPhotoModalOpen(true)}
        >
          {activeResumeData.personal.photoUrl ? 'Manage Photo' : 'Upload Photo (Optional)'}
        </Button>
      </div>

      {!hasUserData && (
        <p className="text-xs text-[#6B7280]">
          Showing sample layout structure. Once you add your information in the AI Resume Builder,
          every template preview automatically renders your real CV details.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {visibleTemplates.map((template) => {
          const isSelected = selectedTemplateId === template.id;
          const cardDesign: ResumeDesignSettings = {
            ...createDefaultDesignSettings(template.defaultAccent),
            ...activeDesign,
            accentColor: template.defaultAccent,
          };

          return (
            <Card
              key={template.id}
              padding="none"
              interactive
              className={`flex flex-col overflow-hidden transition-colors ${
                isSelected ? 'border-[#142B4A] ring-1 ring-[#142B4A]' : ''
              }`}
            >
              {/* Scaled Real Document Preview */}
              <div className="relative w-full bg-[#F3F5F8] border-b border-[#E3E8EF] p-3.5">
                <ScaledResumeThumbnail
                  templateId={template.id}
                  data={effectiveData}
                  design={cardDesign}
                  showPhotoPlaceholder={effectiveData === SAMPLE_LAYOUT_DATA}
                />
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(template)}
                  className="absolute bottom-5 right-5 inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium text-[#172536] shadow-xs hover:bg-white cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5 text-[#34577D]" />
                  <span>Inspect</span>
                </button>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                    <span>{template.supportsPhoto ? 'Photo optional' : 'Text-only layout'}</span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 font-medium text-[#287653]">
                        <Check className="h-3.5 w-3.5" />
                        Selected
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-[#172536]">
                    {template.name}
                  </h2>
                  <p className="mt-1.5 text-sm text-[#6B7280] leading-relaxed">
                    {template.description}
                  </p>
                  <p className="mt-2.5 text-xs text-[#4B5869] leading-relaxed">
                    <span className="font-medium text-[#172536]">Best for: </span>
                    {template.intendedUse}
                  </p>
                </div>

                <Button
                  variant={isSelected ? 'secondary' : 'primary'}
                  size="sm"
                  className="w-full"
                  onClick={() => handleUseTemplate(template.id)}
                  rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                >
                  {isSelected
                    ? hasUserData
                      ? 'Continue with Template'
                      : 'Start with Template'
                    : 'Select Template'}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Inspect Full Document Layout Modal */}
      <Modal
        isOpen={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate?.name ?? ''}
        description={previewTemplate?.intendedUse}
        maxWidth="2xl"
        footer={
          previewTemplate && (
            <>
              {previewTemplate.supportsPhoto && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Camera className="h-4 w-4" />}
                  onClick={() => {
                    setPreviewTemplate(null);
                    setPhotoModalOpen(true);
                  }}
                >
                  {activeResumeData.personal.photoUrl ? 'Edit Photo' : 'Add Photo'}
                </Button>
              )}
              <Button variant="outline" onClick={() => setPreviewTemplate(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const id = previewTemplate.id;
                  setPreviewTemplate(null);
                  handleUseTemplate(id);
                }}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Use This Template
              </Button>
            </>
          )
        }
      >
        {previewTemplate && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#E3E8EF] bg-[#F3F5F8] p-3">
              <ScaledResumeModalPreview
                templateId={previewTemplate.id}
                data={effectiveData}
                design={{
                  ...createDefaultDesignSettings(previewTemplate.defaultAccent),
                  ...activeDesign,
                  accentColor: previewTemplate.defaultAccent,
                }}
                showPhotoPlaceholder={effectiveData === SAMPLE_LAYOUT_DATA}
              />
            </div>
            <p className="text-xs text-[#6B7280]">
              <span className="font-medium text-[#172536]">Photograph support: </span>
              {previewTemplate.photoGuidance}
            </p>
          </div>
        )}
      </Modal>

      <PhotoUploadModal
        isOpen={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        currentPhotoUrl={activeResumeData.personal.photoUrl}
        onSavePhoto={onUpdatePhoto}
        onRemovePhoto={() => onUpdatePhoto('')}
      />
    </div>
  );
}
