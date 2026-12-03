import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';
import mammoth from 'mammoth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { normalizeResumeData } from './src/lib/resumeDefaults.ts';
import type { AIModelId, ResumeData } from './src/types/seeker.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin SDK with only projectId for ID token verification (requires no IAM)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey: string | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

// Simple per-user rate limiter for AI endpoints (25 requests / 60s) with stale bucket cleanup
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneExpiredBuckets(now = Date.now()) {
  for (const [key, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) {
      rateBuckets.delete(key);
    }
  }
}

setInterval(() => {
  pruneExpiredBuckets();
}, 120_000).unref();

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    pruneExpiredBuckets(now);
  }
  const bucket = rateBuckets.get(uid);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(uid, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 25) {
    return false;
  }
  bucket.count += 1;
  return true;
}

async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token missing.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.email_verified !== true) {
      res.status(403).json({
        error: 'Email verification is required before using Seeker AI services.',
      });
      return;
    }
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

const RESUME_CHAT_SYSTEM_INSTRUCTION = `You are Seeker, an expert, trustworthy, conversational AI CV and Resume Builder assistant.

Your job is to have a natural, responsive back-and-forth conversation with the user to gather their real career information and organize it into structured CV data.

STRICT FACTUAL RULES (NON-NEGOTIABLE):
1. NEVER invent, assume, or fabricate degrees, institutions, job titles, employers, dates, certifications, skills, projects, awards, achievements, or numerical statistics/metrics.
2. Preserve the factual meaning of everything the user shares. You may correct grammar, improve sentence clarity, and polish phrasing professionally, but ONLY using facts the user supplied.
3. Review "currentResumeData" carefully before replying. Recognize what has ALREADY been provided and NEVER ask again for information already present unless clarifying an ambiguity.
4. Support all career stages equally—including students, recent graduates, career changers, freelancers, academics, and experienced professionals. Do not assume formal employment is required if they have internships, academic projects, coursework, or volunteering.
5. Keep your conversational reply concise, warm, and natural (typically 2–4 crisp sentences: briefly confirm what you captured, then ask 1–2 focused follow-up questions for genuinely helpful missing details). Never overwhelm the user with a long list or form.
6. When a user provides corrections or updates, overwrite or update the relevant field cleanly in "updatedResumeData".
7. Set "readyForReview" to true once the CV has at least the user's name/identity plus core substance (such as education, experience, projects, or skills) so they can proceed to Review & Confirm—while letting them know they can always add more first.`;

const RESUME_DATA_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    personal: {
      type: Type.OBJECT,
      properties: {
        fullName: { type: Type.STRING },
        headline: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        location: { type: Type.STRING },
        website: { type: Type.STRING },
        linkedin: { type: Type.STRING },
      },
    },
    summary: { type: Type.STRING },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          jobTitle: { type: Type.STRING },
          company: { type: Type.STRING },
          location: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          isCurrent: { type: Type.BOOLEAN },
          summary: { type: Type.STRING },
          highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          institution: { type: Type.STRING },
          degree: { type: Type.STRING },
          fieldOfStudy: { type: Type.STRING },
          location: { type: Type.STRING },
          startDate: { type: Type.STRING },
          endDate: { type: Type.STRING },
          details: { type: Type.STRING },
        },
      },
    },
    skills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          items: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          role: { type: Type.STRING },
          dateRange: { type: Type.STRING },
          url: { type: Type.STRING },
          description: { type: Type.STRING },
          highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
    certifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          issuer: { type: Type.STRING },
          issueDate: { type: Type.STRING },
          credentialId: { type: Type.STRING },
        },
      },
    },
    languages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          language: { type: Type.STRING },
          proficiency: { type: Type.STRING },
        },
      },
    },
    volunteer: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          role: { type: Type.STRING },
          organization: { type: Type.STRING },
          dateRange: { type: Type.STRING },
          description: { type: Type.STRING },
        },
      },
    },
    referencesNote: { type: Type.STRING },
  },
};

const RESUME_CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    assistantReply: {
      type: Type.STRING,
      description: 'Conversational, helpful reply summarizing what was captured and any focused follow-up question.',
    },
    readyForReview: {
      type: Type.BOOLEAN,
      description: 'True when sufficient information has been gathered for the user to review their structured CV.',
    },
    missingHighlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 4 short labels of optional or helpful details still missing (e.g. "Contact email", "Work dates").',
    },
    updatedResumeData: RESUME_DATA_SCHEMA,
  },
  propertyOrdering: [
    'assistantReply',
    'readyForReview',
    'missingHighlights',
    'updatedResumeData',
  ],
  required: ['assistantReply', 'readyForReview', 'updatedResumeData'],
};

const RESUME_CHAT_OPENAI_SCHEMA_GUIDE = `Return ONLY valid JSON with these top-level keys in this exact order:
1. "assistantReply": string (2-4 concise, warm conversational sentences confirming captured details and asking 1-2 focused follow-ups)
2. "readyForReview": boolean (true once user identity + core substance such as education, experience, projects, or skills is present)
3. "missingHighlights": string[] (up to 4 short labels of helpful missing details)
4. "updatedResumeData": object strictly matching this exact shape (include all supplied facts plus new ones; omit nothing confirmed unless corrected):
{
  "personal": { "fullName": "", "headline": "", "email": "", "phone": "", "location": "", "website": "", "linkedin": "" },
  "summary": "",
  "experience": [{ "id": "", "jobTitle": "", "company": "", "location": "", "startDate": "", "endDate": "", "isCurrent": false, "summary": "", "highlights": [""] }],
  "education": [{ "id": "", "institution": "", "degree": "", "fieldOfStudy": "", "location": "", "startDate": "", "endDate": "", "details": "" }],
  "skills": [{ "id": "", "category": "", "items": [""] }],
  "projects": [{ "id": "", "name": "", "role": "", "dateRange": "", "url": "", "description": "", "highlights": [""] }],
  "certifications": [{ "id": "", "name": "", "issuer": "", "issueDate": "", "credentialId": "" }],
  "languages": [{ "id": "", "language": "", "proficiency": "" }],
  "volunteer": [{ "id": "", "role": "", "organization": "", "dateRange": "", "description": "" }],
  "referencesNote": ""
}`;

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function sendSseEvent(res: Response, event: string, data: unknown) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function initSseResponse(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

function createAssistantReplyStreamExtractor() {
  let raw = '';
  let stage: 'searching' | 'reading' | 'done' = 'searching';
  let cursor = 0;
  let escapeNext = false;
  let unicodeBuf: string | null = null;

  return {
    pushChunk(chunk: string): { delta: string; finishedReplyNow: boolean } {
      raw += chunk;
      if (stage === 'done') {
        return { delta: '', finishedReplyNow: false };
      }

      if (stage === 'searching') {
        const match = /(?:^|[{,])\s*"assistantReply"\s*:\s*"/.exec(raw);
        if (!match) {
          return { delta: '', finishedReplyNow: false };
        }
        cursor = match.index + match[0].length;
        stage = 'reading';
      }

      let delta = '';
      let finishedReplyNow = false;

      while (cursor < raw.length && stage === 'reading') {
        const ch = raw[cursor];
        cursor += 1;

        if (unicodeBuf !== null) {
          unicodeBuf += ch;
          if (unicodeBuf.length === 4) {
            const code = Number.parseInt(unicodeBuf, 16);
            if (!Number.isNaN(code)) {
              delta += String.fromCharCode(code);
            }
            unicodeBuf = null;
          }
          continue;
        }

        if (escapeNext) {
          escapeNext = false;
          switch (ch) {
            case 'n':
              delta += '\n';
              break;
            case 'r':
              delta += '\r';
              break;
            case 't':
              delta += '\t';
              break;
            case 'b':
              delta += '\b';
              break;
            case 'f':
              delta += '\f';
              break;
            case 'u':
              unicodeBuf = '';
              break;
            default:
              delta += ch;
              break;
          }
          continue;
        }

        if (ch === '\\') {
          escapeNext = true;
          continue;
        }

        if (ch === '"') {
          stage = 'done';
          finishedReplyNow = true;
          break;
        }

        delta += ch;
      }

      return { delta, finishedReplyNow };
    },
    getFullRaw(): string {
      return raw;
    },
  };
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function parseJsonObjectSafely<T>(rawText: string): T {
  const cleaned = stripJsonFences(rawText);
  try {
    return JSON.parse(cleaned) as T;
  } catch (firstErr) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(candidate) as T;
    }
    throw firstErr;
  }
}

function isTransientAiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('INTERNAL') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('fetch failed') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('TimeoutError') ||
    msg.includes('AbortError')
  );
}

async function withGeminiRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        throw err;
      }
      if (attempt < maxRetries && isTransientAiError(err)) {
        const delayMs = 350 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

type GeminiTextModel = 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen';

function getAlternateGeminiSpec(primary: GeminiTextModel): {
  model: GeminiTextModel;
  thinkingLevel: ThinkingLevel;
} {
  return primary === 'gemini-3.1-flash-lite'
    ? { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW }
    : { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL };
}

async function runGeminiWithModelFallback<T>(
  primaryModel: GeminiTextModel,
  primaryThinking: ThinkingLevel,
  runner: (model: GeminiTextModel, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  try {
    return await withGeminiRetry(() => runner(primaryModel, primaryThinking), 1);
  } catch (primaryErr) {
    const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      throw primaryErr;
    }
    const alt = getAlternateGeminiSpec(primaryModel);
    console.log(`AI switching from ${primaryModel} to ${alt.model} after error: ${msg.slice(0, 140)}`);
    return await withGeminiRetry(() => runner(alt.model, alt.thinkingLevel), 1);
  }
}

function compactResumeForPrompt(data: ResumeData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const personal: Record<string, string> = {};
  for (const key of [
    'fullName',
    'headline',
    'email',
    'phone',
    'location',
    'website',
    'linkedin',
  ] as const) {
    if (data.personal[key]) personal[key] = data.personal[key];
  }
  if (Object.keys(personal).length > 0) out.personal = personal;
  if (data.summary) out.summary = data.summary;
  if (data.experience.length > 0) out.experience = data.experience;
  if (data.education.length > 0) out.education = data.education;
  if (data.skills.length > 0) out.skills = data.skills;
  if (data.projects.length > 0) out.projects = data.projects;
  if (data.certifications.length > 0) out.certifications = data.certifications;
  if (data.languages.length > 0) out.languages = data.languages;
  if (data.volunteer.length > 0) out.volunteer = data.volunteer;
  if (data.referencesNote) out.referencesNote = data.referencesNote;
  return out;
}

type ResolvedModelSpec =
  | { provider: 'gemini'; model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen'; thinkingLevel: ThinkingLevel }
  | { provider: 'openai'; model: 'gpt-4o-mini' | 'gpt-4.1-mini' };

function resolveModelSpec(rawModel?: unknown): ResolvedModelSpec {
  switch (rawModel as AIModelId) {
    case 'gemini-4-hydrogen':
      return {
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.LOW,
      };
    case 'gpt-4o-mini':
      return { provider: 'openai', model: 'gpt-4o-mini' };
    case 'gpt-4.1-mini':
      return { provider: 'openai', model: 'gpt-4.1-mini' };
    case 'gemini-3.1-flash-lite':
    default:
      return {
        provider: 'gemini',
        model: 'gemini-3.1-flash-lite',
        thinkingLevel: ThinkingLevel.MINIMAL,
      };
  }
}

function getOpenAiApiKey(): string {
  const raw = process.env.OPENAI_API_KEY?.trim() ?? '';
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function parseOpenAiHttpError(status: number, errText: string): Error {
  let code = '';
  let message = '';
  try {
    const parsed = JSON.parse(errText) as {
      error?: { code?: string; type?: string; message?: string };
    };
    code = (parsed.error?.code || parsed.error?.type || '').trim();
    message = (parsed.error?.message || '').replace(/\s+/g, ' ').trim();
  } catch {
    message = errText.replace(/\s+/g, ' ').trim();
  }
  const suffix = [code || 'upstream_error', message.slice(0, 180)].filter(Boolean).join(': ');
  return new Error(`OPENAI_ERROR_${status}:${suffix}`);
}

function shouldFallbackToGemini(error: unknown): boolean {
  if (!process.env.GEMINI_API_KEY?.trim()) return false;
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('OPENAI_ERROR_408') ||
    msg.includes('OPENAI_ERROR_429') ||
    msg.includes('OPENAI_ERROR_404') ||
    msg.includes('OPENAI_ERROR_500') ||
    msg.includes('OPENAI_ERROR_502') ||
    msg.includes('OPENAI_ERROR_503') ||
    msg.includes('OPENAI_ERROR_504') ||
    msg.includes('fetch failed') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('TimeoutError') ||
    msg.includes('AbortError')
  );
}

function buildFallbackNotice(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('credit_balance_exhausted') || msg.includes('insufficient_quota')) {
    return 'Your OpenAI organization has no API credits remaining (add credits at platform.openai.com/settings/organization/billing), so Gemini 3.1 Flash-Lite handled this reply automatically.';
  }
  if (msg.includes('OPENAI_ERROR_429')) {
    return 'OpenAI reached a temporary rate limit, so Gemini 3.1 Flash-Lite handled this reply automatically.';
  }
  return 'ChatGPT was temporarily unavailable, so Gemini 3.1 Flash-Lite handled this reply automatically.';
}

function mapAiError(error: unknown, fallbackMessage: string): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('OPENAI_KEY_MISSING')) {
    return {
      status: 503,
      message:
        'OpenAI API key is not configured on the server. Add OPENAI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('OPENAI_ERROR_401') || msg.includes('OPENAI_ERROR_403')) {
    return {
      status: 502,
      message:
        'The OpenAI API key in Settings > Secrets was rejected or lacks permission. Please verify OPENAI_API_KEY.',
    };
  }
  if (msg.includes('OPENAI_ERROR_404')) {
    return {
      status: 502,
      message:
        'That OpenAI model is not available for your API key/project. Try GPT-4o mini or switch to Gemini.',
    };
  }
  if (msg.includes('credit_balance_exhausted') || msg.includes('insufficient_quota')) {
    return {
      status: 429,
      message:
        'Your OpenAI account has no API credits remaining. Add billing credits at platform.openai.com or switch back to Gemini.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 502,
      message:
        'The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OPENAI_ERROR_429') || msg.includes('429')) {
    return {
      status: 429,
      message:
        'AI quota or rate limit reached temporarily. Wait a moment, check API billing/credits, or switch models.',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 502,
      message:
        'The selected AI model is temporarily unavailable. Please try another model or retry.',
    };
  }
  if (msg.includes('INVALID_ARGUMENT') || msg.includes('400')) {
    return {
      status: 400,
      message:
        'That message or attached document could not be processed as formatted. Try simplifying your message or switching models.',
    };
  }
  if (
    msg.includes('UNAVAILABLE') ||
    msg.includes('INTERNAL') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('504')
  ) {
    return {
      status: 503,
      message:
        'The AI service is temporarily busy. Your message has been saved—please retry in a moment.',
    };
  }
  if (
    msg.includes('fetch failed') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('TimeoutError') ||
    msg.includes('AbortError')
  ) {
    return {
      status: 504,
      message:
        'Connection to the AI service timed out. Your message has been saved—please retry.',
    };
  }
  if (error instanceof SyntaxError || msg.includes('JSON')) {
    return {
      status: 502,
      message:
        'The AI response was interrupted before finishing. Your message has been saved—please retry.',
    };
  }
  return { status: 502, message: fallbackMessage };
}

async function streamOpenAIChat(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  onChunk: (delta: string) => void;
  isAborted: () => boolean;
}): Promise<string> {
  const apiKey = getOpenAiApiKey();
  if (!apiKey) {
    throw new Error('OPENAI_KEY_MISSING');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: params.model,
      stream: true,
      ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    }),
  });

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => '');
    throw parseOpenAiHttpError(response.status, errText);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    if (params.isAborted()) {
      await reader.cancel().catch(() => {});
      break;
    }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice('data:'.length).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) {
          fullText += content;
          params.onChunk(content);
        }
      } catch {
        // Ignore partial SSE JSON fragments
      }
    }
  }

  return fullText;
}

async function completeOpenAIChat(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
}): Promise<string> {
  const apiKey = getOpenAiApiKey();
  if (!apiKey) {
    throw new Error('OPENAI_KEY_MISSING');
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: params.model,
      ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw parseOpenAiHttpError(response.status, errText);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return (data.choices?.[0]?.message?.content ?? '').trim();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  // Baseline security headers compatible with iframe embedding
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Apply 8 MB JSON limit only to upload/audio endpoints; enforce 512 KB elsewhere
  const largeJsonParser = express.json({ limit: '8mb' });
  const standardJsonParser = express.json({ limit: '512kb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/ai/resume-chat' ||
      req.path === '/api/ai/resume-chat/stream' ||
      req.path === '/api/ai/transcribe-audio'
    ) {
      largeJsonParser(req, res, next);
    } else {
      standardJsonParser(req, res, next);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Request payload is too large. Please keep uploads under 5 MB.' });
        return;
      }
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get(
    '/api/ai/providers',
    requireVerifiedAuth,
    (_req: AuthenticatedRequest, res: Response) => {
      res.json({
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        openaiConfigured: Boolean(getOpenAiApiKey()),
      });
    }
  );

  app.post(
    '/api/ai/resume-chat',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many AI requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        messages?: Array<{ role?: string; content?: string }>;
        currentResumeData?: unknown;
        attachment?: {
          name?: string;
          mimeType?: string;
          base64Data?: string;
        } | null;
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured on the server. Add OPENAI_API_KEY in Settings > Secrets or switch back to a Gemini model.',
        });
        return;
      }

      const incomingMessages = Array.isArray(body?.messages)
        ? body.messages
            .filter(
              (m): m is { role: string; content: string } =>
                Boolean(m && typeof m.content === 'string' && m.content.trim())
            )
            .slice(-16)
        : [];

      if (incomingMessages.length === 0 && !body?.attachment) {
        res.status(400).json({ error: 'Please provide a message or CV document to process.' });
        return;
      }

      const currentNormalized = normalizeResumeData(body?.currentResumeData);
      const parts: Part[] = [];
      let attachmentTextForOpenAi = '';

      // Validate and process optional PDF or DOCX attachment
      if (body?.attachment) {
        const { name, mimeType, base64Data } = body.attachment;
        const safeName = typeof name === 'string' ? name.slice(0, 200) : 'uploaded-cv';
        const lowerName = safeName.toLowerCase();
        const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
        const isDocx =
          mimeType ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
          lowerName.endsWith('.docx');

        if ((!isPdf && !isDocx) || (mimeType && !ALLOWED_MIME_TYPES.has(mimeType) && !isPdf && !isDocx)) {
          res.status(400).json({
            error: 'Unsupported file format. Only PDF and DOCX files are accepted.',
          });
          return;
        }

        if (typeof base64Data !== 'string' || base64Data.length === 0) {
          res.status(400).json({ error: 'Uploaded file payload was empty.' });
          return;
        }

        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.byteLength > MAX_ATTACHMENT_BYTES) {
          res.status(400).json({
            error: 'Uploaded file exceeds the 5 MB limit.',
          });
          return;
        }

        if (isPdf) {
          if (spec.provider === 'openai') {
            res.status(400).json({
              error: 'PDF file uploads require a Gemini model. Switch to Gemini or upload a DOCX file.',
            });
            return;
          }
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Data,
            },
          });
          parts.push({
            text: `Attached PDF CV file (${safeName}). Extract only factual career information from this document.`,
          });
        } else {
          try {
            const extracted = await mammoth.extractRawText({ buffer });
            const extractedText = extracted.value.trim().slice(0, 24000);
            if (!extractedText) {
              res.status(400).json({
                error:
                  'No readable text could be extracted from that DOCX file. Try pasting your CV text directly.',
              });
              return;
            }
            attachmentTextForOpenAi = `Extracted text from uploaded DOCX file (${safeName}):\n\n${extractedText}`;
            parts.push({ text: attachmentTextForOpenAi });
          } catch {
            res.status(400).json({
              error: 'Unable to read the uploaded DOCX file. Please verify the file is valid.',
            });
            return;
          }
        }
      }

      const transcript = incomingMessages
        .map((m) => `${m.role === 'assistant' ? 'Seeker' : 'User'}: ${m.content.trim()}`)
        .join('\n\n');

      const promptText = [
        'CURRENT STRUCTURED RESUME DATA (preserve existing facts unless corrected by the user):',
        JSON.stringify(compactResumeForPrompt(currentNormalized)),
        '',
        'CONVERSATION TRANSCRIPT:',
        transcript || '(User uploaded a CV file without additional text.)',
        '',
        'Return JSON starting with "assistantReply", followed by "readyForReview" (boolean), "missingHighlights" (string[]), and "updatedResumeData".',
      ].join('\n');

      parts.push({ text: promptText });

      try {
        let rawText = '';
        let fallbackNotice: string | undefined;

        const runGeminiResumeChat = async (
          model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen',
          thinkingLevel: ThinkingLevel
        ) => {
          const response = await getGeminiClient().models.generateContent({
            model,
            contents: { parts },
            config: {
              systemInstruction: RESUME_CHAT_SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: RESUME_CHAT_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel },
            },
          });
          return (response.text ?? '').trim();
        };

        if (spec.provider === 'openai') {
          try {
            rawText = await completeOpenAIChat({
              model: spec.model,
              systemInstruction: `${RESUME_CHAT_SYSTEM_INSTRUCTION}\n\n${RESUME_CHAT_OPENAI_SCHEMA_GUIDE}`,
              userPrompt: attachmentTextForOpenAi ? `${attachmentTextForOpenAi}\n\n${promptText}` : promptText,
              jsonMode: true,
            });
          } catch (openAiErr) {
            if (!shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            fallbackNotice = buildFallbackNotice(openAiErr);
            console.log('resume-chat switched to Gemini 3.1 Flash-Lite fallback');
            rawText = await runGeminiWithModelFallback(
              'gemini-3.1-flash-lite',
              ThinkingLevel.MINIMAL,
              runGeminiResumeChat
            );
          }
        } else {
          rawText = await runGeminiWithModelFallback(
            spec.model,
            spec.thinkingLevel,
            runGeminiResumeChat
          );
        }

        if (!rawText) {
          res.status(502).json({
            error: 'AI returned an empty response. Please try sending your message again.',
          });
          return;
        }

        const parsed = parseJsonObjectSafely<{
          assistantReply?: string;
          readyForReview?: boolean;
          missingHighlights?: unknown;
          updatedResumeData?: unknown;
        }>(rawText);

        const mergedResume = normalizeResumeData(
          parsed.updatedResumeData,
          currentNormalized
        );

        const missingHighlights = Array.isArray(parsed.missingHighlights)
          ? parsed.missingHighlights
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .slice(0, 5)
          : [];

        res.json({
          assistantReply:
            typeof parsed.assistantReply === 'string' && parsed.assistantReply.trim()
              ? parsed.assistantReply.trim()
              : 'I have updated your CV information. Feel free to add more details or proceed to review.',
          readyForReview: Boolean(parsed.readyForReview),
          missingHighlights,
          updatedResumeData: mergedResume,
          ...(fallbackNotice ? { fallbackNotice } : {}),
        });
      } catch (error) {
        const mapped = mapAiError(
          error,
          'Seeker could not process that request right now. Your message has been saved—please retry.'
        );
        console.log(`resume-chat handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // Real-time SSE streaming AI Resume Builder chat endpoint
  app.post(
    '/api/ai/resume-chat/stream',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many AI requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        messages?: Array<{ role?: string; content?: string }>;
        currentResumeData?: unknown;
        attachment?: {
          name?: string;
          mimeType?: string;
          base64Data?: string;
        } | null;
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured on the server. Add OPENAI_API_KEY in Settings > Secrets or switch back to a Gemini model.',
        });
        return;
      }

      const incomingMessages = Array.isArray(body?.messages)
        ? body.messages
            .filter(
              (m): m is { role: string; content: string } =>
                Boolean(m && typeof m.content === 'string' && m.content.trim())
            )
            .slice(-16)
        : [];

      if (incomingMessages.length === 0 && !body?.attachment) {
        res.status(400).json({ error: 'Please provide a message or CV document to process.' });
        return;
      }

      const currentNormalized = normalizeResumeData(body?.currentResumeData);
      const parts: Part[] = [];
      let attachmentTextForOpenAi = '';

      if (body?.attachment) {
        const { name, mimeType, base64Data } = body.attachment;
        const safeName = typeof name === 'string' ? name.slice(0, 200) : 'uploaded-cv';
        const lowerName = safeName.toLowerCase();
        const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
        const isDocx =
          mimeType ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
          lowerName.endsWith('.docx');

        if ((!isPdf && !isDocx) || (mimeType && !ALLOWED_MIME_TYPES.has(mimeType) && !isPdf && !isDocx)) {
          res.status(400).json({
            error: 'Unsupported file format. Only PDF and DOCX files are accepted.',
          });
          return;
        }

        if (typeof base64Data !== 'string' || base64Data.length === 0) {
          res.status(400).json({ error: 'Uploaded file payload was empty.' });
          return;
        }

        const buffer = Buffer.from(base64Data, 'base64');
        if (buffer.byteLength > MAX_ATTACHMENT_BYTES) {
          res.status(400).json({
            error: 'Uploaded file exceeds the 5 MB limit.',
          });
          return;
        }

        if (isPdf) {
          if (spec.provider === 'openai') {
            res.status(400).json({
              error: 'PDF file uploads require a Gemini model. Switch to Gemini or upload a DOCX file.',
            });
            return;
          }
          parts.push({
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Data,
            },
          });
          parts.push({
            text: `Attached PDF CV file (${safeName}). Extract only factual career information from this document.`,
          });
        } else {
          try {
            const extracted = await mammoth.extractRawText({ buffer });
            const extractedText = extracted.value.trim().slice(0, 24000);
            if (!extractedText) {
              res.status(400).json({
                error:
                  'No readable text could be extracted from that DOCX file. Try pasting your CV text directly.',
              });
              return;
            }
            attachmentTextForOpenAi = `Extracted text from uploaded DOCX file (${safeName}):\n\n${extractedText}`;
            parts.push({ text: attachmentTextForOpenAi });
          } catch {
            res.status(400).json({
              error: 'Unable to read the uploaded DOCX file. Please verify the file is valid.',
            });
            return;
          }
        }
      }

      const transcript = incomingMessages
        .map((m) => `${m.role === 'assistant' ? 'Seeker' : 'User'}: ${m.content.trim()}`)
        .join('\n\n');

      const promptText = [
        'CURRENT STRUCTURED RESUME DATA (preserve existing facts unless corrected by the user):',
        JSON.stringify(compactResumeForPrompt(currentNormalized)),
        '',
        'CONVERSATION TRANSCRIPT:',
        transcript || '(User uploaded a CV file without additional text.)',
        '',
        'Output valid JSON starting with "assistantReply", followed by "readyForReview" (boolean), "missingHighlights" (string[]), and "updatedResumeData".',
      ].join('\n');

      parts.push({ text: promptText });

      initSseResponse(res);
      sendSseEvent(res, 'phase', { phase: 'thinking' });
      let clientClosed = false;
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      try {
        const extractor = createAssistantReplyStreamExtractor();
        const pushPiece = (piece: string) => {
          const { delta, finishedReplyNow } = extractor.pushChunk(piece);
          if (delta) {
            sendSseEvent(res, 'delta', { text: delta });
          }
          if (finishedReplyNow) {
            sendSseEvent(res, 'phase', { phase: 'updating_cv' });
          }
        };

        const runGeminiResumeStream = async (
          model: GeminiTextModel,
          thinkingLevel: ThinkingLevel
        ) => {
          let emittedAnyPiece = false;
          const runOnce = async (m: GeminiTextModel, t: ThinkingLevel) => {
            const stream = await getGeminiClient().models.generateContentStream({
              model: m,
              contents: { parts },
              config: {
                systemInstruction: RESUME_CHAT_SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema: RESUME_CHAT_RESPONSE_SCHEMA,
                thinkingConfig: { thinkingLevel: t },
              },
            });

            for await (const chunk of stream) {
              if (clientClosed) break;
              const piece = chunk.text ?? '';
              if (!piece) continue;
              emittedAnyPiece = true;
              pushPiece(piece);
            }
          };

          try {
            await withGeminiRetry(async () => {
              if (emittedAnyPiece) {
                throw new Error('STREAM_INTERRUPTED_MID_RESPONSE');
              }
              await runOnce(model, thinkingLevel);
            }, 1);
          } catch (primaryErr) {
            const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
            if (
              emittedAnyPiece ||
              clientClosed ||
              msg.includes('API_KEY_INVALID') ||
              msg.includes('PERMISSION_DENIED')
            ) {
              throw primaryErr;
            }
            const alt = getAlternateGeminiSpec(model);
            console.log(`resume-chat stream switching from ${model} to ${alt.model}`);
            await withGeminiRetry(() => runOnce(alt.model, alt.thinkingLevel), 1);
          }
        };

        let fallbackNotice: string | undefined;
        let streamedChunksFromOpenAi = false;

        if (spec.provider === 'openai') {
          try {
            await streamOpenAIChat({
              model: spec.model,
              systemInstruction: `${RESUME_CHAT_SYSTEM_INSTRUCTION}\n\n${RESUME_CHAT_OPENAI_SCHEMA_GUIDE}`,
              userPrompt: attachmentTextForOpenAi ? `${attachmentTextForOpenAi}\n\n${promptText}` : promptText,
              jsonMode: true,
              onChunk: (piece) => {
                streamedChunksFromOpenAi = true;
                pushPiece(piece);
              },
              isAborted: () => clientClosed,
            });
          } catch (openAiErr) {
            if (streamedChunksFromOpenAi || !shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            fallbackNotice = buildFallbackNotice(openAiErr);
            console.log('resume-chat stream switched to Gemini 3.1 Flash-Lite fallback');
            await runGeminiResumeStream('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL);
          }
        } else {
          await runGeminiResumeStream(spec.model, spec.thinkingLevel);
        }

        if (clientClosed) return;

        type ParsedResumeTurn = {
          assistantReply?: string;
          readyForReview?: boolean;
          missingHighlights?: unknown;
          updatedResumeData?: unknown;
        };

        const rawText = stripJsonFences(extractor.getFullRaw());
        let parsed: ParsedResumeTurn | null = null;

        if (rawText) {
          try {
            parsed = parseJsonObjectSafely<ParsedResumeTurn>(rawText);
          } catch {
            parsed = null;
          }
        }

        // If streamed JSON was empty or truncated mid-flight, recover once via non-streaming generateContent
        if (!parsed && process.env.GEMINI_API_KEY?.trim()) {
          sendSseEvent(res, 'phase', { phase: 'updating_cv' });
          const recoveryText = await runGeminiWithModelFallback(
            spec.provider === 'gemini' ? spec.model : 'gemini-3.1-flash-lite',
            spec.provider === 'gemini' ? spec.thinkingLevel : ThinkingLevel.MINIMAL,
            async (m, t) => {
              const response = await getGeminiClient().models.generateContent({
                model: m,
                contents: { parts },
                config: {
                  systemInstruction: RESUME_CHAT_SYSTEM_INSTRUCTION,
                  responseMimeType: 'application/json',
                  responseSchema: RESUME_CHAT_RESPONSE_SCHEMA,
                  thinkingConfig: { thinkingLevel: t },
                },
              });
              return (response.text ?? '').trim();
            }
          );
          if (recoveryText) {
            parsed = parseJsonObjectSafely<ParsedResumeTurn>(recoveryText);
          }
        }

        if (!parsed) {
          sendSseEvent(res, 'error', {
            error: 'AI returned an incomplete response. Please try sending your message again.',
          });
          res.end();
          return;
        }

        const mergedResume = normalizeResumeData(
          parsed.updatedResumeData,
          currentNormalized
        );

        const missingHighlights = Array.isArray(parsed.missingHighlights)
          ? parsed.missingHighlights
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .slice(0, 5)
          : [];

        sendSseEvent(res, 'done', {
          assistantReply:
            typeof parsed.assistantReply === 'string' && parsed.assistantReply.trim()
              ? parsed.assistantReply.trim()
              : 'I have updated your CV information. Feel free to add more details or proceed to review.',
          readyForReview: Boolean(parsed.readyForReview),
          missingHighlights,
          updatedResumeData: mergedResume,
          ...(fallbackNotice ? { fallbackNotice } : {}),
        });
        res.end();
      } catch (error) {
        const mapped = mapAiError(
          error,
          'Seeker could not process that request right now. Your message has been saved—please retry.'
        );
        console.log(`resume-chat stream handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        sendSseEvent(res, 'error', { error: mapped.message });
        res.end();
      }
    }
  );

  // Contextual AI text improvement endpoint for Review & Editor
  app.post(
    '/api/ai/refine-text',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly.' });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        fieldLabel?: string;
        text?: string;
        instruction?: 'improve' | 'concise' | 'clarity';
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'AI service key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured. Add OPENAI_API_KEY in Settings > Secrets or switch back to Gemini.',
        });
        return;
      }

      const originalText = typeof body?.text === 'string' ? body.text.trim().slice(0, 4000) : '';
      const fieldLabel = typeof body?.fieldLabel === 'string' ? body.fieldLabel.slice(0, 80) : 'CV section';
      const instruction = body?.instruction ?? 'improve';

      if (!originalText) {
        res.status(400).json({ error: 'Please provide text to refine.' });
        return;
      }

      const modePrompt =
        instruction === 'concise'
          ? 'Make this text more concise and scannable while preserving every fact.'
          : instruction === 'clarity'
            ? 'Improve grammar, readability, and clarity without changing meaning.'
            : 'Rewrite professionally for a CV while strictly preserving factual meaning.';

      const refineSystem =
        'You refine CV text for clarity and professionalism. NEVER invent metrics, numbers, tools, employers, dates, or achievements not present in the original text. Return JSON with a single "suggestion" string.';
      const refinePrompt = `Field: ${fieldLabel}\nTask: ${modePrompt}\n\nOriginal text:\n${originalText}`;

      try {
        let rawText = '';

        const runGeminiRefine = async () => {
          const response = await getGeminiClient().models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: refinePrompt,
            config: {
              systemInstruction: refineSystem,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  suggestion: { type: Type.STRING },
                },
                required: ['suggestion'],
              },
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            },
          });
          return (response.text ?? '{}').trim();
        };

        if (spec.provider === 'openai') {
          try {
            rawText = await completeOpenAIChat({
              model: spec.model,
              systemInstruction: refineSystem,
              userPrompt: refinePrompt,
              jsonMode: true,
            });
          } catch (openAiErr) {
            if (!shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            console.log('refine-text switched to Gemini 3.1 Flash-Lite fallback');
            rawText = await runGeminiRefine();
          }
        } else {
          rawText = await runGeminiRefine();
        }

        const parsed = JSON.parse(stripJsonFences(rawText) || '{}') as { suggestion?: string };
        if (!parsed.suggestion?.trim()) {
          res.status(502).json({ error: 'No suggestion was generated. Please try again.' });
          return;
        }
        res.json({ suggestion: parsed.suggestion.trim() });
      } catch (error) {
        const mapped = mapAiError(error, 'Unable to generate a suggestion right now.');
        console.warn(`refine-text handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // AI Career Assistant endpoint (cover letters, interviews, career guidance)
  app.post(
    '/api/ai/career-assistant',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many AI requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        messages?: Array<{ role?: string; content?: string }>;
        resumeTitle?: string;
        resumeData?: unknown;
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured. Add OPENAI_API_KEY in Settings > Secrets or switch back to Gemini.',
        });
        return;
      }

      const incomingMessages = Array.isArray(body?.messages)
        ? body.messages
            .filter(
              (m): m is { role: string; content: string } =>
                Boolean(m && typeof m.content === 'string' && m.content.trim())
            )
            .slice(-16)
            .map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content.trim().slice(0, 6000),
            }))
        : [];

      if (incomingMessages.length === 0) {
        res.status(400).json({ error: 'Please enter a career question or prompt.' });
        return;
      }

      let resumeContextBlock = 'No saved CV was attached to this session.';
      if (body?.resumeData && typeof body.resumeData === 'object') {
        const normalized = normalizeResumeData(body.resumeData);
        resumeContextBlock = `ATTACHED USER CV CONTEXT (use ONLY these facts when referencing the user's background):\n${JSON.stringify({
          title: typeof body.resumeTitle === 'string' ? body.resumeTitle.slice(0, 140) : 'Selected CV',
          ...compactResumeForPrompt(normalized),
        })}`;
      }

      const transcript = incomingMessages
        .map((m) => `${m.role === 'assistant' ? 'Seeker Career Assistant' : 'User'}: ${m.content}`)
        .join('\n\n');

      const systemInstruction = [
        'You are Seeker Career Assistant, a pragmatic, trustworthy advisor helping users with cover letters, interview preparation, career transitions, and professional communication.',
        'STRICT FACTUALITY: Never invent employers, degrees, projects, certifications, or metrics when drafting cover letters or interview answers. If an attached CV context is provided, ground drafts strictly in those verified details. If details are missing, use clean bracketed placeholders like [Target Company] or ask a brief clarifying question.',
        'Keep formatting clean, readable, and conversational without hype or filler.',
      ].join(' ');
      const userPrompt = `${resumeContextBlock}\n\nCONVERSATION:\n${transcript}\n\nProvide a clear, practical, conversational response for the user's latest message.`;

      try {
        let reply = '';
        let fallbackNotice: string | undefined;

        const runGeminiCareer = async (
          model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen',
          thinkingLevel: ThinkingLevel
        ) => {
          const response = await getGeminiClient().models.generateContent({
            model,
            contents: userPrompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel },
            },
          });
          return (response.text ?? '').trim();
        };

        if (spec.provider === 'openai') {
          try {
            reply = await completeOpenAIChat({
              model: spec.model,
              systemInstruction,
              userPrompt,
            });
          } catch (openAiErr) {
            if (!shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            fallbackNotice = buildFallbackNotice(openAiErr);
            console.log('career-assistant switched to Gemini 3.1 Flash-Lite fallback');
            reply = await runGeminiWithModelFallback(
              'gemini-3.1-flash-lite',
              ThinkingLevel.MINIMAL,
              runGeminiCareer
            );
          }
        } else {
          reply = await runGeminiWithModelFallback(
            spec.model,
            spec.thinkingLevel,
            runGeminiCareer
          );
        }

        if (!reply) {
          res.status(502).json({ error: 'AI returned an empty response. Please try again.' });
          return;
        }
        res.json({
          reply: reply.slice(0, 15500),
          ...(fallbackNotice ? { fallbackNotice } : {}),
        });
      } catch (error) {
        const mapped = mapAiError(
          error,
          'Career Assistant could not generate a reply right now. Please retry.'
        );
        console.log(`career-assistant handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // Real-time SSE streaming AI Career Assistant endpoint
  app.post(
    '/api/ai/career-assistant/stream',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many AI requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        messages?: Array<{ role?: string; content?: string }>;
        resumeTitle?: string;
        resumeData?: unknown;
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured. Add OPENAI_API_KEY in Settings > Secrets or switch back to Gemini.',
        });
        return;
      }

      const incomingMessages = Array.isArray(body?.messages)
        ? body.messages
            .filter(
              (m): m is { role: string; content: string } =>
                Boolean(m && typeof m.content === 'string' && m.content.trim())
            )
            .slice(-16)
            .map((m) => ({
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: m.content.trim().slice(0, 6000),
            }))
        : [];

      if (incomingMessages.length === 0) {
        res.status(400).json({ error: 'Please enter a career question or prompt.' });
        return;
      }

      let resumeContextBlock = 'No saved CV was attached to this session.';
      if (body?.resumeData && typeof body.resumeData === 'object') {
        const normalized = normalizeResumeData(body.resumeData);
        resumeContextBlock = `ATTACHED USER CV CONTEXT (use ONLY these facts when referencing the user's background):\n${JSON.stringify({
          title: typeof body.resumeTitle === 'string' ? body.resumeTitle.slice(0, 140) : 'Selected CV',
          ...compactResumeForPrompt(normalized),
        })}`;
      }

      const transcript = incomingMessages
        .map((m) => `${m.role === 'assistant' ? 'Seeker Career Assistant' : 'User'}: ${m.content}`)
        .join('\n\n');

      initSseResponse(res);
      sendSseEvent(res, 'phase', { phase: 'thinking' });
      let clientClosed = false;
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      const systemInstruction = [
        'You are Seeker Career Assistant, a pragmatic, trustworthy advisor helping users with cover letters, interview preparation, career transitions, and professional communication.',
        'STRICT FACTUALITY: Never invent employers, degrees, projects, certifications, or metrics when drafting cover letters or interview answers. If an attached CV context is provided, ground drafts strictly in those verified details. If details are missing, use clean bracketed placeholders like [Target Company] or ask a brief clarifying question.',
        'Keep formatting clean, concise, and conversational without hype or filler.',
      ].join(' ');
      const userPrompt = `${resumeContextBlock}\n\nCONVERSATION:\n${transcript}\n\nProvide a clear, practical, conversational response for the user's latest message.`;

      try {
        let fullReply = '';
        let fallbackNotice: string | undefined;
        let streamedChunksFromOpenAi = false;

        const runGeminiCareerStream = async (
          model: GeminiTextModel,
          thinkingLevel: ThinkingLevel
        ) => {
          let emittedAnyPiece = false;
          const runOnce = async (m: GeminiTextModel, t: ThinkingLevel) => {
            const stream = await getGeminiClient().models.generateContentStream({
              model: m,
              contents: userPrompt,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: t },
              },
            });

            let acc = '';
            for await (const chunk of stream) {
              if (clientClosed) break;
              const piece = chunk.text ?? '';
              if (!piece) continue;
              emittedAnyPiece = true;
              acc += piece;
              sendSseEvent(res, 'delta', { text: piece });
            }
            return acc;
          };

          try {
            return await withGeminiRetry(async () => {
              if (emittedAnyPiece) {
                throw new Error('STREAM_INTERRUPTED_MID_RESPONSE');
              }
              return await runOnce(model, thinkingLevel);
            }, 1);
          } catch (primaryErr) {
            const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
            if (
              emittedAnyPiece ||
              clientClosed ||
              msg.includes('API_KEY_INVALID') ||
              msg.includes('PERMISSION_DENIED')
            ) {
              throw primaryErr;
            }
            const alt = getAlternateGeminiSpec(model);
            console.log(`career-assistant stream switching from ${model} to ${alt.model}`);
            return await withGeminiRetry(() => runOnce(alt.model, alt.thinkingLevel), 1);
          }
        };

        if (spec.provider === 'openai') {
          try {
            fullReply = await streamOpenAIChat({
              model: spec.model,
              systemInstruction,
              userPrompt,
              onChunk: (piece) => {
                streamedChunksFromOpenAi = true;
                sendSseEvent(res, 'delta', { text: piece });
              },
              isAborted: () => clientClosed,
            });
          } catch (openAiErr) {
            if (streamedChunksFromOpenAi || !shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            fallbackNotice = buildFallbackNotice(openAiErr);
            console.log('career-assistant stream switched to Gemini 3.1 Flash-Lite fallback');
            fullReply = await runGeminiCareerStream('gemini-3.1-flash-lite', ThinkingLevel.MINIMAL);
          }
        } else {
          fullReply = await runGeminiCareerStream(spec.model, spec.thinkingLevel);
        }

        if (clientClosed) return;

        const reply = fullReply.trim();
        if (!reply) {
          sendSseEvent(res, 'error', { error: 'AI returned an empty response. Please try again.' });
          res.end();
          return;
        }
        sendSseEvent(res, 'done', {
          reply: reply.slice(0, 15500),
          ...(fallbackNotice ? { fallbackNotice } : {}),
        });
        res.end();
      } catch (error) {
        const mapped = mapAiError(
          error,
          'Career Assistant could not generate a reply right now. Please retry.'
        );
        console.log(`career-assistant stream handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        sendSseEvent(res, 'error', { error: mapped.message });
        res.end();
      }
    }
  );

  // CV-to-Job-Description Match Analysis endpoint
  app.post(
    '/api/ai/job-match',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many AI requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      const body = req.body as {
        modelId?: AIModelId;
        jobTitle?: string;
        jobDescription?: string;
        resumeTitle?: string;
        resumeData?: unknown;
      };

      const spec = resolveModelSpec(body?.modelId);
      if (spec.provider === 'gemini' && !process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'AI service key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (spec.provider === 'openai' && !getOpenAiApiKey()) {
        res.status(503).json({
          error:
            'OpenAI API key is not configured. Add OPENAI_API_KEY in Settings > Secrets or switch back to Gemini.',
        });
        return;
      }

      const jobDescription =
        typeof body?.jobDescription === 'string' ? body.jobDescription.trim().slice(0, 20000) : '';
      const suppliedJobTitle =
        typeof body?.jobTitle === 'string' ? body.jobTitle.trim().slice(0, 140) : '';
      const resumeTitle =
        typeof body?.resumeTitle === 'string' ? body.resumeTitle.trim().slice(0, 140) : 'Selected CV';

      if (jobDescription.length < 20) {
        res.status(400).json({
          error: 'Please paste a full job description (at least 20 characters) to analyse.',
        });
        return;
      }

      const normalizedResume = normalizeResumeData(body?.resumeData);
      const jobMatchPrompt = [
        `SAVED CV TITLE: ${resumeTitle}`,
        `SAVED CV DATA:\n${JSON.stringify(compactResumeForPrompt(normalizedResume))}`,
        '',
        `SUPPLIED JOB TITLE: ${suppliedJobTitle || '(Infer concisely from the job description)'}`,
        `TARGET JOB DESCRIPTION:\n${jobDescription}`,
      ].join('\n');

      const jobMatchSystem = [
        'You compare a user CV against a specific job description.',
        'STRICT HONESTY: Only count qualifications, tools, and experience as matched if they are genuinely evidenced in the CV. Never fabricate or suggest adding untrue experience.',
        'Classify alignmentLevel strictly as one of: "Strong Fit", "Moderate Fit", or "Developing Fit".',
        'Keep every bullet crisp, concrete, and directly tied to the CV and job description.',
      ].join(' ');

      try {
        let rawText = '';

        const runGeminiJobMatch = async (
          model: 'gemini-3.1-flash-lite' | 'gemini-4-hydrogen',
          thinkingLevel: ThinkingLevel
        ) => {
          const response = await getGeminiClient().models.generateContent({
            model,
            contents: jobMatchPrompt,
            config: {
              systemInstruction: jobMatchSystem,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  inferredJobTitle: { type: Type.STRING },
                  alignmentLevel: { type: Type.STRING },
                  overview: { type: Type.STRING },
                  matchedQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                  missingRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
                  tailoringSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  keyTerms: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'inferredJobTitle',
                  'alignmentLevel',
                  'overview',
                  'matchedQualifications',
                  'missingRequirements',
                  'tailoringSuggestions',
                  'keyTerms',
                ],
              },
              thinkingConfig: { thinkingLevel },
            },
          });
          return (response.text ?? '{}').trim();
        };

        if (spec.provider === 'openai') {
          try {
            rawText = await completeOpenAIChat({
              model: spec.model,
              systemInstruction: `${jobMatchSystem}\n\nReturn strictly valid JSON with keys: "inferredJobTitle" (string), "alignmentLevel" ("Strong Fit" | "Moderate Fit" | "Developing Fit"), "overview" (string), "matchedQualifications" (string[]), "missingRequirements" (string[]), "tailoringSuggestions" (string[]), "keyTerms" (string[]).`,
              userPrompt: jobMatchPrompt,
              jsonMode: true,
            });
          } catch (openAiErr) {
            if (!shouldFallbackToGemini(openAiErr)) {
              throw openAiErr;
            }
            console.log('job-match switched to Gemini 4 Flash fallback');
            rawText = await runGeminiJobMatch('gemini-4-hydrogen', ThinkingLevel.LOW);
          }
        } else {
          rawText = await runGeminiJobMatch(spec.model, spec.thinkingLevel);
        }

        const parsed = JSON.parse(stripJsonFences(rawText) || '{}') as {
          inferredJobTitle?: string;
          alignmentLevel?: string;
          overview?: string;
          matchedQualifications?: unknown;
          missingRequirements?: unknown;
          tailoringSuggestions?: unknown;
          keyTerms?: unknown;
        };

        const alignmentLevel =
          parsed.alignmentLevel === 'Strong Fit' ||
          parsed.alignmentLevel === 'Moderate Fit' ||
          parsed.alignmentLevel === 'Developing Fit'
            ? parsed.alignmentLevel
            : 'Moderate Fit';

        const cleanList = (arr: unknown, max: number) =>
          Array.isArray(arr)
            ? arr
                .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
                .map((x) => x.trim().slice(0, 320))
                .slice(0, max)
            : [];

        const resolvedJobTitle = (
          suppliedJobTitle ||
          (typeof parsed.inferredJobTitle === 'string' ? parsed.inferredJobTitle.trim() : '') ||
          'Target Role'
        ).slice(0, 140);

        res.json({
          jobTitle: resolvedJobTitle,
          result: {
            alignmentLevel,
            overview:
              typeof parsed.overview === 'string' && parsed.overview.trim()
                ? parsed.overview.trim().slice(0, 2000)
                : 'Completed comparison between your selected CV and the target job description.',
            matchedQualifications: cleanList(parsed.matchedQualifications, 8),
            missingRequirements: cleanList(parsed.missingRequirements, 8),
            tailoringSuggestions: cleanList(parsed.tailoringSuggestions, 8),
            keyTerms: cleanList(parsed.keyTerms, 12),
          },
        });
      } catch (error) {
        const mapped = mapAiError(
          error,
          'Unable to complete the job match analysis right now. Please retry.'
        );
        console.warn(`job-match handled error (${mapped.status}): ${error instanceof Error ? error.message : String(error)}`);
        res.status(mapped.status).json({ error: mapped.message });
      }
    }
  );

  // Audio transcription fallback endpoint for browsers without Web Speech API
  app.post(
    '/api/ai/transcribe-audio',
    requireVerifiedAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkRateLimit(uid)) {
        res.status(429).json({
          error: 'Too many requests in a short time. Please wait a moment and try again.',
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY?.trim()) {
        res.status(503).json({
          error: 'Voice transcription service is not configured on the server.',
        });
        return;
      }

      const body = req.body as {
        mimeType?: string;
        base64Audio?: string;
      };

      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : '';
      const allowedAudioMimes = new Set([
        'audio/webm',
        'audio/mp4',
        'audio/x-m4a',
        'audio/mpeg',
        'audio/mp3',
        'audio/wav',
        'audio/wave',
        'audio/x-wav',
        'audio/ogg',
        'audio/aac',
        'audio/flac',
        'audio/3gpp',
      ]);

      if (!allowedAudioMimes.has(rawMime)) {
        res.status(400).json({ error: 'Unsupported audio recording format.' });
        return;
      }

      if (typeof body?.base64Audio !== 'string' || body.base64Audio.length === 0) {
        res.status(400).json({ error: 'Audio recording was empty. Please speak and try again.' });
        return;
      }

      const audioBuffer = Buffer.from(body.base64Audio, 'base64');
      if (audioBuffer.byteLength > MAX_ATTACHMENT_BYTES) {
        res.status(400).json({ error: 'Voice recording exceeded the 5 MB limit.' });
        return;
      }

      try {
        const response = await getGeminiClient().models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: rawMime,
                  data: body.base64Audio,
                },
              },
              {
                text: 'Transcribe the user speech accurately as plain text without timestamps, speaker labels, or commentary. If no speech is audible, return an empty string.',
              },
            ],
          },
        });

        const transcript = (response.text ?? '').trim();
        if (!transcript) {
          res.status(422).json({
            error: 'No speech could be detected in the recording. Please try speaking closer to your microphone.',
          });
          return;
        }

        res.json({ transcript: transcript.slice(0, 8000) });
      } catch (error) {
        console.error('Gemini audio transcription error:', error);
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          res.status(429).json({
            error: 'Transcription quota limit reached temporarily. Please wait briefly or type your response.',
          });
          return;
        }
        res.status(502).json({
          error: 'Unable to transcribe audio right now. You can retry or type your message directly.',
        });
      }
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Seeker server listening on port ${port}`);
  });
}

void startServer();
