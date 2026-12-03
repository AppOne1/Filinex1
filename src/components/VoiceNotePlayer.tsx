import React, { useEffect, useId, useRef, useState } from 'react';
import { FileText, Mic, Pause, Play, Trash2 } from 'lucide-react';
import { VoiceNote } from '../types';
import { toFaDigits } from '../utils/format';

// Global singleton registry so only one voice note plays at a time across all cards/modals
let activeAudioElement: HTMLAudioElement | null = null;
let activePauseCallback: (() => void) | null = null;

function claimPlayback(el: HTMLAudioElement, onPauseSelf: () => void) {
  if (activeAudioElement && activeAudioElement !== el) {
    try {
      activeAudioElement.pause();
    } catch {
      // ignore
    }
    if (activePauseCallback) {
      activePauseCallback();
    }
  }
  activeAudioElement = el;
  activePauseCallback = onPauseSelf;
}

function releasePlayback(el: HTMLAudioElement) {
  if (activeAudioElement === el) {
    activeAudioElement = null;
    activePauseCallback = null;
  }
}

function formatSec(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function isValidAudioDataUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9=.-]+)*;base64,/i.test(url);
}

interface VoiceNotePlayerProps {
  voiceNote?: VoiceNote;
  compact?: boolean;
  onRemove?: () => void;
  showTranscriptToggle?: boolean;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  voiceNote,
  compact = false,
  onRemove,
  showTranscriptToggle = true,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(voiceNote?.durationSec || 0);
  const [showTranscript, setShowTranscript] = useState(false);
  const playerId = useId();

  useEffect(() => {
    setDuration(voiceNote?.durationSec || 0);
    setCurrentTime(0);
    setPlaying(false);
  }, [voiceNote?.dataUrl, voiceNote?.durationSec]);

  useEffect(() => {
    const el = audioRef.current;
    return () => {
      if (el) {
        try {
          el.pause();
        } catch {
          // ignore
        }
        releasePlayback(el);
      }
    };
  }, []);

  if (!voiceNote || !isValidAudioDataUrl(voiceNote.dataUrl)) {
    return null;
  }

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;

    if (playing) {
      el.pause();
      setPlaying(false);
      releasePlayback(el);
    } else {
      claimPlayback(el, () => setPlaying(false));
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
        releasePlayback(el);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const el = audioRef.current;
    const next = parseFloat(e.target.value);
    if (el && Number.isFinite(next)) {
      el.currentTime = next;
      setCurrentTime(next);
    }
  };

  const effectiveDuration = duration > 0 ? duration : 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`rounded-lg border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 ${
        compact ? 'px-2 py-1.5' : 'px-3 py-2'
      }`}
    >
      <audio
        ref={audioRef}
        src={voiceNote.dataUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
          if (audioRef.current) releasePlayback(audioRef.current);
        }}
        onPause={() => setPlaying(false)}
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'توقف پخش یادداشت صوتی' : 'پخش یادداشت صوتی'}
          title={playing ? 'توقف' : 'پخش ویس ثبت‌شده'}
          className={`${
            compact ? 'w-6 h-6' : 'w-7 h-7'
          } rounded-full accent-bg text-white flex items-center justify-center shrink-0 shadow-sm`}
        >
          {playing ? (
            <Pause className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          ) : (
            <Play className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} -mr-0.5`} />
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-blue-700 dark:text-blue-300 truncate">
              <Mic className="w-2.5 h-2.5 shrink-0" />
              <span>یادداشت صوتی</span>
            </span>
            <span
              dir="ltr"
              className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0"
            >
              {toFaDigits(formatSec(currentTime))} / {toFaDigits(formatSec(duration))}
            </span>
          </div>

          <div className="relative h-2 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full accent-bg transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              id={`voice-seek-${playerId}`}
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.1}
              value={Math.min(currentTime, effectiveDuration)}
              onChange={handleSeek}
              aria-label="موقعیت پخش صوت"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
        </div>

        {showTranscriptToggle && voiceNote.transcript && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowTranscript((s) => !s);
            }}
            title="مشاهده متن پیاده‌سازی‌شده صوت"
            className={`p-1 rounded-md transition-colors shrink-0 ${
              showTranscript
                ? 'accent-bg text-white'
                : 'text-slate-500 hover:text-blue-600 hover:bg-white/80 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
        )}

        {onRemove && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="حذف فایل صوتی پیوست"
            className="p-1 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showTranscript && voiceNote.transcript && (
        <div className="mt-1.5 pt-1.5 border-t border-blue-200/60 dark:border-blue-800/60 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
          {voiceNote.transcript}
        </div>
      )}
    </div>
  );
};
