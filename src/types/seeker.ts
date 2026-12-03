export type PrimaryRoute =
  | 'dashboard'
  | 'builder'
  | 'editor'
  | 'resumes'
  | 'templates'
  | 'job-matching'
  | 'assistant';

export type AccountRoute = 'profile' | 'settings' | 'privacy' | 'help';

export type AppRoute = PrimaryRoute | AccountRoute;

export type TemplateId =
  | 'classic-professional'
  | 'modern-corporate'
  | 'minimalist'
  | 'creative-professional'
  | 'academic-cv'
  | 'technical-resume'
  | 'executive'
  | 'graduate-resume';

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  description: string;
  intendedUse: string;
  supportsPhoto: boolean;
  photoGuidance: string;
  layoutVariant:
    | 'classic-single'
    | 'corporate-header'
    | 'minimal-airy'
    | 'creative-split'
    | 'academic-dense'
    | 'technical-grid'
    | 'executive-band'
    | 'graduate-structured';
  defaultAccent: string;
}

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  photoUrl?: string;
}

export interface WorkExperienceEntry {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  summary: string;
  highlights: string[];
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface ProjectEntry {
  id: string;
  name: string;
  role: string;
  dateRange: string;
  url: string;
  description: string;
  highlights: string[];
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialId: string;
}

export interface LanguageEntry {
  id: string;
  language: string;
  proficiency: string;
}

export interface VolunteerEntry {
  id: string;
  role: string;
  organization: string;
  dateRange: string;
  description: string;
}

export interface CustomSection {
  id: string;
  title: string;
  hidden?: boolean;
  entries: Array<{
    id: string;
    heading: string;
    subheading: string;
    dateRange: string;
    description: string;
  }>;
}

export type ResumeSectionKey =
  | 'personal'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'languages'
  | 'volunteer'
  | 'references';

export interface ResumeDesignSettings {
  fontFamily:
    | 'sans'
    | 'serif'
    | 'mono-accent'
    | 'inter'
    | 'lato'
    | 'manrope'
    | 'source-sans'
    | 'lora'
    | 'merriweather'
    | 'garamond'
    | 'baskerville'
    | 'playfair';
  fontSize: 'compact' | 'standard' | 'comfortable';
  headingStyle: 'clean' | 'ruled' | 'uppercase';
  accentColor: string;
  lineSpacing: 'tight' | 'normal' | 'relaxed';
  sectionSpacing: 'compact' | 'standard' | 'airy';
  pageMargins: 'narrow' | 'standard' | 'wide';
  showPhoto: boolean;
  photoPosition: 'top-left' | 'top-right';
}

export interface ResumeData {
  personal: PersonalInfo;
  summary: string;
  experience: WorkExperienceEntry[];
  education: EducationEntry[];
  skills: SkillGroup[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  languages: LanguageEntry[];
  volunteer: VolunteerEntry[];
  referencesNote: string;
  customSections: CustomSection[];
  sectionOrder: ResumeSectionKey[];
  hiddenSections: ResumeSectionKey[];
}

export interface ResumeRecord {
  id: string;
  ownerId: string;
  title: string;
  templateId: TemplateId;
  status: 'draft' | 'ready';
  data: ResumeData;
  design: ResumeDesignSettings;
  createdAt: string;
  updatedAt: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachmentName?: string;
  deliveryError?: string;
}

export interface AIConversation {
  id: string;
  kind?: 'resume_builder' | 'career_assistant';
  title: string;
  status: 'in_progress' | 'completed';
  messages: AIMessage[];
  updatedAt: string;
}

export interface JobMatchResult {
  alignmentLevel: 'Strong Fit' | 'Moderate Fit' | 'Developing Fit';
  overview: string;
  matchedQualifications: string[];
  missingRequirements: string[];
  tailoringSuggestions: string[];
  keyTerms: string[];
}

export interface JobAnalysisRecord {
  id: string;
  ownerId: string;
  resumeId: string;
  jobTitle: string;
  jobDescription: string;
  summary: string;
  parsedResult: JobMatchResult;
  createdAt: string;
}

export interface UserPreferences {
  fullName: string;
  email: string;
  emailVerified: boolean;
  autosaveEnabled: boolean;
  emailNotifications: boolean;
  allowAiImprovementHints: boolean;
  dataRetentionDays: '90' | '365' | 'until_deleted';
}

export type AIModelId =
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gpt-4o-mini'
  | 'gpt-4.1-mini';

export interface AIProviderStatus {
  geminiConfigured: boolean;
  openaiConfigured: boolean;
}
