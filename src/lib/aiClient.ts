import { auth } from './firebase';
import type {
  AIModelId,
  AIProviderStatus,
  JobMatchResult,
  ResumeData,
} from '../types/seeker';

export interface AIModelOption {
  id: AIModelId;
  label: string;
  shortLabel: string;
  provider: 'gemini' | 'openai';
  badge: string;
}

export const AI_MODEL_OPTIONS: AIModelOption[] = [
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite (Fastest)',
    shortLabel: 'Gemini Flash-Lite',
    provider: 'gemini',
    badge: 'Fastest',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Flash (Balanced)',
    shortLabel: 'Gemini 4 Flash',
    provider: 'gemini',
    badge: 'Balanced',
  },
  {
    id: 'gpt-4o-mini',
    label: 'ChatGPT · GPT-4o mini',
    shortLabel: 'GPT-4o mini',
    provider: 'openai',
    badge: 'OpenAI',
  },
  {
    id: 'gpt-4.1-mini',
    label: 'ChatGPT · GPT-4.1 mini',
    shortLabel: 'GPT-4.1 mini',
    provider: 'openai',
    badge: 'OpenAI',
  },
];

export interface ResumeChatResponse {
  assistantReply: string;
  readyForReview: boolean;
  missingHighlights: string[];
  updatedResumeData: ResumeData;
  fallbackNotice?: string;
}

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  base64Data: string;
}

async function getBearerToken(forceRefresh = false): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to use Seeker AI.');
  }
  return user.getIdToken(forceRefresh);
}

async function fetchWithAuth(input: string, init: RequestInit): Promise<Response> {
  const token = await getBearerToken(false);
  const firstRes = await fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (firstRes.status !== 401) {
    return firstRes;
  }
  const freshToken = await getBearerToken(true);
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${freshToken}`,
    },
  });
}

export async function fetchAiProviderStatus(): Promise<AIProviderStatus> {
  const token = await getBearerToken();
  const response = await fetch('/api/ai/providers', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    return { geminiConfigured: true, openaiConfigured: false };
  }
  const data = (await response.json().catch(() => ({}))) as Partial<AIProviderStatus>;
  return {
    geminiConfigured: data.geminiConfigured !== false,
    openaiConfigured: Boolean(data.openaiConfigured),
  };
}

async function readSseStream(
  response: Response,
  onEvent: (event: string, data: unknown) => void
): Promise<void> {
  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processBlock = (rawBlock: string) => {
    const block = rawBlock.trim();
    if (!block) return;

    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) {
        eventName = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice('data:'.length).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    try {
      onEvent(eventName, JSON.parse(rawData));
    } catch {
      onEvent(eventName, rawData);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      processBlock(block);
      sepIndex = buffer.indexOf('\n\n');
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    processBlock(buffer);
  }
}

export async function sendResumeChatRequest(params: {
  modelId?: AIModelId;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  currentResumeData: ResumeData;
  attachment?: AttachmentPayload | null;
}): Promise<ResumeChatResponse> {
  const token = await getBearerToken();

  const response = await fetch('/api/ai/resume-chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    assistantReply?: string;
    readyForReview?: boolean;
    missingHighlights?: string[];
    updatedResumeData?: ResumeData;
    fallbackNotice?: string;
  };

  if (!response.ok) {
    throw new Error(
      payload.error || 'Unable to process your CV details right now. Please try again.'
    );
  }

  if (!payload.updatedResumeData || !payload.assistantReply) {
    throw new Error('Received an incomplete response from the AI service.');
  }

  return {
    assistantReply: payload.assistantReply,
    readyForReview: Boolean(payload.readyForReview),
    missingHighlights: Array.isArray(payload.missingHighlights)
      ? payload.missingHighlights
      : [],
    updatedResumeData: payload.updatedResumeData,
    fallbackNotice: typeof payload.fallbackNotice === 'string' ? payload.fallbackNotice : undefined,
  };
}

export async function streamResumeChatRequest(
  params: {
    modelId?: AIModelId;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    currentResumeData: ResumeData;
    attachment?: AttachmentPayload | null;
  },
  callbacks: {
    onDelta?: (delta: string) => void;
    onPhase?: (phase: 'thinking' | 'updating_cv') => void;
  } = {}
): Promise<ResumeChatResponse> {
  const response = await fetchWithAuth('/api/ai/resume-chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      payload.error || 'Unable to process your CV details right now. Please try again.'
    );
  }

  let finalPayload: ResumeChatResponse | null = null;
  let streamError: string | null = null;

  try {
    await readSseStream(response, (event, data) => {
      if (event === 'delta' && data && typeof data === 'object') {
        const text = (data as { text?: unknown }).text;
        if (typeof text === 'string' && text) {
          callbacks.onDelta?.(text);
        }
      } else if (event === 'phase' && data && typeof data === 'object') {
        const phase = (data as { phase?: unknown }).phase;
        if (phase === 'thinking' || phase === 'updating_cv') {
          callbacks.onPhase?.(phase);
        }
      } else if (event === 'error' && data && typeof data === 'object') {
        const err = (data as { error?: unknown }).error;
        if (typeof err === 'string' && err) {
          streamError = err;
        }
      } else if (event === 'done' && data && typeof data === 'object') {
        const d = data as Partial<ResumeChatResponse>;
        if (d.updatedResumeData && d.assistantReply) {
          finalPayload = {
            assistantReply: d.assistantReply,
            readyForReview: Boolean(d.readyForReview),
            missingHighlights: Array.isArray(d.missingHighlights) ? d.missingHighlights : [],
            updatedResumeData: d.updatedResumeData,
            fallbackNotice: typeof d.fallbackNotice === 'string' ? d.fallbackNotice : undefined,
          };
        }
      }
    });
  } catch (transportErr) {
    if (!streamError && !finalPayload) {
      return sendResumeChatRequest(params);
    }
    throw transportErr;
  }

  if (streamError) {
    throw new Error(streamError);
  }
  if (!finalPayload) {
    return sendResumeChatRequest(params);
  }

  return finalPayload;
}

export async function requestTextRefinement(params: {
  modelId?: AIModelId;
  fieldLabel: string;
  text: string;
  instruction: 'improve' | 'concise' | 'clarity';
}): Promise<string> {
  const token = await getBearerToken();

  const response = await fetch('/api/ai/refine-text', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    suggestion?: string;
  };

  if (!response.ok || !payload.suggestion) {
    throw new Error(payload.error || 'Unable to generate a writing suggestion.');
  }

  return payload.suggestion;
}

export async function sendCareerAssistantRequest(params: {
  modelId?: AIModelId;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  resumeTitle?: string;
  resumeData?: ResumeData | null;
}): Promise<string> {
  const token = await getBearerToken();

  const response = await fetch('/api/ai/career-assistant', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    reply?: string;
  };

  if (!response.ok || !payload.reply) {
    throw new Error(
      payload.error || 'Unable to reach the Career Assistant right now. Please retry.'
    );
  }

  return payload.reply;
}

export async function streamCareerAssistantRequest(
  params: {
    modelId?: AIModelId;
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    resumeTitle?: string;
    resumeData?: ResumeData | null;
  },
  callbacks: {
    onDelta?: (delta: string) => void;
    onFallbackNotice?: (notice: string) => void;
  } = {}
): Promise<string> {
  const response = await fetchWithAuth('/api/ai/career-assistant/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      payload.error || 'Unable to reach the Career Assistant right now. Please retry.'
    );
  }

  let finalReply: string | null = null;
  let accumulated = '';
  let streamError: string | null = null;

  try {
    await readSseStream(response, (event, data) => {
      if (event === 'delta' && data && typeof data === 'object') {
        const text = (data as { text?: unknown }).text;
        if (typeof text === 'string' && text) {
          accumulated += text;
          callbacks.onDelta?.(text);
        }
      } else if (event === 'error' && data && typeof data === 'object') {
        const err = (data as { error?: unknown }).error;
        if (typeof err === 'string' && err) {
          streamError = err;
        }
      } else if (event === 'done' && data && typeof data === 'object') {
        const reply = (data as { reply?: unknown }).reply;
        const notice = (data as { fallbackNotice?: unknown }).fallbackNotice;
        if (typeof notice === 'string' && notice) {
          callbacks.onFallbackNotice?.(notice);
        }
        if (typeof reply === 'string' && reply.trim()) {
          finalReply = reply.trim();
        }
      }
    });
  } catch (transportErr) {
    if (!streamError && !accumulated.trim() && !finalReply) {
      return sendCareerAssistantRequest(params);
    }
    throw transportErr;
  }

  if (streamError) {
    throw new Error(streamError);
  }

  const resolved = finalReply || accumulated.trim();
  if (!resolved) {
    return sendCareerAssistantRequest(params);
  }

  return resolved;
}

export interface JobMatchApiResponse {
  jobTitle: string;
  result: JobMatchResult;
}

export async function requestJobMatchAnalysis(params: {
  modelId?: AIModelId;
  jobTitle?: string;
  jobDescription: string;
  resumeTitle: string;
  resumeData: ResumeData;
}): Promise<JobMatchApiResponse> {
  const token = await getBearerToken();

  const response = await fetch('/api/ai/job-match', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    jobTitle?: string;
    result?: JobMatchResult;
  };

  if (!response.ok || !payload.result) {
    throw new Error(
      payload.error || 'Unable to complete the job match analysis right now. Please retry.'
    );
  }

  return {
    jobTitle: payload.jobTitle || params.jobTitle || 'Target Role',
    result: payload.result,
  };
}

export async function transcribeAudioRequest(params: {
  mimeType: string;
  base64Audio: string;
}): Promise<string> {
  const token = await getBearerToken();

  const response = await fetch('/api/ai/transcribe-audio', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    transcript?: string;
  };

  if (!response.ok || !payload.transcript) {
    throw new Error(
      payload.error || 'Unable to transcribe audio right now. Please try again.'
    );
  }

  return payload.transcript;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode file.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Unable to read the selected file.'));
    reader.readAsDataURL(file);
  });
}
