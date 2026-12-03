import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Cpu,
  FileAudio,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AppConfig,
  ClientRequest,
  Property,
  VoiceDraftPayload,
  VoiceEngineType,
  VoiceNote,
} from '../../types';
import { formatMoneyDisplay, getPersianDateTime, isRentDeal, toFaDigits } from '../../utils/format';
import {
  parsePersianPropertyOffline,
  parsePersianRequestOffline,
} from '../../utils/persianVoiceParser';
import { VoiceNotePlayer } from '../VoiceNotePlayer';
import { ModalShell } from './ModalShell';

const MAX_RECORD_SECONDS = 180; // 3 minutes max to keep IndexedDB compact
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB max audio file

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('خطا در خواندن فایل صوتی'));
    };
    reader.onerror = () => reject(new Error('خطا در خواندن فایل صوتی'));
    reader.readAsDataURL(blob);
  });
}

function measureAudioDuration(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0);
    };
    audio.onerror = () => resolve(0);
    audio.src = dataUrl;
  });
}

function formatTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface VoiceCaptureModalProps {
  open: boolean;
  initialMode: 'property' | 'request';
  config: AppConfig;
  canCreateProperty: boolean;
  canCreateRequest: boolean;
  onClose: () => void;
  onPropertyDraftReady: (draft: VoiceDraftPayload<Property>) => void;
  onRequestDraftReady: (draft: VoiceDraftPayload<ClientRequest>) => void;
  notify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const VoiceCaptureModal: React.FC<VoiceCaptureModalProps> = ({
  open,
  initialMode,
  config,
  canCreateProperty,
  canCreateRequest,
  onClose,
  onPropertyDraftReady,
  onRequestDraftReady,
  notify,
}) => {
  const [mode, setMode] = useState<'property' | 'request'>(initialMode);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  // Default to instant offline parser so live dictation opens pre-filled forms in 0ms even without backend/internet
  const [engine, setEngine] = useState<VoiceEngineType>('offline');

  const [isRecording, setIsRecording] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveformBars, setWaveformBars] = useState<number[]>(() => Array(18).fill(14));

  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [recordedNote, setRecordedNote] = useState<VoiceNote | null>(null);
  const [transcribedAudioKey, setTranscribedAudioKey] = useState<string>('');

  const [transcribing, setTranscribing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordSecondsRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isRecordingRef = useRef<boolean>(false);
  const isDictatingRef = useRef<boolean>(false);
  const isOnlineRef = useRef<boolean>(isOnline);
  const openRef = useRef<boolean>(open);
  const interimTextRef = useRef<string>('');

  const speechSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    interimTextRef.current = interimText;
  }, [interimText]);

  // Track online/offline status reactively
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setEngine('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  /**
   * Stops SpeechRecognition and FLUSHES any pending interimText into transcript
   * so the user's final spoken phrase is NEVER lost!
   */
  const stopSpeechRecognition = useCallback(() => {
    isDictatingRef.current = false;
    setIsDictating(false);
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.onerror = null;
        speechRecRef.current.onresult = null;
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    const pending = interimTextRef.current.trim();
    if (pending) {
      setTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${pending}`);
      interimTextRef.current = '';
    }
    setInterimText('');
  }, []);

  const cleanupRecordingResources = useCallback(() => {
    isRecordingRef.current = false;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopSpeechRecognition();
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setWaveformBars(Array(18).fill(14));
  }, [stopSpeechRecognition]);

  // Reset state cleanly when modal opens/closes
  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setEngine('offline');
      setTranscript('');
      setInterimText('');
      interimTextRef.current = '';
      setRecordedNote(null);
      setTranscribedAudioKey('');
      setRecordSeconds(0);
      recordSecondsRef.current = 0;
      setErrorMsg(null);
      setMicPermissionError(null);
      setTranscribing(false);
      setAnalyzing(false);
    } else {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingResources();
      setIsRecording(false);
    }
  }, [open, initialMode, cleanupRecordingResources]);

  useEffect(() => {
    return () => {
      cleanupRecordingResources();
    };
  }, [cleanupRecordingResources]);

  const combinedLiveText = useMemo(
    () => `${transcript} ${interimText}`.trim(),
    [transcript, interimText]
  );

  // Live instant field preview as the user dictates or edits Persian text!
  const livePreview = useMemo(() => {
    if (!combinedLiveText) return null;
    if (mode === 'property') {
      const parsed = parsePersianPropertyOffline(combinedLiveText, config);
      const f = parsed.fields;
      const rentMode = isRentDeal(f.deal || '');
      const items: Array<{ label: string; value: string }> = [];
      if (f.type) items.push({ label: 'نوع ملک', value: f.type });
      if (f.deal) items.push({ label: 'معامله', value: f.deal });
      if ((f.area || 0) > 0) items.push({ label: 'متراژ', value: `${toFaDigits(f.area!)} متر` });
      if ((f.price || 0) > 0) {
        items.push({
          label: rentMode ? 'رهن' : 'قیمت',
          value: `${formatMoneyDisplay(f.price!)} تومان`,
        });
      }
      if (rentMode && (f.rent || 0) > 0) {
        items.push({ label: 'اجاره', value: `${formatMoneyDisplay(f.rent!)} تومان` });
      }
      if (f.ownerName) items.push({ label: 'مالک', value: f.ownerName });
      if (f.ownerPhone) items.push({ label: 'تلفن', value: toFaDigits(f.ownerPhone) });
      if (f.address) items.push({ label: 'آدرس', value: f.address });
      if (f.buildYear) items.push({ label: 'ساخت', value: toFaDigits(f.buildYear) });
      if ((f.features || []).length > 0) {
        items.push({ label: 'امکانات', value: f.features!.join('، ') });
      }
      return { items, count: parsed.extractedCount, fields: f };
    } else {
      const parsed = parsePersianRequestOffline(combinedLiveText, config);
      const f = parsed.fields;
      const rentMode = isRentDeal(f.deal || '');
      const items: Array<{ label: string; value: string }> = [];
      if (f.name) items.push({ label: 'متقاضی', value: f.name });
      if (f.phone) items.push({ label: 'تلفن', value: toFaDigits(f.phone) });
      if (f.type) items.push({ label: 'نوع ملک', value: f.type });
      if (f.deal) items.push({ label: 'معامله', value: f.deal });
      if ((f.area || 0) > 0) items.push({ label: 'متراژ', value: `${toFaDigits(f.area!)} متر` });
      if ((f.budget || 0) > 0) {
        items.push({
          label: rentMode ? 'حداکثر رهن' : 'بودجه',
          value: `${formatMoneyDisplay(f.budget!)} تومان`,
        });
      }
      if (rentMode && (f.rent || 0) > 0) {
        items.push({ label: 'حداکثر اجاره', value: `${formatMoneyDisplay(f.rent!)} تومان` });
      }
      if (f.buildYear) items.push({ label: 'ساخت', value: toFaDigits(f.buildYear) });
      if ((f.features || []).length > 0) {
        items.push({ label: 'امکانات', value: f.features!.join('، ') });
      }
      return { items, count: parsed.extractedCount, fields: f };
    }
  }, [combinedLiveText, mode, config]);

  /**
   * Transcribes recorded/uploaded audio into Persian text via /api/voice/transcribe
   */
  const transcribeRecordedAudio = useCallback(
    async (note: VoiceNote, silentIfOffline = false) => {
      if (!isOnlineRef.current) {
        if (!silentIfOffline) {
          setErrorMsg(
            'برای تبدیل خودکار فایل صوتی به متن اتصال اینترنت لازم است. در حالت آفلاین از دکمه «دیکته زنده فارسی» استفاده کنید.'
          );
        }
        return;
      }

      setTranscribing(true);
      setErrorMsg(null);
      try {
        const resp = await fetch('/api/voice/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: note.dataUrl,
            mimeType: note.mimeType,
          }),
        });
        const data = (await resp.json()) as { transcript?: string; error?: string };
        if (!openRef.current) return;

        if (!resp.ok || !data.transcript) {
          setErrorMsg(
            data.error ||
              'تبدیل خودکار فایل صوتی انجام نشد. پیشنهاد می‌کنیم از دکمه سبز «دیکته زنده فارسی (تایپ صوتی)» استفاده کنید که فوق‌العاده سریع و دقیق است.'
          );
          return;
        }

        const cleanText = data.transcript.trim();
        setTranscript(cleanText);
        setInterimText('');
        interimTextRef.current = '';
        setTranscribedAudioKey(note.dataUrl.slice(0, 120));
        setRecordedNote((prev) =>
          prev && prev.dataUrl === note.dataUrl ? { ...prev, transcript: cleanText } : prev
        );
        notify('success', 'صدا به متن فارسی تبدیل شد', 'فیلدها آماده شدند؛ روی دکمه پرکردن فرم بزنید.');
      } catch {
        if (!openRef.current) return;
        setErrorMsg(
          'سرویس تبدیل ویس ابری در دسترس نیست. از دکمه «دیکته زنده فارسی» استفاده کنید تا متن سریع ثبت و فرم پر شود.'
        );
      } finally {
        if (openRef.current) {
          setTranscribing(false);
        }
      }
    },
    [notify]
  );

  const stopRecording = useCallback(() => {
    isRecordingRef.current = false;
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    cleanupRecordingResources();
  }, [cleanupRecordingResources]);

  const startRecording = async () => {
    setErrorMsg(null);
    setMicPermissionError(null);

    if (isDictatingRef.current) {
      stopSpeechRecognition();
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicPermissionError(
        'مرورگر شما از ضبط مستقیم صدا پشتیبانی نمی‌کند. از «دیکته زنده فارسی» یا بارگذاری فایل صوتی استفاده کنید.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tickWave = () => {
          if (!isRecordingRef.current) return;
          analyser.getByteFrequencyData(dataArray);
          const bars: number[] = [];
          for (let i = 0; i < 18; i++) {
            const idx = Math.floor((i / 18) * Math.min(20, dataArray.length));
            const v = dataArray[idx] || 0;
            bars.push(Math.max(14, Math.min(100, Math.round((v / 255) * 100))));
          }
          setWaveformBars(bars);
          rafRef.current = window.requestAnimationFrame(tickWave);
        };
        rafRef.current = window.requestAnimationFrame(tickWave);
      } catch {
        // Visualizer optional
      }

      const mimeType = pickSupportedRecorderMime();
      const recorderOptions: MediaRecorderOptions = mimeType
        ? { mimeType, audioBitsPerSecond: 32000 }
        : { audioBitsPerSecond: 32000 };

      const recorder = new MediaRecorder(stream, recorderOptions);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          try {
            const dataUrl = await blobToDataUrl(blob);
            const dur = Math.max(1, recordSecondsRef.current);
            const nextNote: VoiceNote = {
              dataUrl,
              mimeType: finalMime,
              durationSec: dur,
              createdAt: getPersianDateTime().date,
            };
            setRecordedNote(nextNote);
            setTranscribedAudioKey('');

            if (isOnlineRef.current) {
              void transcribeRecordedAudio(nextNote, true);
            }
          } catch {
            setErrorMsg('خطا در ذخیره‌سازی موقت فایل صوتی ضبط‌شده.');
          }
        }
      };

      recorder.start(250);
      isRecordingRef.current = true;
      setIsRecording(true);
      setRecordedNote(null);
      setTranscribedAudioKey('');
      setRecordSeconds(0);
      recordSecondsRef.current = 0;

      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= MAX_RECORD_SECONDS) {
          stopRecording();
          notify('info', 'سقف زمان ضبط (۳ دقیقه)', 'ضبط به صورت خودکار متوقف شد.');
        }
      }, 1000);

      // Desktop simultaneous preview (Android uses standalone live dictation to avoid mic lock)
      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor && !isAndroidDevice()) {
        try {
          const rec = new SpeechCtor();
          rec.lang = 'fa-IR';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let finalChunk = '';
            let interimChunk = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const res = event.results[i];
              const text = res[0]?.transcript || '';
              if (res.isFinal) finalChunk += `${text} `;
              else interimChunk += text;
            }
            if (finalChunk.trim()) {
              setTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${finalChunk.trim()}`);
            }
            interimTextRef.current = interimChunk;
            setInterimText(interimChunk);
          };
          rec.onerror = () => {};
          rec.onend = () => {
            if (isRecordingRef.current) {
              try {
                rec.start();
              } catch {
                // ignore
              }
            }
          };
          speechRecRef.current = rec;
          rec.start();
        } catch {
          // optional
        }
      }
    } catch {
      setMicPermissionError(
        'دسترسی به میکروفون داده نشد. لطفاً مجوز میکروفون را فعال کنید یا فایل صوتی بارگذاری نمایید.'
      );
      cleanupRecordingResources();
    }
  };

  /**
   * Primary Fast Live Persian Dictation (works smoothly & accurately on Android Chrome + Desktop)
   */
  const toggleLiveDictation = () => {
    setErrorMsg(null);
    setMicPermissionError(null);

    if (isDictatingRef.current) {
      stopSpeechRecognition();
      return;
    }

    if (isRecordingRef.current) {
      stopRecording();
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setErrorMsg(
        'مرورگر این دستگاه از دیکته زنده پشتیبانی نمی‌کند. می‌توانید روی دکمه ضبط ویس بزنید یا با کیبورد صوتی گوشی داخل کادر متن صحبت کنید.'
      );
      return;
    }

    try {
      const android = isAndroidDevice();
      const rec = new SpeechCtor();
      rec.lang = 'fa-IR';
      rec.continuous = !android;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = (res[0]?.transcript || '').trim();
          if (!text) continue;
          if (res.isFinal) finalChunk += `${text} `;
          else interimChunk += `${text} `;
        }
        if (finalChunk.trim()) {
          setTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${finalChunk.trim()}`);
        }
        interimTextRef.current = interimChunk.trim();
        setInterimText(interimChunk.trim());
      };

      rec.onerror = (ev) => {
        const code = ev?.error || '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setMicPermissionError('دسترسی به میکروفون برای دیکته زنده داده نشد.');
          stopSpeechRecognition();
        } else if (code === 'network') {
          setErrorMsg(
            'موتور تشخیص گفتار مرورگر به اینترنت یا بسته فارسی آفلاین اندروید نیاز دارد. همچنین می‌توانید با کیبورد صوتی گوشی در کادر متن صحبت کنید.'
          );
          stopSpeechRecognition();
        } else if (code === 'no-speech') {
          // Normal pause while speaking
        } else {
          stopSpeechRecognition();
        }
      };

      rec.onend = () => {
        const pending = interimTextRef.current.trim();
        if (pending) {
          setTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${pending}`);
          interimTextRef.current = '';
          setInterimText('');
        }
        if (isDictatingRef.current) {
          try {
            rec.start();
          } catch {
            isDictatingRef.current = false;
            setIsDictating(false);
          }
        }
      };

      speechRecRef.current = rec;
      isDictatingRef.current = true;
      setIsDictating(true);
      rec.start();
    } catch {
      setErrorMsg('امکان شروع دیکته زنده وجود نداشت. از ضبط ویس یا کیبورد صوتی گوشی استفاده کنید.');
      stopSpeechRecognition();
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|ogg|opus|wav|webm|aac|flac|3gp)$/i.test(file.name)) {
      notify(
        'warning',
        'فرمت فایل نامعتبر است',
        'لطفاً یک فایل صوتی معتبر (MP3، M4A، OGG، WAV یا WebM) انتخاب کنید.'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      notify('warning', 'حجم فایل صوتی زیاد است', 'حداکثر حجم مجاز فایل صوتی ۸ مگابایت است.');
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      const durationSec = await measureAudioDuration(dataUrl);
      const cleanMime = (file.type || 'audio/mpeg').split(';')[0];
      const nextNote: VoiceNote = {
        dataUrl,
        mimeType: cleanMime,
        durationSec: Math.max(1, durationSec),
        createdAt: getPersianDateTime().date,
      };
      setRecordedNote(nextNote);
      setTranscribedAudioKey('');
      notify(
        'success',
        'فایل صوتی بارگذاری شد',
        isOnlineRef.current ? 'در حال تبدیل خودکار به متن فارسی...' : 'فایل صوتی آماده پیوست است.'
      );

      if (isOnlineRef.current) {
        void transcribeRecordedAudio(nextNote, true);
      }
    } catch {
      notify('error', 'خطا در خواندن فایل صوتی');
    }
  };

  const handleResetAll = () => {
    if (isRecording) stopRecording();
    if (isDictating) stopSpeechRecognition();
    setRecordedNote(null);
    setTranscribedAudioKey('');
    setTranscript('');
    setInterimText('');
    interimTextRef.current = '';
    setRecordSeconds(0);
    recordSecondsRef.current = 0;
    setErrorMsg(null);
  };

  const dispatchDraft = (
    targetMode: 'property' | 'request',
    fields: Partial<Property> | Partial<ClientRequest>,
    extractedCount: number,
    usedEngine: VoiceEngineType,
    finalTranscript: string
  ) => {
    const attachedVoice: VoiceNote | undefined = recordedNote
      ? {
          ...recordedNote,
          transcript: finalTranscript || recordedNote.transcript,
        }
      : undefined;

    if (targetMode === 'property') {
      onPropertyDraftReady({
        fields: fields as Partial<Property>,
        voiceNote: attachedVoice,
        extractedCount,
        engine: usedEngine,
        transcript: finalTranscript,
      });
    } else {
      onRequestDraftReady({
        fields: fields as Partial<ClientRequest>,
        voiceNote: attachedVoice,
        extractedCount,
        engine: usedEngine,
        transcript: finalTranscript,
      });
    }
    onClose();
  };

  const runOfflineExtraction = (overrideText?: string) => {
    const combinedText = (overrideText ?? `${transcript} ${interimText}`).trim();
    if (!combinedText) {
      setErrorMsg(
        'متن گفتار خالی است. روی دکمه سبز «دیکته زنده فارسی» بزنید و مشخصات را بگویید تا بلافاصله به متن تبدیل و فرم پر شود.'
      );
      return;
    }
    setErrorMsg(null);

    if (mode === 'property') {
      const parsed = parsePersianPropertyOffline(combinedText, config);
      dispatchDraft('property', parsed.fields, parsed.extractedCount, 'offline', combinedText);
    } else {
      const parsed = parsePersianRequestOffline(combinedText, config);
      dispatchDraft('request', parsed.fields, parsed.extractedCount, 'offline', combinedText);
    }
  };

  const runCloudExtraction = async (overrideText?: string) => {
    const combinedText = (overrideText ?? `${transcript} ${interimText}`).trim();
    if (!recordedNote && !combinedText) {
      setErrorMsg('ابتدا با دیکته زنده صحبت کنید یا فایل صوتی ضبط / بارگذاری نمایید.');
      return;
    }

    if (!isOnline) {
      if (combinedText) {
        runOfflineExtraction(combinedText);
      } else {
        setErrorMsg('اتصال اینترنت برقرار نیست. از «دیکته زنده فارسی» برای ثبت آفلاین استفاده کنید.');
      }
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const alreadyTranscribedThisAudio =
        Boolean(recordedNote) &&
        Boolean(combinedText) &&
        transcribedAudioKey === recordedNote!.dataUrl.slice(0, 120);

      const resp = await fetch('/api/voice/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          audioBase64: alreadyTranscribedThisAudio ? '' : recordedNote?.dataUrl || '',
          mimeType: recordedNote?.mimeType || '',
          transcript: combinedText,
          skipTranscribe: alreadyTranscribedThisAudio,
          propertyTypes: config.propertyTypes,
          dealTypes: config.dealTypes,
          features: config.features,
        }),
      });

      const data = (await resp.json()) as {
        error?: string;
        transcript?: string;
        draft?: Partial<Property> | Partial<ClientRequest>;
        extractedFieldsCount?: number;
      };

      if (!resp.ok || !data.draft) {
        // Automatic seamless fallback to offline parser whenever text is available so the form ALWAYS opens!
        const fallbackText = (data.transcript || combinedText).trim();
        if (fallbackText) {
          setTranscript(fallbackText);
          notify(
            'info',
            'تکمیل خودکار با موتور آفلاین',
            'فرم با تحلیلگر فوری آفلاین پر شد و آماده ذخیره است.'
          );
          runOfflineExtraction(fallbackText);
          return;
        }
        setErrorMsg(
          data.error ||
            'تحلیل ابری انجام نشد. لطفاً با دکمه «دیکته زنده فارسی» صحبت کنید تا فرم فوری پر شود.'
        );
        return;
      }

      const finalText = data.transcript || combinedText;
      if (finalText) {
        setTranscript(finalText);
      }
      dispatchDraft(
        mode,
        data.draft,
        data.extractedFieldsCount ?? 0,
        'cloud-ai',
        finalText
      );
    } catch {
      // Seamless automatic fallback to offline parser if cloud API is unreachable (e.g. standalone APK)
      if (combinedText) {
        notify(
          'info',
          'تکمیل فوری آفلاین',
          'به دلیل عدم دسترسی به سرور ابری، فرم با تحلیلگر آفلاین پر شد.'
        );
        runOfflineExtraction(combinedText);
        return;
      }
      setErrorMsg(
        'سرویس هوش مصنوعی ابری در دسترس نیست. روی دکمه «دیکته زنده فارسی» بزنید تا فرم به‌صورت آفلاین و فوری پر شود.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = (forcedEngine?: VoiceEngineType) => {
    // Capture combined text BEFORE stopping dictation so interim words are preserved!
    const snapshotText = `${transcript} ${interimTextRef.current || interimText}`.trim();

    if (isRecording) {
      stopRecording();
      notify('info', 'ضبط متوقف شد', 'صدا آماده است؛ مجدداً دکمه پرکردن فرم را بزنید.');
      return;
    }
    if (isDictating) {
      stopSpeechRecognition();
    }

    if (mode === 'property' && !canCreateProperty) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ فایل)',
        'ظرفیت ۵ فایل ملک رایگان تکمیل شده است. نسخه پرو را در تنظیمات فعال کنید.'
      );
      return;
    }

    if (mode === 'request' && !canCreateRequest) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ متقاضی)',
        'ظرفیت ۵ متقاضی رایگان تکمیل شده است. نسخه پرو را در تنظیمات فعال کنید.'
      );
      return;
    }

    const activeEngine = forcedEngine ?? engine;
    if (activeEngine === 'cloud-ai' && isOnline) {
      void runCloudExtraction(snapshotText);
    } else if (snapshotText) {
      runOfflineExtraction(snapshotText);
    } else if (recordedNote && isOnline) {
      // User only recorded audio and left offline selected — automatically use cloud to transcribe & fill!
      void runCloudExtraction('');
    } else {
      runOfflineExtraction('');
    }
  };

  const hasAnyInput = Boolean(recordedNote || combinedLiveText);
  const busy = analyzing || transcribing;

  return (
    <ModalShell
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="ثبت صوتی هوشمند ملک و متقاضی"
      icon={<Mic className="w-4 h-4 text-rose-500" />}
      maxWidthClass="max-w-xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleResetAll}
            data-tooltip="پاک کردن متن و فایل صوتی"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
            <span>پاک‌سازی</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={busy || isRecording || !hasAnyInput}
              onClick={() => handleAnalyze()}
              data-tooltip="باز کردن فرم ملک/متقاضی با فیلدهای پرشده"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 text-white text-xs font-extrabold disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال پرکردن فرم...</span>
                </>
              ) : transcribing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>در حال تبدیل صوت به متن...</span>
                </>
              ) : (
                <>
                  <ArrowLeft className="w-4 h-4" />
                  <span>تکمیل و بازکردن فرم {mode === 'property' ? 'ملک' : 'متقاضی'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Top Controls: Mode Switcher + Connectivity Status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              disabled={isRecording || busy}
              onClick={() => setMode('property')}
              data-tooltip="استخراج اطلاعات برای فرم ثبت فایل ملک"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                mode === 'property'
                  ? 'accent-bg text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className={`w-3.5 h-3.5 ${mode === 'property' ? 'text-white' : 'text-emerald-600'}`} />
              <span>ثبت فایل ملک</span>
            </button>
            <button
              type="button"
              disabled={isRecording || busy}
              onClick={() => setMode('request')}
              data-tooltip="استخراج اطلاعات برای فرم ثبت متقاضی"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                mode === 'request'
                  ? 'accent-bg text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className={`w-3.5 h-3.5 ${mode === 'request' ? 'text-white' : 'text-violet-600'}`} />
              <span>ثبت متقاضی</span>
            </button>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
              isOnline
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isOnline ? 'آنلاین + آفلاین آماده' : 'حالت کاملاً آفلاین'}</span>
          </div>
        </div>

        {/* Hero 1: Fast Live Persian Dictation (Recommended #1!) */}
        <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/25 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>روش سریع و پیشنهادی: دیکته زنده فارسی</span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                دکمه زیر را بزنید و مشخصات را بگویید؛ متن لحظه‌ای تایپ و فیلدهای فرم هم‌زمان استخراج می‌شوند.
              </p>
            </div>
            {speechSupported && (
              <button
                type="button"
                disabled={isRecording || busy}
                onClick={toggleLiveDictation}
                data-tooltip={isDictating ? 'توقف دیکته زنده فارسی' : 'شروع صحبت و تبدیل لحظه‌ای به متن و فرم'}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-50 shrink-0 ${
                  isDictating
                    ? 'bg-gradient-to-b from-rose-500 to-rose-700 text-white animate-pulse'
                    : 'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white'
                }`}
              >
                {isDictating ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    <span>توقف دیکته زنده</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <span>شروع دیکته زنده فارسی</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Editable Transcript Box */}
          <div className="relative">
            <textarea
              rows={3}
              disabled={busy}
              value={interimText ? `${transcript}${transcript ? ' ' : ''}${interimText}` : transcript}
              onChange={(e) => {
                interimTextRef.current = '';
                setInterimText('');
                setTranscript(e.target.value);
              }}
              placeholder={
                mode === 'property'
                  ? 'مثال: آپارتمان ۱۲۰ متری دو خوابه، فروش، قیمت چهار میلیارد و دویست میلیون، سال ساخت ۱۴۰۱، خیابان وکیل‌آباد، آسانسور و پارکینگ و انباری دارد، مالک آقای رضایی ۰۹۱۵۱۲۳۴۵۶۷'
                  : 'مثال: متقاضی خانم محمدی شماره ۰۹۱۵۹۸۷۶۵۴۳، دنبال آپارتمان رهن و اجاره حدود ۱۰۰ متر، حداکثر رهن پانصد میلیون و اجاره دوازده میلیون، آسانسور و پارکینگ داشته باشد، محدوده احمدآباد'
              }
              className="w-full px-3 py-2 text-xs leading-relaxed rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
            {transcribing && (
              <div className="absolute inset-0 rounded-xl bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center gap-2 text-xs font-extrabold text-white">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>در حال تبدیل فایل صوتی به متن فارسی...</span>
              </div>
            )}
          </div>

          {/* LIVE EXTRACTED FIELDS PREVIEW + ONE-TAP OPEN FORM BUTTON */}
          {livePreview && livePreview.items.length > 0 && (
            <div className="rounded-xl border border-emerald-300/70 dark:border-emerald-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    پیش‌نمایش زنده فیلدهای استخراج‌شده ({toFaDigits(livePreview.count)} مورد شناسایی شد):
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy || isRecording}
                  onClick={() => handleAnalyze('offline')}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>انتقال فوری به فرم {mode === 'property' ? 'ملک' : 'متقاضی'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                {livePreview.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 truncate"
                  >
                    <span className="text-slate-500 dark:text-slate-400 font-semibold">{it.label}: </span>
                    <span className="font-extrabold text-slate-900 dark:text-white">{it.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Optional Voice Note Recording / Audio File Upload (Saved inside Card!) */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/50 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative">
                {isRecording && (
                  <span className="absolute -inset-1.5 rounded-full bg-rose-500/25 animate-ping pointer-events-none" />
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={isRecording ? stopRecording : startRecording}
                  aria-label={isRecording ? 'توقف ضبط صدا' : 'ضبط فایل صوتی جهت پیوست در کارت'}
                  data-tooltip={isRecording ? 'توقف ضبط ویس' : 'ضبط فایل صوتی جهت ذخیره داخل کارت'}
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center text-white shadow transition-transform active:scale-95 ${
                    isRecording
                      ? 'bg-gradient-to-b from-rose-500 to-rose-700 ring-2 ring-rose-500/30'
                      : 'bg-gradient-to-b from-blue-500 to-blue-700 ring-2 ring-blue-500/20'
                  }`}
                >
                  {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
                </button>
              </div>

              <div className="text-right">
                <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  {isRecording
                    ? 'در حال ضبط فایل صوتی...'
                    : recordedNote
                    ? 'فایل صوتی آماده پیوست داخل کارت است'
                    : 'ضبط یا بارگذاری فایل صوتی (اختیاری)'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {isRecording ? (
                    <span dir="ltr" className="font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      {toFaDigits(formatTimer(recordSeconds))} / {toFaDigits('03:00')}
                    </span>
                  ) : (
                    'برای ذخیره و پخش ویس داخل کارت ملک/متقاضی ضبط یا آپلود کنید'
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.webm,.aac,.flac,.3gp"
                className="hidden"
                onChange={handleAudioFileUpload}
              />
              <button
                type="button"
                disabled={isRecording || busy}
                onClick={() => fileInputRef.current?.click()}
                data-tooltip="انتخاب ویس آماده از حافظه گوشی"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>بارگذاری ویس</span>
              </button>
            </div>
          </div>

          {isRecording && (
            <div className="flex items-center justify-center gap-1 h-6 pt-1" aria-hidden="true">
              {waveformBars.map((h, idx) => (
                <span
                  key={idx}
                  className="w-1 rounded-full bg-rose-500 dark:bg-rose-400 transition-all duration-75"
                  style={{ height: `${Math.max(12, Math.round(h * 0.22))}px` }}
                />
              ))}
            </div>
          )}

          {recordedNote && !isRecording && (
            <div className="space-y-2 pt-1">
              <VoiceNotePlayer
                voiceNote={recordedNote}
                showTranscriptToggle={false}
                onRemove={() => {
                  setRecordedNote(null);
                  setTranscribedAudioKey('');
                }}
              />
              {isOnline && (
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {transcribing
                      ? 'در حال تبدیل صوت به متن فارسی...'
                      : transcribedAudioKey === recordedNote.dataUrl.slice(0, 120) && transcript.trim()
                      ? 'متن این ویس در کادر بالا ثبت شد.'
                      : 'تبدیل خودکار این فایل صوتی به متن (نیاز به اینترنت)'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void transcribeRecordedAudio(recordedNote, false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {transcribing ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <FileAudio className="w-3 h-3" />
                    )}
                    <span>تبدیل ویس به متن</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mic Permission Notice */}
        {micPermissionError && (
          <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{micPermissionError}</span>
          </div>
        )}

        {/* Engine Selection (Click switches engine AND if text exists offers 1-tap clarification) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setEngine('offline')}
            data-tooltip="تحلیل آنی و کاملاً آفلاین بدون نیاز به اینترنت"
            className={`text-right p-2.5 rounded-xl border transition-colors flex items-start gap-2 ${
              engine === 'offline' || !isOnline
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 opacity-75'
            }`}
          >
            <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                تحلیل فوری آفلاین (پیشنهادی)
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                بدون اینترنت · پرکردن آنی فرم از متن دیکته زنده
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={!isOnline || busy}
            onClick={() => setEngine('cloud-ai')}
            data-tooltip="تحلیل پیشرفته ابری با هوش مصنوعی (در صورت خطا خودکار به آفلاین می‌رود)"
            className={`text-right p-2.5 rounded-xl border transition-colors flex items-start gap-2 ${
              engine === 'cloud-ai' && isOnline
                ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 opacity-75'
            } disabled:opacity-45`}
          >
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                تحلیل هوشمند ابری (آنلاین)
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                تحلیل متن‌های پیچیده و تبدیل فایل‌های صوتی ضبط‌شده
              </div>
            </div>
          </button>
        </div>

        {/* Error Box with Instant Offline Fallback */}
        {errorMsg && (
          <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 space-y-2 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
            {combinedLiveText && (
              <button
                type="button"
                onClick={() => runOfflineExtraction(combinedLiveText)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>پرکردن فوری فرم با موتور آفلاین</span>
              </button>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
