import React, { useState } from 'react';
import {
  Check,
  Compass,
  Gift,
  Sparkles,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import {
  CAPE_ITEMS,
  GADGET_ITEMS,
  GLASSES_ITEMS,
  HAT_ITEMS,
  OUTFIT_COLORS,
  PET_ITEMS,
  ROBOT_BUGS,
  UPGRADE_ITEMS,
  ZONE_ORDER,
  ZONES,
} from '../data/gameWorld';
import {
  AvatarConfig,
  CapeId,
  GadgetId,
  GlassesId,
  HatId,
  PetId,
  UpgradeId,
  ZoneId,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { AvatarPreviewSvg } from './AvatarPreviewSvg';

type PrizeTab = 'gadgets' | 'maps' | 'avatar' | 'pets';

interface PointsShopModalProps {
  points: number;
  soundEnabled?: boolean;
  unlockedZones: ZoneId[];
  ownedGadgets: GadgetId[];
  equippedGadget: GadgetId | null;
  ownedUpgrades: UpgradeId[];
  ownedHats: HatId[];
  ownedGlasses: GlassesId[];
  ownedCapes: CapeId[];
  ownedColors: string[];
  ownedPets: PetId[];
  avatar: AvatarConfig;
  onUnlockZone: (zone: ZoneId, cost: number) => void;
  onVisitZone: (zone: ZoneId) => void;
  onBuyOrEquipGadget: (id: GadgetId, cost: number) => void;
  onBuyUpgrade: (id: UpgradeId, cost: number) => void;
  onBuyOrEquipHat: (id: HatId, cost: number) => void;
  onBuyOrEquipGlasses: (id: GlassesId, cost: number) => void;
  onBuyOrEquipCape: (id: CapeId, cost: number) => void;
  onBuyOrEquipColor: (color: string, cost: number) => void;
  onBuyOrEquipPet: (id: PetId, cost: number) => void;
  onClose: () => void;
}

function StarProgressBar({ current, target }: { current: number; target: number }) {
  const pct = target <= 0 ? 100 : Math.min(100, Math.round((current / target) * 100));
  const remaining = Math.max(0, target - current);

  return (
    <div className="space-y-1">
      <div className="w-full h-2.5 bg-amber-100 rounded-full overflow-hidden border border-amber-200/80">
        <div
          className="h-full bg-amber-400 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs font-semibold text-amber-900 tabular-nums">
        {remaining === 0
          ? `${target} ⭐ Gift Ready!`
          : `${current} / ${target} ⭐ · ${remaining} more ${remaining === 1 ? 'star' : 'stars'}`}
      </p>
    </div>
  );
}

export const PointsShopModal: React.FC<PointsShopModalProps> = ({
  points,
  soundEnabled = true,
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
  onUnlockZone,
  onVisitZone,
  onBuyOrEquipGadget,
  onBuyUpgrade,
  onBuyOrEquipHat,
  onBuyOrEquipGlasses,
  onBuyOrEquipCape,
  onBuyOrEquipColor,
  onBuyOrEquipPet,
  onClose,
}) => {
  const [tab, setTab] = useState<PrizeTab>('gadgets');
  const [openedBanner, setOpenedBanner] = useState<string | null>(null);
  const unlockedSet = new Set(unlockedZones);

  const celebrateGift = (giftName: string) => {
    setOpenedBanner(`Yay! You opened ${giftName}!`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Star Prize Chest"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-5"
    >
      <div className="w-full max-w-4xl h-[93dvh] sm:h-[88dvh] bg-[#F8F7F3] rounded-t-3xl sm:rounded-3xl border border-slate-200 flex flex-col overflow-hidden shadow-lg">
        {/* Header with Cheerful Star Bank */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5" />
              </span>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Star Prize Chest
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-base font-bold text-amber-900 bg-amber-100 px-3 py-1 rounded-xl tabular-nums">
              <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
              {points} Stars
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiPop(soundEnabled);
              onClose();
            }}
            aria-label="Close Star Prize Chest"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Calm Reassurance Strip */}
        <div className="bg-amber-50/85 px-5 py-2 border-b border-amber-200/70 flex items-center justify-between gap-3 shrink-0 flex-wrap">
          <p className="text-xs sm:text-sm font-medium text-amber-950">
            Collect stars in the mazes to open free gifts — never spends real money, just fun unlocks!
          </p>
          {openedBanner && (
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              {openedBanner}
            </span>
          )}
        </div>

        {/* Simple 4-Tab Bar */}
        <div className="bg-white px-4 py-2.5 border-b border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              { id: 'gadgets', label: 'Toy Gadgets' },
              { id: 'maps', label: 'Maze Worlds' },
              { id: 'avatar', label: 'Dress Up' },
              { id: 'pets', label: 'Helper Pets' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playUiPop(soundEnabled);
                setTab(item.id);
              }}
              className={`min-h-[42px] px-4 py-1.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {tab === 'gadgets' && (
            <>
              <section className="space-y-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Patrol-Bot Nap Toys
                  </h3>
                  <p className="text-sm text-slate-600">
                    Hit any patrol bot with a toy to send it into a funny 30-second snooze and earn +15 Stars!
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {GADGET_ITEMS.map((item) => {
                    const owned = ownedGadgets.includes(item.id);
                    const equipped = equippedGadget === item.id;
                    const readyToOpen = points >= item.cost;

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3.5"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="w-12 h-12 rounded-xl border-2 border-slate-800 flex items-center justify-center shrink-0 text-slate-900 font-display font-bold"
                            style={{ backgroundColor: item.color }}
                          >
                            <Wand2 className="w-6 h-6 text-slate-900" />
                          </div>
                          <div>
                            <h4 className="font-display text-lg font-bold text-slate-900">
                              {item.name}
                            </h4>
                            <p className="text-sm text-slate-600 mt-0.5">
                              {item.desc}
                            </p>
                          </div>
                        </div>

                        {!owned && (
                          <StarProgressBar current={points} target={item.cost} />
                        )}

                        <button
                          type="button"
                          disabled={!owned && !readyToOpen}
                          onClick={() => {
                            if (!owned && readyToOpen) celebrateGift(item.name);
                            onBuyOrEquipGadget(item.id, item.cost);
                          }}
                          className={`w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                            equipped
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-pointer'
                              : owned
                                ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                                : readyToOpen
                                  ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
                                  : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>Holding Now</span>
                            </>
                          ) : owned ? (
                            <span>Hold This Toy</span>
                          ) : readyToOpen ? (
                            <>
                              <Gift className="w-4 h-4" />
                              <span>Open Gift!</span>
                            </>
                          ) : (
                            <span className="tabular-nums">
                              Needs {item.cost} Stars
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Explorer Boost Gifts
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {UPGRADE_ITEMS.map((up) => {
                    const owned = ownedUpgrades.includes(up.id);
                    const readyToOpen = points >= up.cost;
                    return (
                      <div
                        key={up.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h4 className="font-display text-lg font-bold text-slate-900">
                            {up.name}
                          </h4>
                          <p className="text-sm text-slate-600">{up.desc}</p>
                        </div>

                        {!owned && (
                          <StarProgressBar current={points} target={up.cost} />
                        )}

                        <button
                          type="button"
                          disabled={owned || !readyToOpen}
                          onClick={() => {
                            if (!owned && readyToOpen) celebrateGift(up.name);
                            onBuyUpgrade(up.id, up.cost);
                          }}
                          className={`w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap ${
                            owned
                              ? 'bg-emerald-100 text-emerald-900 cursor-default'
                              : readyToOpen
                                ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
                                : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {owned ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>Gift Active</span>
                            </>
                          ) : readyToOpen ? (
                            <>
                              <Gift className="w-4 h-4" />
                              <span>Open Gift!</span>
                            </>
                          ) : (
                            <span className="tabular-nums">Needs {up.cost} Stars</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {tab === 'maps' && (
            <section className="space-y-3">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Open New Maze Worlds
                </h3>
                <p className="text-sm text-slate-600">
                  Each giant maze world hides 8 new robot bugs, snacks, jump pads, and silly patrol bots!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {ZONE_ORDER.map((zId) => {
                  const zone = ZONES[zId];
                  const isUnlocked = unlockedSet.has(zId);
                  const bugCount = ROBOT_BUGS.filter((b) => b.zone === zId).length;
                  const readyToOpen = points >= zone.unlockCost;

                  return (
                    <div
                      key={zId}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
                    >
                      <div className="relative h-32 bg-slate-200">
                        <img
                          src={zone.bannerImage}
                          alt={zone.name}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-cover ${
                            isUnlocked ? '' : 'grayscale-[30%] opacity-90'
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent flex items-end justify-between p-3.5">
                          <div>
                            <h4 className="font-display text-lg font-bold text-white">
                              {zone.name}
                            </h4>
                            <p className="text-xs text-slate-100">
                              {bugCount} Robot Bugs
                            </p>
                          </div>
                          {!isUnlocked && (
                            <span className="w-8 h-8 rounded-lg bg-amber-300 text-amber-950 flex items-center justify-center">
                              <Gift className="w-4 h-4" />
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <p className="text-sm text-slate-600">{zone.subtitle}</p>
                        {!isUnlocked && (
                          <StarProgressBar current={points} target={zone.unlockCost} />
                        )}
                        {isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playPortalTravel(soundEnabled);
                              onVisitZone(zId);
                              onClose();
                            }}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            <Compass className="w-4 h-4" />
                            <span>Visit {zone.shortName}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!readyToOpen}
                            onClick={() => {
                              if (readyToOpen) celebrateGift(zone.name);
                              onUnlockZone(zId, zone.unlockCost);
                            }}
                            className={`w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-2 tabular-nums whitespace-nowrap ${
                              readyToOpen
                                ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
                                : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Gift className="w-4 h-4" />
                            <span>
                              {readyToOpen
                                ? 'Open World Gift!'
                                : `Needs ${zone.unlockCost} Stars`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {tab === 'avatar' && (
            <div className="space-y-6">
              {/* Live Avatar Preview Banner */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4">
                <div className="w-28 h-28 rounded-2xl bg-[#DCEAD5] flex items-center justify-center shrink-0">
                  <AvatarPreviewSvg avatar={avatar} size={108} />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Your Explorer Look
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Open goofy hats, silly glasses, capes, and outfit colors! Your explorer wears them right inside every maze.
                  </p>
                </div>
              </div>

              {/* Hats */}
              <section className="space-y-2.5">
                <h4 className="font-display text-lg font-bold text-slate-900">
                  Funny Hats
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {HAT_ITEMS.map((hat) => {
                    const owned = ownedHats.includes(hat.id);
                    const equipped = avatar.hat === hat.id;
                    const readyToOpen = points >= hat.cost;
                    return (
                      <button
                        key={hat.id}
                        type="button"
                        disabled={!owned && !readyToOpen}
                        onClick={() => {
                          if (!owned && readyToOpen) celebrateGift(hat.name);
                          onBuyOrEquipHat(hat.id, hat.cost);
                        }}
                        className={`p-3 rounded-2xl border text-left transition-colors min-h-[82px] flex flex-col justify-between gap-2 ${
                          equipped
                            ? 'bg-emerald-50 border-emerald-500 cursor-pointer'
                            : owned
                              ? 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                              : readyToOpen
                                ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 cursor-pointer'
                                : 'bg-slate-100 border-slate-200 opacity-75 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {hat.name}
                          </p>
                          <p className="text-xs text-slate-600">{hat.desc}</p>
                        </div>
                        <p className="text-xs font-bold text-slate-800 tabular-nums">
                          {equipped
                            ? 'Wearing Now'
                            : owned
                              ? 'Put On'
                              : readyToOpen
                                ? 'Open Gift!'
                                : `${Math.min(points, hat.cost)} / ${hat.cost} ⭐`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Glasses */}
              <section className="space-y-2.5">
                <h4 className="font-display text-lg font-bold text-slate-900">
                  Silly Glasses
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GLASSES_ITEMS.map((g) => {
                    const owned = ownedGlasses.includes(g.id);
                    const equipped = avatar.glasses === g.id;
                    const readyToOpen = points >= g.cost;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={!owned && !readyToOpen}
                        onClick={() => {
                          if (!owned && readyToOpen) celebrateGift(g.name);
                          onBuyOrEquipGlasses(g.id, g.cost);
                        }}
                        className={`p-3 rounded-2xl border text-left transition-colors min-h-[82px] flex flex-col justify-between gap-2 ${
                          equipped
                            ? 'bg-emerald-50 border-emerald-500 cursor-pointer'
                            : owned
                              ? 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                              : readyToOpen
                                ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 cursor-pointer'
                                : 'bg-slate-100 border-slate-200 opacity-75 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {g.name}
                          </p>
                          <p className="text-xs text-slate-600">{g.desc}</p>
                        </div>
                        <p className="text-xs font-bold text-slate-800 tabular-nums">
                          {equipped
                            ? 'Wearing Now'
                            : owned
                              ? 'Put On'
                              : readyToOpen
                                ? 'Open Gift!'
                                : `${Math.min(points, g.cost)} / ${g.cost} ⭐`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Capes */}
              <section className="space-y-2.5">
                <h4 className="font-display text-lg font-bold text-slate-900">
                  Super Capes
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CAPE_ITEMS.map((c) => {
                    const owned = ownedCapes.includes(c.id);
                    const equipped = avatar.cape === c.id;
                    const readyToOpen = points >= c.cost;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!owned && !readyToOpen}
                        onClick={() => {
                          if (!owned && readyToOpen) celebrateGift(c.name);
                          onBuyOrEquipCape(c.id, c.cost);
                        }}
                        className={`p-3 rounded-2xl border text-left transition-colors min-h-[78px] flex flex-col justify-between gap-2 ${
                          equipped
                            ? 'bg-emerald-50 border-emerald-500 cursor-pointer'
                            : owned
                              ? 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                              : readyToOpen
                                ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 cursor-pointer'
                                : 'bg-slate-100 border-slate-200 opacity-75 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-4 h-4 rounded-full border border-slate-700 shrink-0"
                            style={{ backgroundColor: c.color }}
                          />
                          <p className="font-bold text-sm text-slate-900">
                            {c.name}
                          </p>
                        </div>
                        <p className="text-xs font-bold text-slate-800 tabular-nums">
                          {equipped
                            ? 'Wearing Now'
                            : owned
                              ? 'Put On'
                              : readyToOpen
                                ? 'Open Gift!'
                                : `${Math.min(points, c.cost)} / ${c.cost} ⭐`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Shirt Colors */}
              <section className="space-y-2.5">
                <h4 className="font-display text-lg font-bold text-slate-900">
                  Outfit Colors
                </h4>
                <div className="flex flex-wrap gap-2.5">
                  {OUTFIT_COLORS.map((col) => {
                    const owned = ownedColors.includes(col.color);
                    const equipped = avatar.outfitColor === col.color;
                    const readyToOpen = points >= col.cost;
                    return (
                      <button
                        key={col.color}
                        type="button"
                        disabled={!owned && !readyToOpen}
                        onClick={() => {
                          if (!owned && readyToOpen) celebrateGift(col.name);
                          onBuyOrEquipColor(col.color, col.cost);
                        }}
                        className={`min-h-[46px] px-3.5 py-2 rounded-xl border flex items-center gap-2 text-sm font-bold whitespace-nowrap ${
                          equipped
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-950 cursor-pointer'
                            : owned
                              ? 'bg-white border-slate-200 text-slate-900 cursor-pointer'
                              : readyToOpen
                                ? 'bg-amber-50 border-amber-300 text-slate-900 cursor-pointer'
                                : 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-slate-800 shrink-0"
                          style={{ backgroundColor: col.color }}
                        />
                        <span>{col.name}</span>
                        {!owned && (
                          <span className="text-xs tabular-nums">
                            · {readyToOpen ? 'Gift!' : `${col.cost} ⭐`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'pets' && (
            <section className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4">
                <div className="w-24 h-24 rounded-2xl bg-[#E4F1F8] flex items-center justify-center shrink-0">
                  <AvatarPreviewSvg avatar={avatar} size={94} />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Tiny Helper Pets
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Invite a goofy pet buddy! They bounce right behind you through every maze world.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PET_ITEMS.map((pet) => {
                  const owned = ownedPets.includes(pet.id);
                  const equipped = avatar.pet === pet.id;
                  const readyToOpen = points >= pet.cost;
                  return (
                    <div
                      key={pet.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-11 h-11 rounded-xl border-2 border-slate-800 shrink-0"
                          style={{ backgroundColor: pet.color }}
                        />
                        <div>
                          <h4 className="font-display text-lg font-bold text-slate-900">
                            {pet.name}
                          </h4>
                          <p className="text-xs text-slate-600">{pet.desc}</p>
                        </div>
                      </div>

                      {!owned && (
                        <StarProgressBar current={points} target={pet.cost} />
                      )}

                      <button
                        type="button"
                        disabled={!owned && !readyToOpen}
                        onClick={() => {
                          if (!owned && readyToOpen) celebrateGift(pet.name);
                          onBuyOrEquipPet(pet.id, pet.cost);
                        }}
                        className={`w-full min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm tabular-nums whitespace-nowrap flex items-center justify-center gap-2 ${
                          equipped
                            ? 'bg-emerald-100 text-emerald-900 cursor-pointer'
                            : owned
                              ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                              : readyToOpen
                                ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
                                : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Following You</span>
                          </>
                        ) : owned ? (
                          <span>Bring Buddy</span>
                        ) : readyToOpen ? (
                          <>
                            <Gift className="w-4 h-4" />
                            <span>Open Buddy Gift!</span>
                          </>
                        ) : (
                          <span>Needs {pet.cost} Stars</span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
