import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, Star, Volume2 } from 'lucide-react';
import { ZONES } from '../data/gameWorld';
import { RobotBug } from '../types/game';
import { soundEngine, speakFact, stopSpeaking } from '../utils/audio';
import { BugSvg } from './BugSvg';
import { TraitIcon } from './TraitIcon';

interface DiscoveryModalProps {
  bug: RobotBug;
  autoReadAloud: boolean;
  soundEnabled: boolean;
  alreadyAnsweredQuiz: boolean;
  totalCollected: number;
  totalBugs: number;
  onAnswerQuizCorrect: (bugId: string) => void;
  onClose: () => void;
}

export const DiscoveryModal: React.FC<DiscoveryModalProps> = ({
  bug,
  autoReadAloud,
  soundEnabled,
  alreadyAnsweredQuiz,
  totalCollected,
  totalBugs,
  onAnswerQuizCorrect,
  onClose,
}) => {
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'speaking'>('idle');
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const speakWithState = (text: string) => {
    speakFact(
      text,
      () => setVoiceState('speaking'),
      () => setVoiceState('idle'),
      () => setVoiceState('loading')
    );
  };

  const triggerReadFact = () => {
    speakWithState(`${bug.name}! ${bug.shortFact}`);
  };

  const triggerReadQuiz = () => {
    speakWithState(
      `${bug.quiz.question} Option 1: ${bug.quiz.options[0]}. Option 2: ${bug.quiz.options[1]}.`
    );
  };

  useEffect(() => {
    setSelectedOption(null);
    setVoiceState('idle');
    soundEngine.prefetchSpeech(`${bug.name}! ${bug.shortFact}`);
    if (autoReadAloud) {
      const timer = setTimeout(() => {
        triggerReadFact();
      }, 240);
      return () => {
        clearTimeout(timer);
        stopSpeaking();
      };
    }
    return () => {
      stopSpeaking();
    };
  }, [bug.id, autoReadAloud]);

  const handleSelectOption = (idx: 0 | 1) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const isCorrect = idx === bug.quiz.correctIndex;
    if (isCorrect) {
      soundEngine.playQuizWin(soundEnabled);
      if (!alreadyAnsweredQuiz) {
        onAnswerQuizCorrect(bug.id);
      }
      if (autoReadAloud) {
        speakWithState(bug.quiz.funnyPraise);
      }
    } else {
      soundEngine.playGentleBump(soundEnabled);
      if (autoReadAloud) {
        speakWithState(bug.quiz.gentleRetry);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="discovery-bug-title"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden my-auto">
        {/* Soft zone-tinted header */}
        <div
          className="px-5 pt-5 pb-4 flex flex-col items-center text-center"
          style={{ backgroundColor: ZONES[bug.zone].floorColor }}
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2 tabular-nums">
            <span>Bug {totalCollected}/{totalBugs}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-800">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
              +50 Points!
            </span>
          </div>

          <div className="w-24 h-24 rounded-2xl bg-white/85 border border-white flex items-center justify-center shadow-xs">
            <BugSvg bug={bug} size={84} />
          </div>

          <h2
            id="discovery-bug-title"
            className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-slate-900"
          >
            {bug.name}
          </h2>

          <div className="mt-1 flex items-center justify-center gap-3 text-xs sm:text-sm font-medium text-slate-700">
            <span className="inline-flex items-center gap-1">
              <TraitIcon name={bug.traits[0].icon} className="w-4 h-4 text-amber-600" />
              <span>{bug.traits[0].label}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <TraitIcon name={bug.traits[1].icon} className="w-4 h-4 text-emerald-700" />
              <span>{bug.traits[1].label}</span>
            </span>
          </div>
        </div>

        {/* Fact + Optional Bonus Quiz */}
        <div className="p-5 space-y-4">
          <div className="space-y-2.5 text-center">
            <p className="text-base sm:text-lg leading-snug font-semibold text-slate-800">
              {bug.shortFact}
            </p>
            <button
              type="button"
              onClick={triggerReadFact}
              className={`min-h-[42px] px-4 py-1.5 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                voiceState !== 'idle'
                  ? 'bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
              }`}
            >
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>
                {voiceState === 'loading'
                  ? 'Loading voice...'
                  : voiceState === 'speaking'
                    ? 'Reading...'
                    : 'Read to Me'}
              </span>
            </button>
          </div>

          {/* Optional Bonus Question for +50 Extra Points */}
          {!alreadyAnsweredQuiz && (
            <div className="bg-[#F8F7F3] rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <HelpCircle className="w-4 h-4 text-amber-600" />
                  <span>Bonus Question · +50 Points!</span>
                </span>
                <button
                  type="button"
                  onClick={triggerReadQuiz}
                  aria-label="Read question aloud"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Read</span>
                </button>
              </div>

              <p className="text-sm sm:text-base font-bold text-slate-900">
                {bug.quiz.question}
              </p>

              <div className="grid grid-cols-1 gap-2">
                {bug.quiz.options.map((opt, idx) => {
                  const i = idx as 0 | 1;
                  const isChosen = selectedOption === i;
                  const isCorrect = i === bug.quiz.correctIndex;
                  let btnStyle =
                    'bg-white hover:bg-amber-50 border-slate-200 text-slate-900';

                  if (selectedOption !== null) {
                    if (isCorrect) {
                      btnStyle =
                        'bg-emerald-100 border-emerald-500 text-emerald-950';
                    } else if (isChosen) {
                      btnStyle =
                        'bg-rose-50 border-rose-300 text-rose-900';
                    } else {
                      btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleSelectOption(i)}
                      className={`min-h-[46px] px-4 py-2 rounded-xl border-2 text-left text-sm sm:text-base font-semibold transition-colors cursor-pointer ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <p
                  className={`text-sm font-semibold ${
                    selectedOption === bug.quiz.correctIndex
                      ? 'text-emerald-800'
                      : 'text-slate-700'
                  }`}
                >
                  {selectedOption === bug.quiz.correctIndex
                    ? `+50 Bonus! ${bug.quiz.funnyPraise}`
                    : bug.quiz.gentleRetry}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="w-full min-h-[50px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-display text-xl font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Check className="w-5 h-5" />
            <span>Keep Exploring</span>
          </button>
        </div>
      </div>
    </div>
  );
};
