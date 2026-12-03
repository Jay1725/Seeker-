import React, { useEffect, useRef, useState } from 'react';
import { createDefaultDesignSettings } from '../../lib/resumeDefaults';
import type { ResumeData, ResumeDesignSettings, TemplateId } from '../../types/seeker';
import { ResumeDocumentRenderer } from './ResumeDocumentRenderer';

interface ScaledResumeThumbnailProps {
  templateId: TemplateId;
  data: ResumeData;
  design?: ResumeDesignSettings;
  accentFallback?: string;
  showPhotoPlaceholder?: boolean;
  aspectClass?: string;
}

export function ScaledResumeThumbnail({
  templateId,
  data,
  design,
  accentFallback = '#142B4A',
  showPhotoPlaceholder = false,
  aspectClass = 'aspect-[3/4]',
}: ScaledResumeThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / 794);
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectiveDesign = design ?? createDefaultDesignSettings(accentFallback);

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${aspectClass} overflow-hidden bg-white rounded-md border border-[#E3E8EF] shadow-xs`}
    >
      <div
        className="origin-top-left pointer-events-none select-none"
        style={{
          width: '794px',
          transform: `scale(${scale})`,
        }}
      >
        <ResumeDocumentRenderer
          templateId={templateId}
          data={data}
          design={effectiveDesign}
          showPhotoPlaceholder={showPhotoPlaceholder}
        />
      </div>
    </div>
  );
}

interface ScaledResumeModalPreviewProps {
  templateId: TemplateId;
  data: ResumeData;
  design?: ResumeDesignSettings;
  accentFallback?: string;
  showPhotoPlaceholder?: boolean;
}

export function ScaledResumeModalPreview({
  templateId,
  data,
  design,
  accentFallback = '#142B4A',
  showPhotoPlaceholder = false,
}: ScaledResumeModalPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.54);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(Math.min(1, width / 794));
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectiveDesign = design ?? createDefaultDesignSettings(accentFallback);

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <div style={{ height: `${Math.round(1123 * scale)}px` }} className="relative w-full">
        <div
          className="origin-top-left bg-white shadow-xs"
          style={{
            width: '794px',
            transform: `scale(${scale})`,
          }}
        >
          <ResumeDocumentRenderer
            templateId={templateId}
            data={data}
            design={effectiveDesign}
            showPhotoPlaceholder={showPhotoPlaceholder}
          />
        </div>
      </div>
    </div>
  );
}
