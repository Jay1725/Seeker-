import React from 'react';
import {
  Mail,
  Phone,
  MapPin,
  Globe,
  Linkedin,
} from 'lucide-react';
import type {
  ResumeData,
  ResumeDesignSettings,
  ResumeSectionKey,
  TemplateId,
} from '../../types/seeker';
import { createDefaultDesignSettings } from '../../lib/resumeDefaults';

export const SAMPLE_LAYOUT_DATA: ResumeData = {
  personal: {
    fullName: 'Your Full Name',
    headline: 'Target Role or Professional Title',
    email: 'email@example.com',
    phone: '+00 000 000 0000',
    location: 'City, Country',
    website: '',
    linkedin: 'linkedin.com/in/your-profile',
    photoUrl: '',
  },
  summary:
    'Concise professional summary highlighting your background, core strengths, and areas of focus. Replace or generate this automatically from your conversation with Seeker.',
  experience: [
    {
      id: 'sample_exp_1',
      jobTitle: 'Role Title',
      company: 'Organization Name',
      location: 'City',
      startDate: '2023',
      endDate: 'Present',
      isCurrent: true,
      summary: '',
      highlights: [
        'Primary responsibility or verified contribution described clearly and factually.',
        'Key collaboration, project delivery, or operational support outcome.',
      ],
    },
  ],
  education: [
    {
      id: 'sample_edu_1',
      institution: 'University or Institution',
      degree: 'Degree / Qualification',
      fieldOfStudy: 'Field of Study',
      location: 'City',
      startDate: '2019',
      endDate: '2023',
      details: 'Relevant coursework, honours, or academic focus.',
    },
  ],
  skills: [
    {
      id: 'sample_skill_1',
      category: 'Core Skills',
      items: ['Analytical Reporting', 'Project Coordination', 'Research', 'Communication'],
    },
  ],
  projects: [
    {
      id: 'sample_proj_1',
      name: 'Sample Project',
      role: 'Contributor',
      dateRange: '2023',
      url: '',
      description: 'Brief factual overview of the project scope, tools used, and outcome.',
      highlights: [],
    },
  ],
  certifications: [
    {
      id: 'sample_cert_1',
      name: 'Professional Certification',
      issuer: 'Issuing Body',
      issueDate: '2024',
      credentialId: '',
    },
  ],
  languages: [
    { id: 'sample_lang_1', language: 'English', proficiency: 'Fluent' },
  ],
  volunteer: [],
  referencesNote: 'References available upon request.',
  customSections: [],
  sectionOrder: [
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
  ],
  hiddenSections: [],
};

interface ResumeDocumentRendererProps {
  templateId: TemplateId;
  data: ResumeData;
  design?: ResumeDesignSettings;
  showPhotoPlaceholder?: boolean;
  className?: string;
}

function getFontStack(fontFamily: ResumeDesignSettings['fontFamily']): string {
  switch (fontFamily) {
    case 'serif':
      return 'Georgia, Cambria, "Times New Roman", Times, serif';
    case 'mono-accent':
      return '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    case 'inter':
      return '"Inter", ui-sans-serif, system-ui, sans-serif';
    case 'lato':
      return '"Lato", ui-sans-serif, system-ui, sans-serif';
    case 'manrope':
      return '"Manrope", ui-sans-serif, system-ui, sans-serif';
    case 'source-sans':
      return '"Source Sans 3", ui-sans-serif, system-ui, sans-serif';
    case 'lora':
      return '"Lora", Georgia, serif';
    case 'merriweather':
      return '"Merriweather", Georgia, serif';
    case 'garamond':
      return '"EB Garamond", Georgia, serif';
    case 'baskerville':
      return '"Libre Baskerville", Georgia, serif';
    case 'playfair':
      return '"Playfair Display", Georgia, serif';
    default:
      return '"DM Sans", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  }
}

function getFontSizes(size: ResumeDesignSettings['fontSize']) {
  switch (size) {
    case 'compact':
      return { base: '11.5px', h1: '22px', h2: '11px', sub: '12px' };
    case 'comfortable':
      return { base: '13.5px', h1: '26px', h2: '12.5px', sub: '14px' };
    default:
      return { base: '12.5px', h1: '24px', h2: '11.5px', sub: '13px' };
  }
}

function getLineHeight(spacing: ResumeDesignSettings['lineSpacing']): number {
  switch (spacing) {
    case 'tight':
      return 1.35;
    case 'relaxed':
      return 1.6;
    default:
      return 1.48;
  }
}

function getPadding(margins: ResumeDesignSettings['pageMargins']): string {
  switch (margins) {
    case 'narrow':
      return '32px';
    case 'wide':
      return '52px';
    default:
      return '42px';
  }
}

function getSectionGap(spacing: ResumeDesignSettings['sectionSpacing']): string {
  switch (spacing) {
    case 'compact':
      return '14px';
    case 'airy':
      return '24px';
    default:
      return '18px';
  }
}

function PhotoAvatar({
  photoUrl,
  fullName,
  shape = 'rounded',
  size = 68,
}: {
  photoUrl?: string;
  fullName: string;
  shape?: 'circle' | 'rounded' | 'square';
  size?: number;
}) {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const radiusClass =
    shape === 'circle' ? 'rounded-full' : shape === 'square' ? 'rounded-xs' : 'rounded-lg';

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'CV';

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={fullName ? `${fullName} portrait` : 'Profile photograph'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-cover shrink-0 border border-black/10 ${radiusClass}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`shrink-0 flex items-center justify-center bg-[#EEF2F7] text-[#142B4A] font-semibold text-sm border border-[#CBD5E1] ${radiusClass}`}
      aria-label="Photo placeholder"
    >
      {initials}
    </div>
  );
}

export function ResumeDocumentRenderer({
  templateId,
  data,
  design: providedDesign,
  showPhotoPlaceholder = false,
  className = '',
}: ResumeDocumentRendererProps) {
  const design = providedDesign ?? createDefaultDesignSettings();
  const hidden = new Set(data.hiddenSections ?? []);

  const isVisible = (key: ResumeSectionKey): boolean => !hidden.has(key);

  const fontStack = getFontStack(design.fontFamily);
  const sizes = getFontSizes(design.fontSize);
  const lineHeight = getLineHeight(design.lineSpacing);
  const pagePadding = getPadding(design.pageMargins);
  const sectionGap = getSectionGap(design.sectionSpacing);
  const accent = design.accentColor || '#142B4A';

  const p = data.personal;
  const contactItems: Array<{ icon: React.ReactNode; text: string }> = [];
  if (p.email) contactItems.push({ icon: <Mail className="h-3 w-3 shrink-0" />, text: p.email });
  if (p.phone) contactItems.push({ icon: <Phone className="h-3 w-3 shrink-0" />, text: p.phone });
  if (p.location) contactItems.push({ icon: <MapPin className="h-3 w-3 shrink-0" />, text: p.location });
  if (p.linkedin) contactItems.push({ icon: <Linkedin className="h-3 w-3 shrink-0" />, text: p.linkedin });
  if (p.website) contactItems.push({ icon: <Globe className="h-3 w-3 shrink-0" />, text: p.website });

  const sectionHeadingStyle: React.CSSProperties = {
    fontSize: sizes.h2,
    color: accent,
    letterSpacing: design.headingStyle === 'uppercase' ? '0.08em' : '0.03em',
    textTransform: design.headingStyle === 'clean' ? 'none' : 'uppercase',
    fontWeight: 700,
  };

  const renderSectionContent = (key: ResumeSectionKey) => {
    if (!isVisible(key)) return null;

    switch (key) {
      case 'summary':
        if (!data.summary) return null;
        return <p className="text-[#273445] whitespace-pre-wrap">{data.summary}</p>;

      case 'experience':
        if (data.experience.length === 0) return null;
        return (
          <div className="space-y-3">
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#182536]">{exp.jobTitle}</span>
                    {exp.company && (
                      <span className="text-[#4B5869]"> · {exp.company}</span>
                    )}
                    {exp.location && (
                      <span className="text-[#687586]"> ({exp.location})</span>
                    )}
                  </div>
                  {(exp.startDate || exp.endDate || exp.isCurrent) && (
                    <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                      {exp.startDate}
                      {exp.startDate && (exp.endDate || exp.isCurrent) ? ' – ' : ''}
                      {exp.isCurrent ? 'Present' : exp.endDate}
                    </span>
                  )}
                </div>
                {exp.summary && (
                  <p className="mt-1 text-[#273445] whitespace-pre-wrap">{exp.summary}</p>
                )}
                {exp.highlights.length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc list-inside text-[#273445]">
                    {exp.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'education':
        if (data.education.length === 0) return null;
        return (
          <div className="space-y-2.5">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#182536]">
                      {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') ||
                        edu.institution}
                    </span>
                    {edu.institution && (edu.degree || edu.fieldOfStudy) && (
                      <span className="text-[#4B5869]"> · {edu.institution}</span>
                    )}
                  </div>
                  {(edu.startDate || edu.endDate) && (
                    <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                      {[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}
                    </span>
                  )}
                </div>
                {edu.details && <p className="mt-0.5 text-[#4B5869]">{edu.details}</p>}
              </div>
            ))}
          </div>
        );

      case 'skills':
        if (data.skills.length === 0) return null;
        return (
          <div className="space-y-1.5">
            {data.skills.map((group) => (
              <div key={group.id} className="text-[#273445]">
                {group.category && (
                  <span className="font-semibold text-[#182536]">{group.category}: </span>
                )}
                <span>{group.items.join(', ')}</span>
              </div>
            ))}
          </div>
        );

      case 'projects':
        if (data.projects.length === 0) return null;
        return (
          <div className="space-y-2.5">
            {data.projects.map((proj) => (
              <div key={proj.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#182536]">{proj.name}</span>
                    {proj.role && <span className="text-[#4B5869]"> · {proj.role}</span>}
                  </div>
                  {proj.dateRange && (
                    <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                      {proj.dateRange}
                    </span>
                  )}
                </div>
                {proj.description && (
                  <p className="mt-0.5 text-[#273445]">{proj.description}</p>
                )}
                {proj.highlights.length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc list-inside text-[#273445]">
                    {proj.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'certifications':
        if (data.certifications.length === 0) return null;
        return (
          <div className="space-y-1.5">
            {data.certifications.map((cert) => (
              <div key={cert.id} className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-medium text-[#182536]">{cert.name}</span>
                  {cert.issuer && <span className="text-[#687586]"> · {cert.issuer}</span>}
                </div>
                {cert.issueDate && (
                  <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                    {cert.issueDate}
                  </span>
                )}
              </div>
            ))}
          </div>
        );

      case 'languages':
        if (data.languages.length === 0) return null;
        return (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#273445]">
            {data.languages.map((lang) => (
              <span key={lang.id}>
                <span className="font-medium text-[#182536]">{lang.language}</span>
                {lang.proficiency && (
                  <span className="text-[#687586]"> ({lang.proficiency})</span>
                )}
              </span>
            ))}
          </div>
        );

      case 'volunteer':
        if (data.volunteer.length === 0) return null;
        return (
          <div className="space-y-2">
            {data.volunteer.map((vol) => (
              <div key={vol.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#182536]">{vol.role}</span>
                    {vol.organization && (
                      <span className="text-[#4B5869]"> · {vol.organization}</span>
                    )}
                  </div>
                  {vol.dateRange && (
                    <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                      {vol.dateRange}
                    </span>
                  )}
                </div>
                {vol.description && <p className="mt-0.5 text-[#273445]">{vol.description}</p>}
              </div>
            ))}
          </div>
        );

      case 'references':
        if (!data.referencesNote) return null;
        return <p className="text-[#4B5869]">{data.referencesNote}</p>;

      default:
        return null;
    }
  };

  const SECTION_TITLES: Record<ResumeSectionKey, string> = {
    personal: 'Personal Information',
    summary: 'Professional Summary',
    experience: 'Work Experience',
    education: 'Education',
    skills: 'Skills',
    projects: 'Projects',
    certifications: 'Certifications',
    languages: 'Languages',
    volunteer: 'Volunteer Experience',
    references: 'References',
  };

  const renderStandardSection = (
    key: ResumeSectionKey,
    customTitle?: string,
    withRule = true
  ) => {
    const content = renderSectionContent(key);
    if (!content) return null;
    return (
      <section key={key} style={{ marginTop: sectionGap }}>
        <h2
          style={sectionHeadingStyle}
          className={withRule ? 'pb-1 mb-2 border-b border-[#CBD5E1]' : 'mb-1.5'}
        >
          {customTitle ?? SECTION_TITLES[key]}
        </h2>
        {content}
      </section>
    );
  };

  const renderCustomSections = (withRule = true) =>
    (data.customSections ?? []).map((sec) => {
      if (sec.hidden || !sec.entries || sec.entries.length === 0) return null;
      return (
        <section key={sec.id} style={{ marginTop: sectionGap }}>
          <h2
            style={sectionHeadingStyle}
            className={withRule ? 'pb-1 mb-2 border-b border-[#CBD5E1]' : 'mb-1.5'}
          >
            {sec.title}
          </h2>
          <div className="space-y-2">
            {sec.entries.map((entry) => (
              <div key={entry.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#182536]">{entry.heading}</span>
                    {entry.subheading && (
                      <span className="text-[#4B5869]"> · {entry.subheading}</span>
                    )}
                  </div>
                  {entry.dateRange && (
                    <span className="text-[11px] font-mono tabular-nums text-[#687586]">
                      {entry.dateRange}
                    </span>
                  )}
                </div>
                {entry.description && (
                  <p className="mt-0.5 text-[#273445]">{entry.description}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    });

  const orderedSections = (data.sectionOrder ?? SAMPLE_LAYOUT_DATA.sectionOrder).filter(
    (s) => s !== 'personal'
  );

  const showPhoto = design.showPhoto && (Boolean(p.photoUrl) || showPhotoPlaceholder);

  const baseStyle: React.CSSProperties = {
    fontFamily: fontStack,
    fontSize: sizes.base,
    lineHeight,
    color: '#182536',
  };

  // 1. CLASSIC PROFESSIONAL
  if (templateId === 'classic-professional') {
    return (
      <article
        style={{ ...baseStyle, padding: pagePadding }}
        className={`bg-white min-h-[1123px] w-full ${className}`}
      >
        <header className="text-center border-b-2 pb-4" style={{ borderColor: accent }}>
          <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold tracking-tight">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-1 text-[#4B5869] font-medium">{p.headline}</p>}
          {contactItems.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#4B5869]">
              {contactItems.map((c, idx) => (
                <span key={idx} className="inline-flex items-center gap-1">
                  {c.icon}
                  <span>{c.text}</span>
                </span>
              ))}
            </div>
          )}
        </header>

        <div>
          {orderedSections.map((sec) => renderStandardSection(sec, undefined, true))}
          {renderCustomSections(true)}
        </div>
      </article>
    );
  }

  // 2. MODERN CORPORATE (Full header banner + 2-column body + optional photo)
  if (templateId === 'modern-corporate') {
    const mainKeys: ResumeSectionKey[] = ['summary', 'experience', 'projects', 'volunteer'];
    const sideKeys: ResumeSectionKey[] = ['education', 'skills', 'certifications', 'languages', 'references'];

    return (
      <article style={baseStyle} className={`bg-white min-h-[1123px] w-full ${className}`}>
        <header
          style={{ backgroundColor: accent, padding: `${pagePadding}` }}
          className="text-white flex items-center justify-between gap-6"
        >
          {showPhoto && design.photoPosition === 'top-left' && (
            <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="rounded" size={76} />
          )}
          <div className="min-w-0 flex-1">
            <h1 style={{ fontSize: sizes.h1 }} className="font-bold tracking-tight">
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && <p className="mt-1 text-white/85 font-medium">{p.headline}</p>}
            {contactItems.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/85">
                {contactItems.map((c, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1">
                    {c.icon}
                    <span>{c.text}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          {showPhoto && design.photoPosition !== 'top-left' && (
            <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="rounded" size={76} />
          )}
        </header>

        <div
          style={{ padding: pagePadding }}
          className="grid grid-cols-12 gap-7 items-start"
        >
          <div className="col-span-8">
            {orderedSections
              .filter((k) => mainKeys.includes(k))
              .map((k) => renderStandardSection(k, undefined, true))}
            {renderCustomSections(true)}
          </div>
          <aside className="col-span-4 border-l border-[#E2E8F0] pl-5">
            {orderedSections
              .filter((k) => sideKeys.includes(k))
              .map((k) => renderStandardSection(k, undefined, false))}
          </aside>
        </div>
      </article>
    );
  }

  // 3. MINIMALIST (Swiss editorial left label column + spacious prose)
  if (templateId === 'minimalist') {
    return (
      <article
        style={{ ...baseStyle, padding: pagePadding }}
        className={`bg-white min-h-[1123px] w-full ${className}`}
      >
        <header className="pb-6 border-b border-[#E2E8F0]">
          <h1 style={{ fontSize: sizes.h1 }} className="font-semibold tracking-tight text-[#182536]">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-1 text-[#687586]">{p.headline}</p>}
          {contactItems.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#687586]">
              {contactItems.map((c, idx) => (
                <span key={idx}>{c.text}</span>
              ))}
            </div>
          )}
        </header>

        <div className="divide-y divide-[#F1F5F9]">
          {orderedSections.map((sec) => {
            const content = renderSectionContent(sec);
            if (!content) return null;
            return (
              <section
                key={sec}
                style={{ paddingTop: sectionGap, paddingBottom: sectionGap }}
                className="grid grid-cols-12 gap-4 items-start"
              >
                <h2
                  style={{ ...sectionHeadingStyle, color: '#6B7280' }}
                  className="col-span-3 pt-0.5"
                >
                  {SECTION_TITLES[sec]}
                </h2>
                <div className="col-span-9">{content}</div>
              </section>
            );
          })}
          {(data.customSections ?? [])
            .filter((sec) => !sec.hidden && sec.entries && sec.entries.length > 0)
            .map((sec) => (
              <section
                key={sec.id}
                style={{ paddingTop: sectionGap, paddingBottom: sectionGap }}
                className="grid grid-cols-12 gap-4 items-start"
              >
                <h2
                  style={{ ...sectionHeadingStyle, color: '#6B7280' }}
                  className="col-span-3 pt-0.5"
                >
                  {sec.title}
                </h2>
                <div className="col-span-9 space-y-2">
                  {sec.entries.map((entry) => (
                    <div key={entry.id}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <span className="font-semibold text-[#172536]">{entry.heading}</span>
                          {entry.subheading && (
                            <span className="text-[#4B5869]"> · {entry.subheading}</span>
                          )}
                        </div>
                        {entry.dateRange && (
                          <span className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                            {entry.dateRange}
                          </span>
                        )}
                      </div>
                      {entry.description && (
                        <p className="mt-0.5 text-[#273445]">{entry.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
        </div>
      </article>
    );
  }

  // 4. CREATIVE PROFESSIONAL (Tinted profile rail + bold narrative main column)
  if (templateId === 'creative-professional') {
    const railKeys: ResumeSectionKey[] = ['skills', 'languages', 'certifications', 'references'];
    const mainKeys: ResumeSectionKey[] = ['summary', 'experience', 'projects', 'education', 'volunteer'];

    return (
      <article style={baseStyle} className={`bg-white min-h-[1123px] w-full grid grid-cols-12 ${className}`}>
        <aside
          style={{ padding: '32px 24px', backgroundColor: '#EEF2F7' }}
          className="col-span-4 border-r border-[#DCE2EA] space-y-5"
        >
          {showPhoto && (
            <div className="flex justify-start">
              <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="circle" size={84} />
            </div>
          )}

          <div>
            <h2 style={sectionHeadingStyle} className="mb-2">
              Contact
            </h2>
            <div className="space-y-1.5 text-[11.5px] text-[#273445] break-words">
              {contactItems.map((c, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="mt-0.5 text-[#34577D]">{c.icon}</span>
                  <span>{c.text}</span>
                </div>
              ))}
            </div>
          </div>

          {orderedSections
            .filter((k) => railKeys.includes(k))
            .map((k) => renderStandardSection(k, undefined, false))}
        </aside>

        <div style={{ padding: pagePadding }} className="col-span-8">
          <header className="pb-4 border-b-2" style={{ borderColor: accent }}>
            <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold tracking-tight">
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && <p className="mt-1 text-sm font-medium text-[#34577D]">{p.headline}</p>}
          </header>

          <div>
            {orderedSections
              .filter((k) => mainKeys.includes(k))
              .map((k) => renderStandardSection(k, undefined, true))}
            {renderCustomSections(true)}
          </div>
        </div>
      </article>
    );
  }

  // 5. ACADEMIC CV (Education & Research prioritized, scholarly density)
  if (templateId === 'academic-cv') {
    const academicOrder: ResumeSectionKey[] = [
      'summary',
      'education',
      'projects',
      'experience',
      'certifications',
      'skills',
      'volunteer',
      'languages',
      'references',
    ];
    const academicLabels: Partial<Record<ResumeSectionKey, string>> = {
      summary: 'Research & Academic Profile',
      projects: 'Research, Publications & Projects',
      experience: 'Academic & Professional Appointments',
      certifications: 'Grants, Honours & Certifications',
    };

    return (
      <article
        style={{
          ...baseStyle,
          fontFamily: fontStack,
          padding: pagePadding,
        }}
        className={`bg-white min-h-[1123px] w-full ${className}`}
      >
        <header className="border-b-2 border-[#142B4A] pb-3">
          <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-0.5 text-[#4B5869] italic">{p.headline}</p>}
          {contactItems.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#4B5869]">
              {contactItems.map((c, idx) => (
                <span key={idx}>{c.text}</span>
              ))}
            </div>
          )}
        </header>

        <div>
          {academicOrder.map((k) => renderStandardSection(k, academicLabels[k], true))}
          {renderCustomSections(true)}
        </div>
      </article>
    );
  }

  // 6. TECHNICAL RESUME (Compact header + skills matrix + projects & engineering)
  if (templateId === 'technical-resume') {
    const techOrder: ResumeSectionKey[] = [
      'summary',
      'skills',
      'experience',
      'projects',
      'education',
      'certifications',
      'languages',
      'volunteer',
      'references',
    ];

    return (
      <article
        style={{ ...baseStyle, padding: pagePadding }}
        className={`bg-white min-h-[1123px] w-full ${className}`}
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#CBD5E1] pb-3.5">
          <div>
            <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold tracking-tight">
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && <p className="mt-0.5 font-medium text-[#34577D]">{p.headline}</p>}
          </div>
          <div className="text-right text-[11px] text-[#4B5869] space-y-0.5 font-mono">
            {contactItems.map((c, idx) => (
              <div key={idx}>{c.text}</div>
            ))}
          </div>
        </header>

        <div>
          {techOrder.map((k) => {
            if (k === 'skills' && isVisible('skills') && data.skills.length > 0) {
              return (
                <section
                  key="skills"
                  style={{ marginTop: sectionGap }}
                  className="rounded-md border border-[#DCE2EA] bg-[#F8FAFC] p-3.5"
                >
                  <h2 style={sectionHeadingStyle} className="mb-2">
                    Technical Stack &amp; Skills
                  </h2>
                  {renderSectionContent('skills')}
                </section>
              );
            }
            return renderStandardSection(k, k === 'projects' ? 'Technical Projects' : undefined, true);
          })}
          {renderCustomSections(true)}
        </div>
      </article>
    );
  }

  // 7. EXECUTIVE (Authoritative top band + profile callout + strategic leadership)
  if (templateId === 'executive') {
    const execOrder: ResumeSectionKey[] = [
      'experience',
      'education',
      'certifications',
      'skills',
      'projects',
      'volunteer',
      'languages',
      'references',
    ];

    return (
      <article style={baseStyle} className={`bg-white min-h-[1123px] w-full ${className}`}>
        <div className="h-2.5 w-full" style={{ backgroundColor: accent }} />
        <div style={{ padding: pagePadding }}>
          <header className="flex items-center justify-between gap-6 border-b border-[#CBD5E1] pb-4">
            {showPhoto && design.photoPosition === 'top-left' && (
              <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="square" size={76} />
            )}
            <div className="min-w-0 flex-1">
              <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold tracking-tight">
                {p.fullName || 'Your Name'}
              </h1>
              {p.headline && <p className="mt-1 font-medium text-[#34577D]">{p.headline}</p>}
              {contactItems.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#4B5869]">
                  {contactItems.map((c, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1">
                      {c.icon}
                      <span>{c.text}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
            {showPhoto && design.photoPosition !== 'top-left' && (
              <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="square" size={76} />
            )}
          </header>

          {isVisible('summary') && data.summary && (
            <section
              style={{ marginTop: sectionGap }}
              className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4"
            >
              <h2 style={sectionHeadingStyle} className="mb-1.5">
                Executive Profile
              </h2>
              <p className="text-[#182536]">{data.summary}</p>
            </section>
          )}

          <div>
            {execOrder.map((k) =>
              renderStandardSection(
                k,
                k === 'experience' ? 'Leadership Experience' : undefined,
                true
              )
            )}
            {renderCustomSections(true)}
          </div>
        </div>
      </article>
    );
  }

  // 8. GRADUATE RESUME (Education & Projects forward, internships & coursework emphasized)
  const gradOrder: ResumeSectionKey[] = [
    'summary',
    'education',
    'projects',
    'experience',
    'skills',
    'certifications',
    'volunteer',
    'languages',
    'references',
  ];

  return (
    <article
      style={{ ...baseStyle, padding: pagePadding }}
      className={`bg-white min-h-[1123px] w-full ${className}`}
    >
      <header className="flex items-center gap-5 border-b border-[#CBD5E1] pb-4">
        {showPhoto && design.photoPosition === 'top-left' && (
          <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="circle" size={72} />
        )}
        <div className="min-w-0 flex-1">
          <h1 style={{ fontSize: sizes.h1, color: accent }} className="font-bold tracking-tight">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-0.5 font-medium text-[#34577D]">{p.headline}</p>}
          {contactItems.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-[#4B5869]">
              {contactItems.map((c, idx) => (
                <span key={idx} className="inline-flex items-center gap-1">
                  {c.icon}
                  <span>{c.text}</span>
                </span>
              ))}
            </div>
          )}
        </div>
        {showPhoto && design.photoPosition !== 'top-left' && (
          <PhotoAvatar photoUrl={p.photoUrl} fullName={p.fullName} shape="circle" size={72} />
        )}
      </header>

      <div>
        {gradOrder.map((k) =>
          renderStandardSection(
            k,
            k === 'experience' ? 'Internships & Work Experience' : undefined,
            true
          )
        )}
        {renderCustomSections(true)}
      </div>
    </article>
  );
}
