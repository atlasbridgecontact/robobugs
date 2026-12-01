import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Play,
  SlidersHorizontal,
  Star,
  Volume2,
} from 'lucide-react';
import { ROBOT_BUGS, TITLE_HERO_IMAGE } from '../data/gameWorld';
import { soundEngine } from '../utils/audio';

interface TitleScreenProps {
  collectedCount: number;
  points: number;
  onStart: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  collectedCount,
  points,
  onStart,
  onOpenGuide,
  onOpenSettings,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="h-dvh w-full bg-[#F8F7F3] text-[#1E293B] flex flex-col sm:justify-center items-center p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch my-auto shrink-0">
        {/* Hero Artwork */}
        <div className="lg:col-span-7 relative min-h-[220px] sm:min-h-[300px] lg:min-h-[460px] bg-gradient-to-br from-[#DCEAD5] via-[#E4F1F8] to-[#F4ECE1]">
          {!imgError && (
            <img
              src={TITLE_HERO_IMAGE}
              alt="Cheerful boy explorer with a magnifying glass discovering colorful robot bugs in a sunny maze garden"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          )}
          {imgError && (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <Compass className="w-16 h-16 text-emerald-700 mb-3" />
              <p className="font-display text-2xl font-semibold text-slate-800">
                RoboBug Explorer
              </p>
            </div>
          )}
        </div>

        {/* Title & Controls */}
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-emerald-700 mb-2 tabular-nums">
              7 Maze Worlds · {ROBOT_BUGS.length} Robot Bugs
              {points > 0 ? ` · ${points} Stars` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 leading-tight text-balance">
              RoboBug Explorer
            </h1>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Explore giant colorful mazes, collect stars and snacks, discover
              goofy robot bugs, and open gifts in the Star Prize Chest!
            </p>

            {/* Simple 3-line visual guide */}
            <div className="mt-6 space-y-3 text-sm text-slate-700">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#DCEAD5] text-emerald-800 flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" />
                </span>
                <span>Use the thumbstick or tap anywhere to roam the mazes</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#FEF3C7] text-amber-800 flex items-center justify-center shrink-0">
                  <Star className="w-5 h-5" />
                </span>
                <span>Gather stars to open free gifts: maps, hats, pets, and gadgets</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#E4F1F8] text-sky-800 flex items-center justify-center shrink-0">
                  <Volume2 className="w-5 h-5" />
                </span>
                <span>Tap Read to Me anytime for bug facts and silly sounds</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiPop(true);
                onStart();
              }}
              className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-display text-xl font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{collectedCount > 0 ? 'Keep Exploring' : 'Start Exploring'}</span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiPop(true);
                  onOpenGuide();
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">
                  Bugs ({collectedCount}/{ROBOT_BUGS.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiPop(true);
                  onOpenSettings();
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Calm Options</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
