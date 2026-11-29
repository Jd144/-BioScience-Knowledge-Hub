import React from 'react';
import { Mic, MicOff, Loader2, Volume2 } from 'lucide-react';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'ended' | 'error';

interface VoiceOrbVisualizerProps {
  state: VoiceState;
  audioLevel: number; // 0..1 amplitude from mic/playback
  isMuted: boolean;
  onOrbClick: () => void;
  disabled?: boolean;
}

const STATE_LABELS: Record<VoiceState, string> = {
  idle: 'Tap to speak',
  listening: 'Listening...',
  thinking: 'Thinking...',
  speaking: 'Speaking...',
  ended: 'Voice session ended',
  error: 'Unable to connect. Please try again.',
};

export const VoiceOrbVisualizer: React.FC<VoiceOrbVisualizerProps> = ({
  state,
  audioLevel,
  isMuted,
  onOrbClick,
  disabled = false,
}) => {
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const scaleFactor =
    state === 'listening'
      ? 1 + clampedLevel * 0.22
      : state === 'speaking'
      ? 1.06 + clampedLevel * 0.14
      : 1;

  const ringClass =
    state === 'listening'
      ? 'border-teal-400/70 dark:border-cyan-400/70 opacity-90'
      : state === 'speaking'
      ? 'border-cyan-400/75 dark:border-teal-300/75 opacity-95'
      : state === 'thinking'
      ? 'border-amber-400/60 dark:border-amber-300/60 opacity-80'
      : state === 'error'
      ? 'border-rose-400/60 dark:border-rose-500/60 opacity-75'
      : 'border-slate-300/60 dark:border-slate-700/70 opacity-60';

  const coreGradient =
    state === 'listening'
      ? 'from-teal-500 via-cyan-600 to-slate-900'
      : state === 'speaking'
      ? 'from-cyan-400 via-teal-600 to-slate-900'
      : state === 'thinking'
      ? 'from-slate-800 via-teal-800 to-slate-950'
      : state === 'error'
      ? 'from-rose-700 via-slate-800 to-slate-950'
      : 'from-slate-800 via-slate-900 to-teal-950';

  return (
    <div className="flex flex-col items-center justify-center py-4 select-none">
      {/* Concentric AI Orb Container */}
      <div className="relative flex items-center justify-center w-40 h-40">
        {/* Outer reactive acoustic halo */}
        <div
          aria-hidden="true"
          style={{
            transform: `scale(${scaleFactor * 1.15})`,
            transition: 'transform 140ms ease-out, opacity 200ms ease-out',
          }}
          className={`absolute inset-2 rounded-full border-2 ${ringClass} pointer-events-none`}
        />
        {/* Secondary inner ring */}
        <div
          aria-hidden="true"
          style={{
            transform: `scale(${scaleFactor})`,
            transition: 'transform 120ms ease-out',
          }}
          className={`absolute inset-5 rounded-full border ${ringClass} pointer-events-none ${
            state === 'listening' || state === 'speaking' ? 'bg-teal-500/10 dark:bg-cyan-400/10' : ''
          }`}
        />

        {/* Interactive Central AI Orb */}
        <button
          type="button"
          onClick={onOrbClick}
          disabled={disabled}
          aria-label={STATE_LABELS[state]}
          style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
          className={`relative w-24 h-24 rounded-full bg-gradient-to-br ${coreGradient} text-white shadow-lg border border-white/20 flex flex-col items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-50 touch-manipulation cursor-pointer select-none`}
        >
          {state === 'thinking' ? (
            <Loader2 className="w-7 h-7 animate-spin text-cyan-200" />
          ) : state === 'speaking' ? (
            <Volume2 className="w-7 h-7 text-cyan-200" />
          ) : isMuted ? (
            <MicOff className="w-7 h-7 text-rose-300" />
          ) : (
            <Mic className={`w-7 h-7 ${state === 'listening' ? 'text-teal-200' : 'text-white'}`} />
          )}
        </button>
      </div>

      {/* Subtle acoustic equalizer bars */}
      <div className="flex items-center justify-center gap-1 h-5 mt-1" aria-hidden="true">
        {[0.45, 0.75, 1.0, 0.8, 0.5].map((weight, idx) => {
          const activeHeight =
            state === 'listening' || state === 'speaking'
              ? Math.max(4, Math.min(18, 4 + clampedLevel * weight * 16))
              : state === 'thinking'
              ? 6 + (idx % 2) * 4
              : 4;
          return (
            <span
              key={idx}
              style={{
                height: `${activeHeight}px`,
                transition: 'height 110ms ease-out',
              }}
              className={`w-1 rounded-full ${
                state === 'listening'
                  ? 'bg-teal-500 dark:bg-cyan-400'
                  : state === 'speaking'
                  ? 'bg-cyan-600 dark:bg-teal-300'
                  : state === 'error'
                  ? 'bg-rose-400'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            />
          );
        })}
      </div>

      {/* Exact Status Label */}
      <div className="mt-2 text-center">
        <p
          className={`text-sm font-semibold tracking-tight ${
            state === 'error'
              ? 'text-rose-600 dark:text-rose-400'
              : state === 'listening' || state === 'speaking'
              ? 'text-teal-700 dark:text-cyan-300'
              : 'text-slate-800 dark:text-slate-100'
          }`}
        >
          {STATE_LABELS[state]}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          {state === 'listening'
            ? 'Tap orb when finished speaking'
            : state === 'speaking'
            ? 'Tap orb to interrupt and speak'
            : state === 'thinking'
            ? 'Processing your request...'
            : 'Hindi · Hinglish · English supported'}
        </p>
      </div>
    </div>
  );
};
