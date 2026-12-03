import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
  PersonalInfo,
  ProjectEntry,
  ResumeData,
  ResumeDesignSettings,
  ResumeSectionKey,
  SkillGroup,
  VolunteerEntry,
  WorkExperienceEntry,
} from '../types/seeker.ts';

export const DEFAULT_SECTION_ORDER: ResumeSectionKey[] = [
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
];

export function createEmptyResumeData(): ResumeData {
  return {
    personal: {
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      photoUrl: '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    volunteer: [],
    referencesNote: '',
    customSections: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
  };
}

export function createDefaultDesignSettings(accentColor = '#142B4A'): ResumeDesignSettings {
  return {
    fontFamily: 'sans',
    fontSize: 'standard',
    headingStyle: 'clean',
    accentColor,
    lineSpacing: 'normal',
    sectionSpacing: 'standard',
    pageMargins: 'standard',
    showPhoto: true,
    photoPosition: 'top-right',
  };
}

function asString(val: unknown, maxLen = 2000): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function asStringArray(val: unknown, maxItems = 20, maxLen = 400): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLen));
}

function makeId(prefix: string, index: number): string {
  return `${prefix}_${index + 1}`;
}

export function normalizeResumeData(
  raw: unknown,
  existing?: ResumeData
): ResumeData {
  const base = existing ? structuredClone(existing) : createEmptyResumeData();
  if (!raw || typeof raw !== 'object') return base;

  const input = raw as Record<string, unknown>;

  if (input.personal && typeof input.personal === 'object') {
    const p = input.personal as Record<string, unknown>;
    const normalizedPersonal: PersonalInfo = {
      fullName: asString(p.fullName, 120) || base.personal.fullName,
      headline: asString(p.headline, 160) || base.personal.headline,
      email: asString(p.email, 254) || base.personal.email,
      phone: asString(p.phone, 40) || base.personal.phone,
      location: asString(p.location, 120) || base.personal.location,
      website: asString(p.website, 240) || base.personal.website,
      linkedin: asString(p.linkedin, 240) || base.personal.linkedin,
      photoUrl: base.personal.photoUrl || '',
    };
    base.personal = normalizedPersonal;
  }

  if (typeof input.summary === 'string') {
    const s = asString(input.summary, 2000);
    if (s) base.summary = s;
  }

  if (Array.isArray(input.experience)) {
    const entries: WorkExperienceEntry[] = input.experience
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 25)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('exp', idx),
        jobTitle: asString(item.jobTitle, 140),
        company: asString(item.company, 140),
        location: asString(item.location, 120),
        startDate: asString(item.startDate, 40),
        endDate: asString(item.endDate, 40),
        isCurrent: Boolean(item.isCurrent),
        summary: asString(item.summary, 1500),
        highlights: asStringArray(item.highlights, 12, 400),
      }))
      .filter((e) => e.jobTitle || e.company || e.summary || e.highlights.length > 0);
    if (entries.length > 0 || input.experience.length === 0) {
      base.experience = entries;
    }
  }

  if (Array.isArray(input.education)) {
    const entries: EducationEntry[] = input.education
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 15)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('edu', idx),
        institution: asString(item.institution, 160),
        degree: asString(item.degree, 140),
        fieldOfStudy: asString(item.fieldOfStudy, 140),
        location: asString(item.location, 120),
        startDate: asString(item.startDate, 40),
        endDate: asString(item.endDate, 40),
        details: asString(item.details, 1000),
      }))
      .filter((e) => e.institution || e.degree || e.fieldOfStudy);
    if (entries.length > 0 || input.education.length === 0) {
      base.education = entries;
    }
  }

  if (Array.isArray(input.skills)) {
    const entries: SkillGroup[] = input.skills
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 12)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('skill', idx),
        category: asString(item.category, 80) || 'Skills',
        items: asStringArray(item.items, 30, 80),
      }))
      .filter((g) => g.items.length > 0);
    if (entries.length > 0 || input.skills.length === 0) {
      base.skills = entries;
    }
  }

  if (Array.isArray(input.projects)) {
    const entries: ProjectEntry[] = input.projects
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 15)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('proj', idx),
        name: asString(item.name, 140),
        role: asString(item.role, 100),
        dateRange: asString(item.dateRange, 60),
        url: asString(item.url, 240),
        description: asString(item.description, 1200),
        highlights: asStringArray(item.highlights, 8, 400),
      }))
      .filter((p) => p.name || p.description);
    if (entries.length > 0 || input.projects.length === 0) {
      base.projects = entries;
    }
  }

  if (Array.isArray(input.certifications)) {
    const entries: CertificationEntry[] = input.certifications
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 20)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('cert', idx),
        name: asString(item.name, 140),
        issuer: asString(item.issuer, 140),
        issueDate: asString(item.issueDate, 40),
        credentialId: asString(item.credentialId, 80),
      }))
      .filter((c) => c.name);
    if (entries.length > 0 || input.certifications.length === 0) {
      base.certifications = entries;
    }
  }

  if (Array.isArray(input.languages)) {
    const entries: LanguageEntry[] = input.languages
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 15)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('lang', idx),
        language: asString(item.language, 80),
        proficiency: asString(item.proficiency, 60),
      }))
      .filter((l) => l.language);
    if (entries.length > 0 || input.languages.length === 0) {
      base.languages = entries;
    }
  }

  if (Array.isArray(input.volunteer)) {
    const entries: VolunteerEntry[] = input.volunteer
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 15)
      .map((item, idx) => ({
        id: asString(item.id, 64) || makeId('vol', idx),
        role: asString(item.role, 120),
        organization: asString(item.organization, 140),
        dateRange: asString(item.dateRange, 60),
        description: asString(item.description, 1000),
      }))
      .filter((v) => v.role || v.organization);
    if (entries.length > 0 || input.volunteer.length === 0) {
      base.volunteer = entries;
    }
  }

  if (typeof input.referencesNote === 'string') {
    base.referencesNote = asString(input.referencesNote, 300);
  }

  return base;
}

export function countCapturedSections(data: ResumeData): {
  completedCount: number;
  totalCore: number;
  hasAnyContent: boolean;
  sectionsPresent: string[];
} {
  const sectionsPresent: string[] = [];
  if (data.personal.fullName || data.personal.email || data.personal.location) {
    sectionsPresent.push('Personal Information');
  }
  if (data.summary) sectionsPresent.push('Professional Summary');
  if (data.experience.length > 0) sectionsPresent.push('Work Experience');
  if (data.education.length > 0) sectionsPresent.push('Education');
  if (data.skills.length > 0) sectionsPresent.push('Skills');
  if (data.projects.length > 0) sectionsPresent.push('Projects');
  if (data.certifications.length > 0) sectionsPresent.push('Certifications');
  if (data.languages.length > 0) sectionsPresent.push('Languages');
  if (data.volunteer.length > 0) sectionsPresent.push('Volunteer Experience');

  const coreChecks = [
    Boolean(data.personal.fullName),
    Boolean(data.summary),
    data.experience.length > 0 || data.projects.length > 0 || data.volunteer.length > 0,
    data.education.length > 0,
    data.skills.length > 0,
  ];

  return {
    completedCount: coreChecks.filter(Boolean).length,
    totalCore: coreChecks.length,
    hasAnyContent: sectionsPresent.length > 0,
    sectionsPresent,
  };
}
