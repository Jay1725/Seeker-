import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AIConversation,
  AIMessage,
  JobAnalysisRecord,
  JobMatchResult,
  ResumeData,
  ResumeDesignSettings,
  ResumeRecord,
  TemplateId,
  UserPreferences,
} from '../types/seeker';
import {
  db,
  generateSafeId,
  handleFirestoreError,
  MAX_ATTACHMENT_NAME_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_JOB_DESCRIPTION_LENGTH,
  MAX_JOB_SUMMARY_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_TITLE_LENGTH,
  OperationType,
} from './firebase';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export async function ensureUserDocuments(user: User): Promise<void> {
  const profileRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName: sanitizeString(user.displayName ?? '', MAX_DISPLAY_NAME_LENGTH),
        autosaveEnabled: true,
        emailNotifications: true,
        allowAiImprovementHints: true,
        dataRetentionDays: 'until_deleted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  try {
    const privateSnap = await getDoc(privateRef);
    const email = sanitizeString(user.email ?? '', MAX_EMAIL_LENGTH);
    if (!privateSnap.exists() && email.length >= 3) {
      await setDoc(privateRef, {
        uid: user.uid,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/private/info`);
  }
}

export function subscribeUserPreferences(
  user: User,
  onData: (prefs: UserPreferences) => void,
  onError: (err: Error) => void
): () => void {
  const profilePath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;

  let latestProfile: Partial<UserPreferences> = {
    fullName: user.displayName ?? '',
    autosaveEnabled: true,
    emailNotifications: true,
    allowAiImprovementHints: true,
    dataRetentionDays: 'until_deleted',
  };
  let latestEmail = user.email ?? '';

  const emit = () => {
    onData({
      fullName: latestProfile.fullName ?? '',
      email: latestEmail,
      emailVerified: user.emailVerified,
      autosaveEnabled: latestProfile.autosaveEnabled ?? true,
      emailNotifications: latestProfile.emailNotifications ?? true,
      allowAiImprovementHints: latestProfile.allowAiImprovementHints ?? true,
      dataRetentionDays: latestProfile.dataRetentionDays ?? 'until_deleted',
    });
  };

  const unsubProfile = onSnapshot(
    doc(db, 'users', user.uid),
    (snapshot) => {
      if (snapshot.exists()) {
        const d = snapshot.data();
        latestProfile = {
          fullName: typeof d.displayName === 'string' ? d.displayName : '',
          autosaveEnabled: Boolean(d.autosaveEnabled),
          emailNotifications: Boolean(d.emailNotifications),
          allowAiImprovementHints: Boolean(d.allowAiImprovementHints),
          dataRetentionDays:
            d.dataRetentionDays === '90' ||
            d.dataRetentionDays === '365' ||
            d.dataRetentionDays === 'until_deleted'
              ? d.dataRetentionDays
              : 'until_deleted',
        };
      }
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, profilePath);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const unsubPrivate = onSnapshot(
    doc(db, 'users', user.uid, 'private', 'info'),
    (snapshot) => {
      if (snapshot.exists()) {
        const d = snapshot.data();
        if (typeof d.email === 'string') {
          latestEmail = d.email;
        }
      }
      emit();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, privatePath);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubProfile();
    unsubPrivate();
  };
}

export async function saveUserPreferences(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(prefs.fullName, MAX_DISPLAY_NAME_LENGTH),
      autosaveEnabled: prefs.autosaveEnabled,
      emailNotifications: prefs.emailNotifications,
      allowAiImprovementHints: prefs.allowAiImprovementHints,
      dataRetentionDays: prefs.dataRetentionDays,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeResumes(
  uid: string,
  onData: (resumes: ResumeRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'resumes';
  const q = query(collection(db, 'resumes'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ResumeRecord[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId ?? uid),
            title: String(d.title ?? 'Untitled CV'),
            templateId: (d.templateId as TemplateId) ?? 'classic-professional',
            status: (d.status === 'ready' ? 'ready' : 'draft') as 'draft' | 'ready',
            data: (d.data as ResumeData) ?? ({} as ResumeData),
            design: (d.design as ResumeDesignSettings) ?? ({} as ResumeDesignSettings),
            createdAt: tsToIso(d.createdAt),
            updatedAt: tsToIso(d.updatedAt),
          };
        })
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeConversations(
  uid: string,
  onData: (
    conversations: Array<
      Omit<AIConversation, 'messages'> & {
        kind: 'resume_builder' | 'career_assistant';
        messageCount: number;
      }
    >
  ) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(collection(db, 'conversations'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const kind: 'resume_builder' | 'career_assistant' =
            d.kind === 'career_assistant' ? 'career_assistant' : 'resume_builder';
          return {
            id: docSnap.id,
            kind,
            title: String(d.title ?? (kind === 'career_assistant' ? 'Career session' : 'New CV draft')),
            status: (d.status === 'completed' ? 'completed' : 'in_progress') as
              | 'in_progress'
              | 'completed',
            messageCount: typeof d.messageCount === 'number' ? d.messageCount : 0,
            updatedAt: tsToIso(d.updatedAt),
          };
        })
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'conversations');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeConversationMessages(
  conversationId: string,
  uid: string,
  onData: (messages: AIMessage[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    where('ownerId', '==', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AIMessage[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            role: (d.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
            content: String(d.content ?? ''),
            timestamp: tsToIso(d.createdAt),
            attachmentName:
              typeof d.attachmentName === 'string' ? d.attachmentName : undefined,
          };
        })
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function generateConversationId(): string {
  return generateSafeId('conv');
}

export function generateMessageId(): string {
  return generateSafeId('msg');
}

export async function createConversationRecord(
  uid: string,
  kind: 'resume_builder' | 'career_assistant',
  title: string,
  providedConvId?: string
): Promise<string> {
  const convId = providedConvId || generateConversationId();
  const path = `conversations/${convId}`;
  try {
    await setDoc(doc(db, 'conversations', convId), {
      ownerId: uid,
      kind,
      title: sanitizeString(title || 'New CV draft', MAX_TITLE_LENGTH) || 'New CV draft',
      status: 'in_progress',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function appendConversationMessage(params: {
  conversationId: string;
  uid: string;
  role: 'user' | 'assistant';
  content: string;
  currentCount: number;
  currentTitle: string;
  attachmentName?: string;
  messageId?: string;
}): Promise<string> {
  const {
    conversationId,
    uid,
    role,
    content,
    currentCount,
    currentTitle,
    attachmentName,
    messageId,
  } = params;
  const sanitizedContent = sanitizeString(content, MAX_MESSAGE_LENGTH);
  const msgId = messageId || generateMessageId();
  if (!sanitizedContent) return msgId;

  const batch = writeBatch(db);

  const msgRef = doc(db, 'conversations', conversationId, 'messages', msgId);
  const msgPayload: Record<string, unknown> = {
    ownerId: uid,
    role,
    content: sanitizedContent,
    createdAt: serverTimestamp(),
  };

  if (attachmentName) {
    msgPayload.attachmentName = sanitizeString(attachmentName, MAX_ATTACHMENT_NAME_LENGTH);
  }

  batch.set(msgRef, msgPayload);

  const nextTitle =
    currentCount === 0
      ? sanitizeString(
          sanitizedContent.slice(0, 60) + (sanitizedContent.length > 60 ? '...' : ''),
          MAX_TITLE_LENGTH
        ) || currentTitle
      : currentTitle;

  const convRef = doc(db, 'conversations', conversationId);
  batch.update(convRef, {
    title: nextTitle,
    messageCount: currentCount + 1,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return msgId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `conversations/${conversationId}/messages/${msgId}`
    );
  }
}

export async function replaceConversationMessageInPlace(params: {
  conversationId: string;
  uid: string;
  deleteMessageIds: string[];
  newMessageId: string;
  content: string;
  currentCount: number;
  currentTitle: string;
  isFirstMessage: boolean;
  attachmentName?: string;
}): Promise<string> {
  const {
    conversationId,
    uid,
    deleteMessageIds,
    newMessageId,
    content,
    currentCount,
    currentTitle,
    isFirstMessage,
    attachmentName,
  } = params;
  const sanitizedContent = sanitizeString(content, MAX_MESSAGE_LENGTH);
  if (!sanitizedContent) return newMessageId;

  const batch = writeBatch(db);

  for (const oldId of deleteMessageIds) {
    batch.delete(doc(db, 'conversations', conversationId, 'messages', oldId));
  }

  const msgRef = doc(db, 'conversations', conversationId, 'messages', newMessageId);
  const msgPayload: Record<string, unknown> = {
    ownerId: uid,
    role: 'user',
    content: sanitizedContent,
    createdAt: serverTimestamp(),
  };

  if (attachmentName) {
    msgPayload.attachmentName = sanitizeString(attachmentName, MAX_ATTACHMENT_NAME_LENGTH);
  }

  batch.set(msgRef, msgPayload);

  const nextCount = Math.max(0, currentCount - deleteMessageIds.length) + 1;
  const nextTitle = isFirstMessage
    ? sanitizeString(
        sanitizedContent.slice(0, 60) + (sanitizedContent.length > 60 ? '...' : ''),
        MAX_TITLE_LENGTH
      ) || currentTitle
    : currentTitle;

  const convRef = doc(db, 'conversations', conversationId);
  batch.update(convRef, {
    title: nextTitle,
    messageCount: nextCount,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return newMessageId;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `conversations/${conversationId}/messages/${newMessageId}`
    );
  }
}

export async function deleteConversationWithMessages(
  conversationId: string,
  uid: string
): Promise<void> {
  try {
    const msgsQuery = query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid)
    );
    const msgsSnap = await getDocs(msgsQuery);
    const refs = msgsSnap.docs.map((d) => d.ref);
    const CHUNK_SIZE = 400;

    for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + CHUNK_SIZE)) {
        batch.delete(ref);
      }
      if (i + CHUNK_SIZE >= refs.length) {
        batch.delete(doc(db, 'conversations', conversationId));
      }
      await batch.commit();
    }

    if (refs.length === 0) {
      await deleteDoc(doc(db, 'conversations', conversationId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `conversations/${conversationId}`);
  }
}

export async function enforceUserDataRetention(
  uid: string,
  retentionDays: UserPreferences['dataRetentionDays']
): Promise<number> {
  if (retentionDays !== '90' && retentionDays !== '365') {
    return 0;
  }

  const days = retentionDays === '90' ? 90 : 365;
  const cutoffMs = Date.now() - days * 86_400_000;
  let removed = 0;

  try {
    const [convsSnap, resumesSnap, analysesSnap] = await Promise.all([
      getDocs(query(collection(db, 'conversations'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'resumes'), where('ownerId', '==', uid))),
      getDocs(query(collection(db, 'jobAnalyses'), where('ownerId', '==', uid))),
    ]);

    for (const convDoc of convsSnap.docs) {
      const updatedMs = Date.parse(tsToIso(convDoc.data().updatedAt ?? convDoc.data().createdAt));
      if (Number.isFinite(updatedMs) && updatedMs < cutoffMs) {
        await deleteConversationWithMessages(convDoc.id, uid);
        removed += 1;
      }
    }

    for (const resumeDoc of resumesSnap.docs) {
      const updatedMs = Date.parse(tsToIso(resumeDoc.data().updatedAt ?? resumeDoc.data().createdAt));
      if (Number.isFinite(updatedMs) && updatedMs < cutoffMs) {
        await deleteDoc(resumeDoc.ref);
        removed += 1;
      }
    }

    for (const analysisDoc of analysesSnap.docs) {
      const createdMs = Date.parse(tsToIso(analysisDoc.data().createdAt));
      if (Number.isFinite(createdMs) && createdMs < cutoffMs) {
        await deleteDoc(analysisDoc.ref);
        removed += 1;
      }
    }
  } catch (error) {
    console.warn('Unable to apply automated retention sweep:', error);
  }

  return removed;
}

export async function deleteAllUserWorkspaceData(uid: string): Promise<void> {
  // Delete conversations & their messages
  try {
    const convsSnap = await getDocs(
      query(collection(db, 'conversations'), where('ownerId', '==', uid))
    );
    for (const convDoc of convsSnap.docs) {
      await deleteConversationWithMessages(convDoc.id, uid);
    }

    const resumesSnap = await getDocs(
      query(collection(db, 'resumes'), where('ownerId', '==', uid))
    );
    for (const resumeDoc of resumesSnap.docs) {
      await deleteDoc(resumeDoc.ref);
    }

    const analysesSnap = await getDocs(
      query(collection(db, 'jobAnalyses'), where('ownerId', '==', uid))
    );
    for (const analysisDoc of analysesSnap.docs) {
      await deleteDoc(analysisDoc.ref);
    }

    await deleteDoc(doc(db, 'users', uid, 'private', 'info'));
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function upsertResumeRecord(params: {
  resumeId: string;
  uid: string;
  title: string;
  templateId: TemplateId;
  status: 'draft' | 'ready';
  data: ResumeData;
  design: ResumeDesignSettings;
}): Promise<void> {
  const { resumeId, uid, title, templateId, status, data, design } = params;
  const path = `resumes/${resumeId}`;
  const ref = doc(db, 'resumes', resumeId);
  const safeTitle = sanitizeString(title || 'Untitled CV', MAX_TITLE_LENGTH) || 'Untitled CV';
  const cleanData = stripUndefined(data);
  const cleanDesign = stripUndefined(design);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title: safeTitle,
        templateId,
        status,
        data: cleanData,
        design: cleanDesign,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: safeTitle,
        templateId,
        status,
        data: cleanData,
        design: cleanDesign,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      path
    );
  }
}

export async function completeConversationRecord(
  conversationId: string,
  title: string,
  messageCount: number
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      title: sanitizeString(title || 'Completed CV draft', MAX_TITLE_LENGTH) || 'Completed CV draft',
      messageCount,
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameResumeRecord(resumeId: string, title: string): Promise<void> {
  const safeTitle = sanitizeString(title, MAX_TITLE_LENGTH);
  if (!safeTitle) {
    throw new Error('Resume title cannot be empty.');
  }
  const path = `resumes/${resumeId}`;
  try {
    await updateDoc(doc(db, 'resumes', resumeId), {
      title: safeTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateResumeRecord(
  source: ResumeRecord,
  uid: string
): Promise<string> {
  const newId = generateSafeId('res_dup');
  const copySuffix = ' (Copy)';
  const baseTitle = sanitizeString(
    source.title || 'Untitled CV',
    MAX_TITLE_LENGTH - copySuffix.length
  );
  const nextTitle = `${baseTitle}${copySuffix}`.slice(0, MAX_TITLE_LENGTH);
  const path = `resumes/${newId}`;

  try {
    await setDoc(doc(db, 'resumes', newId), {
      ownerId: uid,
      title: nextTitle,
      templateId: source.templateId,
      status: 'draft',
      data: stripUndefined(structuredClone(source.data)),
      design: stripUndefined(structuredClone(source.design)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteJobAnalysesForResume(
  resumeId: string,
  uid: string
): Promise<void> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'jobAnalyses'),
        where('ownerId', '==', uid),
        where('resumeId', '==', resumeId)
      )
    );
    if (snap.empty) return;
    const refs = snap.docs.map((d) => d.ref);
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn('Unable to delete linked job analyses for resume:', error);
  }
}

export async function deleteResumeRecord(resumeId: string, uid?: string): Promise<void> {
  const path = `resumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, 'resumes', resumeId));
    if (uid) {
      await deleteJobAnalysesForResume(resumeId, uid);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function parseJobMatchSummary(rawSummary: string): JobMatchResult {
  try {
    const parsed = JSON.parse(rawSummary) as Partial<JobMatchResult>;
    if (parsed && typeof parsed.overview === 'string') {
      const level =
        parsed.alignmentLevel === 'Strong Fit' ||
        parsed.alignmentLevel === 'Moderate Fit' ||
        parsed.alignmentLevel === 'Developing Fit'
          ? parsed.alignmentLevel
          : 'Moderate Fit';
      return {
        alignmentLevel: level,
        overview: parsed.overview,
        matchedQualifications: Array.isArray(parsed.matchedQualifications)
          ? parsed.matchedQualifications.filter((x): x is string => typeof x === 'string')
          : [],
        missingRequirements: Array.isArray(parsed.missingRequirements)
          ? parsed.missingRequirements.filter((x): x is string => typeof x === 'string')
          : [],
        tailoringSuggestions: Array.isArray(parsed.tailoringSuggestions)
          ? parsed.tailoringSuggestions.filter((x): x is string => typeof x === 'string')
          : [],
        keyTerms: Array.isArray(parsed.keyTerms)
          ? parsed.keyTerms.filter((x): x is string => typeof x === 'string')
          : [],
      };
    }
  } catch {
    // Fallback for plain text summaries
  }

  return {
    alignmentLevel: 'Moderate Fit',
    overview: rawSummary,
    matchedQualifications: [],
    missingRequirements: [],
    tailoringSuggestions: [],
    keyTerms: [],
  };
}

export function subscribeJobAnalyses(
  uid: string,
  onData: (analyses: JobAnalysisRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'jobAnalyses';
  const q = query(collection(db, 'jobAnalyses'), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: JobAnalysisRecord[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const summary = String(d.summary ?? '');
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId ?? uid),
            resumeId: String(d.resumeId ?? ''),
            jobTitle: String(d.jobTitle ?? 'Target Role'),
            jobDescription: String(d.jobDescription ?? ''),
            summary,
            parsedResult: parseJobMatchSummary(summary),
            createdAt: tsToIso(d.createdAt),
          };
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createJobAnalysisRecord(params: {
  uid: string;
  resumeId: string;
  jobTitle: string;
  jobDescription: string;
  result: JobMatchResult;
}): Promise<string> {
  const analysisId = generateSafeId('ja');
  const path = `jobAnalyses/${analysisId}`;
  const safeTitle =
    sanitizeString(params.jobTitle || 'Target Role', MAX_TITLE_LENGTH) || 'Target Role';
  const safeDescription = sanitizeString(params.jobDescription, MAX_JOB_DESCRIPTION_LENGTH);
  let serialized = JSON.stringify(params.result);
  if (serialized.length > MAX_JOB_SUMMARY_LENGTH) {
    serialized = JSON.stringify({
      ...params.result,
      overview: params.result.overview.slice(0, 2000),
      matchedQualifications: params.result.matchedQualifications.slice(0, 8),
      missingRequirements: params.result.missingRequirements.slice(0, 8),
      tailoringSuggestions: params.result.tailoringSuggestions.slice(0, 8),
      keyTerms: params.result.keyTerms.slice(0, 12),
    }).slice(0, MAX_JOB_SUMMARY_LENGTH);
  }

  try {
    await setDoc(doc(db, 'jobAnalyses', analysisId), {
      ownerId: params.uid,
      resumeId: params.resumeId,
      jobTitle: safeTitle,
      jobDescription: safeDescription,
      summary: serialized,
      createdAt: serverTimestamp(),
    });
    return analysisId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteJobAnalysisRecord(analysisId: string): Promise<void> {
  const path = `jobAnalyses/${analysisId}`;
  try {
    await deleteDoc(doc(db, 'jobAnalyses', analysisId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

