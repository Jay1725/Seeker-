import { jsPDF } from 'jspdf';
import { createDefaultDesignSettings } from './resumeDefaults';
import type {
  CustomSection,
  ResumeData,
  ResumeDesignSettings,
  ResumeSectionKey,
  TemplateId,
} from '../types/seeker';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string, fallback: RgbColor = { r: 20, g: 43, b: 74 }): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function sanitizeFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 80);
  return `${cleaned || 'Seeker_CV'}.pdf`;
}

const fontBase64Cache = new Map<string, string>();

async function loadPublicFontBase64(url: string): Promise<string | null> {
  const cached = fontBase64Cache.get(url);
  if (cached) return cached;
  if (typeof fetch !== 'function') return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const encoded = btoa(binary);
    fontBase64Cache.set(url, encoded);
    return encoded;
  } catch {
    return null;
  }
}

async function registerUnicodeFonts(
  doc: jsPDF,
  useSerif: boolean
): Promise<'NotoSerif' | 'NotoSans' | null> {
  const family = useSerif ? 'NotoSerif' : 'NotoSans';
  const files: Array<{ vfs: string; url: string; style: 'normal' | 'bold' | 'italic' }> = useSerif
    ? [
        { vfs: 'NotoSerif-Regular.ttf', url: '/assets/fonts/NotoSerif-Regular.ttf', style: 'normal' },
        { vfs: 'NotoSerif-Bold.ttf', url: '/assets/fonts/NotoSerif-Bold.ttf', style: 'bold' },
        { vfs: 'NotoSerif-Italic.ttf', url: '/assets/fonts/NotoSerif-Italic.ttf', style: 'italic' },
      ]
    : [
        { vfs: 'NotoSans-Regular.ttf', url: '/assets/fonts/NotoSans-Regular.ttf', style: 'normal' },
        { vfs: 'NotoSans-Bold.ttf', url: '/assets/fonts/NotoSans-Bold.ttf', style: 'bold' },
        { vfs: 'NotoSans-Italic.ttf', url: '/assets/fonts/NotoSans-Italic.ttf', style: 'italic' },
      ];

  const loaded = await Promise.all(files.map((f) => loadPublicFontBase64(f.url)));
  if (loaded.some((b64) => !b64)) {
    return null;
  }

  try {
    files.forEach((f, idx) => {
      const b64 = loaded[idx];
      if (!b64) return;
      doc.addFileToVFS(f.vfs, b64);
      doc.addFont(f.vfs, family, f.style);
    });
    return family;
  } catch {
    return null;
  }
}

async function prepareShapeMaskedImage(
  dataUrl: string,
  shape: 'circle' | 'rounded' | 'square'
): Promise<string | null> {
  if (!dataUrl) return null;
  if (shape === 'square' && dataUrl.startsWith('data:image/jpeg')) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        if (shape === 'circle') {
          ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        } else if (shape === 'rounded') {
          const r = 36;
          ctx.moveTo(r, 0);
          ctx.lineTo(size - r, 0);
          ctx.quadraticCurveTo(size, 0, size, r);
          ctx.lineTo(size, size - r);
          ctx.quadraticCurveTo(size, size, size - r, size);
          ctx.lineTo(r, size);
          ctx.quadraticCurveTo(0, size, 0, size - r);
          ctx.lineTo(0, r);
          ctx.quadraticCurveTo(0, 0, r, 0);
        } else {
          ctx.rect(0, 0, size, size);
        }
        ctx.closePath();
        ctx.clip();

        const minDim = Math.min(img.naturalWidth || size, img.naturalHeight || size);
        const sx = ((img.naturalWidth || size) - minDim) / 2;
        const sy = ((img.naturalHeight || size) - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        ctx.restore();

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

const DEFAULT_SECTION_TITLES: Record<ResumeSectionKey, string> = {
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

function hasSectionData(key: ResumeSectionKey, data: ResumeData): boolean {
  switch (key) {
    case 'summary':
      return Boolean(data.summary?.trim());
    case 'experience':
      return (data.experience?.length ?? 0) > 0;
    case 'education':
      return (data.education?.length ?? 0) > 0;
    case 'skills':
      return (data.skills?.length ?? 0) > 0;
    case 'projects':
      return (data.projects?.length ?? 0) > 0;
    case 'certifications':
      return (data.certifications?.length ?? 0) > 0;
    case 'languages':
      return (data.languages?.length ?? 0) > 0;
    case 'volunteer':
      return (data.volunteer?.length ?? 0) > 0;
    case 'references':
      return Boolean(data.referencesNote?.trim());
    default:
      return false;
  }
}

export async function generateResumePdf(params: {
  title: string;
  templateId: TemplateId;
  data: ResumeData;
  design?: ResumeDesignSettings;
}): Promise<{ filename: string }> {
  const { title, templateId, data } = params;
  const design = params.design ?? createDefaultDesignSettings();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const PAGE_W = 210;
  const PAGE_H = 297;

  const margin =
    design.pageMargins === 'narrow' ? 12 : design.pageMargins === 'wide' ? 21 : 16;

  const sizeScale =
    design.fontSize === 'compact' ? 0.92 : design.fontSize === 'comfortable' ? 1.08 : 1.0;

  const lineFactor =
    design.lineSpacing === 'tight' ? 1.28 : design.lineSpacing === 'relaxed' ? 1.54 : 1.4;

  const sectionGap =
    design.sectionSpacing === 'compact' ? 4.5 : design.sectionSpacing === 'airy' ? 8.0 : 6.2;

  const SERIF_FONTS = new Set<ResumeDesignSettings['fontFamily']>([
    'serif',
    'lora',
    'merriweather',
    'garamond',
    'baskerville',
    'playfair',
  ]);
  const wantsSerif =
    SERIF_FONTS.has(design.fontFamily) ||
    (templateId === 'academic-cv' && design.fontFamily === 'sans');
  const unicodeFontFamily = await registerUnicodeFonts(doc, wantsSerif);
  const fontName = unicodeFontFamily ?? (wantsSerif ? 'times' : 'helvetica');

  const basePt = 9.8 * sizeScale;
  const smallPt = 8.4 * sizeScale;
  const headingPt = 10.2 * sizeScale;
  const titlePt = 19.5 * sizeScale;
  const subheadPt = 10.8 * sizeScale;

  const ptToMm = (pt: number) => pt * 0.352778;
  const bodyLineMm = ptToMm(basePt) * lineFactor;
  const smallLineMm = ptToMm(smallPt) * lineFactor;

  const accentRgb = hexToRgb(design.accentColor || '#142B4A');
  const inkRgb: RgbColor = { r: 24, g: 37, b: 54 };
  const bodyRgb: RgbColor = { r: 39, g: 52, b: 69 };
  const mutedRgb: RgbColor = { r: 104, g: 117, b: 134 };
  const ruleRgb: RgbColor = { r: 203, g: 213, b: 225 };

  const hidden = new Set(data.hiddenSections ?? []);
  const isVisible = (k: ResumeSectionKey) => !hidden.has(k) && hasSectionData(k, data);

  const p = data.personal;
  const contactSegments = [
    p.email,
    p.phone,
    p.location,
    p.linkedin,
    p.website,
  ]
    .map((s) => s?.trim())
    .filter((s): s is string => Boolean(s));

  const photoShape: 'circle' | 'rounded' | 'square' =
    templateId === 'creative-professional' || templateId === 'graduate-resume'
      ? 'circle'
      : templateId === 'executive'
        ? 'square'
        : 'rounded';

  const photoSupportsTemplate =
    templateId === 'modern-corporate' ||
    templateId === 'creative-professional' ||
    templateId === 'executive' ||
    templateId === 'graduate-resume';

  const preparedPhoto =
    photoSupportsTemplate && design.showPhoto && p.photoUrl
      ? await prepareShapeMaskedImage(p.photoUrl, photoShape)
      : null;

  const formatHeading = (label: string) =>
    design.headingStyle === 'clean' ? label : label.toUpperCase();

  // Multi-page Column Writer Utility
  interface ColumnCtx {
    x: number;
    width: number;
    y: number;
    topResetY: number;
    bottomLimitY: number;
    pageNumber: number;
    onNewPage?: (pageNum: number) => void;
  }

  const ensureColumnSpace = (ctx: ColumnCtx, neededMm: number) => {
    if (ctx.y + neededMm <= ctx.bottomLimitY) return;
    const total = doc.getNumberOfPages();
    if (ctx.pageNumber < total) {
      ctx.pageNumber += 1;
      doc.setPage(ctx.pageNumber);
    } else {
      doc.addPage();
      ctx.pageNumber = doc.getNumberOfPages();
      ctx.onNewPage?.(ctx.pageNumber);
    }
    ctx.y = ctx.topResetY;
  };

  const drawWrappedText = (
    ctx: ColumnCtx,
    text: string,
    opts: {
      fontSize: number;
      lineMm: number;
      color: RgbColor;
      style?: 'normal' | 'bold' | 'italic';
      indentMm?: number;
      font?: string;
    }
  ) => {
    const clean = text.trim();
    if (!clean) return;
    const indent = opts.indentMm ?? 0;
    doc.setFont(opts.font ?? fontName, opts.style ?? 'normal');
    doc.setFontSize(opts.fontSize);
    doc.setTextColor(opts.color.r, opts.color.g, opts.color.b);

    const lines = doc.splitTextToSize(clean, Math.max(20, ctx.width - indent)) as string[];
    for (const line of lines) {
      ensureColumnSpace(ctx, opts.lineMm);
      doc.text(line, ctx.x + indent, ctx.y);
      ctx.y += opts.lineMm;
    }
  };

  const drawRightAlignedLabel = (
    ctx: ColumnCtx,
    leftText: string,
    rightText: string,
    opts: {
      leftFontSize?: number;
      color?: RgbColor;
      style?: 'normal' | 'bold';
    } = {}
  ) => {
    const fs = opts.leftFontSize ?? basePt;
    const rightWidth = rightText ? 34 : 0;
    doc.setFont(fontName, opts.style ?? 'bold');
    doc.setFontSize(fs);
    const leftLines = doc.splitTextToSize(
      leftText.trim(),
      Math.max(24, ctx.width - rightWidth)
    ) as string[];

    ensureColumnSpace(ctx, bodyLineMm * Math.max(1, leftLines.length));

    const c = opts.color ?? inkRgb;
    doc.setTextColor(c.r, c.g, c.b);
    doc.setFont(fontName, opts.style ?? 'bold');
    doc.setFontSize(fs);
    leftLines.forEach((line, idx) => {
      doc.text(line, ctx.x, ctx.y + idx * bodyLineMm);
    });

    if (rightText.trim()) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(smallPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      doc.text(rightText.trim(), ctx.x + ctx.width, ctx.y, { align: 'right' });
    }

    ctx.y += Math.max(1, leftLines.length) * bodyLineMm;
  };

  const drawSectionHeading = (
    ctx: ColumnCtx,
    headingText: string,
    withRule = true,
    headingColor: RgbColor = accentRgb
  ) => {
    ensureColumnSpace(ctx, 11);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(headingPt);
    doc.setTextColor(headingColor.r, headingColor.g, headingColor.b);
    doc.text(formatHeading(headingText), ctx.x, ctx.y);
    ctx.y += 1.6;
    if (withRule && design.headingStyle !== 'clean') {
      doc.setDrawColor(ruleRgb.r, ruleRgb.g, ruleRgb.b);
      doc.setLineWidth(0.3);
      doc.line(ctx.x, ctx.y, ctx.x + ctx.width, ctx.y);
      ctx.y += 3.2;
    } else if (withRule) {
      doc.setDrawColor(ruleRgb.r, ruleRgb.g, ruleRgb.b);
      doc.setLineWidth(0.25);
      doc.line(ctx.x, ctx.y, ctx.x + ctx.width, ctx.y);
      ctx.y += 3.2;
    } else {
      ctx.y += 1.8;
    }
  };

  const drawStandardSectionBody = (ctx: ColumnCtx, key: ResumeSectionKey) => {
    switch (key) {
      case 'summary': {
        drawWrappedText(ctx, data.summary, {
          fontSize: basePt,
          lineMm: bodyLineMm,
          color: bodyRgb,
        });
        break;
      }

      case 'experience': {
        data.experience.forEach((exp, idx) => {
          if (idx > 0) ctx.y += 2.2;
          const dateLabel =
            exp.startDate || exp.endDate || exp.isCurrent
              ? `${exp.startDate}${exp.startDate && (exp.endDate || exp.isCurrent) ? ' – ' : ''}${
                  exp.isCurrent ? 'Present' : exp.endDate
                }`
              : '';
          const roleLine = [
            exp.jobTitle,
            exp.company ? exp.company : '',
            exp.location ? `(${exp.location})` : '',
          ]
            .filter(Boolean)
            .join(' · ');

          drawRightAlignedLabel(ctx, roleLine || 'Role', dateLabel);
          if (exp.summary) {
            drawWrappedText(ctx, exp.summary, {
              fontSize: basePt,
              lineMm: bodyLineMm,
              color: bodyRgb,
            });
          }
          for (const bullet of exp.highlights) {
            drawWrappedText(ctx, `•  ${bullet}`, {
              fontSize: basePt,
              lineMm: bodyLineMm,
              color: bodyRgb,
              indentMm: 1.5,
            });
          }
        });
        break;
      }

      case 'education': {
        data.education.forEach((edu, idx) => {
          if (idx > 0) ctx.y += 1.8;
          const degreeLine =
            [edu.degree, edu.fieldOfStudy].filter(Boolean).join(' in ') || edu.institution;
          const fullTitle =
            edu.institution && (edu.degree || edu.fieldOfStudy)
              ? `${degreeLine} · ${edu.institution}`
              : degreeLine;
          const dateLabel = [edu.startDate, edu.endDate].filter(Boolean).join(' – ');
          drawRightAlignedLabel(ctx, fullTitle, dateLabel);
          if (edu.details) {
            drawWrappedText(ctx, edu.details, {
              fontSize: smallPt,
              lineMm: smallLineMm,
              color: mutedRgb,
            });
          }
        });
        break;
      }

      case 'skills': {
        data.skills.forEach((group, idx) => {
          if (idx > 0) ctx.y += 0.8;
          const prefix = group.category ? `${group.category}: ` : '';
          drawWrappedText(ctx, `${prefix}${group.items.join(', ')}`, {
            fontSize: basePt,
            lineMm: bodyLineMm,
            color: bodyRgb,
          });
        });
        break;
      }

      case 'projects': {
        data.projects.forEach((proj, idx) => {
          if (idx > 0) ctx.y += 1.8;
          const titleLine = [proj.name, proj.role].filter(Boolean).join(' · ');
          drawRightAlignedLabel(ctx, titleLine || 'Project', proj.dateRange);
          if (proj.description) {
            drawWrappedText(ctx, proj.description, {
              fontSize: basePt,
              lineMm: bodyLineMm,
              color: bodyRgb,
            });
          }
          for (const bullet of proj.highlights) {
            drawWrappedText(ctx, `•  ${bullet}`, {
              fontSize: basePt,
              lineMm: bodyLineMm,
              color: bodyRgb,
              indentMm: 1.5,
            });
          }
        });
        break;
      }

      case 'certifications': {
        data.certifications.forEach((cert, idx) => {
          if (idx > 0) ctx.y += 1.0;
          const line = [cert.name, cert.issuer].filter(Boolean).join(' · ');
          drawRightAlignedLabel(ctx, line, cert.issueDate, { style: 'normal' });
        });
        break;
      }

      case 'languages': {
        const line = data.languages
          .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
          .filter(Boolean)
          .join('   ·   ');
        drawWrappedText(ctx, line, {
          fontSize: basePt,
          lineMm: bodyLineMm,
          color: bodyRgb,
        });
        break;
      }

      case 'volunteer': {
        data.volunteer.forEach((vol, idx) => {
          if (idx > 0) ctx.y += 1.6;
          const line = [vol.role, vol.organization].filter(Boolean).join(' · ');
          drawRightAlignedLabel(ctx, line, vol.dateRange);
          if (vol.description) {
            drawWrappedText(ctx, vol.description, {
              fontSize: basePt,
              lineMm: bodyLineMm,
              color: bodyRgb,
            });
          }
        });
        break;
      }

      case 'references': {
        drawWrappedText(ctx, data.referencesNote, {
          fontSize: basePt,
          lineMm: bodyLineMm,
          color: mutedRgb,
        });
        break;
      }
    }
  };

  const renderCustomSectionsToColumn = (ctx: ColumnCtx, withRule = true) => {
    const list: CustomSection[] = (data.customSections ?? []).filter(
      (s) => !s.hidden && s.entries && s.entries.length > 0
    );
    for (const sec of list) {
      ctx.y += sectionGap;
      drawSectionHeading(ctx, sec.title, withRule);
      sec.entries.forEach((entry, idx) => {
        if (idx > 0) ctx.y += 1.6;
        const headLine = [entry.heading, entry.subheading].filter(Boolean).join(' · ');
        drawRightAlignedLabel(ctx, headLine || sec.title, entry.dateRange);
        if (entry.description) {
          drawWrappedText(ctx, entry.description, {
            fontSize: basePt,
            lineMm: bodyLineMm,
            color: bodyRgb,
          });
        }
      });
    }
  };

  const orderedStandard = (
    data.sectionOrder ?? [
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
    ]
  ).filter((k): k is ResumeSectionKey => k !== 'personal' && isVisible(k));

  // =========================================================================
  // TEMPLATE 1: CLASSIC PROFESSIONAL (Centered Header + Ordered Single Column)
  // =========================================================================
  if (templateId === 'classic-professional') {
    const ctx: ColumnCtx = {
      x: margin,
      width: PAGE_W - margin * 2,
      y: margin + 4,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
    };

    doc.setFont(fontName, 'bold');
    doc.setFontSize(titlePt);
    doc.setTextColor(accentRgb.r, accentRgb.g, accentRgb.b);
    doc.text(p.fullName || 'Your Name', PAGE_W / 2, ctx.y, { align: 'center' });
    ctx.y += ptToMm(titlePt) + 1.5;

    if (p.headline) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(subheadPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      doc.text(p.headline, PAGE_W / 2, ctx.y, { align: 'center' });
      ctx.y += ptToMm(subheadPt) + 1.5;
    }

    if (contactSegments.length > 0) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(smallPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      const contactLines = doc.splitTextToSize(
        contactSegments.join('   ·   '),
        ctx.width
      ) as string[];
      for (const cl of contactLines) {
        doc.text(cl, PAGE_W / 2, ctx.y, { align: 'center' });
        ctx.y += smallLineMm;
      }
    }

    ctx.y += 1.5;
    doc.setDrawColor(accentRgb.r, accentRgb.g, accentRgb.b);
    doc.setLineWidth(0.6);
    doc.line(margin, ctx.y, PAGE_W - margin, ctx.y);
    ctx.y += 2;

    for (const key of orderedStandard) {
      ctx.y += sectionGap;
      drawSectionHeading(ctx, DEFAULT_SECTION_TITLES[key], true);
      drawStandardSectionBody(ctx, key);
    }
    renderCustomSectionsToColumn(ctx, true);
  }

  // =========================================================================
  // TEMPLATE 2: MODERN CORPORATE (Full Header Banner + 2-Column Body + Photo)
  // =========================================================================
  else if (templateId === 'modern-corporate') {
    const headerPad = Math.max(11, margin - 2);
    const photoSize = 20;
    const textWidth = preparedPhoto ? PAGE_W - headerPad * 2 - photoSize - 6 : PAGE_W - headerPad * 2;
    const contactLines = contactSegments.length
      ? (doc.splitTextToSize(contactSegments.join('   ·   '), textWidth) as string[])
      : [];
    const headerContentH =
      ptToMm(titlePt) +
      (p.headline ? ptToMm(subheadPt) + 2 : 0) +
      contactLines.length * smallLineMm +
      6;
    const bannerH = Math.max(preparedPhoto ? photoSize + 14 : 26, headerContentH + 10);

    doc.setFillColor(accentRgb.r, accentRgb.g, accentRgb.b);
    doc.rect(0, 0, PAGE_W, bannerH, 'F');

    const textStartX =
      preparedPhoto && design.photoPosition === 'top-left'
        ? headerPad + photoSize + 6
        : headerPad;

    let hy = 12;
    doc.setFont(fontName, 'bold');
    doc.setFontSize(titlePt);
    doc.setTextColor(255, 255, 255);
    doc.text(p.fullName || 'Your Name', textStartX, hy);
    hy += ptToMm(titlePt) + 1.5;

    if (p.headline) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(subheadPt);
      doc.setTextColor(232, 238, 245);
      doc.text(p.headline, textStartX, hy);
      hy += ptToMm(subheadPt) + 1.5;
    }

    if (contactLines.length > 0) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(smallPt);
      doc.setTextColor(230, 237, 245);
      for (const cl of contactLines) {
        doc.text(cl, textStartX, hy);
        hy += smallLineMm;
      }
    }

    if (preparedPhoto) {
      const px =
        design.photoPosition === 'top-left' ? headerPad : PAGE_W - headerPad - photoSize;
      const py = (bannerH - photoSize) / 2;
      try {
        doc.addImage(
          preparedPhoto,
          preparedPhoto.startsWith('data:image/png') ? 'PNG' : 'JPEG',
          px,
          py,
          photoSize,
          photoSize
        );
      } catch {
        // Ignore broken image gracefully
      }
    }

    const totalW = PAGE_W - margin * 2;
    const colGap = 7;
    const leftW = totalW * 0.64;
    const rightW = totalW - leftW - colGap;
    const startY = bannerH + 8;

    const mainKeys: ResumeSectionKey[] = ['summary', 'experience', 'projects', 'volunteer'];
    const sideKeys: ResumeSectionKey[] = [
      'education',
      'skills',
      'certifications',
      'languages',
      'references',
    ];

    const leftCtx: ColumnCtx = {
      x: margin,
      width: leftW,
      y: startY,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
    };

    for (const key of orderedStandard.filter((k) => mainKeys.includes(k))) {
      if (leftCtx.y > startY) leftCtx.y += sectionGap;
      drawSectionHeading(leftCtx, DEFAULT_SECTION_TITLES[key], true);
      drawStandardSectionBody(leftCtx, key);
    }
    renderCustomSectionsToColumn(leftCtx, true);

    const rightCtx: ColumnCtx = {
      x: margin + leftW + colGap,
      width: rightW,
      y: startY,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
    };

    for (const key of orderedStandard.filter((k) => sideKeys.includes(k))) {
      if (rightCtx.y > startY) rightCtx.y += sectionGap;
      drawSectionHeading(rightCtx, DEFAULT_SECTION_TITLES[key], false);
      drawStandardSectionBody(rightCtx, key);
    }

    // Draw vertical column divider across all pages
    const totalCorpPages = doc.getNumberOfPages();
    for (let pNum = 1; pNum <= totalCorpPages; pNum += 1) {
      doc.setPage(pNum);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      const lineTopY = pNum === 1 ? startY - 2 : margin;
      doc.line(
        margin + leftW + colGap / 2,
        lineTopY,
        margin + leftW + colGap / 2,
        PAGE_H - margin
      );
    }
  }

  // =========================================================================
  // TEMPLATE 3: MINIMALIST (Swiss Editorial Left Labels + Airy Right Prose)
  // =========================================================================
  else if (templateId === 'minimalist') {
    const ctxHeaderY = margin + 4;
    let y = ctxHeaderY;
    const contentW = PAGE_W - margin * 2;

    doc.setFont(fontName, 'bold');
    doc.setFontSize(titlePt);
    doc.setTextColor(inkRgb.r, inkRgb.g, inkRgb.b);
    doc.text(p.fullName || 'Your Name', margin, y);
    y += ptToMm(titlePt) + 1.5;

    if (p.headline) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(subheadPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      doc.text(p.headline, margin, y);
      y += ptToMm(subheadPt) + 1.5;
    }

    if (contactSegments.length > 0) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(smallPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      const lines = doc.splitTextToSize(contactSegments.join('   ·   '), contentW) as string[];
      for (const l of lines) {
        doc.text(l, margin, y);
        y += smallLineMm;
      }
    }

    y += 2;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.line(margin, y, PAGE_W - margin, y);
    y += 5;

    const labelColW = 42;
    const gap = 5;
    const bodyCtx: ColumnCtx = {
      x: margin + labelColW + gap,
      width: contentW - labelColW - gap,
      y,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
    };

    for (const key of orderedStandard) {
      ensureColumnSpace(bodyCtx, 14);
      const rowTopY = bodyCtx.y;

      doc.setFont(fontName, 'bold');
      doc.setFontSize(smallPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      const labelLines = doc.splitTextToSize(
        formatHeading(DEFAULT_SECTION_TITLES[key]),
        labelColW
      ) as string[];
      labelLines.forEach((line, idx) => {
        doc.text(line, margin, rowTopY + idx * smallLineMm);
      });

      drawStandardSectionBody(bodyCtx, key);
      bodyCtx.y = Math.max(bodyCtx.y, rowTopY + labelLines.length * smallLineMm) + sectionGap * 0.7;

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.25);
      doc.line(margin, bodyCtx.y - 2.2, PAGE_W - margin, bodyCtx.y - 2.2);
      bodyCtx.y += 2.5;
    }

    for (const sec of (data.customSections ?? []).filter(
      (s) => !s.hidden && s.entries && s.entries.length > 0
    )) {
      ensureColumnSpace(bodyCtx, 14);
      const rowTopY = bodyCtx.y;
      doc.setFont(fontName, 'bold');
      doc.setFontSize(smallPt);
      doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
      const labelLines = doc.splitTextToSize(formatHeading(sec.title), labelColW) as string[];
      labelLines.forEach((line, idx) => {
        doc.text(line, margin, rowTopY + idx * smallLineMm);
      });
      sec.entries.forEach((entry, idx) => {
        if (idx > 0) bodyCtx.y += 1.6;
        const headLine = [entry.heading, entry.subheading].filter(Boolean).join(' · ');
        drawRightAlignedLabel(bodyCtx, headLine || sec.title, entry.dateRange);
        if (entry.description) {
          drawWrappedText(bodyCtx, entry.description, {
            fontSize: basePt,
            lineMm: bodyLineMm,
            color: bodyRgb,
          });
        }
      });
      bodyCtx.y = Math.max(bodyCtx.y, rowTopY + labelLines.length * smallLineMm) + sectionGap * 0.7;
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.25);
      doc.line(margin, bodyCtx.y - 2.2, PAGE_W - margin, bodyCtx.y - 2.2);
      bodyCtx.y += 2.5;
    }
  }

  // =========================================================================
  // TEMPLATE 4: CREATIVE PROFESSIONAL (Tinted Profile Rail + Main Column)
  // =========================================================================
  else if (templateId === 'creative-professional') {
    const railW = 68;
    const paintRailBg = () => {
      doc.setFillColor(238, 242, 247);
      doc.rect(0, 0, railW, PAGE_H, 'F');
      doc.setDrawColor(220, 226, 234);
      doc.setLineWidth(0.35);
      doc.line(railW, 0, railW, PAGE_H);
    };

    paintRailBg();

    const railPad = 11;
    const railCtx: ColumnCtx = {
      x: railPad,
      width: railW - railPad * 2,
      y: 14,
      topResetY: 14,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
      onNewPage: paintRailBg,
    };

    if (preparedPhoto) {
      const pSize = 23;
      try {
        doc.addImage(
          preparedPhoto,
          preparedPhoto.startsWith('data:image/png') ? 'PNG' : 'JPEG',
          railPad,
          railCtx.y,
          pSize,
          pSize
        );
        railCtx.y += pSize + 6;
      } catch {
        // Ignore broken image gracefully
      }
    }

    if (contactSegments.length > 0) {
      drawSectionHeading(railCtx, 'Contact', false);
      for (const seg of contactSegments) {
        drawWrappedText(railCtx, seg, {
          fontSize: smallPt,
          lineMm: smallLineMm,
          color: bodyRgb,
        });
        railCtx.y += 0.8;
      }
    }

    const railKeys: ResumeSectionKey[] = ['skills', 'languages', 'certifications', 'references'];
    const mainKeys: ResumeSectionKey[] = [
      'summary',
      'experience',
      'projects',
      'education',
      'volunteer',
    ];

    for (const key of orderedStandard.filter((k) => railKeys.includes(k))) {
      railCtx.y += sectionGap;
      drawSectionHeading(railCtx, DEFAULT_SECTION_TITLES[key], false);
      drawStandardSectionBody(railCtx, key);
    }

    const mainCtx: ColumnCtx = {
      x: railW + margin * 0.75,
      width: PAGE_W - railW - margin * 1.5,
      y: margin + 2,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
      onNewPage: paintRailBg,
    };

    doc.setPage(1);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(titlePt);
    doc.setTextColor(accentRgb.r, accentRgb.g, accentRgb.b);
    doc.text(p.fullName || 'Your Name', mainCtx.x, mainCtx.y);
    mainCtx.y += ptToMm(titlePt) + 1.2;

    if (p.headline) {
      doc.setFont(fontName, 'normal');
      doc.setFontSize(subheadPt);
      doc.setTextColor(52, 87, 125);
      doc.text(p.headline, mainCtx.x, mainCtx.y);
      mainCtx.y += ptToMm(subheadPt) + 2;
    }

    doc.setDrawColor(accentRgb.r, accentRgb.g, accentRgb.b);
    doc.setLineWidth(0.55);
    doc.line(mainCtx.x, mainCtx.y, mainCtx.x + mainCtx.width, mainCtx.y);
    mainCtx.y += 2;

    for (const key of orderedStandard.filter((k) => mainKeys.includes(k))) {
      mainCtx.y += sectionGap;
      drawSectionHeading(mainCtx, DEFAULT_SECTION_TITLES[key], true);
      drawStandardSectionBody(mainCtx, key);
    }
    renderCustomSectionsToColumn(mainCtx, true);
  }

  // =========================================================================
  // TEMPLATE 5–8: ACADEMIC CV, TECHNICAL RESUME, EXECUTIVE, GRADUATE RESUME
  // =========================================================================
  else {
    const ctx: ColumnCtx = {
      x: margin,
      width: PAGE_W - margin * 2,
      y: margin + 3,
      topResetY: margin,
      bottomLimitY: PAGE_H - margin,
      pageNumber: 1,
    };

    if (templateId === 'executive') {
      doc.setFillColor(accentRgb.r, accentRgb.g, accentRgb.b);
      doc.rect(0, 0, PAGE_W, 4, 'F');
      ctx.y = margin + 4;
    }

    const headerPhotoSize = templateId === 'executive' || templateId === 'graduate-resume' ? 19 : 0;
    const hasHeaderPhoto = Boolean(preparedPhoto && headerPhotoSize > 0);
    const headerStartX =
      hasHeaderPhoto && design.photoPosition === 'top-left'
        ? margin + headerPhotoSize + 5
        : margin;
    const headerTextW = hasHeaderPhoto ? ctx.width - headerPhotoSize - 5 : ctx.width;

    const headerTopY = ctx.y;

    if (templateId === 'technical-resume') {
      doc.setFont(fontName, 'bold');
      doc.setFontSize(titlePt);
      doc.setTextColor(accentRgb.r, accentRgb.g, accentRgb.b);
      doc.text(p.fullName || 'Your Name', margin, ctx.y);

      let rightY = ctx.y - 1;
      doc.setFont(fontName, 'normal');
      doc.setFontSize(smallPt * 0.92);
      doc.setTextColor(bodyRgb.r, bodyRgb.g, bodyRgb.b);
      for (const seg of contactSegments.slice(0, 5)) {
        doc.text(seg, PAGE_W - margin, rightY, { align: 'right' });
        rightY += smallLineMm * 0.92;
      }

      ctx.y += ptToMm(titlePt) + 1.2;
      if (p.headline) {
        doc.setFont(fontName, 'normal');
        doc.setFontSize(subheadPt);
        doc.setTextColor(52, 87, 125);
        doc.text(p.headline, margin, ctx.y);
        ctx.y += ptToMm(subheadPt) + 2;
      }
      ctx.y = Math.max(ctx.y, rightY) + 1.5;
    } else {
      doc.setFont(fontName, 'bold');
      doc.setFontSize(titlePt);
      doc.setTextColor(accentRgb.r, accentRgb.g, accentRgb.b);
      doc.text(p.fullName || 'Your Name', headerStartX, ctx.y);
      ctx.y += ptToMm(titlePt) + 1.2;

      if (p.headline) {
        doc.setFont(fontName, templateId === 'academic-cv' ? 'italic' : 'normal');
        doc.setFontSize(subheadPt);
        doc.setTextColor(
          templateId === 'academic-cv' ? mutedRgb.r : 52,
          templateId === 'academic-cv' ? mutedRgb.g : 87,
          templateId === 'academic-cv' ? mutedRgb.b : 125
        );
        doc.text(p.headline, headerStartX, ctx.y);
        ctx.y += ptToMm(subheadPt) + 1.5;
      }

      if (contactSegments.length > 0) {
        doc.setFont(fontName, 'normal');
        doc.setFontSize(smallPt);
        doc.setTextColor(mutedRgb.r, mutedRgb.g, mutedRgb.b);
        const contactLines = doc.splitTextToSize(
          contactSegments.join('   ·   '),
          headerTextW
        ) as string[];
        for (const cl of contactLines) {
          doc.text(cl, headerStartX, ctx.y);
          ctx.y += smallLineMm;
        }
      }

      if (hasHeaderPhoto && preparedPhoto) {
        const px =
          design.photoPosition === 'top-left'
            ? margin
            : PAGE_W - margin - headerPhotoSize;
        try {
          doc.addImage(
            preparedPhoto,
            preparedPhoto.startsWith('data:image/png') ? 'PNG' : 'JPEG',
            px,
            headerTopY - 4,
            headerPhotoSize,
            headerPhotoSize
          );
        } catch {
          // Ignore broken image gracefully
        }
        ctx.y = Math.max(ctx.y, headerTopY - 4 + headerPhotoSize + 3);
      }
    }

    doc.setDrawColor(
      templateId === 'academic-cv' ? accentRgb.r : ruleRgb.r,
      templateId === 'academic-cv' ? accentRgb.g : ruleRgb.g,
      templateId === 'academic-cv' ? accentRgb.b : ruleRgb.b
    );
    doc.setLineWidth(templateId === 'academic-cv' ? 0.55 : 0.35);
    doc.line(margin, ctx.y, PAGE_W - margin, ctx.y);
    ctx.y += 2;

    const labelOverrides: Partial<Record<ResumeSectionKey, string>> =
      templateId === 'academic-cv'
        ? {
            summary: 'Research & Academic Profile',
            projects: 'Research, Publications & Projects',
            experience: 'Academic & Professional Appointments',
            certifications: 'Grants, Honours & Certifications',
          }
        : templateId === 'technical-resume'
          ? {
              skills: 'Technical Stack & Skills',
              projects: 'Technical Projects',
            }
          : templateId === 'executive'
            ? {
                summary: 'Executive Profile',
                experience: 'Leadership Experience',
              }
            : {
                experience: 'Internships & Work Experience',
              };

    for (const key of orderedStandard) {
      ctx.y += sectionGap;

      if (
        (templateId === 'executive' && key === 'summary') ||
        (templateId === 'technical-resume' && key === 'skills')
      ) {
        const textLines =
          key === 'summary'
            ? (doc.splitTextToSize(data.summary.trim(), ctx.width - 8) as string[])
            : data.skills.flatMap((g) => {
                const line = `${g.category ? `${g.category}: ` : ''}${g.items.join(', ')}`;
                return doc.splitTextToSize(line, ctx.width - 8) as string[];
              });
        const boxH = 9 + textLines.length * bodyLineMm;
        const maxPageBodyH = ctx.bottomLimitY - ctx.topResetY - 4;

        if (boxH <= maxPageBodyH) {
          ensureColumnSpace(ctx, boxH + 2);

          const boxTopY = ctx.y - 3;
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(220, 226, 234);
          doc.roundedRect(ctx.x, boxTopY, ctx.width, boxH, 1.5, 1.5, 'FD');

          ctx.y = boxTopY + 5;
          doc.setFont(fontName, 'bold');
          doc.setFontSize(headingPt);
          doc.setTextColor(accentRgb.r, accentRgb.g, accentRgb.b);
          doc.text(
            formatHeading(labelOverrides[key] ?? DEFAULT_SECTION_TITLES[key]),
            ctx.x + 4,
            ctx.y
          );
          ctx.y += 4.2;

          doc.setFont(fontName, 'normal');
          doc.setFontSize(basePt);
          doc.setTextColor(inkRgb.r, inkRgb.g, inkRgb.b);
          for (const tl of textLines) {
            doc.text(tl, ctx.x + 4, ctx.y);
            ctx.y += bodyLineMm;
          }
          ctx.y = boxTopY + boxH + 1;
          continue;
        }
      }

      drawSectionHeading(ctx, labelOverrides[key] ?? DEFAULT_SECTION_TITLES[key], true);
      drawStandardSectionBody(ctx, key);
    }

    renderCustomSectionsToColumn(ctx, true);
  }

  const filename = sanitizeFilename(
    title || (p.fullName ? `${p.fullName}_CV` : 'Seeker_CV')
  );
  doc.save(filename);
  return { filename };
}
