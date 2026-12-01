import React, { useEffect, useState } from 'react';
import {
  Music,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PlayerSettings } from '../types/game';
import { soundEngine, speakFact, stopSpeaking } from '../utils/audio';

interface SettingsModalProps {
  settings: PlayerSettings;
  onUpdateSettings: (next: PlayerSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'speaking'>('idle');

  useEffect(() => {
    soundEngine.prefetchSpeech('Beep boop! Let us go find some funny robot bugs!');
    return () => {
      stopSpeaking();
    };
  }, []);

  const toggle = (key: keyof PlayerSettings) => {
    const nextVal = !settings[key];
    const next = {
      ...settings,
      [key]: nextVal,
    };
    onUpdateSettings(next);
    if (nextVal && key === 'soundEnabled') {
      soundEngine.playTestSound();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calm Options"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Calm Options
          </h2>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            aria-label="Close Calm Options"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {/* Quick Sound Test */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playTestSound();
              speakFact(
                'Beep boop! Let us go find some funny robot bugs!',
                () => setVoiceState('speaking'),
                () => setVoiceState('idle'),
                () => setVoiceState('loading')
              );
            }}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>
              {voiceState === 'loading'
                ? 'Preparing Voice...'
                : voiceState === 'speaking'
                  ? 'Playing Chime & Voice...'
                  : 'Test Sound & Voice'}
            </span>
          </button>

          {/* Sound Effects */}
          <button
            type="button"
            onClick={() => toggle('soundEnabled')}
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-emerald-700 shrink-0" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400 shrink-0" />
              )}
              <div>
                <p className="font-semibold text-slate-900">Sound Effects</p>
                <p className="text-xs text-slate-500">Chimes, squawks, and bubbles</p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                settings.soundEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {settings.soundEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {/* Calm Background Music */}
          <button
            type="button"
            onClick={() => toggle('musicEnabled')}
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Music
                className={`w-5 h-5 shrink-0 ${
                  settings.musicEnabled ? 'text-emerald-700' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="font-semibold text-slate-900">Calm Ambient Music</p>
                <p className="text-xs text-slate-500">Warm evolving marimba &amp; breeze melody</p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                settings.musicEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {settings.musicEnabled ? 'On' : 'Off'}
            </span>
          </button>

          {/* Auto Read Aloud */}
          <button
            type="button"
            onClick={() => toggle('autoReadAloud')}
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <Volume2
                className={`w-5 h-5 shrink-0 ${
                  settings.autoReadAloud ? 'text-emerald-700' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="font-semibold text-slate-900">Auto Read Facts</p>
                <p className="text-xs text-slate-500">Reads new bug facts out loud</p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                settings.autoReadAloud
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {settings.autoReadAloud ? 'On' : 'Off'}
            </span>
          </button>

          {/* Cozy Shield Mode */}
          <button
            type="button"
            onClick={() => toggle('cozyShieldMode')}
            className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${
                  settings.cozyShieldMode ? 'text-emerald-700' : 'text-slate-400'
                }`}
              />
              <div>
                <p className="font-semibold text-slate-900">Cozy Shield Mode</p>
                <p className="text-xs text-slate-500">
                  Patrol bots wave hello and never take points
                </p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                settings.cozyShieldMode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {settings.cozyShieldMode ? 'On' : 'Off'}
            </span>
          </button>

          {/* Reset Progress */}
          <div className="pt-3 border-t border-slate-100">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again from Start</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Yes, Reset Map
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
