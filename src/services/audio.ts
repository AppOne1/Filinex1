import { AlarmSoundType } from '../types';

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  freq: number,
  gainVal: number,
  durationSec: number,
  startOffset = 0
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.04);
}

export function previewAlarmSound(soundType: AlarmSoundType = 'classic'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    triggerPattern(ctx, soundType);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // AudioContext blocked by browser autoplay policy
  }
}

function triggerPattern(ctx: AudioContext, soundType: AlarmSoundType) {
  switch (soundType) {
    case 'urgent':
      playTone(ctx, 'sawtooth', 620, 0.12, 0.2, 0);
      playTone(ctx, 'sawtooth', 840, 0.12, 0.25, 0.22);
      break;
    case 'gentle':
      playTone(ctx, 'sine', 523.25, 0.09, 0.45, 0);
      playTone(ctx, 'sine', 659.25, 0.08, 0.45, 0.25);
      break;
    case 'melody':
      playTone(ctx, 'triangle', 587.33, 0.1, 0.2, 0);
      playTone(ctx, 'triangle', 739.99, 0.1, 0.2, 0.2);
      playTone(ctx, 'triangle', 880, 0.1, 0.3, 0.4);
      break;
    case 'classic':
    default:
      playTone(ctx, 'sine', 880, 0.14, 0.3, 0);
      playTone(ctx, 'sine', 880, 0.12, 0.25, 0.35);
      break;
  }
}

export function startLoopingAlarm(soundType: AlarmSoundType = 'classic'): () => void {
  let ctx: AudioContext | null = null;
  let timer: number | null = null;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
      const run = () => {
        if (!ctx || ctx.state === 'closed') return;
        triggerPattern(ctx, soundType);
      };
      run();
      timer = window.setInterval(run, 1400);
    }
  } catch {
    // Ignore audio policy errors
  }

  return () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
    if (ctx && ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
  };
}
