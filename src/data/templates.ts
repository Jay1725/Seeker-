import { TemplateDefinition } from '../types/seeker';

export const SEEKER_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'classic-professional',
    name: 'Classic Professional',
    description:
      'Traditional, structured single-column layout with clear section dividers and formal typographic hierarchy.',
    intendedUse: 'Finance, law, accounting, administration, and traditional corporate roles',
    supportsPhoto: false,
    photoGuidance: 'Text-only standard format preferred in North America, UK, and formal corporate applications.',
    layoutVariant: 'classic-single',
    defaultAccent: '#142B4A',
  },
  {
    id: 'modern-corporate',
    name: 'Modern Corporate',
    description:
      'Contemporary business layout pairing a structured header banner with balanced two-zone content hierarchy.',
    intendedUse: 'Management, consulting, operations, marketing, and business development',
    supportsPhoto: true,
    photoGuidance: 'Optional headshot slot positioned cleanly in the header.',
    layoutVariant: 'corporate-header',
    defaultAccent: '#34577D',
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    description:
      'Simple typography, generous whitespace, and zero ornamental clutter to keep focus strictly on substance.',
    intendedUse: 'Product, editorial, architecture, strategy, and international applications',
    supportsPhoto: false,
    photoGuidance: 'Designed without a photograph for clean editorial alignment.',
    layoutVariant: 'minimal-airy',
    defaultAccent: '#182536',
  },
  {
    id: 'creative-professional',
    name: 'Creative Professional',
    description:
      'Distinctive asymmetric split layout balancing portfolio highlights, skills, and narrative experience.',
    intendedUse: 'Designers, art directors, media professionals, writers, and brand specialists',
    supportsPhoto: true,
    photoGuidance: 'Optional portrait integrated into the left profile rail.',
    layoutVariant: 'creative-split',
    defaultAccent: '#2C4A6E',
  },
  {
    id: 'academic-cv',
    name: 'Academic CV',
    description:
      'Comprehensive multi-page-ready scholarly structure prioritizing education, research, publications, and grants.',
    intendedUse: 'Researchers, faculty, lecturers, PhD candidates, and fellowship applicants',
    supportsPhoto: false,
    photoGuidance: 'Standard academic CV layout without headshot.',
    layoutVariant: 'academic-dense',
    defaultAccent: '#142B4A',
  },
  {
    id: 'technical-resume',
    name: 'Technical Resume',
    description:
      'Structured engineering layout highlighting technical stacks, system projects, and measurable delivery.',
    intendedUse: 'Software engineers, IT specialists, data analysts, DevOps, and hardware engineers',
    supportsPhoto: false,
    photoGuidance: 'Focused on technical stack density and project clarity.',
    layoutVariant: 'technical-grid',
    defaultAccent: '#1E3A5F',
  },
  {
    id: 'executive',
    name: 'Executive',
    description:
      'Authoritative leadership format emphasizing strategic scope, board governance, and organizational outcomes.',
    intendedUse: 'Directors, VPs, C-suite leaders, founders, and senior program heads',
    supportsPhoto: true,
    photoGuidance: 'Optional executive portrait in header; easily toggled off per region.',
    layoutVariant: 'executive-band',
    defaultAccent: '#142B4A',
  },
  {
    id: 'graduate-resume',
    name: 'Graduate Resume',
    description:
      'Entry-level layout elevating coursework, internships, academic projects, volunteering, and core skills.',
    intendedUse: 'Students, recent graduates, interns, and early-career applicants',
    supportsPhoto: true,
    photoGuidance: 'Optional headshot slot; ideal for local or international graduate schemes.',
    layoutVariant: 'graduate-structured',
    defaultAccent: '#34577D',
  },
];
