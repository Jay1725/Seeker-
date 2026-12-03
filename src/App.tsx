import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AIConversation,
  AIMessage,
  AIModelId,
  AIProviderStatus,
  AppRoute,
  JobAnalysisRecord,
  ResumeData,
  ResumeDesignSettings,
  ResumeRecord,
  TemplateId,
  UserPreferences,
} from './types/seeker';
import { SEEKER_TEMPLATES } from './data/templates';
import { useAuth } from './context/AuthContext';
import {
  appRouteToPath,
  isProtectedRoutePath,
  parseCurrentLocation,
  pathToAppRoute,
  pushRoutePath,
  type AnyRoutePath,
} from './lib/router';
import { generateSafeId } from './lib/firebase';
import {
  appendConversationMessage,
  completeConversationRecord,
  createConversationRecord,
  createJobAnalysisRecord,
  deleteConversationWithMessages,
  deleteJobAnalysisRecord,
  deleteResumeRecord,
  duplicateResumeRecord,
  enforceUserDataRetention,
  generateConversationId,
  generateMessageId,
  renameResumeRecord,
  replaceConversationMessageInPlace,
  saveUserPreferences,
  subscribeConversationMessages,
  subscribeConversations,
  subscribeJobAnalyses,
  subscribeResumes,
  subscribeUserPreferences,
  upsertResumeRecord,
} from './lib/firestoreStore';
import {
  fetchAiProviderStatus,
  fileToBase64,
  requestJobMatchAnalysis,
  streamCareerAssistantRequest,
  streamResumeChatRequest,
  type AttachmentPayload,
} from './lib/aiClient';
import {
  createDefaultDesignSettings,
  createEmptyResumeData,
} from './lib/resumeDefaults';
import { LoginPage } from './components/auth/LoginPage';
import { SignupPage } from './components/auth/SignupPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './components/auth/ResetPasswordPage';
import { VerifyEmailPage } from './components/auth/VerifyEmailPage';
import { LandingPage } from './components/landing/LandingPage';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/views/DashboardView';
import { BuilderView } from './components/views/BuilderView';
import { InformationReviewView } from './components/views/InformationReviewView';
import {
  ResumeEditorView,
  type EditorSaveState,
  type EditorSnapshot,
} from './components/views/ResumeEditorView';
import { MyResumesView } from './components/views/MyResumesView';
import { TemplatesView } from './components/views/TemplatesView';
import { JobMatchingView } from './components/views/JobMatchingView';
import { AssistantView } from './components/views/AssistantView';
import { AccountViews } from './components/views/AccountViews';
import { NotFoundPage, PublicLegalPage } from './components/legal/PublicLegalPage';
import { StatusBanner } from './components/ui/StatusBanner';
import { Button } from './components/ui/Button';

const DEFAULT_PREFERENCES: UserPreferences = {
  fullName: '',
  email: '',
  emailVerified: false,
  autosaveEnabled: true,
  emailNotifications: true,
  allowAiImprovementHints: true,
  dataRetentionDays: 'until_deleted',
};

const VALID_AI_MODELS: AIModelId[] = [
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gpt-4o-mini',
  'gpt-4.1-mini',
];

function readStoredAiModel(): AIModelId {
  try {
    const saved = window.localStorage.getItem('seeker_ai_model');
    if (saved && VALID_AI_MODELS.includes(saved as AIModelId)) {
      return saved as AIModelId;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'gemini-3.1-flash-lite';
}

interface PendingResumeSave {
  resumeId: string;
  title: string;
  templateId: TemplateId;
  status: 'draft' | 'ready';
  data: ResumeData;
  design: ResumeDesignSettings;
}

export default function App() {
  const { user, authReady, isVerified, signOutUser, deleteCurrentAccount } = useAuth();

  const [initialLoc] = useState(() => parseCurrentLocation());
  const [urlPath, setUrlPath] = useState<AnyRoutePath>(initialLoc.path);
  const [actionOobCode, setActionOobCode] = useState<string | null>(initialLoc.oobCode);
  const [isNotFound, setIsNotFound] = useState<boolean>(initialLoc.isNotFound);

  const initialWorkspace = pathToAppRoute(initialLoc.path);
  const [activeRoute, setActiveRoute] = useState<AppRoute>(initialWorkspace.route);
  const [builderStep, setBuilderStep] = useState<'chat' | 'review'>(
    initialWorkspace.builderStep
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<TemplateId | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [conversationsMeta, setConversationsMeta] = useState<
    Array<
      Omit<AIConversation, 'messages'> & {
        kind: 'resume_builder' | 'career_assistant';
        messageCount: number;
      }
    >
  >([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [creatingNewChat, setCreatingNewChat] = useState(false);
  const [activeMessages, setActiveMessages] = useState<AIMessage[]>([]);
  const [activeResumeId, setActiveResumeId] = useState<string | null>(null);

  // Career Assistant state
  const [selectedAssistantConvId, setSelectedAssistantConvId] = useState<string | null>(null);
  const [creatingNewAssistantChat, setCreatingNewAssistantChat] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AIMessage[]>([]);
  const [isProcessingAssistant, setIsProcessingAssistant] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [pendingAssistantMsgs, setPendingAssistantMsgs] = useState<Record<string, AIMessage[]>>({});
  const [failedAssistantMsgIds, setFailedAssistantMsgIds] = useState<Record<string, string>>({});
  const [hiddenAssistantMsgIds, setHiddenAssistantMsgIds] = useState<Record<string, true>>({});
  const [streamingAssistantReply, setStreamingAssistantReply] = useState<{
    convId: string;
    content: string;
  } | null>(null);

  // Job Matching state
  const [jobAnalyses, setJobAnalyses] = useState<JobAnalysisRecord[]>([]);
  const [isAnalysingJob, setIsAnalysingJob] = useState(false);
  const [jobMatchError, setJobMatchError] = useState<string | null>(null);

  // Local editing state for Review, Editor & Live Capture
  const [draftTitle, setDraftTitle] = useState('Untitled CV');
  const [draftResumeData, setDraftResumeData] = useState<ResumeData>(createEmptyResumeData);
  const [draftDesign, setDraftDesign] = useState<ResumeDesignSettings>(() =>
    createDefaultDesignSettings()
  );
  const [reviewSaveState, setReviewSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [editorSaveState, setEditorSaveState] = useState<EditorSaveState>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Network & queued sync tracking
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const pendingSaveRef = useRef<PendingResumeSave | null>(null);

  // AI chat status
  const [isProcessingAi, setIsProcessingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [readyForReview, setReadyForReview] = useState(false);
  const [missingHighlights, setMissingHighlights] = useState<string[]>([]);
  const [pendingBuilderMsgs, setPendingBuilderMsgs] = useState<Record<string, AIMessage[]>>({});
  const [failedBuilderMsgIds, setFailedBuilderMsgIds] = useState<Record<string, string>>({});
  const [hiddenBuilderMsgIds, setHiddenBuilderMsgIds] = useState<Record<string, true>>({});
  const [streamingBuilderReply, setStreamingBuilderReply] = useState<{
    convId: string;
    content: string;
    phase: 'thinking' | 'streaming' | 'updating_cv';
  } | null>(null);
  const lastAttachmentRef = useRef<AttachmentPayload | null>(null);
  const builderAttachmentsByMsgRef = useRef<Record<string, AttachmentPayload>>({});
  const saveTimerRef = useRef<number | null>(null);
  const retentionAppliedKeyRef = useRef<string | null>(null);

  const [selectedAiModel, setSelectedAiModel] = useState<AIModelId>(readStoredAiModel);
  const [aiFallbackNotice, setAiFallbackNotice] = useState<string | null>(null);
  const [assistantFallbackNotice, setAssistantFallbackNotice] = useState<string | null>(null);
  const [providerStatus, setProviderStatus] = useState<AIProviderStatus>({
    geminiConfigured: true,
    openaiConfigured: false,
  });

  const handleSelectAiModel = useCallback((nextModel: AIModelId) => {
    setSelectedAiModel(nextModel);
    try {
      window.localStorage.setItem('seeker_ai_model', nextModel);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const persistResumePayload = useCallback(
    async (payload: PendingResumeSave) => {
      if (!user) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        pendingSaveRef.current = payload;
        setEditorSaveState('offline');
        setHasUnsavedChanges(true);
        return;
      }

      setEditorSaveState('saving');
      setReviewSaveState('saving');
      try {
        await upsertResumeRecord({
          resumeId: payload.resumeId,
          uid: user.uid,
          title: payload.title,
          templateId: payload.templateId,
          status: payload.status,
          data: payload.data,
          design: payload.design,
        });
        pendingSaveRef.current = null;
        setHasUnsavedChanges(false);
        setLastSavedAt(new Date().toISOString());
        setEditorSaveState('saved');
        setReviewSaveState('saved');
      } catch {
        pendingSaveRef.current = payload;
        setEditorSaveState(navigator.onLine ? 'error' : 'offline');
        setReviewSaveState('error');
      }
    },
    [user]
  );

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (pendingSaveRef.current) {
      await persistResumePayload(pendingSaveRef.current);
    }
  }, [persistResumePayload]);

  const navigatePath = useCallback(
    (nextPath: AnyRoutePath, options: { replace?: boolean } = {}) => {
      setIsNotFound(false);
      setUrlPath(nextPath);
      if (nextPath !== '/reset-password' && nextPath !== '/verify-email') {
        setActionOobCode(null);
      }
      if (isProtectedRoutePath(nextPath)) {
        const mapped = pathToAppRoute(nextPath);
        setActiveRoute(mapped.route);
        setBuilderStep(mapped.builderStep);
      }
      pushRoutePath(nextPath, options);
    },
    []
  );

  const navigateWorkspaceRoute = useCallback(
    (route: AppRoute, step: 'chat' | 'review' = 'chat') => {
      void flushPendingSave();
      setIsNotFound(false);
      const nextStep = route === 'builder' ? step : 'chat';
      setActiveRoute(route);
      setBuilderStep(nextStep);
      const nextPath = appRouteToPath(route, nextStep);
      setUrlPath(nextPath);
      pushRoutePath(nextPath);
    },
    [flushPendingSave]
  );

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseCurrentLocation();
      setIsNotFound(parsed.isNotFound);
      setUrlPath(parsed.path);
      setActionOobCode(parsed.oobCode);
      if (isProtectedRoutePath(parsed.path)) {
        const mapped = pathToAppRoute(parsed.path);
        setActiveRoute(mapped.route);
        setBuilderStep(mapped.builderStep);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Enforce route guards whenever auth status or current URL path changes
  useEffect(() => {
    if (!authReady || isNotFound) return;
    if (urlPath === '/privacy-policy' || urlPath === '/terms') return;

    // Signed out user attempting to visit a protected route -> redirect to /login
    if (!user) {
      if (isProtectedRoutePath(urlPath)) {
        navigatePath('/login', { replace: true });
      }
      return;
    }

    // Signed in but email not verified -> keep on /verify-email (unless resetting password)
    if (!isVerified) {
      if (urlPath !== '/verify-email' && urlPath !== '/reset-password') {
        navigatePath('/verify-email', { replace: true });
      }
      return;
    }

    // Verified authenticated user on auth/landing paths -> enter workspace at /dashboard
    // Exception: preserve /reset-password if opened via oobCode, or /verify-email if opened with oobCode
    if (
      urlPath === '/' ||
      urlPath === '/login' ||
      urlPath === '/signup' ||
      urlPath === '/forgot-password' ||
      (urlPath === '/verify-email' && !actionOobCode)
    ) {
      navigatePath('/dashboard', { replace: true });
    }
  }, [authReady, user, isVerified, urlPath, actionOobCode, isNotFound, navigatePath]);

  // Monitor browser online / offline events, auto-flush pending saves, and warn on unsaved unload
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (pendingSaveRef.current && preferences.autosaveEnabled) {
        void persistResumePayload(pendingSaveRef.current);
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (pendingSaveRef.current || hasUnsavedChanges) {
        setEditorSaveState('offline');
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges || saveTimerRef.current !== null || pendingSaveRef.current !== null) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [persistResumePayload, preferences.autosaveEnabled, hasUnsavedChanges]);

  // Enforce configured 90-day / 12-month data retention policy on workspace load or setting change
  useEffect(() => {
    if (!authReady || !user || !isVerified) return;
    if (preferences.dataRetentionDays === 'until_deleted') return;
    const key = `${user.uid}:${preferences.dataRetentionDays}`;
    if (retentionAppliedKeyRef.current === key) return;
    retentionAppliedKeyRef.current = key;
    void enforceUserDataRetention(user.uid, preferences.dataRetentionDays).catch(() => {
      // Retention cleanup will retry on next workspace session
    });
  }, [authReady, user, isVerified, preferences.dataRetentionDays]);

  // Subscribe to user preferences, resumes, conversations, and job analyses ONLY when authenticated & verified
  useEffect(() => {
    if (!authReady || !user || !isVerified) {
      setResumes([]);
      setConversationsMeta([]);
      setActiveMessages([]);
      setAssistantMessages([]);
      setJobAnalyses([]);
      setPreferences(DEFAULT_PREFERENCES);
      setSelectedConversationId(null);
      setSelectedAssistantConvId(null);
      setActiveResumeId(null);
      setDraftResumeData(createEmptyResumeData());
      setDraftDesign(createDefaultDesignSettings());
      return;
    }

    const unsubPrefs = subscribeUserPreferences(
      user,
      (prefs) => setPreferences(prefs),
      (err) => setFirestoreError(err)
    );

    const unsubResumes = subscribeResumes(
      user.uid,
      (items) => setResumes(items),
      (err) => setFirestoreError(err)
    );

    const unsubConversations = subscribeConversations(
      user.uid,
      (items) => setConversationsMeta(items),
      (err) => setFirestoreError(err)
    );

    const unsubAnalyses = subscribeJobAnalyses(
      user.uid,
      (items) => setJobAnalyses(items),
      (err) => setFirestoreError(err)
    );

    const refreshProviders = () => {
      void fetchAiProviderStatus()
        .then((status) => setProviderStatus(status))
        .catch(() => {});
    };
    refreshProviders();
    window.addEventListener('focus', refreshProviders);

    return () => {
      window.removeEventListener('focus', refreshProviders);
      unsubPrefs();
      unsubResumes();
      unsubConversations();
      unsubAnalyses();
    };
  }, [authReady, user, isVerified]);

  const builderConversationsMeta = conversationsMeta.filter(
    (c) => c.kind !== 'career_assistant'
  );
  const assistantConversationsMeta = conversationsMeta.filter(
    (c) => c.kind === 'career_assistant'
  );

  const isOptimisticBuilderSelected = Boolean(
    selectedConversationId &&
      (streamingBuilderReply?.convId === selectedConversationId ||
        (pendingBuilderMsgs[selectedConversationId]?.length ?? 0) > 0)
  );

  const activeConversationMeta = creatingNewChat
    ? null
    : selectedConversationId
      ? (builderConversationsMeta.find((c) => c.id === selectedConversationId) ??
        (isOptimisticBuilderSelected
          ? null
          : (builderConversationsMeta.find((c) => c.status === 'in_progress') ??
            builderConversationsMeta[0] ??
            null)))
      : (builderConversationsMeta.find((c) => c.status === 'in_progress') ??
        builderConversationsMeta[0] ??
        null);

  const isOptimisticAssistantSelected = Boolean(
    selectedAssistantConvId &&
      (streamingAssistantReply?.convId === selectedAssistantConvId ||
        (pendingAssistantMsgs[selectedAssistantConvId]?.length ?? 0) > 0)
  );

  const activeAssistantConvMeta = creatingNewAssistantChat
    ? null
    : selectedAssistantConvId
      ? (assistantConversationsMeta.find((c) => c.id === selectedAssistantConvId) ??
        (isOptimisticAssistantSelected ? null : (assistantConversationsMeta[0] ?? null)))
      : (assistantConversationsMeta[0] ?? null);

  // Sync messages for the active Resume Builder conversation
  useEffect(() => {
    if (!authReady || !user || !isVerified || !activeConversationMeta) {
      setActiveMessages([]);
      return;
    }

    const unsubMessages = subscribeConversationMessages(
      activeConversationMeta.id,
      user.uid,
      (msgs) => setActiveMessages(msgs),
      (err) => setFirestoreError(err)
    );

    return () => unsubMessages();
  }, [authReady, user, isVerified, activeConversationMeta?.id]);

  // Sync messages for the active Career Assistant conversation
  useEffect(() => {
    if (!authReady || !user || !isVerified || !activeAssistantConvMeta) {
      setAssistantMessages([]);
      return;
    }

    const unsubMessages = subscribeConversationMessages(
      activeAssistantConvMeta.id,
      user.uid,
      (msgs) => setAssistantMessages(msgs),
      (err) => setFirestoreError(err)
    );

    return () => unsubMessages();
  }, [authReady, user, isVerified, activeAssistantConvMeta?.id]);

  // Sync draft state when navigating to review/editor or switching active resume
  useEffect(() => {
    if ((activeRoute === 'editor' || (activeRoute === 'builder' && builderStep === 'review')) && activeResumeId) {
      const target = resumes.find((r) => r.id === activeResumeId);
      if (target && !hasUnsavedChanges) {
        setDraftTitle(target.title);
        setDraftResumeData(target.data);
        setDraftDesign({
          ...createDefaultDesignSettings(),
          ...(target.design ?? {}),
        });
        setSelectedTemplateId(target.templateId);
        setLastSavedAt(target.updatedAt);
      }
      return;
    }

    if (activeRoute === 'editor' && !activeResumeId && resumes.length > 0 && !hasUnsavedChanges) {
      const latest = resumes[0];
      setActiveResumeId(latest.id);
      setDraftTitle(latest.title);
      setDraftResumeData(latest.data);
      setDraftDesign({
        ...createDefaultDesignSettings(),
        ...(latest.design ?? {}),
      });
      setSelectedTemplateId(latest.templateId);
      setLastSavedAt(latest.updatedAt);
      return;
    }

    if (activeConversationMeta) {
      const linkedId = `res_${activeConversationMeta.id}`;
      const linked = resumes.find((r) => r.id === linkedId);
      if (linked && !hasUnsavedChanges) {
        setActiveResumeId(linked.id);
        setDraftTitle(linked.title);
        setDraftResumeData(linked.data);
        setDraftDesign({
          ...createDefaultDesignSettings(),
          ...(linked.design ?? {}),
        });
        if (!selectedTemplateId) {
          setSelectedTemplateId(linked.templateId);
        }
      } else if (!linked && !hasUnsavedChanges) {
        setActiveResumeId(linkedId);
        setDraftTitle(activeConversationMeta.title || 'Untitled CV');
        setDraftResumeData(createEmptyResumeData());
        setDraftDesign(createDefaultDesignSettings());
      }
    } else if (creatingNewChat && !hasUnsavedChanges) {
      setActiveResumeId(null);
      setDraftTitle('Untitled CV');
      setDraftResumeData(createEmptyResumeData());
      setDraftDesign(createDefaultDesignSettings());
    }
  }, [
    activeConversationMeta?.id,
    creatingNewChat,
    resumes.length,
    builderStep,
    activeRoute,
    activeResumeId,
  ]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F3F5F8] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-[#142B4A] border-t-transparent animate-spin" />
          <p className="text-sm text-[#6B7280]">Loading Seeker...</p>
        </div>
      </div>
    );
  }

  if (isNotFound) {
    return (
      <NotFoundPage
        isAuthenticated={Boolean(user && isVerified)}
        onGoHome={() => navigatePath(user && isVerified ? '/dashboard' : '/')}
      />
    );
  }

  if (urlPath === '/privacy-policy' || urlPath === '/terms') {
    return (
      <PublicLegalPage
        mode={urlPath === '/privacy-policy' ? 'privacy' : 'terms'}
        onBackHome={() => navigatePath(user && isVerified ? '/dashboard' : '/')}
        onNavigateOther={() =>
          navigatePath(urlPath === '/privacy-policy' ? '/terms' : '/privacy-policy')
        }
      />
    );
  }

  // Handle dedicated Reset Password & Email Action Links regardless of current auth state
  if (urlPath === '/reset-password') {
    return (
      <ResetPasswordPage
        oobCode={actionOobCode}
        onNavigateToLogin={() => navigatePath('/login')}
        onNavigateToForgotPassword={() => navigatePath('/forgot-password')}
        onBackToHome={() => navigatePath(user && isVerified ? '/dashboard' : '/')}
      />
    );
  }

  if (urlPath === '/verify-email' && (actionOobCode || (user && !isVerified) || !user)) {
    return (
      <VerifyEmailPage
        oobCode={actionOobCode}
        onContinueToWorkspace={() => navigatePath('/dashboard')}
        onNavigateToLogin={() => navigatePath('/login')}
        onBackToHome={() => navigatePath('/')}
      />
    );
  }

  if (!user) {
    if (urlPath === '/login') {
      return (
        <LoginPage
          onNavigateToSignup={() => navigatePath('/signup')}
          onNavigateToForgotPassword={() => navigatePath('/forgot-password')}
          onBackToHome={() => navigatePath('/')}
        />
      );
    }

    if (urlPath === '/signup') {
      return (
        <SignupPage
          onNavigateToLogin={() => navigatePath('/login')}
          onBackToHome={() => navigatePath('/')}
        />
      );
    }

    if (urlPath === '/forgot-password') {
      return (
        <ForgotPasswordPage
          onNavigateToLogin={() => navigatePath('/login')}
          onBackToHome={() => navigatePath('/')}
        />
      );
    }

    return (
      <LandingPage
        onSignIn={() => navigatePath('/login')}
        onGetStarted={() => navigatePath('/signup')}
        onSelectTemplate={(tplId) => {
          setSelectedTemplateId(tplId);
          navigatePath('/signup');
        }}
        onOpenPrivacyPolicy={() => navigatePath('/privacy-policy')}
        onOpenTerms={() => navigatePath('/terms')}
      />
    );
  }

  if (!isVerified) {
    return (
      <VerifyEmailPage
        oobCode={actionOobCode}
        onContinueToWorkspace={() => navigatePath('/dashboard')}
        onNavigateToLogin={() => navigatePath('/login')}
        onBackToHome={() => navigatePath('/')}
      />
    );
  }

  const activeBuilderConvId =
    activeConversationMeta?.id ?? streamingBuilderReply?.convId ?? selectedConversationId ?? 'pending';
  const visibleCommittedBuilderMessages = activeMessages.filter(
    (m) => !hiddenBuilderMsgIds[m.id]
  );
  const committedBuilderIds = new Set(visibleCommittedBuilderMessages.map((m) => m.id));
  const mergedBuilderMessages: AIMessage[] = [
    ...visibleCommittedBuilderMessages,
    ...(pendingBuilderMsgs[activeBuilderConvId] ?? []).filter(
      (m) => !committedBuilderIds.has(m.id)
    ),
  ].map((m) =>
    failedBuilderMsgIds[m.id] ? { ...m, deliveryError: failedBuilderMsgIds[m.id] } : m
  );

  const activeConversation: AIConversation = activeConversationMeta
    ? {
        id: activeConversationMeta.id,
        title: activeConversationMeta.title,
        status: activeConversationMeta.status,
        messages: mergedBuilderMessages,
        updatedAt: activeConversationMeta.updatedAt,
      }
    : {
        id: activeBuilderConvId,
        title: 'New CV draft',
        status: 'in_progress',
        messages: mergedBuilderMessages,
        updatedAt: new Date().toISOString(),
      };

  const runAiExtraction = async (params: {
    conversationId: string;
    convTitle: string;
    currentCountAfterUser: number;
    transcript: Array<{ role: 'user' | 'assistant'; content: string }>;
    currentData: ResumeData;
    attachment: AttachmentPayload | null;
    userMessageId: string;
    userPersistPromise?: Promise<void>;
  }) => {
    setIsProcessingAi(true);
    setAiError(null);
    setAiFallbackNotice(null);
    setFailedBuilderMsgIds((prev) => {
      if (!prev[params.userMessageId]) return prev;
      const next = { ...prev };
      delete next[params.userMessageId];
      return next;
    });
    setStreamingBuilderReply({
      convId: params.conversationId,
      content: '',
      phase: 'thinking',
    });

    // Attach early rejection handler so a fast AI failure never leaves an unhandled promise rejection
    const safeUserPersist = params.userPersistPromise
      ? params.userPersistPromise.then(
          () => null,
          (err: unknown) => err
        )
      : Promise.resolve(null);

    try {
      const aiResult = await streamResumeChatRequest(
        {
          modelId: selectedAiModel,
          messages: params.transcript,
          currentResumeData: params.currentData,
          attachment: params.attachment,
        },
        {
          onDelta: (delta) => {
            setStreamingBuilderReply((prev) =>
              prev && prev.convId === params.conversationId
                ? { ...prev, phase: 'streaming', content: prev.content + delta }
                : prev
            );
          },
          onPhase: (phase) => {
            setStreamingBuilderReply((prev) =>
              prev && prev.convId === params.conversationId ? { ...prev, phase } : prev
            );
          },
        }
      );

      if (aiResult.fallbackNotice) {
        setAiFallbackNotice(aiResult.fallbackNotice);
      }

      const resumeId = `res_${params.conversationId}`;
      const derivedResumeTitle =
        aiResult.updatedResumeData.personal.fullName
          ? `${aiResult.updatedResumeData.personal.fullName} CV`
          : params.convTitle || 'Untitled CV';

      const tpl = selectedTemplateId ?? 'classic-professional';
      const tplDefaultAccent =
        SEEKER_TEMPLATES.find((t) => t.id === tpl)?.defaultAccent ?? '#142B4A';
      const nextDesign = draftDesign ?? createDefaultDesignSettings(tplDefaultAccent);

      const assistantMsgId = generateMessageId();
      const optimisticAssistantMsg: AIMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: aiResult.assistantReply,
        timestamp: new Date().toISOString(),
      };

      // Swap smoothly from streaming bubble to persisted message & update structured capture right away
      setPendingBuilderMsgs((prev) => ({
        ...prev,
        [params.conversationId]: [...(prev[params.conversationId] ?? []), optimisticAssistantMsg],
      }));
      setStreamingBuilderReply(null);
      setActiveResumeId(resumeId);
      setDraftTitle(derivedResumeTitle);
      setDraftResumeData(aiResult.updatedResumeData);
      setDraftDesign(nextDesign);
      setReadyForReview(aiResult.readyForReview);
      setMissingHighlights(aiResult.missingHighlights);
      delete builderAttachmentsByMsgRef.current[params.userMessageId];
      lastAttachmentRef.current = null;

      const persistErr = await safeUserPersist;
      if (persistErr) {
        throw persistErr instanceof Error
          ? persistErr
          : new Error('Unable to save your message.');
      }

      await Promise.all([
        appendConversationMessage({
          conversationId: params.conversationId,
          uid: user.uid,
          role: 'assistant',
          content: aiResult.assistantReply,
          currentCount: params.currentCountAfterUser,
          currentTitle: params.convTitle,
          messageId: assistantMsgId,
        }),
        upsertResumeRecord({
          resumeId,
          uid: user.uid,
          title: derivedResumeTitle,
          templateId: tpl,
          status: 'draft',
          data: aiResult.updatedResumeData,
          design: nextDesign,
        }),
      ]);

      setLastSavedAt(new Date().toISOString());
      setHasUnsavedChanges(false);
    } catch (err) {
      await safeUserPersist;
      setStreamingBuilderReply(null);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to process your request right now. Please retry.';
      setAiError(message);
      setFailedBuilderMsgIds((prev) => ({
        ...prev,
        [params.userMessageId]: message,
      }));
    } finally {
      setIsProcessingAi(false);
    }
  };

  const handleSendMessage = async (
    content: string,
    file?: File | null,
    forceNew = false
  ) => {
    setAiError(null);
    let attachmentPayload: AttachmentPayload | null = null;

    if (file) {
      try {
        const base64Data = await fileToBase64(file);
        attachmentPayload = {
          name: file.name,
          mimeType: file.type,
          base64Data,
        };
        lastAttachmentRef.current = attachmentPayload;
      } catch (err) {
        setAiError(
          err instanceof Error ? err.message : 'Unable to read the attached file.'
        );
        return;
      }
    }

    const isActiveLockedCompleted =
      !forceNew && activeConversationMeta?.status === 'completed';
    const startFreshThread = forceNew || isActiveLockedCompleted;

    const existingConvId = startFreshThread ? undefined : activeConversationMeta?.id;
    const isBrandNewConv = !existingConvId;
    const targetConvId = existingConvId ?? generateConversationId();
    const currentCount = startFreshThread ? 0 : (activeConversationMeta?.messageCount ?? 0);
    const initialTitle =
      content.slice(0, 60) + (content.length > 60 ? '...' : '') || 'New CV draft';
    const currentTitle = startFreshThread
      ? initialTitle
      : (activeConversationMeta?.title ?? initialTitle);
    const baseMessages = startFreshThread ? [] : mergedBuilderMessages;
    const baseResumeData = forceNew ? createEmptyResumeData() : draftResumeData;

    const userMsgId = generateMessageId();
    if (attachmentPayload) {
      builderAttachmentsByMsgRef.current[userMsgId] = attachmentPayload;
    }

    const optimisticUserMsg: AIMessage = {
      id: userMsgId,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      attachmentName: file?.name,
    };

    if (isBrandNewConv) {
      setCreatingNewChat(false);
      setSelectedConversationId(targetConvId);
    }

    setPendingBuilderMsgs((prev) => ({
      ...prev,
      [targetConvId]: [...(prev[targetConvId] ?? []), optimisticUserMsg],
    }));

    const userPersistPromise = (async () => {
      if (isBrandNewConv) {
        await createConversationRecord(
          user.uid,
          'resume_builder',
          initialTitle,
          targetConvId
        );
      }
      await appendConversationMessage({
        conversationId: targetConvId,
        uid: user.uid,
        role: 'user',
        content,
        currentCount,
        currentTitle,
        attachmentName: file?.name,
        messageId: userMsgId,
      });
    })();

    const nextTranscript = [
      ...baseMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content },
    ];

    await runAiExtraction({
      conversationId: targetConvId,
      convTitle: currentTitle,
      currentCountAfterUser: currentCount + 1,
      transcript: nextTranscript,
      currentData: baseResumeData,
      attachment: attachmentPayload,
      userMessageId: userMsgId,
      userPersistPromise,
    });
  };

  const resendOrEditBuilderMessage = async (
    messageId: string,
    editedContent?: string
  ) => {
    if (isProcessingAi) return;
    const targetIndex = mergedBuilderMessages.findIndex((m) => m.id === messageId);
    if (targetIndex === -1) return;

    const targetMsg = mergedBuilderMessages[targetIndex];
    const finalContent = (editedContent ?? targetMsg.content).trim();
    if (!finalContent) return;

    if (activeConversationMeta?.status === 'completed') {
      await handleSendMessage(finalContent, undefined, true);
      return;
    }

    const hasAssistantReplyAfter = mergedBuilderMessages
      .slice(targetIndex + 1)
      .some((m) => m.role === 'assistant');

    // If this is an earlier already-answered prompt, send as a fresh turn without erasing extracted CV history
    if (hasAssistantReplyAfter && !failedBuilderMsgIds[messageId]) {
      await handleSendMessage(finalContent, undefined, false);
      return;
    }

    const convId =
      activeConversationMeta?.id ?? selectedConversationId ?? generateConversationId();
    const convExistsInDb = Boolean(activeConversationMeta);
    const currentCount = activeConversationMeta?.messageCount ?? 0;
    const initialTitle =
      finalContent.slice(0, 60) + (finalContent.length > 60 ? '...' : '') || 'New CV draft';
    const currentTitle = activeConversationMeta?.title ?? initialTitle;

    const committedToDelete = mergedBuilderMessages
      .slice(targetIndex)
      .filter((m) => committedBuilderIds.has(m.id))
      .map((m) => m.id);
    const removedIdsSet = new Set(mergedBuilderMessages.slice(targetIndex).map((m) => m.id));

    const newMsgId = generateMessageId();
    const preservedAttachment =
      builderAttachmentsByMsgRef.current[messageId] ??
      (targetMsg.attachmentName ? lastAttachmentRef.current : null);
    if (preservedAttachment) {
      builderAttachmentsByMsgRef.current[newMsgId] = preservedAttachment;
    }
    delete builderAttachmentsByMsgRef.current[messageId];

    const updatedUserMsg: AIMessage = {
      id: newMsgId,
      role: 'user',
      content: finalContent,
      timestamp: new Date().toISOString(),
      attachmentName: targetMsg.attachmentName,
    };

    setFailedBuilderMsgIds((prev) => {
      const next = { ...prev };
      for (const id of removedIdsSet) {
        delete next[id];
      }
      return next;
    });

    if (committedToDelete.length > 0) {
      setHiddenBuilderMsgIds((prev) => {
        const next = { ...prev };
        for (const id of committedToDelete) {
          next[id] = true;
        }
        return next;
      });
    }

    setPendingBuilderMsgs((prev) => ({
      ...prev,
      [convId]: [
        ...(prev[convId] ?? []).filter((m) => !removedIdsSet.has(m.id)),
        updatedUserMsg,
      ],
    }));

    const priorMessages = mergedBuilderMessages.slice(0, targetIndex);
    const nextTranscript = [
      ...priorMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: finalContent },
    ];

    const userPersistPromise = (async () => {
      if (!convExistsInDb) {
        await createConversationRecord(user.uid, 'resume_builder', initialTitle, convId);
        await appendConversationMessage({
          conversationId: convId,
          uid: user.uid,
          role: 'user',
          content: finalContent,
          currentCount: 0,
          currentTitle: initialTitle,
          attachmentName: targetMsg.attachmentName,
          messageId: newMsgId,
        });
      } else if (committedToDelete.length === 0) {
        await appendConversationMessage({
          conversationId: convId,
          uid: user.uid,
          role: 'user',
          content: finalContent,
          currentCount,
          currentTitle,
          attachmentName: targetMsg.attachmentName,
          messageId: newMsgId,
        });
      } else {
        await replaceConversationMessageInPlace({
          conversationId: convId,
          uid: user.uid,
          deleteMessageIds: committedToDelete,
          newMessageId: newMsgId,
          content: finalContent,
          currentCount,
          currentTitle,
          isFirstMessage: targetIndex === 0,
          attachmentName: targetMsg.attachmentName,
        });
      }
    })();

    const countAfterUser = !convExistsInDb
      ? 1
      : Math.max(0, currentCount - committedToDelete.length) + 1;

    await runAiExtraction({
      conversationId: convId,
      convTitle: targetIndex === 0 ? initialTitle : currentTitle,
      currentCountAfterUser: countAfterUser,
      transcript: nextTranscript,
      currentData: draftResumeData,
      attachment: preservedAttachment,
      userMessageId: newMsgId,
      userPersistPromise,
    });
  };

  const handleResendBuilderMessage = async (messageId: string) => {
    await resendOrEditBuilderMessage(messageId);
  };

  const handleEditAndResendBuilderMessage = async (
    messageId: string,
    nextContent: string
  ) => {
    await resendOrEditBuilderMessage(messageId, nextContent);
  };

  const handleRetryLastMessage = async () => {
    const lastUserMsg = [...mergedBuilderMessages]
      .reverse()
      .find((m) => m.role === 'user');
    if (!lastUserMsg) return;
    await resendOrEditBuilderMessage(lastUserMsg.id);
  };

  const handleStartNewConversation = async () => {
    await flushPendingSave();
    setCreatingNewChat(true);
    setSelectedConversationId(null);
    setActiveResumeId(null);
    setDraftResumeData(createEmptyResumeData());
    setDraftDesign(createDefaultDesignSettings());
    setDraftTitle('Untitled CV');
    setHasUnsavedChanges(false);
    setReadyForReview(false);
    setMissingHighlights([]);
    setAiError(null);
    navigateWorkspaceRoute('builder', 'chat');
  };

  const handleSelectConversation = (conversationId: string) => {
    void flushPendingSave();
    setCreatingNewChat(false);
    setSelectedConversationId(conversationId);
    setHasUnsavedChanges(false);
    setAiError(null);
    navigateWorkspaceRoute('builder', 'chat');
  };

  const handleStartBuilderWithPrompt = (initialPrompt: string) => {
    void flushPendingSave();
    setCreatingNewChat(true);
    setSelectedConversationId(null);
    setActiveResumeId(null);
    setDraftResumeData(createEmptyResumeData());
    setDraftDesign(createDefaultDesignSettings());
    setDraftTitle('Untitled CV');
    setHasUnsavedChanges(false);
    setReadyForReview(false);
    setMissingHighlights([]);
    setAiError(null);
    navigateWorkspaceRoute('builder', 'chat');
    if (initialPrompt) {
      void handleSendMessage(initialPrompt, undefined, true);
    }
  };

  const handleClearConversation = async () => {
    if (!activeConversationMeta) return;
    await deleteConversationWithMessages(activeConversationMeta.id, user.uid);
    setSelectedConversationId(null);
    setReadyForReview(false);
    setMissingHighlights([]);
    setAiError(null);
  };

  const resolveActiveResumeId = () => {
    if (activeResumeId) return activeResumeId;
    const generated = activeConversationMeta
      ? `res_${activeConversationMeta.id}`
      : generateSafeId('res');
    setActiveResumeId(generated);
    return generated;
  };

  const scheduleAutosave = (params: {
    title: string;
    data: ResumeData;
    design: ResumeDesignSettings;
    templateId: TemplateId;
    status?: 'draft' | 'ready';
  }) => {
    const targetId = resolveActiveResumeId();
    const existingStatus = resumes.find((r) => r.id === targetId)?.status ?? 'draft';
    const payload: PendingResumeSave = {
      resumeId: targetId,
      title: params.title || 'Untitled CV',
      templateId: params.templateId,
      status: params.status ?? existingStatus,
      data: params.data,
      design: params.design,
    };

    pendingSaveRef.current = payload;
    setHasUnsavedChanges(true);

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (!isOnline) {
      setEditorSaveState('offline');
      return;
    }

    if (!preferences.autosaveEnabled) {
      setEditorSaveState('pending');
      return;
    }

    setEditorSaveState('pending');
    setReviewSaveState('saving');
    saveTimerRef.current = window.setTimeout(() => {
      void persistResumePayload(payload);
    }, 650);
  };

  const handleManualEditorSave = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const targetId = resolveActiveResumeId();
    const existingStatus = resumes.find((r) => r.id === targetId)?.status ?? 'ready';
    const payload: PendingResumeSave = {
      resumeId: targetId,
      title: draftTitle || 'Untitled CV',
      templateId: selectedTemplateId ?? 'classic-professional',
      status: existingStatus,
      data: draftResumeData,
      design: draftDesign,
    };
    await persistResumePayload(payload);
  };

  const handleTemplateSelection = (tplId: TemplateId, immediate = false) => {
    const prevTpl = SEEKER_TEMPLATES.find(
      (t) => t.id === (selectedTemplateId ?? 'classic-professional')
    );
    const nextTpl = SEEKER_TEMPLATES.find((t) => t.id === tplId);

    const nextDesign = { ...draftDesign };
    if (
      nextTpl &&
      (!prevTpl ||
        draftDesign.accentColor.toLowerCase() === prevTpl.defaultAccent.toLowerCase())
    ) {
      nextDesign.accentColor = nextTpl.defaultAccent;
    }

    setSelectedTemplateId(tplId);
    setDraftDesign(nextDesign);

    if (immediate) {
      const targetId = resolveActiveResumeId();
      const existingStatus = resumes.find((r) => r.id === targetId)?.status ?? 'ready';
      void persistResumePayload({
        resumeId: targetId,
        title: draftTitle || 'Untitled CV',
        templateId: tplId,
        status: existingStatus,
        data: draftResumeData,
        design: nextDesign,
      });
    } else {
      scheduleAutosave({
        title: draftTitle,
        data: draftResumeData,
        design: nextDesign,
        templateId: tplId,
      });
    }
  };

  const handleConfirmReview = async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const targetId = resolveActiveResumeId();
    setReviewSaveState('saving');
    try {
      await upsertResumeRecord({
        resumeId: targetId,
        uid: user.uid,
        title: draftTitle || 'Untitled CV',
        templateId: selectedTemplateId ?? 'classic-professional',
        status: 'ready',
        data: draftResumeData,
        design: draftDesign,
      });

      if (activeConversationMeta && activeConversationMeta.status === 'in_progress') {
        await completeConversationRecord(
          activeConversationMeta.id,
          draftTitle || activeConversationMeta.title,
          activeConversationMeta.messageCount
        );
      }

      pendingSaveRef.current = null;
      setHasUnsavedChanges(false);
      setLastSavedAt(new Date().toISOString());
      setReviewSaveState('saved');
      setEditorSaveState('saved');
      navigateWorkspaceRoute('templates');
    } catch {
      setReviewSaveState('error');
    }
  };

  const handleOpenResume = (resumeId: string) => {
    void flushPendingSave();
    const found = resumes.find((r) => r.id === resumeId);
    if (!found) return;
    setActiveResumeId(found.id);
    setDraftTitle(found.title);
    setDraftResumeData(found.data);
    setDraftDesign({
      ...createDefaultDesignSettings(),
      ...(found.design ?? {}),
    });
    setSelectedTemplateId(found.templateId);
    setLastSavedAt(found.updatedAt);
    setHasUnsavedChanges(false);
    setReviewSaveState('idle');
    setEditorSaveState('saved');
    navigateWorkspaceRoute('editor');
  };

  const handleUpdatePreferences = async (next: UserPreferences) => {
    await saveUserPreferences(user.uid, next);
    if (next.dataRetentionDays !== 'until_deleted') {
      retentionAppliedKeyRef.current = `${user.uid}:${next.dataRetentionDays}`;
      void enforceUserDataRetention(user.uid, next.dataRetentionDays).catch(() => undefined);
    } else {
      retentionAppliedKeyRef.current = null;
    }
  };

  const handleRenameResume = async (resumeId: string, newTitle: string) => {
    await renameResumeRecord(resumeId, newTitle);
    if (activeResumeId === resumeId) {
      setDraftTitle(newTitle.trim());
    }
  };

  const handleDuplicateResume = async (resume: ResumeRecord) => {
    await duplicateResumeRecord(resume, user.uid);
  };

  const handleDeleteResume = async (resumeId: string) => {
    await deleteResumeRecord(resumeId, user.uid);
    if (activeResumeId === resumeId) {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      pendingSaveRef.current = null;
      setActiveResumeId(null);
      setHasUnsavedChanges(false);
      setDraftTitle('Untitled CV');
      setDraftResumeData(createEmptyResumeData());
      setDraftDesign(createDefaultDesignSettings());
    }
  };

  const activeAssistantConvId =
    activeAssistantConvMeta?.id ??
    streamingAssistantReply?.convId ??
    selectedAssistantConvId ??
    'pending';
  const visibleCommittedAssistantMessages = assistantMessages.filter(
    (m) => !hiddenAssistantMsgIds[m.id]
  );
  const committedAssistantIds = new Set(visibleCommittedAssistantMessages.map((m) => m.id));
  const mergedAssistantMessages: AIMessage[] = [
    ...visibleCommittedAssistantMessages,
    ...(pendingAssistantMsgs[activeAssistantConvId] ?? []).filter(
      (m) => !committedAssistantIds.has(m.id)
    ),
  ].map((m) =>
    failedAssistantMsgIds[m.id]
      ? { ...m, deliveryError: failedAssistantMsgIds[m.id] }
      : m
  );

  const activeAssistantConversation: AIConversation = activeAssistantConvMeta
    ? {
        id: activeAssistantConvMeta.id,
        kind: 'career_assistant',
        title: activeAssistantConvMeta.title,
        status: activeAssistantConvMeta.status,
        messages: mergedAssistantMessages,
        updatedAt: activeAssistantConvMeta.updatedAt,
      }
    : {
        id: activeAssistantConvId,
        kind: 'career_assistant',
        title: 'New Career Session',
        status: 'in_progress',
        messages: mergedAssistantMessages,
        updatedAt: new Date().toISOString(),
      };

  const runAssistantRequest = async (params: {
    convId: string;
    currentCountAfterUser: number;
    currentTitle: string;
    transcript: Array<{ role: 'user' | 'assistant'; content: string }>;
    attachedResume: ResumeRecord | null;
    userMessageId: string;
    userPersistPromise?: Promise<void>;
  }) => {
    setIsProcessingAssistant(true);
    setAssistantError(null);
    setAssistantFallbackNotice(null);
    setFailedAssistantMsgIds((prev) => {
      if (!prev[params.userMessageId]) return prev;
      const next = { ...prev };
      delete next[params.userMessageId];
      return next;
    });
    setStreamingAssistantReply({ convId: params.convId, content: '' });

    const safeUserPersist = params.userPersistPromise
      ? params.userPersistPromise.then(
          () => null,
          (err: unknown) => err
        )
      : Promise.resolve(null);

    try {
      const reply = await streamCareerAssistantRequest(
        {
          modelId: selectedAiModel,
          messages: params.transcript,
          resumeTitle: params.attachedResume?.title,
          resumeData: params.attachedResume?.data ?? null,
        },
        {
          onDelta: (delta) => {
            setStreamingAssistantReply((prev) =>
              prev && prev.convId === params.convId
                ? { ...prev, content: prev.content + delta }
                : prev
            );
          },
          onFallbackNotice: (notice) => setAssistantFallbackNotice(notice),
        }
      );

      const assistantMsgId = generateMessageId();
      const optimisticAssistantMsg: AIMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
      };

      setPendingAssistantMsgs((prev) => ({
        ...prev,
        [params.convId]: [...(prev[params.convId] ?? []), optimisticAssistantMsg],
      }));
      setStreamingAssistantReply(null);

      const persistErr = await safeUserPersist;
      if (persistErr) {
        throw persistErr instanceof Error
          ? persistErr
          : new Error('Unable to save your message.');
      }

      await appendConversationMessage({
        conversationId: params.convId,
        uid: user.uid,
        role: 'assistant',
        content: reply,
        currentCount: params.currentCountAfterUser,
        currentTitle: params.currentTitle,
        messageId: assistantMsgId,
      });
    } catch (err) {
      await safeUserPersist;
      setStreamingAssistantReply(null);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach Career Assistant right now. Please retry.';
      setAssistantError(message);
      setFailedAssistantMsgIds((prev) => ({
        ...prev,
        [params.userMessageId]: message,
      }));
    } finally {
      setIsProcessingAssistant(false);
    }
  };

  const handleSendAssistantMessage = async (
    content: string,
    attachedResume: ResumeRecord | null
  ) => {
    setAssistantError(null);
    const isLocked = activeAssistantConvMeta?.status === 'completed';
    const existingConvId = isLocked ? undefined : activeAssistantConvMeta?.id;
    const isBrandNewConv = !existingConvId;
    const convId = existingConvId ?? generateConversationId();
    const currentCount = isLocked ? 0 : (activeAssistantConvMeta?.messageCount ?? 0);
    const initialTitle =
      content.slice(0, 60) + (content.length > 60 ? '...' : '') || 'Career session';
    const currentTitle = isLocked
      ? initialTitle
      : (activeAssistantConvMeta?.title ?? initialTitle);
    const baseMessages = isLocked ? [] : mergedAssistantMessages;

    const userMsgId = generateMessageId();
    const optimisticUserMsg: AIMessage = {
      id: userMsgId,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    if (isBrandNewConv) {
      setCreatingNewAssistantChat(false);
      setSelectedAssistantConvId(convId);
    }

    setPendingAssistantMsgs((prev) => ({
      ...prev,
      [convId]: [...(prev[convId] ?? []), optimisticUserMsg],
    }));

    const userPersistPromise = (async () => {
      if (isBrandNewConv) {
        await createConversationRecord(user.uid, 'career_assistant', initialTitle, convId);
      }
      await appendConversationMessage({
        conversationId: convId,
        uid: user.uid,
        role: 'user',
        content,
        currentCount,
        currentTitle,
        messageId: userMsgId,
      });
    })();

    const transcript = [
      ...baseMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content },
    ];

    await runAssistantRequest({
      convId,
      currentCountAfterUser: currentCount + 1,
      currentTitle,
      transcript,
      attachedResume,
      userMessageId: userMsgId,
      userPersistPromise,
    });
  };

  const resendOrEditAssistantMessage = async (
    messageId: string,
    attachedResume: ResumeRecord | null,
    editedContent?: string
  ) => {
    if (isProcessingAssistant) return;
    const targetIndex = mergedAssistantMessages.findIndex((m) => m.id === messageId);
    if (targetIndex === -1) return;

    const targetMsg = mergedAssistantMessages[targetIndex];
    const finalContent = (editedContent ?? targetMsg.content).trim();
    if (!finalContent) return;

    if (activeAssistantConvMeta?.status === 'completed') {
      await handleSendAssistantMessage(finalContent, attachedResume);
      return;
    }

    const hasAssistantReplyAfter = mergedAssistantMessages
      .slice(targetIndex + 1)
      .some((m) => m.role === 'assistant');

    if (hasAssistantReplyAfter && !failedAssistantMsgIds[messageId]) {
      await handleSendAssistantMessage(finalContent, attachedResume);
      return;
    }

    const convId =
      activeAssistantConvMeta?.id ?? selectedAssistantConvId ?? generateConversationId();
    const convExistsInDb = Boolean(activeAssistantConvMeta);
    const currentCount = activeAssistantConvMeta?.messageCount ?? 0;
    const initialTitle =
      finalContent.slice(0, 60) + (finalContent.length > 60 ? '...' : '') || 'Career session';
    const currentTitle = activeAssistantConvMeta?.title ?? initialTitle;

    const committedToDelete = mergedAssistantMessages
      .slice(targetIndex)
      .filter((m) => committedAssistantIds.has(m.id))
      .map((m) => m.id);
    const removedIdsSet = new Set(
      mergedAssistantMessages.slice(targetIndex).map((m) => m.id)
    );

    const newMsgId = generateMessageId();
    const updatedUserMsg: AIMessage = {
      id: newMsgId,
      role: 'user',
      content: finalContent,
      timestamp: new Date().toISOString(),
    };

    setFailedAssistantMsgIds((prev) => {
      const next = { ...prev };
      for (const id of removedIdsSet) {
        delete next[id];
      }
      return next;
    });

    if (committedToDelete.length > 0) {
      setHiddenAssistantMsgIds((prev) => {
        const next = { ...prev };
        for (const id of committedToDelete) {
          next[id] = true;
        }
        return next;
      });
    }

    setPendingAssistantMsgs((prev) => ({
      ...prev,
      [convId]: [
        ...(prev[convId] ?? []).filter((m) => !removedIdsSet.has(m.id)),
        updatedUserMsg,
      ],
    }));

    const priorMessages = mergedAssistantMessages.slice(0, targetIndex);
    const transcript = [
      ...priorMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: finalContent },
    ];

    const userPersistPromise = (async () => {
      if (!convExistsInDb) {
        await createConversationRecord(user.uid, 'career_assistant', initialTitle, convId);
        await appendConversationMessage({
          conversationId: convId,
          uid: user.uid,
          role: 'user',
          content: finalContent,
          currentCount: 0,
          currentTitle: initialTitle,
          messageId: newMsgId,
        });
      } else if (committedToDelete.length === 0) {
        await appendConversationMessage({
          conversationId: convId,
          uid: user.uid,
          role: 'user',
          content: finalContent,
          currentCount,
          currentTitle,
          messageId: newMsgId,
        });
      } else {
        await replaceConversationMessageInPlace({
          conversationId: convId,
          uid: user.uid,
          deleteMessageIds: committedToDelete,
          newMessageId: newMsgId,
          content: finalContent,
          currentCount,
          currentTitle,
          isFirstMessage: targetIndex === 0,
        });
      }
    })();

    const countAfterUser = !convExistsInDb
      ? 1
      : Math.max(0, currentCount - committedToDelete.length) + 1;

    await runAssistantRequest({
      convId,
      currentCountAfterUser: countAfterUser,
      currentTitle: targetIndex === 0 ? initialTitle : currentTitle,
      transcript,
      attachedResume,
      userMessageId: newMsgId,
      userPersistPromise,
    });
  };

  const handleResendAssistantMessage = async (
    messageId: string,
    attachedResume: ResumeRecord | null
  ) => {
    await resendOrEditAssistantMessage(messageId, attachedResume);
  };

  const handleEditAndResendAssistantMessage = async (
    messageId: string,
    nextContent: string,
    attachedResume: ResumeRecord | null
  ) => {
    await resendOrEditAssistantMessage(messageId, attachedResume, nextContent);
  };

  const handleRetryAssistantMessage = async (attachedResume: ResumeRecord | null) => {
    const lastUserMsg = [...mergedAssistantMessages]
      .reverse()
      .find((m) => m.role === 'user');
    if (!lastUserMsg) return;
    await resendOrEditAssistantMessage(lastUserMsg.id, attachedResume);
  };

  const handleDeleteAssistantConversation = async (conversationId: string) => {
    await deleteConversationWithMessages(conversationId, user.uid);
    if (selectedAssistantConvId === conversationId) {
      setSelectedAssistantConvId(null);
    }
    setAssistantError(null);
  };

  const handleRunJobAnalysis = async (params: {
    resume: ResumeRecord;
    jobTitle: string;
    jobDescription: string;
  }): Promise<string | null> => {
    setJobMatchError(null);
    setIsAnalysingJob(true);
    try {
      const apiRes = await requestJobMatchAnalysis({
        modelId: selectedAiModel,
        jobTitle: params.jobTitle,
        jobDescription: params.jobDescription,
        resumeTitle: params.resume.title,
        resumeData: params.resume.data,
      });

      const createdId = await createJobAnalysisRecord({
        uid: user.uid,
        resumeId: params.resume.id,
        jobTitle: apiRes.jobTitle,
        jobDescription: params.jobDescription,
        result: apiRes.result,
      });
      return createdId;
    } catch (err) {
      setJobMatchError(
        err instanceof Error ? err.message : 'Unable to complete the job match analysis.'
      );
      return null;
    } finally {
      setIsAnalysingJob(false);
    }
  };

  const handleDeleteJobAnalysis = async (analysisId: string) => {
    setJobMatchError(null);
    await deleteJobAnalysisRecord(analysisId);
  };

  const conversationsForDashboard: AIConversation[] = builderConversationsMeta.map((meta) => ({
    id: meta.id,
    kind: meta.kind,
    title: meta.title,
    status: meta.status,
    messages:
      meta.id === activeConversationMeta?.id
        ? activeMessages
        : Array.from({ length: meta.messageCount }, (_, idx) => ({
            id: `placeholder_${idx}`,
            role: 'user' as const,
            content: '',
            timestamp: meta.updatedAt,
          })),
    updatedAt: meta.updatedAt,
  }));

  const currentTemplateId = selectedTemplateId ?? 'classic-professional';

  const renderRoute = () => {
    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardView
            userName={preferences.fullName || user.displayName || ''}
            resumes={resumes}
            conversations={conversationsForDashboard}
            selectedModel={selectedAiModel}
            onChangeModel={handleSelectAiModel}
            providerStatus={providerStatus}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
            onOpenResume={handleOpenResume}
            onStartBuilderWithPrompt={handleStartBuilderWithPrompt}
          />
        );
      case 'builder':
        if (builderStep === 'review') {
          return (
            <InformationReviewView
              resumeTitle={draftTitle}
              resumeData={draftResumeData}
              saveState={reviewSaveState}
              selectedModel={selectedAiModel}
              onChangeTitle={(nextTitle) => {
                setDraftTitle(nextTitle);
                scheduleAutosave({
                  title: nextTitle,
                  data: draftResumeData,
                  design: draftDesign,
                  templateId: currentTemplateId,
                });
              }}
              onChangeData={(nextData) => {
                setDraftResumeData(nextData);
                scheduleAutosave({
                  title: draftTitle,
                  data: nextData,
                  design: draftDesign,
                  templateId: currentTemplateId,
                });
              }}
              onBackToChat={() => navigateWorkspaceRoute('builder', 'chat')}
              onConfirmAndSelectTemplate={handleConfirmReview}
            />
          );
        }
        return (
          <BuilderView
            conversationsList={builderConversationsMeta}
            activeConversation={activeConversation}
            draftResumeData={draftResumeData}
            selectedTemplateId={selectedTemplateId}
            isProcessingAi={isProcessingAi}
            streamingReply={
              streamingBuilderReply &&
              streamingBuilderReply.convId === activeConversation.id
                ? {
                    content: streamingBuilderReply.content,
                    phase: streamingBuilderReply.phase,
                  }
                : null
            }
            aiError={aiError}
            fallbackNotice={aiFallbackNotice}
            onDismissFallbackNotice={() => setAiFallbackNotice(null)}
            readyForReview={readyForReview}
            missingHighlights={missingHighlights}
            selectedModel={selectedAiModel}
            onChangeModel={handleSelectAiModel}
            providerStatus={providerStatus}
            onSelectConversation={handleSelectConversation}
            onStartNewConversation={handleStartNewConversation}
            onSendMessage={handleSendMessage}
            onRetryLastMessage={handleRetryLastMessage}
            onResendMessage={handleResendBuilderMessage}
            onEditAndResendMessage={handleEditAndResendBuilderMessage}
            onClearConversation={handleClearConversation}
            onOpenReview={() => navigateWorkspaceRoute('builder', 'review')}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'editor':
        return (
          <ResumeEditorView
            resumeId={activeResumeId}
            resumeTitle={draftTitle}
            resumeData={draftResumeData}
            templateId={currentTemplateId}
            design={draftDesign}
            saveState={editorSaveState}
            lastSavedAt={lastSavedAt}
            autosaveEnabled={preferences.autosaveEnabled}
            allowAiImprovementHints={preferences.allowAiImprovementHints}
            hasUnsavedChanges={hasUnsavedChanges}
            selectedModel={selectedAiModel}
            onChangeTitle={(nextTitle) => {
              setDraftTitle(nextTitle);
              scheduleAutosave({
                title: nextTitle,
                data: draftResumeData,
                design: draftDesign,
                templateId: currentTemplateId,
              });
            }}
            onChangeData={(nextData) => {
              setDraftResumeData(nextData);
              scheduleAutosave({
                title: draftTitle,
                data: nextData,
                design: draftDesign,
                templateId: currentTemplateId,
              });
            }}
            onChangeDesign={(nextDesign) => {
              setDraftDesign(nextDesign);
              scheduleAutosave({
                title: draftTitle,
                data: draftResumeData,
                design: nextDesign,
                templateId: currentTemplateId,
              });
            }}
            onChangeTemplate={(tplId) => handleTemplateSelection(tplId, false)}
            onRestoreSnapshot={(snapshot: EditorSnapshot) => {
              setDraftTitle(snapshot.title);
              setDraftResumeData(snapshot.data);
              setDraftDesign(snapshot.design);
              setSelectedTemplateId(snapshot.templateId);
              scheduleAutosave({
                title: snapshot.title,
                data: snapshot.data,
                design: snapshot.design,
                templateId: snapshot.templateId,
              });
            }}
            onManualSave={handleManualEditorSave}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'resumes':
        return (
          <MyResumesView
            resumes={resumes}
            onOpenResume={handleOpenResume}
            onRenameResume={handleRenameResume}
            onDuplicateResume={handleDuplicateResume}
            onDeleteResume={handleDeleteResume}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'templates':
        return (
          <TemplatesView
            selectedTemplateId={selectedTemplateId}
            activeResumeData={draftResumeData}
            activeDesign={draftDesign}
            onSelectTemplate={(tplId) => handleTemplateSelection(tplId, true)}
            onUpdatePhoto={(photoUrl) => {
              const nextData: ResumeData = {
                ...draftResumeData,
                personal: {
                  ...draftResumeData.personal,
                  photoUrl,
                },
              };
              setDraftResumeData(nextData);
              if (activeResumeId) {
                void persistResumePayload({
                  resumeId: activeResumeId,
                  title: draftTitle || 'Untitled CV',
                  templateId: currentTemplateId,
                  status: resumes.find((r) => r.id === activeResumeId)?.status ?? 'draft',
                  data: nextData,
                  design: draftDesign,
                });
              }
            }}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'job-matching':
        return (
          <JobMatchingView
            resumes={resumes}
            analyses={jobAnalyses}
            isAnalysing={isAnalysingJob}
            analysisError={jobMatchError}
            selectedModel={selectedAiModel}
            onChangeModel={handleSelectAiModel}
            providerStatus={providerStatus}
            onRunAnalysis={handleRunJobAnalysis}
            onDeleteAnalysis={handleDeleteJobAnalysis}
            onOpenResume={handleOpenResume}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'assistant':
        return (
          <AssistantView
            resumes={resumes}
            conversationsList={assistantConversationsMeta}
            activeConversation={activeAssistantConversation}
            isProcessing={isProcessingAssistant}
            streamingReply={
              streamingAssistantReply &&
              streamingAssistantReply.convId === activeAssistantConversation.id
                ? streamingAssistantReply.content
                : null
            }
            aiError={assistantError}
            fallbackNotice={assistantFallbackNotice}
            onDismissFallbackNotice={() => setAssistantFallbackNotice(null)}
            selectedModel={selectedAiModel}
            onChangeModel={handleSelectAiModel}
            providerStatus={providerStatus}
            onSelectConversation={(convId) => {
              setCreatingNewAssistantChat(false);
              setSelectedAssistantConvId(convId);
              setAssistantError(null);
            }}
            onStartNewConversation={() => {
              setCreatingNewAssistantChat(true);
              setSelectedAssistantConvId(null);
              setAssistantError(null);
            }}
            onSendMessage={handleSendAssistantMessage}
            onRetryLastMessage={handleRetryAssistantMessage}
            onResendMessage={handleResendAssistantMessage}
            onEditAndResendMessage={handleEditAndResendAssistantMessage}
            onDeleteConversation={handleDeleteAssistantConversation}
            onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
          />
        );
      case 'profile':
      case 'settings':
      case 'privacy':
      case 'help':
        return (
          <AccountViews
            section={activeRoute}
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onDeleteAccount={deleteCurrentAccount}
          />
        );
    }
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={(route) => navigateWorkspaceRoute(route, 'chat')}
      onSignOut={async () => {
        await flushPendingSave();
        navigatePath('/');
        await signOutUser();
      }}
      userName={preferences.fullName || user.displayName || ''}
      userEmail={preferences.email || user.email || ''}
    >
      {firestoreError && (
        <div className="mb-4">
          <StatusBanner
            tone="error"
            title="Database sync issue"
            description="Unable to sync workspace changes with cloud storage. Check your connection or reload to retry."
            onDismiss={() => setFirestoreError(null)}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.location.reload()}
              >
                Reload
              </Button>
            }
          />
        </div>
      )}
      {renderRoute()}
    </AppShell>
  );
}
