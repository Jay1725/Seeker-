import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeAudioRequest } from '../lib/aiClient';

export type VoiceInputState =
  | 'idle'
  | 'permission'
  | 'listening'
  | 'transcribing'
  | 'ready'
  | 'cancelled'
  | 'permission-denied'
  | 'unsupported'
  | 'error';

export type VoiceEngineMode = 'browser-speech' | 'server-audio' | 'unsupported';

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

interface DocumentPolicyCompat extends Document {
  permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
  featurePolicy?: { allowsFeature?: (feature: string) => boolean };
}

function isMicrophoneBlockedByFramePolicy(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as DocumentPolicyCompat;
  try {
    if (doc.permissionsPolicy && typeof doc.permissionsPolicy.allowsFeature === 'function') {
      return doc.permissionsPolicy.allowsFeature('microphone') === false;
    }
    if (doc.featurePolicy && typeof doc.featurePolicy.allowsFeature === 'function') {
      return doc.featurePolicy.allowsFeature('microphone') === false;
    }
  } catch {
    return false;
  }
  return false;
}

function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function canRecordAudioFallback(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(
    window.isSecureContext &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
  );
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode audio recording.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Unable to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

async function diagnosePermissionDenial(): Promise<{
  frameBlocked: boolean;
  message: string;
}> {
  const frameBlocked = isMicrophoneBlockedByFramePolicy();
  const inIframe = isRunningInIframe();

  if (frameBlocked) {
    return {
      frameBlocked: true,
      message:
        'Microphone access is blocked inside this embedded preview frame. Reload the preview or open Seeker in a full browser tab to grant microphone permission.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (status.state === 'denied') {
        return {
          frameBlocked: false,
          message: inIframe
            ? 'Microphone permission is blocked in your browser for this site. Click the tune/lock icon in the address bar to allow Microphone, or open Seeker in a full browser tab.'
            : 'Microphone permission is blocked in your browser settings. Click the tune/lock icon in the address bar, set Microphone to Allow, and retry.',
        };
      }
    } catch {
      // Some browsers do not support querying microphone permission state
    }
  }

  return {
    frameBlocked: false,
    message: inIframe
      ? 'Microphone permission was denied or blocked in the preview frame. Allow microphone access in your browser site settings, or open Seeker in a new tab and retry.'
      : 'Microphone permission was denied. Allow microphone access when prompted or in your browser site settings and retry.',
  };
}

const MAX_AUDIO_RECORDING_SECONDS = 180;
const MAX_AUDIO_RECORDING_BYTES = 4_200_000;

export function useVoiceInput(onTranscriptReady: (transcript: string) => void) {
  const speechCtor = getSpeechRecognitionCtor();
  const hasServerAudio = canRecordAudioFallback();

  const engineMode: VoiceEngineMode = speechCtor
    ? 'browser-speech'
    : hasServerAudio
      ? 'server-audio'
      : 'unsupported';

  const [state, setState] = useState<VoiceInputState>('idle');
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [frameBlocked, setFrameBlocked] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0); // 0..1

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalBufferRef = useRef('');
  const interimBufferRef = useRef('');
  const cancelledRef = useRef(false);
  const userStoppedRef = useRef(false);
  const hadSpeechErrorRef = useRef(false);
  const unmountedRef = useRef(false);

  // MediaRecorder fallback refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedBytesRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const onTranscriptReadyRef = useRef(onTranscriptReady);
  onTranscriptReadyRef.current = onTranscriptReady;

  const stopTimerAndMeter = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (!unmountedRef.current) {
      setAudioLevel(0);
    }
  }, []);

  const cleanupAll = useCallback(() => {
    cancelledRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors on cleanup
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors on cleanup
      }
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    stopTimerAndMeter();
  }, [stopTimerAndMeter]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cleanupAll();
    };
  }, [cleanupAll]);

  const startTimer = () => {
    setElapsedSeconds(0);
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (
          next >= MAX_AUDIO_RECORDING_SECONDS &&
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state !== 'inactive'
        ) {
          userStoppedRef.current = true;
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // Ignore stop error
          }
        }
        return next;
      });
    }, 1000);
  };

  const handlePermissionDenied = useCallback(() => {
    setState('permission-denied');
    setFrameBlocked(isMicrophoneBlockedByFramePolicy() || isRunningInIframe());
    setErrorMessage(
      isMicrophoneBlockedByFramePolicy()
        ? 'Microphone access is blocked by this embedded preview frame. Reload the preview or open Seeker in a full browser tab.'
        : 'Checking microphone permission status...'
    );
    void diagnosePermissionDenial().then((diag) => {
      if (unmountedRef.current || cancelledRef.current) return;
      setFrameBlocked(diag.frameBlocked || isRunningInIframe());
      setErrorMessage(diag.message);
    });
  }, []);

  const startServerAudioFallback = async () => {
    if (!canRecordAudioFallback()) {
      setState('unsupported');
      setErrorMessage(
        'Voice input is not supported in this browser. Please type your CV details or upload a PDF or DOCX document.'
      );
      return;
    }

    if (isMicrophoneBlockedByFramePolicy()) {
      handlePermissionDenied();
      return;
    }

    setState('permission');
    setErrorMessage(null);
    setFrameBlocked(false);
    setInterimText('');
    cancelledRef.current = false;
    audioChunksRef.current = [];
    recordedBytesRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelledRef.current || unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      // Real microphone volume metering via Web Audio AnalyserNode
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const sampleMeter = () => {
          if (cancelledRef.current || unmountedRef.current || !audioCtxRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setAudioLevel(Math.min(1, avg / 90));
          rafRef.current = requestAnimationFrame(sampleMeter);
        };
        rafRef.current = requestAnimationFrame(sampleMeter);
      } catch {
        // Metering optional if AudioContext is restricted
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
          recordedBytesRef.current += ev.data.size;
          if (
            recordedBytesRef.current >= MAX_AUDIO_RECORDING_BYTES &&
            recorder.state !== 'inactive'
          ) {
            userStoppedRef.current = true;
            try {
              recorder.stop();
            } catch {
              // Ignore stop error
            }
          }
        }
      };

      recorder.onerror = () => {
        stopTimerAndMeter();
        mediaRecorderRef.current = null;
        if (cancelledRef.current || unmountedRef.current) return;
        setState('error');
        setErrorMessage('Microphone recording encountered an error. Please retry.');
      };

      recorder.onstop = async () => {
        const chunks = [...audioChunksRef.current];
        const actualMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
        stopTimerAndMeter();
        mediaRecorderRef.current = null;
        audioChunksRef.current = [];

        if (cancelledRef.current || unmountedRef.current) {
          return;
        }

        const blob = new Blob(chunks, { type: actualMime });
        if (blob.size < 400) {
          setState('error');
          setErrorMessage('Recording was too short or silent. Please speak and try again.');
          return;
        }

        setState('transcribing');
        try {
          const base64Audio = await blobToBase64(blob);
          const transcript = await transcribeAudioRequest({
            mimeType: actualMime,
            base64Audio,
          });
          if (cancelledRef.current || unmountedRef.current) return;
          onTranscriptReadyRef.current(transcript);
          setState('ready');
        } catch (err) {
          if (cancelledRef.current || unmountedRef.current) return;
          setState('error');
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Unable to transcribe audio right now. Please try again or type your message.'
          );
        }
      };

      recorder.start(250);
      setState('listening');
      startTimer();
    } catch (err) {
      stopTimerAndMeter();
      if (cancelledRef.current || unmountedRef.current) return;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        handlePermissionDenied();
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setState('error');
        setErrorMessage(
          'No microphone was found on this device. Connect a microphone or type below.'
        );
      } else {
        setState('error');
        setErrorMessage(
          'Could not access your microphone. Check browser permissions or type your message.'
        );
      }
    }
  };

  const startBrowserSpeech = async () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setState('unsupported');
      setErrorMessage(
        'Voice input is not supported in this browser. Please type your CV details or upload a PDF or DOCX document.'
      );
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setState('unsupported');
      setErrorMessage('Microphone access requires a secure HTTPS connection.');
      return;
    }

    if (isMicrophoneBlockedByFramePolicy()) {
      handlePermissionDenied();
      return;
    }

    setState('permission');
    setErrorMessage(null);
    setFrameBlocked(false);
    setInterimText('');
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    cancelledRef.current = false;
    userStoppedRef.current = false;
    hadSpeechErrorRef.current = false;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US';
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (cancelledRef.current || unmountedRef.current) return;
      setState('listening');
      startTimer();
    };

    recognition.onspeechstart = () => {
      if (cancelledRef.current || unmountedRef.current) return;
      setAudioLevel(0.75);
    };

    recognition.onspeechend = () => {
      if (cancelledRef.current || unmountedRef.current) return;
      setAudioLevel(0.18);
    };

    recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
      if (cancelledRef.current || unmountedRef.current) return;
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const phrase = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += `${phrase} `;
        } else {
          interimChunk += phrase;
        }
      }

      if (finalChunk) {
        finalBufferRef.current = `${finalBufferRef.current} ${finalChunk}`.trim();
      }
      interimBufferRef.current = interimChunk.trim();
      const combined = [finalBufferRef.current, interimBufferRef.current]
        .filter(Boolean)
        .join(' ')
        .trim();
      setInterimText(combined);
      setAudioLevel(interimChunk ? 0.85 : 0.4);
    };

    recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
      if (cancelledRef.current || unmountedRef.current) return;
      if (event.error === 'aborted' && (cancelledRef.current || userStoppedRef.current)) {
        return;
      }

      hadSpeechErrorRef.current = true;
      stopTimerAndMeter();
      recognitionRef.current = null;

      if (
        (event.error === 'service-not-allowed' || event.error === 'network') &&
        canRecordAudioFallback()
      ) {
        // Browser speech cloud service is disabled, blocked, or unreachable; fall back cleanly to MediaRecorder + server transcription
        void startServerAudioFallback();
        return;
      }

      switch (event.error) {
        case 'not-allowed':
        case 'service-not-allowed':
          handlePermissionDenied();
          break;
        case 'no-speech':
          setState('error');
          setErrorMessage(
            'No speech was detected. Check that your microphone is unmuted and try speaking again.'
          );
          break;
        case 'audio-capture':
          setState('error');
          setErrorMessage(
            'No working microphone was detected on this device. Connect a microphone or type below.'
          );
          break;
        case 'network':
          setState('error');
          setErrorMessage(
            'A network interruption prevented speech recognition. Check your connection and retry, or type your message.'
          );
          break;
        default:
          setState('error');
          setErrorMessage(
            'Voice recognition stopped unexpectedly. Please try again or type your message.'
          );
      }
    };

    recognition.onend = () => {
      stopTimerAndMeter();
      recognitionRef.current = null;

      if (cancelledRef.current || hadSpeechErrorRef.current || unmountedRef.current) {
        return;
      }

      const finalText = [finalBufferRef.current, interimBufferRef.current]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (!finalText) {
        setState('error');
        setErrorMessage(
          'No speech was captured. Please tap the microphone and speak clearly.'
        );
        return;
      }

      setState('transcribing');
      window.setTimeout(() => {
        if (cancelledRef.current || unmountedRef.current) return;
        onTranscriptReadyRef.current(finalText);
        setInterimText('');
        setState('ready');
      }, 150);
    };

    try {
      recognition.start();
    } catch {
      stopTimerAndMeter();
      recognitionRef.current = null;
      setState('error');
      setErrorMessage('Unable to start microphone recognition right now. Please try again.');
    }
  };

  const startListening = useCallback(() => {
    if (engineMode === 'unsupported') {
      setState('unsupported');
      setErrorMessage(
        'Voice input is not supported in this browser. You can type your CV details below or upload a PDF or DOCX CV.'
      );
      return;
    }

    if (engineMode === 'browser-speech') {
      void startBrowserSpeech();
    } else {
      void startServerAudioFallback();
    }
  }, [engineMode]);

  const stopListening = useCallback(() => {
    userStoppedRef.current = true;
    if (recognitionRef.current) {
      setState('transcribing');
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      setState('transcribing');
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopTimerAndMeter();
        setState('error');
        setErrorMessage('Unable to finalize recording.');
      }
    }
  }, [stopTimerAndMeter]);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    setInterimText('');
    setErrorMessage(null);
    setFrameBlocked(false);
    cleanupAll();
    setState('cancelled');
  }, [cleanupAll]);

  const resetFeedback = useCallback(() => {
    setErrorMessage(null);
    setInterimText('');
    setFrameBlocked(false);
    setState('idle');
  }, []);

  return {
    engineMode,
    state,
    interimText,
    errorMessage,
    frameBlocked,
    elapsedSeconds,
    audioLevel,
    startListening,
    stopListening,
    cancelListening,
    resetFeedback,
  };
}
