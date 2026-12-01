import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Feather,
  Gift,
  Lock,
  Search,
  SlidersHorizontal,
  Star,
  Wand2,
} from 'lucide-react';
import { BugapediaModal } from './components/BugapediaModal';
import { DiscoveryModal } from './components/DiscoveryModal';
import { GameCanvas } from './components/GameCanvas';
import { PointsShopModal } from './components/PointsShopModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { VirtualThumbstick } from './components/VirtualThumbstick';
import {
  DEFAULT_AVATAR,
  DEFAULT_SETTINGS,
  GADGET_ITEMS,
  ROBOT_BUGS,
  STARTER_ZONES,
  ZONE_ORDER,
  ZONES,
} from './data/gameWorld';
import {
  CapeId,
  CollectibleSpark,
  GadgetId,
  GameState,
  GlassesId,
  HatId,
  PetId,
  PlayerSettings,
  RobotBug,
  SaveData,
  UpgradeId,
  ZoneId,
} from './types/game';
import { soundEngine, stopSpeaking } from './utils/audio';

const STORAGE_KEY = 'robobug_explorer_save_v2';

function createDefaultSave(): SaveData {
  return {
    points: 0,
    collectedBugIds: [],
    collectedSparkIds: [],
    answeredQuizBugIds: [],
    unlockedZones: [...STARTER_ZONES],
    ownedGadgets: ['bubble'],
    equippedGadget: 'bubble',
    ownedUpgrades: [],
    ownedHats: ['none'],
    ownedGlasses: ['none'],
    ownedCapes: ['none'],
    ownedColors: ['#FBBF24'],
    ownedPets: ['none'],
    avatar: { ...DEFAULT_AVATAR },
    currentZone: 'garden',
    settings: { ...DEFAULT_SETTINGS },
  };
}

function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('robobug_explorer_save_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const ownedGadgets: GadgetId[] = Array.isArray(parsed.ownedGadgets)
      ? Array.from(new Set<GadgetId>(['bubble', ...parsed.ownedGadgets]))
      : ['bubble'];
    return {
      ...fallback,
      ...parsed,
      ownedGadgets,
      equippedGadget: parsed.equippedGadget ?? 'bubble',
      unlockedZones:
        Array.isArray(parsed.unlockedZones) && parsed.unlockedZones.length > 0
          ? parsed.unlockedZones
          : fallback.unlockedZones,
      avatar: {
        ...DEFAULT_AVATAR,
        ...(parsed.avatar ?? {}),
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const initialSave = useRef<SaveData>(loadSaveData());

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [points, setPoints] = useState<number>(initialSave.current.points);
  const [currentZone, setCurrentZone] = useState<ZoneId>(
    initialSave.current.currentZone
  );
  const [spawnOverride, setSpawnOverride] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [collectedBugIds, setCollectedBugIds] = useState<string[]>(
    initialSave.current.collectedBugIds
  );
  const [collectedSparkIds, setCollectedSparkIds] = useState<string[]>(
    initialSave.current.collectedSparkIds
  );
  const [answeredQuizBugIds, setAnsweredQuizBugIds] = useState<string[]>(
    initialSave.current.answeredQuizBugIds
  );
  const [unlockedZones, setUnlockedZones] = useState<ZoneId[]>(
    initialSave.current.unlockedZones
  );
  const [ownedGadgets, setOwnedGadgets] = useState<GadgetId[]>(
    initialSave.current.ownedGadgets
  );
  const [equippedGadget, setEquippedGadget] = useState<GadgetId | null>(
    initialSave.current.equippedGadget
  );
  const [ownedUpgrades, setOwnedUpgrades] = useState<UpgradeId[]>(
    initialSave.current.ownedUpgrades
  );
  const [ownedHats, setOwnedHats] = useState<HatId[]>(
    initialSave.current.ownedHats
  );
  const [ownedGlasses, setOwnedGlasses] = useState<GlassesId[]>(
    initialSave.current.ownedGlasses
  );
  const [ownedCapes, setOwnedCapes] = useState<CapeId[]>(
    initialSave.current.ownedCapes
  );
  const [ownedColors, setOwnedColors] = useState<string[]>(
    initialSave.current.ownedColors
  );
  const [ownedPets, setOwnedPets] = useState<PetId[]>(
    initialSave.current.ownedPets
  );
  const [avatar, setAvatar] = useState(initialSave.current.avatar);
  const [settings, setSettings] = useState<PlayerSettings>(
    initialSave.current.settings
  );

  const [discoveredBug, setDiscoveredBug] = useState<RobotBug | null>(null);
  const [nearbyBug, setNearbyBug] = useState<RobotBug | null>(null);
  const [returnStateAfterModal, setReturnStateAfterModal] =
    useState<GameState>('PLAYING');

  const thumbstickVectorRef = useRef<{ dx: number; dy: number }>({
    dx: 0,
    dy: 0,
  });
  const hopTriggerRef = useRef<boolean>(false);
  const scanTriggerRef = useRef<boolean>(false);
  const gadgetTriggerRef = useRef<boolean>(false);

  // Persist save data automatically
  useEffect(() => {
    try {
      const payload: SaveData = {
        points,
        collectedBugIds,
        collectedSparkIds,
        answeredQuizBugIds,
        unlockedZones,
        ownedGadgets,
        equippedGadget,
        ownedUpgrades,
        ownedHats,
        ownedGlasses,
        ownedCapes,
        ownedColors,
        ownedPets,
        avatar,
        currentZone,
        settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [
    points,
    collectedBugIds,
    collectedSparkIds,
    answeredQuizBugIds,
    unlockedZones,
    ownedGadgets,
    equippedGadget,
    ownedUpgrades,
    ownedHats,
    ownedGlasses,
    ownedCapes,
    ownedColors,
    ownedPets,
    avatar,
    currentZone,
    settings,
  ]);

  useEffect(() => {
    soundEngine.setAmbientMusic(
      settings.musicEnabled && gameState !== 'TITLE_MENU'
    );
  }, [settings.musicEnabled, gameState]);

  const handleStartGame = () => {
    soundEngine.unlock();
    soundEngine.playCollectSpark(settings.soundEnabled, 0);
    setGameState('PLAYING');
  };

  const handleDiscoverBug = useCallback((bug: RobotBug) => {
    setCollectedBugIds((prev) => {
      if (prev.includes(bug.id)) return prev;
      setPoints((pts) => pts + 50);
      return [...prev, bug.id];
    });
    setNearbyBug(null);
    setDiscoveredBug(bug);
    setGameState('DISCOVERY_MODAL');
  }, []);

  const handleAnswerQuizCorrect = useCallback((bugId: string) => {
    setAnsweredQuizBugIds((prev) => {
      if (prev.includes(bugId)) return prev;
      setPoints((pts) => pts + 50);
      return [...prev, bugId];
    });
  }, []);

  const handleCollectSpark = useCallback((spark: CollectibleSpark) => {
    setCollectedSparkIds((prev) => {
      if (prev.includes(spark.id)) return prev;
      setPoints((pts) => pts + 10);
      return [...prev, spark.id];
    });
  }, []);

  const handleBotBump = useCallback(() => {
    setPoints((pts) => Math.max(0, pts - 5));
  }, []);

  const handleBotBonked = useCallback(() => {
    setPoints((pts) => pts + 15);
  }, []);

  const handleBonusPoints = useCallback((amount: number) => {
    if (amount <= 0) return;
    setPoints((pts) => pts + amount);
  }, []);

  const handleEnterPortal = useCallback(
    (targetZone: ZoneId, targetSpawn: { x: number; y: number }) => {
      setSpawnOverride(targetSpawn);
      setCurrentZone(targetZone);
    },
    []
  );

  const handleSwitchZone = (zone: ZoneId) => {
    if (!unlockedZones.includes(zone)) {
      soundEngine.unlock();
      setReturnStateAfterModal('PLAYING');
      setGameState('SHOP_OPEN');
      return;
    }
    if (zone === currentZone) return;
    soundEngine.unlock();
    soundEngine.playPortalTravel(settings.soundEnabled);
    setSpawnOverride(null);
    setCurrentZone(zone);
  };

  // Star Prize Chest Handlers
  const handleUnlockZone = (zone: ZoneId, cost: number) => {
    if (unlockedZones.includes(zone) || points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setUnlockedZones((z) => [...z, zone]);
  };

  const handleBuyOrEquipGadget = (id: GadgetId, cost: number) => {
    if (ownedGadgets.includes(id)) {
      soundEngine.playUiPop(settings.soundEnabled);
      setEquippedGadget(id);
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedGadgets((g) => [...g, id]);
    setEquippedGadget(id);
  };

  const handleBuyUpgrade = (id: UpgradeId, cost: number) => {
    if (ownedUpgrades.includes(id) || points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedUpgrades((u) => [...u, id]);
  };

  const handleBuyOrEquipHat = (id: HatId, cost: number) => {
    if (ownedHats.includes(id)) {
      soundEngine.playUiPop(settings.soundEnabled);
      setAvatar((a) => ({ ...a, hat: id }));
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedHats((h) => [...h, id]);
    setAvatar((a) => ({ ...a, hat: id }));
  };

  const handleBuyOrEquipGlasses = (id: GlassesId, cost: number) => {
    if (ownedGlasses.includes(id)) {
      soundEngine.playUiPop(settings.soundEnabled);
      setAvatar((a) => ({ ...a, glasses: id }));
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedGlasses((g) => [...g, id]);
    setAvatar((a) => ({ ...a, glasses: id }));
  };

  const handleBuyOrEquipCape = (id: CapeId, cost: number) => {
    if (ownedCapes.includes(id)) {
      soundEngine.playUiPop(settings.soundEnabled);
      setAvatar((a) => ({ ...a, cape: id }));
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedCapes((c) => [...c, id]);
    setAvatar((a) => ({ ...a, cape: id }));
  };

  const handleBuyOrEquipColor = (color: string, cost: number) => {
    if (ownedColors.includes(color)) {
      soundEngine.playUiPop(settings.soundEnabled);
      setAvatar((a) => ({ ...a, outfitColor: color }));
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    setPoints((p) => p - cost);
    setOwnedColors((c) => [...c, color]);
    setAvatar((a) => ({ ...a, outfitColor: color }));
  };

  const handleBuyOrEquipPet = (id: PetId, cost: number) => {
    if (ownedPets.includes(id)) {
      soundEngine.playPetSound(settings.soundEnabled, id);
      setAvatar((a) => ({ ...a, pet: id }));
      return;
    }
    if (points < cost) return;
    soundEngine.playGiftOpen(settings.soundEnabled);
    soundEngine.playPetSound(settings.soundEnabled, id);
    setPoints((p) => p - cost);
    setOwnedPets((p) => [...p, id]);
    setAvatar((a) => ({ ...a, pet: id }));
  };

  const handleResetProgress = () => {
    stopSpeaking();
    const fresh = createDefaultSave();
    setPoints(fresh.points);
    setCollectedBugIds(fresh.collectedBugIds);
    setCollectedSparkIds(fresh.collectedSparkIds);
    setAnsweredQuizBugIds(fresh.answeredQuizBugIds);
    setUnlockedZones(fresh.unlockedZones);
    setOwnedGadgets(fresh.ownedGadgets);
    setEquippedGadget(fresh.equippedGadget);
    setOwnedUpgrades(fresh.ownedUpgrades);
    setOwnedHats(fresh.ownedHats);
    setOwnedGlasses(fresh.ownedGlasses);
    setOwnedCapes(fresh.ownedCapes);
    setOwnedColors(fresh.ownedColors);
    setOwnedPets(fresh.ownedPets);
    setAvatar(fresh.avatar);
    setSpawnOverride(null);
    setCurrentZone('garden');
    setDiscoveredBug(null);
    setNearbyBug(null);
  };

  const handleThumbVector = useCallback((dx: number, dy: number) => {
    thumbstickVectorRef.current = { dx, dy };
  }, []);

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        collectedCount={collectedBugIds.length}
        points={points}
        onStart={handleStartGame}
        onOpenGuide={() => {
          setReturnStateAfterModal('TITLE_MENU');
          setGameState('GUIDE_OPEN');
        }}
        onOpenSettings={() => {
          setReturnStateAfterModal('TITLE_MENU');
          setGameState('SETTINGS_OPEN');
        }}
      />
    );
  }

  const equippedGadgetMeta = GADGET_ITEMS.find((g) => g.id === equippedGadget);

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#F8F7F3] select-none">
      {/* Compact Top HUD Bar (<= 54px) with Point Bank + Use Points button */}
      <header className="fixed top-0 left-0 right-0 z-30 h-[54px] px-2.5 sm:px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-2">
        {/* Scrollable Zone Tabs */}
        <nav
          aria-label="World Zones"
          className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto min-w-0"
        >
          {ZONE_ORDER.map((zId) => {
            const z = ZONES[zId];
            const isUnlocked = unlockedZones.includes(zId);
            return (
              <button
                key={zId}
                type="button"
                onClick={() => handleSwitchZone(zId)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                  currentZone === zId
                    ? 'bg-white text-slate-900 shadow-xs'
                    : isUnlocked
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {!isUnlocked && <Lock className="w-3 h-3" />}
                <span>{z.shortName}</span>
              </button>
            );
          })}
        </nav>

        {/* Star Bank + Prize Chest button + Bugs + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center bg-amber-50 border border-amber-200 rounded-xl p-0.5 pl-2.5 gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-amber-900 tabular-nums whitespace-nowrap">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600 shrink-0" />
              <span>{points}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiPop(settings.soundEnabled);
                setReturnStateAfterModal('PLAYING');
                setGameState('SHOP_OPEN');
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Prize Chest</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiPop(settings.soundEnabled);
              setReturnStateAfterModal('PLAYING');
              setGameState('GUIDE_OPEN');
            }}
            aria-label="Open Bugapedia"
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {collectedBugIds.length}/{ROBOT_BUGS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiPop(settings.soundEnabled);
              setReturnStateAfterModal('PLAYING');
              setGameState('SETTINGS_OPEN');
            }}
            aria-label="Calm Options"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 2D Interactive Map */}
      <main className="w-full h-full pt-[54px]">
        <GameCanvas
          zoneId={currentZone}
          spawnOverride={spawnOverride}
          paused={gameState !== 'PLAYING'}
          collectedBugIds={collectedBugIds}
          collectedSparkIds={collectedSparkIds}
          unlockedZones={unlockedZones}
          equippedGadget={equippedGadget}
          ownedUpgrades={ownedUpgrades}
          avatar={avatar}
          cozyShieldMode={settings.cozyShieldMode}
          soundEnabled={settings.soundEnabled}
          thumbstickVectorRef={thumbstickVectorRef}
          hopTriggerRef={hopTriggerRef}
          scanTriggerRef={scanTriggerRef}
          gadgetTriggerRef={gadgetTriggerRef}
          onNearbyBugChange={setNearbyBug}
          onDiscoverBug={handleDiscoverBug}
          onCollectSpark={handleCollectSpark}
          onBotBump={handleBotBump}
          onBotBonked={handleBotBonked}
          onBonusPoints={handleBonusPoints}
          onEnterPortal={handleEnterPortal}
        />
      </main>

      {/* Bottom Thumb-Zone Controls */}
      {gameState === 'PLAYING' && (
        <>
          <div className="fixed bottom-5 left-5 z-20">
            <VirtualThumbstick onVectorChange={handleThumbVector} />
          </div>

          <div className="fixed bottom-6 right-5 z-20 flex items-end gap-2.5">
            {equippedGadgetMeta && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  gadgetTriggerRef.current = true;
                }}
                style={{ backgroundColor: equippedGadgetMeta.color }}
                className="min-h-[60px] px-4 py-2.5 rounded-full active:scale-95 text-slate-950 border-2 border-slate-900 shadow-md font-display text-base font-bold flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap"
              >
                <Wand2 className="w-5 h-5 shrink-0" />
                <span>{equippedGadgetMeta.name.split(' ')[0]}</span>
              </button>
            )}

            {nearbyBug ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  scanTriggerRef.current = true;
                }}
                className="min-h-[64px] min-w-[116px] px-5 py-3 rounded-full bg-amber-500 hover:bg-amber-600 active:scale-95 text-white border-2 border-slate-900 shadow-md font-display text-lg font-bold flex items-center justify-center gap-2 transition-transform cursor-pointer whitespace-nowrap"
              >
                <Search className="w-5 h-5" />
                <span>Scan Bug</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  hopTriggerRef.current = true;
                }}
                className="min-h-[64px] min-w-[92px] px-5 py-3 rounded-full bg-white/95 hover:bg-white active:scale-95 text-slate-900 border-2 border-slate-800 shadow-md font-display text-lg font-bold flex items-center justify-center gap-2 transition-transform cursor-pointer whitespace-nowrap"
              >
                <Feather className="w-5 h-5 text-emerald-700" />
                <span>Hop</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Modals */}
      {gameState === 'DISCOVERY_MODAL' && discoveredBug && (
        <DiscoveryModal
          bug={discoveredBug}
          autoReadAloud={settings.autoReadAloud}
          soundEnabled={settings.soundEnabled}
          alreadyAnsweredQuiz={answeredQuizBugIds.includes(discoveredBug.id)}
          totalCollected={collectedBugIds.length}
          totalBugs={ROBOT_BUGS.length}
          onAnswerQuizCorrect={handleAnswerQuizCorrect}
          onClose={() => {
            setDiscoveredBug(null);
            setGameState('PLAYING');
          }}
        />
      )}

      {gameState === 'SHOP_OPEN' && (
        <PointsShopModal
          points={points}
          soundEnabled={settings.soundEnabled}
          unlockedZones={unlockedZones}
          ownedGadgets={ownedGadgets}
          equippedGadget={equippedGadget}
          ownedUpgrades={ownedUpgrades}
          ownedHats={ownedHats}
          ownedGlasses={ownedGlasses}
          ownedCapes={ownedCapes}
          ownedColors={ownedColors}
          ownedPets={ownedPets}
          avatar={avatar}
          onUnlockZone={handleUnlockZone}
          onVisitZone={(z) => {
            setSpawnOverride(null);
            setCurrentZone(z);
          }}
          onBuyOrEquipGadget={handleBuyOrEquipGadget}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyOrEquipHat={handleBuyOrEquipHat}
          onBuyOrEquipGlasses={handleBuyOrEquipGlasses}
          onBuyOrEquipCape={handleBuyOrEquipCape}
          onBuyOrEquipColor={handleBuyOrEquipColor}
          onBuyOrEquipPet={handleBuyOrEquipPet}
          onClose={() => setGameState(returnStateAfterModal)}
        />
      )}

      {gameState === 'GUIDE_OPEN' && (
        <BugapediaModal
          collectedBugIds={collectedBugIds}
          unlockedZones={unlockedZones}
          soundEnabled={settings.soundEnabled}
          onClose={() => setGameState(returnStateAfterModal)}
          onJumpToZone={(zone) => {
            setSpawnOverride(null);
            setCurrentZone(zone);
            setGameState('PLAYING');
          }}
          onOpenShop={() => {
            setReturnStateAfterModal('PLAYING');
            setGameState('SHOP_OPEN');
          }}
        />
      )}

      {gameState === 'SETTINGS_OPEN' && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={setSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setGameState(returnStateAfterModal)}
        />
      )}
    </div>
  );
}
