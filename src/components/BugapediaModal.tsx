import React, { useEffect, useState } from 'react';
import { Award, Lock, Volume2, X } from 'lucide-react';
import { ROBOT_BUGS, ZONE_ORDER, ZONES } from '../data/gameWorld';
import { RobotBug, ZoneId } from '../types/game';
import { soundEngine, speakFact, stopSpeaking } from '../utils/audio';
import { BugSvg } from './BugSvg';
import { TraitIcon } from './TraitIcon';

interface BugapediaModalProps {
  collectedBugIds: string[];
  unlockedZones: ZoneId[];
  soundEnabled: boolean;
  onClose: () => void;
  onJumpToZone: (zone: ZoneId) => void;
  onOpenShop: () => void;
}

export const BugapediaModal: React.FC<BugapediaModalProps> = ({
  collectedBugIds,
  unlockedZones,
  soundEnabled,
  onClose,
  onJumpToZone,
  onOpenShop,
}) => {
  const [selectedZone, setSelectedZone] = useState<'all' | ZoneId>('all');
  const [activeBug, setActiveBug] = useState<RobotBug | null>(null);
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'speaking'>('idle');

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const collectedSet = new Set(collectedBugIds);
  const unlockedSet = new Set(unlockedZones);
  const allCollected = collectedBugIds.length === ROBOT_BUGS.length;

  const visibleZones =
    selectedZone === 'all'
      ? ZONE_ORDER
      : ZONE_ORDER.filter((z) => z === selectedZone);

  const handleTapBug = (bug: RobotBug, isFound: boolean) => {
    if (!isFound) {
      stopSpeaking();
      setVoiceState('idle');
      setActiveBug(bug);
      return;
    }
    soundEngine.playCollectSpark(soundEnabled, 2);
    setActiveBug(bug);
    speakFact(
      `${bug.name}. ${bug.shortFact}`,
      () => setVoiceState('speaking'),
      () => setVoiceState('idle'),
      () => setVoiceState('loading')
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bugapedia Field Guide"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
    >
      <div className="w-full max-w-4xl h-[92dvh] sm:h-[86dvh] bg-[#F8F7F3] rounded-t-3xl sm:rounded-3xl border border-slate-200 flex flex-col overflow-hidden shadow-lg">
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Bugapedia
            </h2>
            <p className="text-sm text-slate-600 tabular-nums">
              {collectedBugIds.length} of {ROBOT_BUGS.length} Robot Bugs Found
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            aria-label="Close Bug Book"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Zone Filter Tabs */}
        <div className="bg-white px-5 py-2.5 border-b border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiPop(soundEnabled);
              setSelectedZone('all');
            }}
            className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedZone === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Worlds
          </button>
          {ZONE_ORDER.map((zId) => (
            <button
              key={zId}
              type="button"
              onClick={() => {
                soundEngine.playUiPop(soundEnabled);
                setSelectedZone(zId);
              }}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                selectedZone === zId
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {!unlockedSet.has(zId) && <Lock className="w-3.5 h-3.5" />}
              <span>{ZONES[zId].shortName}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {allCollected && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <Award className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Ultimate Bug Explorer!
                </h3>
                <p className="text-sm text-slate-700">
                  You found every single robot bug across all 7 maze worlds!
                </p>
              </div>
            </div>
          )}

          {/* Active Bug Spotlight */}
          {activeBug && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
              <div
                className="w-24 h-24 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: ZONES[activeBug.zone].floorColor }}
              >
                <BugSvg
                  bug={activeBug}
                  size={84}
                  silhouette={!collectedSet.has(activeBug.id)}
                />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  {collectedSet.has(activeBug.id) ? activeBug.name : 'Mystery Bug'}
                </h3>
                <p className="mt-1 text-base text-slate-700">
                  {collectedSet.has(activeBug.id)
                    ? activeBug.shortFact
                    : `Hint: ${activeBug.hint}`}
                </p>
              </div>
              {collectedSet.has(activeBug.id) ? (
                <button
                  type="button"
                  onClick={() => handleTapBug(activeBug, true)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                    voiceState !== 'idle'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>
                    {voiceState === 'loading'
                      ? 'Loading voice...'
                      : voiceState === 'speaking'
                        ? 'Reading...'
                        : 'Read to Me'}
                  </span>
                </button>
              ) : unlockedSet.has(activeBug.zone) ? (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToZone(activeBug.zone);
                    onClose();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Go to {ZONES[activeBug.zone].shortName}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShop();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold hover:bg-amber-500 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open in Prize Chest
                </button>
              )}
            </div>
          )}

          {/* Zone Sections */}
          {visibleZones.map((zoneId) => {
            const zone = ZONES[zoneId];
            const isZoneUnlocked = unlockedSet.has(zoneId);
            const bugs = ROBOT_BUGS.filter((b) => b.zone === zoneId);
            const foundInZone = bugs.filter((b) => collectedSet.has(b.id)).length;

            return (
              <section key={zoneId} className="space-y-3">
                {/* Zone Banner Header */}
                <div className="relative h-28 sm:h-32 rounded-2xl overflow-hidden border border-slate-200 bg-slate-200">
                  <img
                    src={zone.bannerImage}
                    alt={zone.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${
                      isZoneUnlocked ? '' : 'grayscale-[55%] opacity-80'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/35 to-transparent flex items-end justify-between p-4">
                    <div>
                      <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                        {!isZoneUnlocked && <Lock className="w-4 h-4 text-amber-300" />}
                        <span>{zone.name}</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-100">
                        {isZoneUnlocked
                          ? zone.subtitle
                          : `Open in Prize Chest with ${zone.unlockCost} Stars`}
                      </p>
                    </div>
                    <div className="text-right text-white">
                      <span className="font-display text-lg font-bold tabular-nums">
                        {foundInZone}/{bugs.length}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bugs Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bugs.map((bug) => {
                    const isFound = collectedSet.has(bug.id);
                    return (
                      <button
                        key={bug.id}
                        type="button"
                        onClick={() => handleTapBug(bug, isFound)}
                        className="text-left bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 p-4 flex items-center gap-4 transition-colors cursor-pointer min-h-[96px]"
                      >
                        <div
                          className="w-16 h-16 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: zone.floorColor }}
                        >
                          <BugSvg bug={bug} size={58} silhouette={!isFound} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="font-display text-lg font-bold text-slate-900 truncate">
                            {isFound ? bug.name : 'Mystery Bug'}
                          </h4>
                          {isFound ? (
                            <>
                              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mt-0.5">
                                <span className="inline-flex items-center gap-1">
                                  <TraitIcon name={bug.traits[0].icon} className="w-3.5 h-3.5" />
                                  <span>{bug.traits[0].label}</span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <TraitIcon name={bug.traits[1].icon} className="w-3.5 h-3.5" />
                                  <span>{bug.traits[1].label}</span>
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-slate-700 line-clamp-2">
                                {bug.shortFact}
                              </p>
                            </>
                          ) : (
                            <p className="mt-1 text-sm text-slate-500">
                              {bug.hint}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
