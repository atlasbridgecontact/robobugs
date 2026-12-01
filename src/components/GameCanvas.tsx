import React, { useEffect, useRef } from 'react';
import {
  COLLECTIBLE_SPARKS,
  MAP_INTERACTABLES,
  PATROL_BOTS,
  ROBOT_BUGS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
} from '../data/gameWorld';
import {
  AvatarConfig,
  CollectibleSpark,
  GadgetId,
  MapInteractable,
  Obstacle,
  PatrolBotDef,
  PetId,
  Portal,
  RobotBug,
  UpgradeId,
  ZoneId,
} from '../types/game';
import { soundEngine } from '../utils/audio';

interface GameCanvasProps {
  zoneId: ZoneId;
  spawnOverride: { x: number; y: number } | null;
  paused: boolean;
  collectedBugIds: string[];
  collectedSparkIds: string[];
  unlockedZones: ZoneId[];
  equippedGadget: GadgetId | null;
  ownedUpgrades: UpgradeId[];
  avatar: AvatarConfig;
  cozyShieldMode: boolean;
  soundEnabled: boolean;
  thumbstickVectorRef: React.MutableRefObject<{ dx: number; dy: number }>;
  hopTriggerRef: React.MutableRefObject<boolean>;
  scanTriggerRef: React.MutableRefObject<boolean>;
  gadgetTriggerRef: React.MutableRefObject<boolean>;
  onNearbyBugChange: (bug: RobotBug | null) => void;
  onDiscoverBug: (bug: RobotBug) => void;
  onCollectSpark: (spark: CollectibleSpark) => void;
  onBotBump: () => void;
  onBotBonked: () => void;
  onBonusPoints: (amount: number) => void;
  onEnterPortal: (targetZone: ZoneId, targetSpawn: { x: number; y: number }) => void;
}

interface FloatingWord {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

interface TapRipple {
  x: number;
  y: number;
  age: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  age: number;
  maxAge: number;
}

interface GadgetProjectile {
  id: number;
  kind: GadgetId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  maxAge: number;
  hitBotIds: Set<string>;
}

interface BotRuntime {
  def: PatrolBotDef;
  x: number;
  y: number;
  wpIndex: number;
  angle: number;
  stunTimer: number;
  stunKind: GadgetId | null;
  mode: 'patrol' | 'chase';
  chaseCooldown: number;
}

interface AmbientCritter {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  color: string;
}

const OUTLINE = '#1E293B';
const WALL_PAD = 34;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function resolveCircleRect(
  cx: number,
  cy: number,
  r: number,
  rect: Obstacle
): { x: number; y: number } {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < r * r && distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const overlap = r - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
    };
  }

  if (distSq <= 0.0001) {
    const leftPen = cx - rect.x;
    const rightPen = rect.x + rect.w - cx;
    const topPen = cy - rect.y;
    const bottomPen = rect.y + rect.h - cy;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
    if (minPen === leftPen) return { x: rect.x - r, y: cy };
    if (minPen === rightPen) return { x: rect.x + rect.w + r, y: cy };
    if (minPen === topPen) return { x: cx, y: rect.y - r };
    return { x: cx, y: rect.y + rect.h + r };
  }

  return { x: cx, y: cy };
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  zoneId,
  spawnOverride,
  paused,
  collectedBugIds,
  collectedSparkIds,
  unlockedZones,
  equippedGadget,
  ownedUpgrades,
  avatar,
  cozyShieldMode,
  soundEnabled,
  thumbstickVectorRef,
  hopTriggerRef,
  scanTriggerRef,
  gadgetTriggerRef,
  onNearbyBugChange,
  onDiscoverBug,
  onCollectSpark,
  onBotBump,
  onBotBonked,
  onBonusPoints,
  onEnterPortal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    zoneId,
    paused,
    collectedBugIds,
    collectedSparkIds,
    unlockedZones,
    equippedGadget,
    ownedUpgrades,
    avatar,
    cozyShieldMode,
    soundEnabled,
    onNearbyBugChange,
    onDiscoverBug,
    onCollectSpark,
    onBotBump,
    onBotBonked,
    onBonusPoints,
    onEnterPortal,
  });

  propsRef.current = {
    zoneId,
    paused,
    collectedBugIds,
    collectedSparkIds,
    unlockedZones,
    equippedGadget,
    ownedUpgrades,
    avatar,
    cozyShieldMode,
    soundEnabled,
    onNearbyBugChange,
    onDiscoverBug,
    onCollectSpark,
    onBotBump,
    onBotBonked,
    onBonusPoints,
    onEnterPortal,
  };

  const playerRef = useRef({
    x: ZONES[zoneId].defaultSpawn.x,
    y: ZONES[zoneId].defaultSpawn.y,
    facing: 0,
    walkPhase: 0,
    hopTimer: 0,
    hopCooldown: 0,
    gadgetCooldown: 0,
    shieldTimer: 1.0,
    turboTimer: 0,
    springTimer: 0,
    springVx: 0,
    springVy: 0,
    knockVx: 0,
    knockVy: 0,
    portalCooldown: 1.0,
    wallBonkCooldown: 0,
    stepAccum: 0,
    stepIndex: 0,
    walkTarget: null as { x: number; y: number } | null,
    stuckTimer: 0,
  });

  const petPosRef = useRef({
    x: ZONES[zoneId].defaultSpawn.x - 44,
    y: ZONES[zoneId].defaultSpawn.y + 14,
  });

  const botsRef = useRef<BotRuntime[]>([]);
  const projectilesRef = useRef<GadgetProjectile[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const ripplesRef = useRef<TapRipple[]>([]);
  const floatingWordsRef = useRef<FloatingWord[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const interactStateRef = useRef<Record<string, { cooldown: number; animTimer: number }>>({});
  const bugReactRef = useRef<
    Record<string, { spinTimer: number; greetCooldown: number; waveCooldown: number }>
  >({});
  const crittersRef = useRef<AmbientCritter[]>([]);
  const cameraRef = useRef({ x: 0, y: 0, snapNext: true });
  const sparkComboRef = useRef(0);
  const lastNearbyBugIdRef = useRef<string | null>(null);

  // Clear stuck controls immediately whenever paused becomes true
  useEffect(() => {
    if (paused) {
      keysRef.current.clear();
      thumbstickVectorRef.current = { dx: 0, dy: 0 };
      playerRef.current.walkTarget = null;
      playerRef.current.stuckTimer = 0;
    }
  }, [paused, thumbstickVectorRef]);

  // Reset zone entities and snap camera when zone changes
  useEffect(() => {
    const zone = ZONES[zoneId];
    const spawn = spawnOverride ?? zone.defaultSpawn;
    playerRef.current.x = spawn.x;
    playerRef.current.y = spawn.y;
    playerRef.current.walkTarget = null;
    playerRef.current.stuckTimer = 0;
    playerRef.current.knockVx = 0;
    playerRef.current.knockVy = 0;
    playerRef.current.turboTimer = 0;
    playerRef.current.springTimer = 0;
    playerRef.current.springVx = 0;
    playerRef.current.springVy = 0;
    playerRef.current.shieldTimer = 1.2;
    playerRef.current.portalCooldown = 1.2;
    cameraRef.current.snapNext = true;

    petPosRef.current = { x: spawn.x - 44, y: spawn.y + 14 };

    botsRef.current = PATROL_BOTS.filter((b) => b.zone === zoneId).map((def) => ({
      def,
      x: def.waypoints[0].x,
      y: def.waypoints[0].y,
      wpIndex: 1 % def.waypoints.length,
      angle: 0,
      stunTimer: 0,
      stunKind: null,
      mode: 'patrol',
      chaseCooldown: 0,
    }));

    const paletteByZone: Record<ZoneId, string[]> = {
      garden: ['#FBBF24', '#FB7185', '#60A5FA'],
      fridge: ['#FFFFFF', '#BAE6FD', '#E0F2FE'],
      workshop: ['#FDE047', '#FDBA74', '#FEF08A'],
      toybox: ['#F472B6', '#60A5FA', '#FACC15'],
      laundry: ['#FFFFFF', '#E9D5FF', '#BAE6FD'],
      attic: ['#FDE68A', '#FDBA74', '#FBBF24'],
      muddy: ['#A3E635', '#FBBF24', '#38BDF8'],
    };
    const colors = paletteByZone[zoneId];
    crittersRef.current = Array.from({ length: 24 }, (_, i) => ({
      baseX: 140 + ((i * 397) % (WORLD_WIDTH - 280)),
      baseY: 140 + ((i * 283) % (WORLD_HEIGHT - 280)),
      phase: i * 1.3,
      speed: 0.7 + (i % 4) * 0.25,
      color: colors[i % colors.length],
    }));

    projectilesRef.current = [];
    ripplesRef.current = [];
    floatingWordsRef.current = [];
    particlesRef.current = [];
    interactStateRef.current = {};
    bugReactRef.current = {};
    lastNearbyBugIdRef.current = null;
    onNearbyBugChange(null);
  }, [zoneId, spawnOverride]);

  // Keyboard listeners + blur safety
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.paused) return;
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        hopTriggerRef.current = true;
      }
      if (e.key.toLowerCase() === 'f') {
        gadgetTriggerRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => {
      keysRef.current.clear();
      thumbstickVectorRef.current = { dx: 0, dy: 0 };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [thumbstickVectorRef]);

  // Main 60fps Brawl-Style 2.5D Canvas Loop
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let viewW = container.clientWidth;
    let viewH = container.clientHeight;

    const resize = () => {
      if (!container || !canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = container.clientWidth;
      viewH = container.clientHeight;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let animId = 0;
    let lastTime = performance.now();

    const getBugPosition = (bug: RobotBug, t: number) => {
      const { spawn, moveStyle } = bug;
      if (moveStyle === 'orbit') {
        return {
          x: spawn.x + Math.cos(t * 1.4) * 32,
          y: spawn.y + Math.sin(t * 1.4) * 24,
        };
      }
      if (moveStyle === 'flutter') {
        return {
          x: spawn.x + Math.sin(t * 2.1) * 30,
          y: spawn.y + Math.cos(t * 2.8) * 20,
        };
      }
      if (moveStyle === 'hop') {
        const hop = Math.abs(Math.sin(t * 2.4)) * 22;
        return {
          x: spawn.x + Math.sin(t * 1.1) * 24,
          y: spawn.y - hop,
        };
      }
      return {
        x: spawn.x + Math.sin(t * 1.8) * 36,
        y: spawn.y,
      };
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;

      const spawnParticles = (
        px: number,
        py: number,
        colors: string[],
        count = 10,
        speed = 135
      ) => {
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
          const sp = speed * (0.55 + Math.random() * 0.65);
          particlesRef.current.push({
            x: px,
            y: py,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - 25,
            radius: 4 + Math.random() * 4.5,
            color: colors[i % colors.length],
            age: 0,
            maxAge: 0.55 + Math.random() * 0.35,
          });
        }
        if (particlesRef.current.length > 90) {
          particlesRef.current = particlesRef.current.slice(-90);
        }
      };

      const {
        zoneId: curZoneId,
        paused: isPaused,
        collectedBugIds: bugIds,
        collectedSparkIds: sparkIds,
        unlockedZones: unlockedZoneList,
        equippedGadget: activeGadget,
        ownedUpgrades: upgrades,
        avatar: curAvatar,
        cozyShieldMode: isCozy,
        soundEnabled: sfxOn,
        onNearbyBugChange: notifyNearby,
        onDiscoverBug: discoverBug,
        onCollectSpark: collectSpark,
        onBotBump: botBumpCb,
        onBotBonked: botBonkedCb,
        onBonusPoints: bonusPointsCb,
        onEnterPortal: enterPortal,
      } = propsRef.current;

      const zone = ZONES[curZoneId];
      const player = playerRef.current;
      const collectedBugSet = new Set(bugIds);
      const collectedSparkSet = new Set(sparkIds);
      const unlockedSet = new Set(unlockedZoneList);
      const hasSneakers = upgrades.includes('sneakers');
      const hasMagnet = upgrades.includes('magnet');
      const zoneInteractables = MAP_INTERACTABLES.filter((m) => m.zone === curZoneId);

      const getInteractState = (id: string) => {
        if (!interactStateRef.current[id]) {
          interactStateRef.current[id] = { cooldown: 0, animTimer: 0 };
        }
        return interactStateRef.current[id];
      };

      const getBugReact = (id: string) => {
        if (!bugReactRef.current[id]) {
          bugReactRef.current[id] = { spinTimer: 0, greetCooldown: 0, waveCooldown: 0 };
        }
        return bugReactRef.current[id];
      };

      const triggerInteractable = (item: MapInteractable) => {
        const st = getInteractState(item.id);
        if (item.kind === 'jumpPad') {
          if (st.cooldown > 0) return;
          st.cooldown = 0.8;
          st.animTimer = 0.45;
          const launchDir = Math.abs(player.facing) > 0.001 ? player.facing : 0;
          player.springTimer = 0.55;
          player.springVx = Math.cos(launchDir) * 430;
          player.springVy = Math.sin(launchDir) * 430;
          player.walkTarget = null;
          soundEngine.playSpringPad(sfxOn);
          spawnParticles(item.x, item.y, [item.color, '#FACC15', '#FFFFFF'], 10, 150);
          floatingWordsRef.current.push({
            id: now + Math.random(),
            x: item.x,
            y: item.y - 34,
            text: item.reactionWord,
            color: item.color,
            age: 0,
          });
        } else if (item.kind === 'mysteryCrate') {
          if (st.cooldown > 0) return;
          st.cooldown = 20.0;
          st.animTimer = 0.6;
          soundEngine.playCratePop(sfxOn);
          bonusPointsCb(20);
          spawnParticles(
            item.x,
            item.y,
            ['#FACC15', '#F472B6', '#38BDF8', '#4ADE80', item.color],
            14,
            180
          );
          floatingWordsRef.current.push({
            id: now + Math.random(),
            x: item.x,
            y: item.y - 36,
            text: item.reactionWord,
            color: '#D97706',
            age: 0,
          });
        } else if (item.kind === 'turboStar') {
          if (st.cooldown > 0) return;
          st.cooldown = 18.0;
          st.animTimer = 0.5;
          player.turboTimer = 6.0;
          soundEngine.playTurboStar(sfxOn);
          bonusPointsCb(15);
          spawnParticles(item.x, item.y, ['#FACC15', '#FDE047', '#38BDF8', '#FFFFFF'], 12, 165);
          floatingWordsRef.current.push({
            id: now + Math.random(),
            x: item.x,
            y: item.y - 36,
            text: item.reactionWord,
            color: '#CA8A04',
            age: 0,
          });
        } else if (item.kind === 'zoneToy') {
          if (st.cooldown > 0) return;
          st.cooldown = 3.5;
          st.animTimer = 0.65;
          soundEngine.playToyReaction(sfxOn, item.toyVariant);
          bonusPointsCb(5);
          spawnParticles(item.x, item.y - 10, [item.color, '#FACC15', '#FFFFFF', '#7DD3FC'], 9, 130);
          floatingWordsRef.current.push({
            id: now + Math.random(),
            x: item.x,
            y: item.y - 42,
            text: item.reactionWord,
            color: item.color,
            age: 0,
          });
        }
      };

      if (!isPaused) {
        if (player.hopTimer > 0) player.hopTimer = Math.max(0, player.hopTimer - dt);
        if (player.hopCooldown > 0) player.hopCooldown = Math.max(0, player.hopCooldown - dt);
        if (player.gadgetCooldown > 0) player.gadgetCooldown = Math.max(0, player.gadgetCooldown - dt);
        if (player.shieldTimer > 0) player.shieldTimer = Math.max(0, player.shieldTimer - dt);
        if (player.portalCooldown > 0) player.portalCooldown = Math.max(0, player.portalCooldown - dt);
        if (player.turboTimer > 0) player.turboTimer = Math.max(0, player.turboTimer - dt);
        if (player.springTimer > 0) player.springTimer = Math.max(0, player.springTimer - dt);
        if (player.wallBonkCooldown > 0) player.wallBonkCooldown = Math.max(0, player.wallBonkCooldown - dt);

        for (const st of Object.values(interactStateRef.current)) {
          if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
          if (st.animTimer > 0) st.animTimer = Math.max(0, st.animTimer - dt);
        }
        for (const br of Object.values(bugReactRef.current)) {
          if (br.spinTimer > 0) br.spinTimer = Math.max(0, br.spinTimer - dt);
          if (br.greetCooldown > 0) br.greetCooldown = Math.max(0, br.greetCooldown - dt);
          if (br.waveCooldown > 0) br.waveCooldown = Math.max(0, br.waveCooldown - dt);
        }

        if (hopTriggerRef.current) {
          hopTriggerRef.current = false;
          if (player.hopCooldown <= 0) {
            player.hopTimer = 0.3;
            player.hopCooldown = 0.6;
            soundEngine.playHop(sfxOn);
            floatingWordsRef.current.push({
              id: now + Math.random(),
              x: player.x,
              y: player.y - 30,
              text: activeGadget === 'boing' ? 'MEGA BOING!' : 'Hop!',
              color: '#059669',
              age: 0,
            });
          }
        }

        if (gadgetTriggerRef.current) {
          gadgetTriggerRef.current = false;
          if (activeGadget && player.gadgetCooldown <= 0) {
            player.gadgetCooldown = 1.25;
            soundEngine.playGadget(sfxOn, activeGadget);

            if (activeGadget === 'bubble' || activeGadget === 'slime') {
              const angles = [-0.26, 0, 0.26];
              angles.forEach((offset) => {
                const ang = player.facing + offset;
                projectilesRef.current.push({
                  id: now + Math.random(),
                  kind: activeGadget,
                  x: player.x + Math.cos(ang) * 24,
                  y: player.y + Math.sin(ang) * 24,
                  vx: Math.cos(ang) * 420,
                  vy: Math.sin(ang) * 420,
                  radius: 20,
                  age: 0,
                  maxAge: 1.1,
                  hitBotIds: new Set(),
                });
              });
            } else {
              projectilesRef.current.push({
                id: now + Math.random(),
                kind: activeGadget,
                x: player.x,
                y: player.y,
                vx: 0,
                vy: 0,
                radius: 48,
                age: 0,
                maxAge: 0.45,
                hitBotIds: new Set(),
              });
              if (activeGadget === 'boing') {
                player.hopTimer = 0.36;
              }
            }

            floatingWordsRef.current.push({
              id: now + Math.random(),
              x: player.x,
              y: player.y - 38,
              text:
                activeGadget === 'bubble'
                  ? 'BLOOP!'
                  : activeGadget === 'slime'
                    ? 'SPLAT!'
                    : activeGadget === 'chicken'
                      ? 'SQUAWK!'
                      : 'BOING!',
              color: '#D97706',
              age: 0,
            });
          }
        }

        // Movement input
        let moveX = thumbstickVectorRef.current.dx;
        let moveY = thumbstickVectorRef.current.dy;

        const keys = keysRef.current;
        if (keys.has('arrowleft') || keys.has('a')) moveX -= 1;
        if (keys.has('arrowright') || keys.has('d')) moveX += 1;
        if (keys.has('arrowup') || keys.has('w')) moveY -= 1;
        if (keys.has('arrowdown') || keys.has('s')) moveY += 1;

        const manualMag = Math.hypot(moveX, moveY);
        const usingTapWalk = manualMag <= 0.12 && player.walkTarget !== null;

        if (manualMag > 0.12) {
          player.walkTarget = null;
          player.stuckTimer = 0;
          if (manualMag > 1) {
            moveX /= manualMag;
            moveY /= manualMag;
          }
        } else if (player.walkTarget) {
          const tdx = player.walkTarget.x - player.x;
          const tdy = player.walkTarget.y - player.y;
          const tdist = Math.hypot(tdx, tdy);
          if (tdist < 14) {
            player.walkTarget = null;
            player.stuckTimer = 0;
            moveX = 0;
            moveY = 0;
          } else {
            moveX = tdx / tdist;
            moveY = tdy / tdist;
          }
        } else {
          moveX = 0;
          moveY = 0;
        }

        const walkSpeed =
          (hasSneakers ? 315 : 245) * (player.turboTimer > 0 ? 1.42 : 1.0);
        const baseSpeed = player.hopTimer > 0 ? walkSpeed * 1.55 : walkSpeed;
        const springAddX = player.springTimer > 0 ? player.springVx : 0;
        const springAddY = player.springTimer > 0 ? player.springVy : 0;
        let nextX = player.x + (moveX * baseSpeed + springAddX + player.knockVx) * dt;
        let nextY = player.y + (moveY * baseSpeed + springAddY + player.knockVy) * dt;
        const desiredX = nextX;
        const desiredY = nextY;

        player.knockVx *= Math.pow(0.02, dt);
        player.knockVy *= Math.pow(0.02, dt);
        if (Math.abs(player.knockVx) < 4) player.knockVx = 0;
        if (Math.abs(player.knockVy) < 4) player.knockVy = 0;

        nextX = clamp(nextX, WALL_PAD + 24, WORLD_WIDTH - WALL_PAD - 24);
        nextY = clamp(nextY, WALL_PAD + 24, WORLD_HEIGHT - WALL_PAD - 24);

        for (const obs of zone.obstacles) {
          const resolved = resolveCircleRect(nextX, nextY, 24, obs);
          nextX = resolved.x;
          nextY = resolved.y;
        }

        const wallPushDist = Math.hypot(nextX - desiredX, nextY - desiredY);
        const movedDist = Math.hypot(nextX - player.x, nextY - player.y);
        if (wallPushDist > 2.5) {
          if (player.springTimer > 0) {
            player.springTimer = 0;
          }
          if (
            movedDist < 0.8 &&
            player.wallBonkCooldown <= 0 &&
            (manualMag > 0.25 || usingTapWalk)
          ) {
            player.wallBonkCooldown = 1.1;
            soundEngine.playWallBonk(sfxOn);
          }
        }
        if (movedDist > 0.3) {
          player.facing = Math.atan2(nextY - player.y, nextX - player.x);
          player.walkPhase += dt * (player.hopTimer > 0 ? 18 : 11);
          player.stuckTimer = 0;
          if (player.hopTimer <= 0 && player.springTimer <= 0) {
            player.stepAccum += movedDist;
            if (player.stepAccum >= 68) {
              player.stepAccum = 0;
              player.stepIndex += 1;
              soundEngine.playFootStep(sfxOn, player.stepIndex);
            }
          }
          if (player.turboTimer > 0 && Math.random() < 0.45) {
            particlesRef.current.push({
              x: player.x + (Math.random() - 0.5) * 14,
              y: player.y + 14,
              vx: (Math.random() - 0.5) * 30,
              vy: (Math.random() - 0.5) * 30,
              radius: 4.5,
              color: ['#FACC15', '#38BDF8', '#F472B6', '#4ADE80'][
                Math.floor(Math.random() * 4)
              ],
              age: 0,
              maxAge: 0.4,
            });
          }
        } else if (usingTapWalk) {
          player.stuckTimer += dt;
          if (player.stuckTimer > 0.25) {
            player.walkTarget = null;
            player.stuckTimer = 0;
          }
        }

        player.x = nextX;
        player.y = nextY;

        if (curAvatar.pet !== 'none') {
          const targetPetX = player.x - Math.cos(player.facing) * 46;
          const targetPetY = player.y - Math.sin(player.facing) * 46 + 10;
          petPosRef.current.x += (targetPetX - petPosRef.current.x) * Math.min(1, dt * 6);
          petPosRef.current.y += (targetPetY - petPosRef.current.y) * Math.min(1, dt * 6);
        }

        // Gadget Projectiles vs Maze Walls, Patrol Bots (30s Nap!), Crates, Toys & Bugs
        for (const proj of projectilesRef.current) {
          proj.age += dt;
          if (proj.kind === 'bubble' || proj.kind === 'slime') {
            proj.x += proj.vx * dt;
            proj.y += proj.vy * dt;

            // Pop projectiles against perimeter & maze walls
            let hitWall =
              proj.x < WALL_PAD + 8 ||
              proj.x > WORLD_WIDTH - WALL_PAD - 8 ||
              proj.y < WALL_PAD + 8 ||
              proj.y > WORLD_HEIGHT - WALL_PAD - 8;
            if (!hitWall) {
              for (const obs of zone.obstacles) {
                if (
                  obs.kind === 'pond' ||
                  obs.kind === 'duckPond' ||
                  obs.kind === 'mudPuddle'
                ) {
                  continue;
                }
                const closestX = clamp(proj.x, obs.x, obs.x + obs.w);
                const closestY = clamp(proj.y, obs.y, obs.y + obs.h);
                if (
                  Math.hypot(proj.x - closestX, proj.y - closestY) <
                  proj.radius * 0.65
                ) {
                  hitWall = true;
                  break;
                }
              }
            }
            if (hitWall) {
              proj.age = proj.maxAge;
              spawnParticles(
                proj.x,
                proj.y,
                proj.kind === 'bubble'
                  ? ['#7DD3FC', '#E0F2FE', '#FFFFFF']
                  : ['#4ADE80', '#86EFAC', '#FFFFFF'],
                5,
                85
              );
              continue;
            }
          } else {
            proj.x = player.x;
            proj.y = player.y;
            proj.radius = 52 + (proj.age / proj.maxAge) * 190;
          }

          for (const bot of botsRef.current) {
            if (proj.hitBotIds.has(bot.def.id)) continue;
            const d = Math.hypot(proj.x - bot.x, proj.y - bot.y);
            if (d < proj.radius + bot.def.radius + 10) {
              proj.hitBotIds.add(bot.def.id);
              const wasStunned = bot.stunTimer > 0;
              bot.stunTimer = 30.0;
              bot.stunKind = proj.kind;
              bot.mode = 'patrol';

              soundEngine.playBotNapStun(sfxOn);
              if (!wasStunned) {
                botBonkedCb();
              }

              spawnParticles(
                bot.x,
                bot.y,
                ['#7DD3FC', '#FACC15', '#A78BFA', '#FFFFFF'],
                12,
                145
              );

              const gag =
                proj.kind === 'bubble'
                  ? 'BUBBLE NAP! 30s +15'
                  : proj.kind === 'slime'
                    ? 'SLIME SNOOZE! 30s +15'
                    : proj.kind === 'chicken'
                      ? 'DIZZY NAP! 30s +15'
                      : 'BOING NAP! 30s +15';

              floatingWordsRef.current.push({
                id: now + Math.random(),
                x: bot.x,
                y: bot.y - 42,
                text: wasStunned ? 'Snoozing! Zzz' : gag,
                color: '#7C3AED',
                age: 0,
              });
            }
          }

          // Pop Mystery Crates & Poke Zone Toys with gadgets too!
          for (const item of zoneInteractables) {
            if (item.kind !== 'mysteryCrate' && item.kind !== 'zoneToy') continue;
            if (proj.hitBotIds.has(item.id)) continue;
            const d = Math.hypot(proj.x - item.x, proj.y - item.y);
            if (d < proj.radius + 30) {
              proj.hitBotIds.add(item.id);
              triggerInteractable(item);
            }
          }

          // Playfully tickle Robot Bugs with gadgets!
          for (const bug of ROBOT_BUGS) {
            if (bug.zone !== curZoneId) continue;
            if (proj.hitBotIds.has(bug.id)) continue;
            const bPos = getBugPosition(bug, t);
            if (Math.hypot(proj.x - bPos.x, proj.y - bPos.y) < proj.radius + 26) {
              proj.hitBotIds.add(bug.id);
              const br = getBugReact(bug.id);
              br.spinTimer = 0.8;
              soundEngine.playBugShapeVoice(sfxOn, bug.bugShape, 2);
              spawnParticles(bPos.x, bPos.y, [bug.color, '#FACC15', '#FFFFFF'], 7, 110);
              floatingWordsRef.current.push({
                id: now + Math.random(),
                x: bPos.x,
                y: bPos.y - 32,
                text: proj.kind === 'bubble' ? 'Ooh Bubbles!' : 'Hehe! Tickles!',
                color: '#059669',
                age: 0,
              });
            }
          }
        }
        projectilesRef.current = projectilesRef.current.filter(
          (p) => p.age < p.maxAge
        );

        // Player vs Map Interactables (Jump Pads, Mystery Crates, Turbo Stars, Zone Toys)
        for (const item of zoneInteractables) {
          const hitDist = item.kind === 'jumpPad' ? 42 : 48;
          if (Math.hypot(player.x - item.x, player.y - item.y) < hitDist) {
            triggerInteractable(item);
          }
        }

        // Patrol Bots: Gentle Short-Range Chase + Maze Wall Collision + 30s Nap Freeze
        for (const bot of botsRef.current) {
          if (bot.chaseCooldown > 0) {
            bot.chaseCooldown = Math.max(0, bot.chaseCooldown - dt);
          }
          if (bot.stunTimer > 0) {
            bot.stunTimer = Math.max(0, bot.stunTimer - dt);
            if (bot.stunTimer === 0) {
              bot.stunKind = null;
            }
            continue;
          }

          const distToPlayer = Math.hypot(player.x - bot.x, player.y - bot.y);
          const chaseRad = bot.def.chaseRadius ?? 280;
          const leashRad = chaseRad * 1.45;

          if (!isCozy && player.shieldTimer <= 0 && distToPlayer < chaseRad) {
            if (bot.mode !== 'chase') {
              bot.mode = 'chase';
              if (bot.chaseCooldown <= 0) {
                bot.chaseCooldown = 6.0;
                soundEngine.playBotChaseAlert(sfxOn);
                floatingWordsRef.current.push({
                  id: now + Math.random(),
                  x: bot.x,
                  y: bot.y - 36,
                  text: 'Tag!',
                  color: '#EA580C',
                  age: 0,
                });
              }
            }
          } else if (bot.mode === 'chase' && (isCozy || player.shieldTimer > 0 || distToPlayer > leashRad)) {
            bot.mode = 'patrol';
          }

          let nextBotX = bot.x;
          let nextBotY = bot.y;

          if (bot.mode === 'chase') {
            const cdx = player.x - bot.x;
            const cdy = player.y - bot.y;
            const cdist = Math.hypot(cdx, cdy);
            const chaseSpd = bot.def.chaseSpeed ?? bot.def.speed * 1.25;
            if (cdist > 4) {
              nextBotX += (cdx / cdist) * chaseSpd * dt;
              nextBotY += (cdy / cdist) * chaseSpd * dt;
              bot.angle = Math.atan2(cdy, cdx);
            }
          } else {
            const wp = bot.def.waypoints[bot.wpIndex];
            const bdx = wp.x - bot.x;
            const bdy = wp.y - bot.y;
            const bdist = Math.hypot(bdx, bdy);
            const speedMult = isCozy ? 0.65 : 1.0;
            const botSpeed = bot.def.speed * speedMult;
            if (bdist < 12) {
              bot.wpIndex = (bot.wpIndex + 1) % bot.def.waypoints.length;
            } else {
              nextBotX += (bdx / bdist) * botSpeed * dt;
              nextBotY += (bdy / bdist) * botSpeed * dt;
              bot.angle = Math.atan2(bdy, bdx);
            }
          }

          nextBotX = clamp(nextBotX, WALL_PAD + bot.def.radius, WORLD_WIDTH - WALL_PAD - bot.def.radius);
          nextBotY = clamp(nextBotY, WALL_PAD + bot.def.radius, WORLD_HEIGHT - WALL_PAD - bot.def.radius);
          for (const obs of zone.obstacles) {
            const resolved = resolveCircleRect(nextBotX, nextBotY, bot.def.radius, obs);
            nextBotX = resolved.x;
            nextBotY = resolved.y;
          }
          bot.x = nextBotX;
          bot.y = nextBotY;

          if (
            !isCozy &&
            player.shieldTimer <= 0 &&
            player.hopTimer <= 0 &&
            player.springTimer <= 0
          ) {
            const pDist = Math.hypot(player.x - bot.x, player.y - bot.y);
            if (pDist < bot.def.bumpRadius) {
              const pushAngle = Math.atan2(player.y - bot.y, player.x - bot.x);
              player.knockVx = Math.cos(pushAngle) * 380;
              player.knockVy = Math.sin(pushAngle) * 380;
              player.shieldTimer = 2.4;
              player.walkTarget = null;
              bot.mode = 'patrol';
              bot.chaseCooldown = 3.2;
              soundEngine.playGentleBump(sfxOn);
              botBumpCb();
              floatingWordsRef.current.push({
                id: now + Math.random(),
                x: player.x,
                y: player.y - 36,
                text: 'Oopsy! -5',
                color: '#E11D48',
                age: 0,
              });
            }
          }
        }

        const zoneSparks = COLLECTIBLE_SPARKS.filter(
          (s) => s.zone === curZoneId && !collectedSparkSet.has(s.id)
        );
        const collectRadius = hasMagnet ? 145 : 54;
        for (const spark of zoneSparks) {
          const sDist = Math.hypot(player.x - spark.x, player.y - spark.y);
          if (sDist < collectRadius) {
            soundEngine.playCollectSpark(sfxOn, sparkComboRef.current);
            sparkComboRef.current += 1;
            spawnParticles(spark.x, spark.y, [spark.color, '#FFFFFF', '#FACC15'], 6, 95);
            floatingWordsRef.current.push({
              id: now + Math.random(),
              x: spark.x,
              y: spark.y - 20,
              text: spark.wordPop,
              color: spark.color,
              age: 0,
            });
            collectSpark(spark);
          }
        }

        // Interactive Uncollected Bugs AND Friendly Collected Bug Buddies!
        const allZoneBugs = ROBOT_BUGS.filter((b) => b.zone === curZoneId);
        let closestBug: RobotBug | null = null;
        let closestDist = Infinity;

        for (let idx = 0; idx < allZoneBugs.length; idx++) {
          const bug = allZoneBugs[idx];
          const bPos = getBugPosition(bug, t);
          const dist = Math.hypot(player.x - bPos.x, player.y - bPos.y);
          const br = getBugReact(bug.id);
          const isCollected = collectedBugSet.has(bug.id);

          if (!isCollected) {
            if (dist < 140 && br.greetCooldown <= 0) {
              br.greetCooldown = 12.0;
              br.spinTimer = 0.45;
              soundEngine.playBugShapeVoice(sfxOn, bug.bugShape, idx);
              floatingWordsRef.current.push({
                id: now + Math.random(),
                x: bPos.x,
                y: bPos.y - 34,
                text: bug.greetWord || 'Peekaboo!',
                color: '#D97706',
                age: 0,
              });
            }
            if (dist < 130 && dist < closestDist) {
              closestBug = bug;
              closestDist = dist;
            }
            if (dist < 54) {
              soundEngine.playBugDiscovery(sfxOn);
              player.walkTarget = null;
              discoverBug(bug);
              break;
            }
          } else {
            // Collected Bug Buddy: joyful high-five spin & +5 friendship bonus!
            if (dist < 56 && br.waveCooldown <= 0) {
              br.waveCooldown = 10.0;
              br.spinTimer = 0.75;
              soundEngine.playBugShapeVoice(sfxOn, bug.bugShape, idx);
              bonusPointsCb(5);
              spawnParticles(bPos.x, bPos.y, ['#F472B6', '#FACC15', '#34D399'], 8, 120);
              floatingWordsRef.current.push({
                id: now + Math.random(),
                x: bPos.x,
                y: bPos.y - 32,
                text: `${bug.greetWord || 'Hi Friend!'} +5`,
                color: '#059669',
                age: 0,
              });
            }
          }
        }

        if (scanTriggerRef.current) {
          scanTriggerRef.current = false;
          if (closestBug) {
            soundEngine.playBugDiscovery(sfxOn);
            player.walkTarget = null;
            discoverBug(closestBug);
          }
        }

        const nextNearbyId = closestBug ? closestBug.id : null;
        if (nextNearbyId !== lastNearbyBugIdRef.current) {
          lastNearbyBugIdRef.current = nextNearbyId;
          notifyNearby(closestBug);
        }

        if (player.portalCooldown <= 0) {
          for (const portal of zone.portals) {
            if (!unlockedSet.has(portal.targetZone)) continue;
            const pDist = Math.hypot(player.x - portal.x, player.y - portal.y);
            if (pDist < portal.radius + 14) {
              soundEngine.playPortalTravel(sfxOn);
              enterPortal(portal.targetZone, portal.targetSpawn);
              break;
            }
          }
        }
      }

      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, age: r.age + dt }))
        .filter((r) => r.age < 0.75);

      floatingWordsRef.current = floatingWordsRef.current
        .map((w) => ({ ...w, age: w.age + dt, y: w.y - dt * 32 }))
        .filter((w) => w.age < 1.2);

      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          age: p.age + dt,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + 160 * dt,
        }))
        .filter((p) => p.age < p.maxAge);

      // Smooth player-centered camera across 3200x2400 maze arena
      const targetCamX =
        viewW >= WORLD_WIDTH
          ? (WORLD_WIDTH - viewW) / 2
          : clamp(player.x - viewW / 2, 0, WORLD_WIDTH - viewW);
      const targetCamY =
        viewH >= WORLD_HEIGHT
          ? (WORLD_HEIGHT - viewH) / 2
          : clamp(player.y - viewH / 2, 0, WORLD_HEIGHT - viewH);

      if (cameraRef.current.snapNext) {
        cameraRef.current.x = targetCamX;
        cameraRef.current.y = targetCamY;
        cameraRef.current.snapNext = false;
      } else {
        cameraRef.current.x += (targetCamX - cameraRef.current.x) * Math.min(1, dt * 12);
        cameraRef.current.y += (targetCamY - cameraRef.current.y) * Math.min(1, dt * 12);
      }

      // --- RENDER BRAWL STARS-STYLE 2.5D CHUNKY CARTOON ARENA ---
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, viewW, viewH);
        ctx.fillStyle = zone.borderColor;
        ctx.fillRect(0, 0, viewW, viewH);

        ctx.save();
        ctx.translate(-cameraRef.current.x, -cameraRef.current.y);

        // 1. World-locked 80x80 Checkerboard Arena Floor & Lanes
        drawBrawlArenaFloor(
          ctx,
          zone.id,
          zone.floorColor,
          zone.floorAccent,
          zone.borderColor,
          t
        );

        // 2. Ground-recessed pools & mud puddles (below shadows & actors)
        for (const obs of zone.obstacles) {
          if (obs.kind === 'pond' || obs.kind === 'duckPond' || obs.kind === 'mudPuddle') {
            drawBrawlObstacle(ctx, obs, t);
          }
        }

        // 3. Portals, Jump Pads & Tap Ripples on ground
        for (const portal of zone.portals) {
          if (unlockedSet.has(portal.targetZone)) {
            drawPortal(ctx, portal, t);
          }
        }

        for (const item of zoneInteractables) {
          if (item.kind === 'jumpPad') {
            const st = getInteractState(item.id);
            drawJumpPad(ctx, item, st.animTimer, t);
          }
        }

        for (const rip of ripplesRef.current) {
          const progress = rip.age / 0.75;
          ctx.beginPath();
          ctx.arc(rip.x, rip.y, 12 + progress * 28, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - progress) * 0.75})`;
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }

        if (player.walkTarget) {
          ctx.beginPath();
          ctx.arc(player.walkTarget.x, player.walkTarget.y, 10, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
          ctx.fill();
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // 4. Patrol Bot dashed ground safety rings & Explorer Brawl ground ring
        for (const bot of botsRef.current) {
          if (bot.stunTimer <= 0) {
            ctx.beginPath();
            ctx.arc(bot.x, bot.y + 6, bot.def.bumpRadius, 0, Math.PI * 2);
            ctx.strokeStyle = isCozy
              ? 'rgba(16, 185, 129, 0.45)'
              : 'rgba(244, 63, 94, 0.55)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 7]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        drawExplorerGroundRing(
          ctx,
          player.x,
          player.y,
          player.facing,
          player.shieldTimer,
          player.turboTimer,
          t
        );

        // 5. Y-Sorted 2.5D Layer (Obstacles, Crates/Stars/Toys, Snacks, Bugs, Bots, Pet, Player)
        type RenderItem = { sortY: number; draw: () => void };
        const renderQueue: RenderItem[] = [];

        for (const obs of zone.obstacles) {
          if (obs.kind !== 'pond' && obs.kind !== 'duckPond' && obs.kind !== 'mudPuddle') {
            renderQueue.push({
              sortY: obs.y + obs.h,
              draw: () => drawBrawlObstacle(ctx, obs, t),
            });
          }
        }

        for (const item of zoneInteractables) {
          if (item.kind !== 'jumpPad') {
            const st = getInteractState(item.id);
            renderQueue.push({
              sortY: item.y + 18,
              draw: () => drawMapInteractable(ctx, item, st.cooldown, st.animTimer, t),
            });
          }
        }

        const sparksToDraw = COLLECTIBLE_SPARKS.filter(
          (s) => s.zone === curZoneId && !collectedSparkSet.has(s.id)
        );
        for (const spark of sparksToDraw) {
          renderQueue.push({
            sortY: spark.y + 8,
            draw: () => drawSpark(ctx, spark, t),
          });
        }

        const allBugsToDraw = ROBOT_BUGS.filter((b) => b.zone === curZoneId);
        const uncollectedBugsToDraw = allBugsToDraw.filter(
          (b) => !collectedBugSet.has(b.id)
        );
        for (const bug of allBugsToDraw) {
          const pos = getBugPosition(bug, t);
          const isCollected = collectedBugSet.has(bug.id);
          const isNear = Math.hypot(player.x - pos.x, player.y - pos.y) < 160;
          const br = getBugReact(bug.id);
          renderQueue.push({
            sortY: pos.y + 16,
            draw: () =>
              drawBugOnCanvas(
                ctx,
                bug,
                pos.x,
                pos.y,
                t,
                isNear,
                isCollected,
                br.spinTimer
              ),
          });
        }

        for (const bot of botsRef.current) {
          renderQueue.push({
            sortY: bot.y + 20,
            draw: () => drawPatrolBot(ctx, bot, t, isCozy),
          });
        }

        if (curAvatar.pet !== 'none') {
          renderQueue.push({
            sortY: petPosRef.current.y + 14,
            draw: () =>
              drawHelperPet(ctx, curAvatar.pet, petPosRef.current.x, petPosRef.current.y, t),
          });
        }

        renderQueue.push({
          sortY: player.y + 20,
          draw: () => drawExplorer(ctx, player, curAvatar, t),
        });

        renderQueue.sort((a, b) => a.sortY - b.sortY);
        for (const item of renderQueue) {
          item.draw();
        }

        // 6. Projectiles, Confetti Particles, Ambient Critters & Comic Floating Words on top
        for (const proj of projectilesRef.current) {
          drawProjectile(ctx, proj);
        }

        for (const part of particlesRef.current) {
          const alpha = clamp(1 - part.age / part.maxAge, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
          ctx.fillStyle = part.color;
          ctx.fill();
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }

        drawAmbientCritters(ctx, zone.id, crittersRef.current, t);

        for (const word of floatingWordsRef.current) {
          const alpha = clamp(1 - word.age / 1.2, 0, 1);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = '700 20px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.strokeText(word.text, word.x, word.y);
          ctx.fillStyle = word.color;
          ctx.fillText(word.text, word.x, word.y);
          ctx.restore();
        }

        ctx.restore();

        // Off-screen Bug Radar Arrow (points ONLY to uncollected bugs!)
        if (uncollectedBugsToDraw.length > 0) {
          let nearestOffscreen: { x: number; y: number; dist: number } | null = null;
          for (const bug of uncollectedBugsToDraw) {
            const pos = getBugPosition(bug, t);
            const sx = pos.x - cameraRef.current.x;
            const sy = pos.y - cameraRef.current.y;
            const onScreen = sx > 44 && sx < viewW - 44 && sy > 76 && sy < viewH - 76;
            if (!onScreen) {
              const d = Math.hypot(pos.x - player.x, pos.y - player.y);
              if (!nearestOffscreen || d < nearestOffscreen.dist) {
                nearestOffscreen = { x: pos.x, y: pos.y, dist: d };
              }
            }
          }

          if (nearestOffscreen) {
            const angle = Math.atan2(
              nearestOffscreen.y - player.y,
              nearestOffscreen.x - player.x
            );
            const padX = viewW / 2 - 44;
            const padY = viewH / 2 - 80;
            const sinVal = Math.abs(Math.sin(angle)) < 0.001 ? 0.001 : Math.sin(angle);
            const cosVal = Math.abs(Math.cos(angle)) < 0.001 ? 0.001 : Math.cos(angle);
            const reach = Math.min(Math.abs(padX / cosVal), Math.abs(padY / sinVal));
            const ax = viewW / 2 + Math.cos(angle) * reach;
            const ay = viewH / 2 + Math.sin(angle) * reach;

            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(angle);

            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.fillStyle = '#FACC15';
            ctx.fill();
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-5, -7);
            ctx.lineTo(-5, 7);
            ctx.closePath();
            ctx.fillStyle = OUTLINE;
            ctx.fill();
            ctx.restore();
          }
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || propsRef.current.paused) return;
    soundEngine.unlock();

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    let worldX = clamp(
      screenX + cameraRef.current.x,
      WALL_PAD + 28,
      WORLD_WIDTH - WALL_PAD - 28
    );
    let worldY = clamp(
      screenY + cameraRef.current.y,
      WALL_PAD + 28,
      WORLD_HEIGHT - WALL_PAD - 28
    );

    const zone = ZONES[propsRef.current.zoneId];
    for (const obs of zone.obstacles) {
      const resolved = resolveCircleRect(worldX, worldY, 26, obs);
      worldX = resolved.x;
      worldY = resolved.y;
    }

    playerRef.current.walkTarget = { x: worldX, y: worldY };
    playerRef.current.stuckTimer = 0;
    ripplesRef.current.push({ x: worldX, y: worldY, age: 0 });
  };

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="touch-none-canvas block w-full h-full cursor-pointer"
      />
    </div>
  );
};

// --- Brawl Stars Style 2.5D Arena Floor & Extruded Props ---

function drawBrawlArenaFloor(
  ctx: CanvasRenderingContext2D,
  zoneId: ZoneId,
  floorColor: string,
  floorAccent: string,
  borderColor: string,
  t: number
) {
  const tilePalettes: Record<ZoneId, { a: string; b: string; lane: string; wallTop: string; wallSide: string }> = {
    garden: { a: '#CFE8BA', b: '#C2DFAC', lane: '#E5CFA6', wallTop: '#65A30D', wallSide: '#3F6212' },
    fridge: { a: '#E0F2FE', b: '#CFEAFD', lane: '#BAE6FD', wallTop: '#38BDF8', wallSide: '#0284C7' },
    workshop: { a: '#F3E5CE', b: '#E8D5B8', lane: '#DEC39D', wallTop: '#D97706', wallSide: '#92400E' },
    toybox: { a: '#FEF3C7', b: '#FDE69A', lane: '#FFE4E6', wallTop: '#F59E0B', wallSide: '#B45309' },
    laundry: { a: '#EDE9FE', b: '#E1D9FD', lane: '#DBEAFE', wallTop: '#8B5CF6', wallSide: '#5B21B6' },
    attic: { a: '#F3DFC4', b: '#E8CEAD', lane: '#FDE68A', wallTop: '#B45309', wallSide: '#78350F' },
    muddy: { a: '#DCE6C1', b: '#CEDBAE', lane: '#D6C7B2', wallTop: '#84CC16', wallSide: '#4D7C0F' },
  };

  const pal = tilePalettes[zoneId] || {
    a: floorColor,
    b: floorAccent,
    lane: floorAccent,
    wallTop: borderColor,
    wallSide: OUTLINE,
  };

  const TILE = 80;
  ctx.fillStyle = pal.a;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Crisp 80x80 checkerboard arena tiles anchored to world space
  for (let row = 0; row * TILE < WORLD_HEIGHT; row++) {
    for (let col = 0; col * TILE < WORLD_WIDTH; col++) {
      const x = col * TILE;
      const y = row * TILE;
      if ((row + col) % 2 === 1) {
        ctx.fillStyle = pal.b;
        ctx.fillRect(x, y, TILE, TILE);
      }

      // Subtle zone-specific tile surface texture for crisp movement tracking
      if (zoneId === 'toybox' && (row + col) % 2 === 0) {
        ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
        [
          [22, 22],
          [58, 22],
          [22, 58],
          [58, 58],
        ].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, 7, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (zoneId === 'fridge') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
      } else if (zoneId === 'workshop' || zoneId === 'attic') {
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 26);
        ctx.lineTo(x + TILE - 8, y + 26);
        ctx.moveTo(x + 8, y + 54);
        ctx.lineTo(x + TILE - 8, y + 54);
        ctx.stroke();
      } else if (zoneId === 'laundry') {
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + TILE / 2, 16, 0, Math.PI * 2);
        ctx.stroke();
      } else if ((zoneId === 'garden' || zoneId === 'muddy') && (row * 7 + col * 11) % 5 === 0) {
        ctx.fillStyle = 'rgba(63, 98, 18, 0.18)';
        ctx.beginPath();
        ctx.arc(x + 34, y + 40, 4, 0, Math.PI * 2);
        ctx.arc(x + 42, y + 36, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Center Brawl-Arena Courtyard & Cross-Lanes
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;

  ctx.fillStyle = pal.lane;
  ctx.beginPath();
  ctx.roundRect(120, cy - 64, WORLD_WIDTH - 240, 128, 32);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx - 64, 120, 128, WORLD_HEIGHT - 240, 32);
  ctx.fill();

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Swaying flowers along large 3200x2400 garden/muddy maze lanes
  if (zoneId === 'garden' || zoneId === 'muddy') {
    [
      [420, cy - 82],
      [960, cy + 82],
      [1960, cy - 82],
      [2580, cy + 82],
      [cx - 86, 510],
      [cx + 86, 1890],
    ].forEach(([fx, fy], idx) => {
      const sway = Math.sin(t * 2.2 + idx) * 2.5;
      ctx.beginPath();
      ctx.arc(fx + sway, fy, 8, 0, Math.PI * 2);
      ctx.fillStyle = idx % 2 === 0 ? '#FEF08A' : '#FBCFE8';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  // 2.5D Extruded Perimeter Arena Wall Frame
  // Top shaded inner wall skirt
  ctx.fillStyle = pal.wallSide;
  ctx.fillRect(0, 0, WORLD_WIDTH, WALL_PAD + 14);
  ctx.fillRect(0, 0, WALL_PAD, WORLD_HEIGHT);
  ctx.fillRect(WORLD_WIDTH - WALL_PAD, 0, WALL_PAD, WORLD_HEIGHT);
  ctx.fillRect(0, WORLD_HEIGHT - WALL_PAD, WORLD_WIDTH, WALL_PAD);

  // Bright top wall rim
  ctx.fillStyle = pal.wallTop;
  ctx.fillRect(0, 0, WORLD_WIDTH, WALL_PAD);
  ctx.fillRect(0, WORLD_HEIGHT - WALL_PAD + 8, WORLD_WIDTH, WALL_PAD - 8);
  ctx.fillRect(0, 0, WALL_PAD - 4, WORLD_HEIGHT);
  ctx.fillRect(WORLD_WIDTH - WALL_PAD + 4, 0, WALL_PAD - 4, WORLD_HEIGHT);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_WIDTH - WALL_PAD * 2, WORLD_HEIGHT - WALL_PAD * 2);

  // Corner Bumper Posts
  [
    [WALL_PAD, WALL_PAD],
    [WORLD_WIDTH - WALL_PAD, WALL_PAD],
    [WALL_PAD, WORLD_HEIGHT - WALL_PAD],
    [WORLD_WIDTH - WALL_PAD, WORLD_HEIGHT - WALL_PAD],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  });
}

function drawPortal(ctx: CanvasRenderingContext2D, portal: Portal, t: number) {
  const pulse = 1 + Math.sin(t * 2.8) * 0.06;
  ctx.save();
  ctx.translate(portal.x, portal.y);

  ctx.beginPath();
  ctx.arc(0, 0, portal.radius * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
  ctx.fill();
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(0, 0, portal.radius * 0.58, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 15px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFFFF';
  ctx.strokeText(portal.label, 0, portal.radius + 20);
  ctx.fillStyle = '#065F46';
  ctx.fillText(portal.label, 0, portal.radius + 20);
  ctx.restore();
}

function drawBrawlObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, t: number) {
  ctx.save();
  const { x, y, w, h, kind, label } = obs;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Recessed water / mud pools (with inner depth rim)
  if (kind === 'pond' || kind === 'duckPond') {
    ctx.fillStyle = '#0369A1';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 44);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 14, w - 12, h - 20, 38);
    ctx.fill();

    const ripR = 16 + ((t * 16) % 34);
    ctx.strokeStyle = `rgba(255,255,255,${1 - ((t * 16) % 34) / 34})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx - 34, cy + 4, ripR, ripR * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (kind === 'duckPond') {
      [
        [cx - 46, cy - 8, 0],
        [cx + 48, cy + 16, 1.8],
      ].forEach(([dx, dy, ph]) => {
        const bob = Math.sin(t * 2.5 + ph) * 3;
        ctx.beginPath();
        ctx.arc(dx, dy + bob, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.fillRect(dx + 11, dy + bob - 3, 8, 5);
      });
    } else {
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(cx + 42, cy - 6, 22, 0.3, Math.PI * 1.85);
      ctx.lineTo(cx + 42, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 42, cy - 6, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#F472B6';
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (kind === 'mudPuddle') {
    ctx.fillStyle = '#451A03';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 46);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 14, w - 16, h - 20, 38);
    ctx.fill();

    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.ellipse(cx - 26, cy - 8, w * 0.2, h * 0.14, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (kind === 'bush') {
    // Brawl Stars multi-lobed 2.5D shrub cluster
    const puffs = [
      [x + w * 0.25, y + h * 0.56, 46],
      [x + w * 0.5, y + h * 0.36, 54],
      [x + w * 0.75, y + h * 0.56, 46],
      [x + w * 0.5, y + h * 0.66, 48],
    ];
    // Ground contact shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(px + 4, py + 12, pr, 0, Math.PI * 2);
      ctx.fill();
    });
    // Dark lower skirt
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(px, py + 6, pr, 0, Math.PI * 2);
      ctx.fillStyle = '#15803D';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      ctx.stroke();
    });
    // Bright top leaves
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(px, py - 4, pr - 2, 0, Math.PI * 2);
      ctx.fillStyle = '#4ADE80';
      ctx.fill();
    });
    [
      [cx - 34, cy - 16, '#F472B6'],
      [cx + 28, cy - 8, '#FACC15'],
      [cx, cy + 16, '#FB7185'],
    ].forEach(([fx, fy, fc]) => {
      ctx.beginPath();
      ctx.arc(fx as number, fy as number, 9, 0, Math.PI * 2);
      ctx.fillStyle = fc as string;
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
    ctx.restore();
    return;
  }

  // 2.5D Oblique Extruded Maze Walls & Arena Blocks
  const DEPTH = 22;
  const topY = y - 10;

  const styleMap: Record<string, { top: string; side: string; hi: string }> = {
    planter: { top: '#E5B98A', side: '#A67546', hi: '#F6D9B8' },
    picnic: { top: '#F0CFA3', side: '#B3824E', hi: '#FCE7C8' },
    hedgeWall: { top: '#4ADE80', side: '#15803D', hi: '#86EFAC' },
    workbench: { top: '#E8C18E', side: '#9F6934', hi: '#F8DFBA' },
    woodWall: { top: '#D9A76A', side: '#92400E', hi: '#FDE68A' },
    milk: { top: '#FFFFFF', side: '#CBD5E1', hi: '#F8FAFC' },
    ice: { top: '#BAE6FD', side: '#38BDF8', hi: '#E0F2FE' },
    iceWall: { top: '#93C5FD', side: '#0284C7', hi: '#E0F2FE' },
    berryBowl: { top: '#E0E7FF', side: '#818CF8', hi: '#EEF2FF' },
    yogurt: { top: '#FCE7F3', side: '#F472B6', hi: '#FDF2F8' },
    blocks: { top: '#FEF3C7', side: '#F59E0B', hi: '#FFFBEB' },
    blockWall: { top: '#FDE68A', side: '#D97706', hi: '#FEF9C3' },
    toyPile: { top: '#FFE4E6', side: '#FB7185', hi: '#FFF1F2' },
    cardboard: { top: '#E5C39B', side: '#A16207', hi: '#F6DFC0' },
    gearBoard: { top: '#FDE68A', side: '#D97706', hi: '#FEF3C7' },
    sockPile: { top: '#F5D0FE', side: '#C084FC', hi: '#FAE8FF' },
    washer: { top: '#F8FAFC', side: '#94A3B8', hi: '#FFFFFF' },
    towelHill: { top: '#DDD6FE', side: '#8B5CF6', hi: '#EDE9FE' },
    towelWall: { top: '#C4B5FD', side: '#7C3AED', hi: '#EDE9FE' },
    cookieJar: { top: '#FEF9C3', side: '#D97706', hi: '#FEFCE8' },
    treasureChest: { top: '#FACC15', side: '#B45309', hi: '#FEF08A' },
    crateWall: { top: '#E7C18C', side: '#92400E', hi: '#FDE68A' },
    rainBoots: { top: '#FEF08A', side: '#CA8A04', hi: '#FEF9C3' },
    mudBank: { top: '#B48863', side: '#78350F', hi: '#D6B18E' },
  };

  const st = styleMap[kind] || { top: '#FFFFFF', side: '#94A3B8', hi: '#FFFFFF' };
  const cornerR = Math.min(24, w * 0.25, h * 0.25);

  // Contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 14, w, h, cornerR);
  ctx.fill();

  // Extruded front skirt face
  ctx.fillStyle = st.side;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, topY + DEPTH, w, h, cornerR);
  ctx.fill();
  ctx.stroke();

  // Top face
  ctx.fillStyle = st.top;
  ctx.beginPath();
  ctx.roundRect(x, topY, w, h - 8, cornerR);
  ctx.fill();
  ctx.stroke();

  // Clip inner details strictly inside top face so narrow maze walls stay crisp
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, topY + 4, Math.max(8, w - 8), Math.max(8, h - 16), Math.max(4, cornerR - 4));
  ctx.clip();

  // Top edge specular gleam
  ctx.fillStyle = st.hi;
  ctx.beginPath();
  ctx.roundRect(x + 12, topY + 6, Math.max(12, w - 24), 7, 4);
  ctx.fill();

  const topCy = topY + (h - 8) / 2;
  const minDim = Math.min(w, h);

  if (kind === 'hedgeWall') {
    const count = Math.max(2, Math.floor(Math.max(w, h) / 70));
    for (let i = 0; i < count; i++) {
      const fx = w >= h ? x + ((i + 0.5) * w) / count : cx;
      const fy = w >= h ? topCy : topY + ((i + 0.5) * (h - 8)) / count;
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#F472B6';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (kind === 'iceWall') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const step = 75;
    for (let sx = x + 24; sx < x + w - 12; sx += step) {
      ctx.beginPath();
      ctx.moveTo(sx, topY + 14);
      ctx.lineTo(sx + 26, topY + Math.min(h - 20, 56));
      ctx.stroke();
    }
  } else if (kind === 'woodWall' || kind === 'crateWall') {
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
    ctx.lineWidth = 3;
    if (w >= h) {
      for (let gx = x + 48; gx < x + w - 20; gx += 68) {
        ctx.beginPath();
        ctx.moveTo(gx, topY + 8);
        ctx.lineTo(gx, topY + h - 14);
        ctx.stroke();
      }
    } else {
      for (let gy = topY + 48; gy < topY + h - 24; gy += 68) {
        ctx.beginPath();
        ctx.moveTo(x + 8, gy);
        ctx.lineTo(x + w - 8, gy);
        ctx.stroke();
      }
    }
  } else if (kind === 'blockWall') {
    const colors = ['#EF4444', '#3B82F6', '#22C55E', '#F59E0B'];
    const size = Math.min(34, minDim * 0.45);
    const count = Math.max(2, Math.floor(Math.max(w, h) / 64));
    for (let i = 0; i < count; i++) {
      const sx = w >= h ? x + ((i + 0.5) * w) / count : cx;
      const sy = w >= h ? topCy : topY + ((i + 0.5) * (h - 8)) / count;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  } else if (kind === 'towelWall') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    if (w >= h) {
      for (let sx = x + 22; sx < x + w - 18; sx += 44) {
        ctx.fillRect(sx, topY + 12, 16, h - 32);
      }
    } else {
      for (let sy = topY + 22; sy < topY + h - 24; sy += 44) {
        ctx.fillRect(x + 12, sy, w - 24, 16);
      }
    }
  } else if (kind === 'mudBank') {
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.ellipse(cx - 10, topCy - 4, Math.min(28, w * 0.25), Math.min(18, h * 0.2), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'planter') {
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.roundRect(x + 14, topY + 12, Math.max(12, w - 28), Math.max(12, h - 32), 12);
    ctx.fill();
    [0.25, 0.5, 0.75].forEach((r, i) => {
      const fx = x + w * r;
      const fy = topCy;
      ctx.fillStyle = i === 1 ? '#FACC15' : '#FB7185';
      for (let p = 0; p < 5; p++) {
        const ang = (p * Math.PI * 2) / 5 + t * 0.5;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(ang) * 10, fy + Math.sin(ang) * 10, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(fx, fy, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
    });
  } else if (kind === 'picnic') {
    ctx.fillStyle = '#FCA5A5';
    ctx.beginPath();
    ctx.roundRect(x + 20, topY + 12, Math.max(20, w - 40), Math.max(20, h - 32), 10);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(cx - 24, topCy - 18, 20, 20);
    ctx.fillRect(cx + 4, topCy - 18, 20, 20);
    ctx.fillRect(cx - 10, topCy + 4, 20, 20);
  } else if (kind === 'milk') {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(x + 12, topY + 12, Math.max(20, w - 24), 28, 10);
    ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label || 'MILK', cx, topCy + 4);
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(cx - 18, topCy + 24, 5, 0, Math.PI * 2);
    ctx.arc(cx + 18, topCy + 24, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 26, topY + Math.min(68, h * 0.55));
    ctx.lineTo(x + Math.min(82, w * 0.65), topY + 22);
    ctx.stroke();
  } else if (kind === 'berryBowl') {
    [
      [cx - 34, topCy - 10],
      [cx, topCy - 16],
      [cx + 34, topCy - 10],
      [cx - 18, topCy + 16],
      [cx + 18, topCy + 16],
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#4F46E5';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  } else if (kind === 'blocks') {
    const bSize = Math.min(48, minDim * 0.36);
    [
      [cx - bSize * 1.15, topCy - bSize * 0.7, '#EF4444', 'A'],
      [cx + bSize * 0.15, topCy - bSize * 0.7, '#3B82F6', 'B'],
      [cx - bSize * 0.5, topCy + bSize * 0.15, '#22C55E', 'C'],
    ].forEach(([bx, by, bc, letter]) => {
      ctx.fillStyle = bc as string;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx as number, by as number, bSize, bSize, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(bSize * 0.55)}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(letter as string, (bx as number) + bSize / 2, (by as number) + bSize * 0.68);
    });
  } else if (kind === 'washer') {
    const wr = Math.min(44, minDim * 0.34);
    ctx.beginPath();
    ctx.arc(cx, topCy + 4, wr, 0, Math.PI * 2);
    ctx.fillStyle = '#BAE6FD';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, topCy + 4);
    ctx.rotate(t * 2.4);
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.roundRect(-wr * 0.45, -wr * 0.25, wr * 0.5, wr * 0.28, 5);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.roundRect(2, wr * 0.1, wr * 0.45, wr * 0.24, 5);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'cookieJar') {
    const kr = Math.min(22, minDim * 0.2);
    [
      [cx - kr * 1.3, topCy - kr * 0.4],
      [cx + kr * 1.2, topCy - kr * 0.3],
      [cx, topCy + kr * 0.9],
    ].forEach(([kx, ky]) => {
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(kx - 5, ky - 4, 3, 0, Math.PI * 2);
      ctx.arc(kx + 6, ky + 3, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'treasureChest') {
    ctx.fillStyle = '#78350F';
    ctx.fillRect(x + 12, topCy - 5, w - 24, 10);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.roundRect(cx - 16, topCy - 14, 32, 28, 7);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (kind === 'gearBoard') {
    const gr1 = Math.min(28, minDim * 0.24);
    [
      [cx - gr1 * 1.1, topCy, gr1, 1],
      [cx + gr1 * 1.0, topCy + 6, gr1 * 0.78, -1.3],
    ].forEach(([gx, gy, gr, dir]) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(t * dir);
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, gr * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF3C7';
      ctx.fill();
      ctx.restore();
    });
  } else if (kind === 'sockPile') {
    [
      [cx - 28, topCy - 6, '#EC4899', -0.35],
      [cx + 22, topCy + 6, '#3B82F6', 0.3],
    ].forEach(([sx, sy, sc, rot]) => {
      ctx.save();
      ctx.translate(sx as number, sy as number);
      ctx.rotate(rot as number);
      ctx.fillStyle = sc as string;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-16, -24, 32, 48, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  } else if (kind === 'rainBoots') {
    [cx - 32, cx + 12].forEach((bx) => {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, topCy - 26, 28, 52, 8);
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
  ctx.restore();
}

function drawExplorerGroundRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  shieldTimer: number,
  turboTimer: number,
  t: number
) {
  ctx.save();
  ctx.translate(x, y + 18);

  // Brawl Stars signature emerald character foot ring + aim wedge (golden when Turbo!)
  const ringR =
    turboTimer > 0
      ? 34 + Math.sin(t * 10) * 2
      : shieldTimer > 0
        ? 32 + Math.sin(t * 7) * 2
        : 26;
  ctx.beginPath();
  ctx.ellipse(0, 0, ringR, ringR * 0.56, 0, 0, Math.PI * 2);
  ctx.fillStyle =
    turboTimer > 0
      ? 'rgba(250, 204, 21, 0.28)'
      : shieldTimer > 0
        ? 'rgba(16, 185, 129, 0.25)'
        : 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.strokeStyle = turboTimer > 0 ? '#F59E0B' : '#10B981';
  ctx.lineWidth = 3;
  ctx.stroke();

  const aimX = Math.cos(facing) * (ringR + 7);
  const aimY = Math.sin(facing) * (ringR * 0.56 + 4);
  ctx.save();
  ctx.translate(aimX, aimY);
  ctx.rotate(facing);
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fillStyle = turboTimer > 0 ? '#F59E0B' : '#10B981';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawJumpPad(
  ctx: CanvasRenderingContext2D,
  item: MapInteractable,
  animTimer: number,
  t: number
) {
  const pulse = 1 + (animTimer > 0 ? Math.sin(animTimer * 18) * 0.18 : Math.sin(t * 3.5) * 0.04);
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(pulse, pulse);

  ctx.beginPath();
  ctx.ellipse(0, 8, 34, 20, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fillStyle = item.color;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF08A';
  ctx.fill();
  ctx.stroke();

  // Upward chevrons
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  [-4, 5].forEach((cy) => {
    ctx.beginPath();
    ctx.moveTo(-8, cy + 3);
    ctx.lineTo(0, cy - 5);
    ctx.lineTo(8, cy + 3);
    ctx.stroke();
  });

  ctx.restore();
}

function drawMapInteractable(
  ctx: CanvasRenderingContext2D,
  item: MapInteractable,
  cooldown: number,
  animTimer: number,
  t: number
) {
  ctx.save();
  ctx.translate(item.x, item.y);

  if (item.kind === 'mysteryCrate') {
    if (cooldown > 0) {
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.roundRect(-22, -22, 44, 44, 10);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    const wiggle = Math.sin(t * 3.2 + item.x * 0.01) * 0.06;
    ctx.rotate(wiggle);

    // Shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 24, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extruded Gift Crate
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-22, -14, 44, 40, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.roundRect(-22, -24, 44, 38, 10);
    ctx.fill();
    ctx.stroke();

    // Ribbon + Question mark
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-5, -22, 10, 34);
    ctx.fillStyle = OUTLINE;
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, 3);
    ctx.restore();
    return;
  }

  if (item.kind === 'turboStar') {
    if (cooldown > 0) {
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    const bob = Math.sin(t * 4) * 5;
    ctx.beginPath();
    ctx.ellipse(0, 24, 18, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.fill();

    ctx.translate(0, bob);
    ctx.rotate(Math.sin(t * 2.5) * 0.2);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 22 : 10;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Interactive Zone Toy
  const squishX = animTimer > 0 ? 1 + Math.sin(animTimer * 24) * 0.22 : 1;
  const squishY = animTimer > 0 ? 1 - Math.sin(animTimer * 24) * 0.18 : 1;
  ctx.scale(squishX, squishY);

  ctx.beginPath();
  ctx.ellipse(0, 22, 24, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fill();

  const v = item.toyVariant;
  if (v === 'giantDucky') {
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.roundRect(14, -4, 13, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(6, -7, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (v === 'frogTrampoline') {
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 19, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#22C55E';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    [-10, 10].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -15, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, -15, 3, 0, Math.PI * 2);
      ctx.fillStyle = OUTLINE;
      ctx.fill();
    });
  } else if (v === 'flowerBell') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + t * 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14 - 4, 10, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, -4, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
  } else {
    // Stylized rounded toy button / tub / fizz can / jack box
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 12);
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawAmbientCritters(
  ctx: CanvasRenderingContext2D,
  zoneId: ZoneId,
  critters: AmbientCritter[],
  t: number
) {
  for (const c of critters) {
    const x = c.baseX + Math.sin(t * c.speed + c.phase) * 38;
    const y = c.baseY + Math.cos(t * c.speed * 0.8 + c.phase) * 28;
    ctx.save();
    ctx.translate(x, y);

    if (zoneId === 'garden' || zoneId === 'muddy') {
      const wing = 5 + Math.abs(Math.sin(t * 9 + c.phase)) * 5;
      ctx.fillStyle = c.color;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-5, 0, wing, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(5, 0, wing, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (zoneId === 'laundry') {
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.6 + Math.sin(t * 2.2 + c.phase) * 0.3;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawSpark(ctx: CanvasRenderingContext2D, spark: CollectibleSpark, t: number) {
  const bob = Math.sin(t * 2.8 + spark.x * 0.02) * 5;
  ctx.save();
  ctx.translate(spark.x, spark.y + bob);

  ctx.beginPath();
  ctx.ellipse(0, 20 - bob, 13, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;

  if (spark.kind === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 17 : 8;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = spark.color;
    ctx.fill();
    ctx.stroke();
  } else if (spark.kind === 'cookie') {
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#451A03';
    [
      [-5, -4],
      [5, -3],
      [-2, 6],
      [6, 5],
    ].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (spark.kind === 'cheese') {
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(14, 10);
    ctx.lineTo(4, -14);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.arc(-2, 4, 2.5, 0, Math.PI * 2);
    ctx.arc(5, 5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (spark.kind === 'icecube') {
    ctx.beginPath();
    ctx.roundRect(-13, -13, 26, 26, 6);
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(2, -9);
    ctx.stroke();
  } else if (spark.kind === 'clover') {
    ctx.fillStyle = spark.color;
    [
      [-6, -6],
      [6, -6],
      [-6, 5],
      [6, 5],
    ].forEach(([lx, ly]) => {
      ctx.beginPath();
      ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  } else if (spark.kind === 'gear') {
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = spark.color;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.stroke();
  } else if (spark.kind === 'ducky') {
    ctx.beginPath();
    ctx.arc(0, 1, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.fillRect(9, -2, 8, 5);
  } else if (spark.kind === 'sock') {
    ctx.beginPath();
    ctx.roundRect(-9, -14, 18, 26, 7);
    ctx.fillStyle = spark.color;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-7, -4, 14, 5);
  } else if (spark.kind === 'pretzel') {
    ctx.beginPath();
    ctx.arc(-5, 0, 8, 0, Math.PI * 2);
    ctx.arc(5, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = spark.color;
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = spark.color;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-4.5, -4.5, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
  }

  ctx.restore();
}

function drawBugOnCanvas(
  ctx: CanvasRenderingContext2D,
  bug: RobotBug,
  x: number,
  y: number,
  t: number,
  showLabel: boolean,
  isCollected: boolean,
  spinTimer: number
) {
  ctx.save();
  ctx.translate(x, y);

  if (spinTimer > 0) {
    ctx.rotate(spinTimer * Math.PI * 4);
  }

  const haloR = isCollected ? 28 : 34 + Math.sin(t * 2.4) * 4;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.fillStyle = isCollected
    ? 'rgba(16, 185, 129, 0.16)'
    : 'rgba(250, 204, 21, 0.28)';
  ctx.fill();
  ctx.strokeStyle = isCollected
    ? 'rgba(16, 185, 129, 0.55)'
    : 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 22, 16, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fill();

  if (
    bug.bugShape === 'bee' ||
    bug.bugShape === 'firefly' ||
    bug.bugShape === 'cicada' ||
    bug.bugShape === 'moth' ||
    bug.bugShape === 'dragonfly' ||
    bug.bugShape === 'butterfly'
  ) {
    const flap = Math.sin(t * 12) * 0.25;
    ctx.fillStyle =
      bug.bugShape === 'butterfly' ? bug.accentColor : '#E0F2FE';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    const wingW = bug.bugShape === 'butterfly' || bug.bugShape === 'dragonfly' ? 16 : 12;
    const wingH = bug.bugShape === 'butterfly' ? 10 : 6;

    ctx.save();
    ctx.rotate(-0.4 + flap);
    ctx.beginPath();
    ctx.ellipse(-15, -2, wingW, wingH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.4 - flap);
    ctx.beginPath();
    ctx.ellipse(15, -2, wingW, wingH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (bug.bugShape === 'spiderbot') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    [-1, 1].forEach((dir) => {
      [-6, 0, 6, 12].forEach((ly) => {
        ctx.beginPath();
        ctx.moveTo(dir * 12, ly);
        ctx.lineTo(dir * 23, ly + 4);
        ctx.stroke();
      });
    });
  }

  if (bug.bugShape === 'caterpillar') {
    [-1, 0, 1].forEach((i) => {
      ctx.beginPath();
      ctx.arc(i * 9, 4 + Math.abs(i) * 2, 11, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? bug.color : bug.accentColor;
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    });
  } else if (bug.bugShape === 'roboroly') {
    ctx.beginPath();
    ctx.arc(0, 2, 19, 0, Math.PI * 2);
    ctx.fillStyle = bug.color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = bug.accentColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(0, 9, 14, 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 2, 18, 0, Math.PI * 2);
    ctx.fillStyle = bug.color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (bug.bugShape === 'rhino') {
    ctx.beginPath();
    ctx.moveTo(-3, -15);
    ctx.quadraticCurveTo(0, -28, 7, -23);
    ctx.lineTo(3, -15);
    ctx.closePath();
    ctx.fillStyle = bug.accentColor;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (bug.bugShape === 'stagbeetle') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.quadraticCurveTo(-13, -24, -4, -26);
    ctx.moveTo(7, -14);
    ctx.quadraticCurveTo(13, -24, 4, -26);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(-12, -16, 24, 13, 6);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  if (bug.bugShape === 'spiderbot') {
    ctx.arc(-6, -9.5, 2.3, 0, Math.PI * 2);
    ctx.arc(0, -10.5, 2.8, 0, Math.PI * 2);
    ctx.arc(6, -9.5, 2.3, 0, Math.PI * 2);
  } else {
    ctx.arc(-5, -9.5, 3, 0, Math.PI * 2);
    ctx.arc(5, -9.5, 3, 0, Math.PI * 2);
  }
  ctx.fill();

  if (isCollected) {
    // Little mint friend heart dot
    ctx.beginPath();
    ctx.arc(16, -16, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#10B981';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (showLabel) {
    ctx.font = '700 16px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(bug.name, 0, -28);
    ctx.fillStyle = isCollected ? '#047857' : OUTLINE;
    ctx.fillText(bug.name, 0, -28);
  }

  ctx.restore();
}

function drawPatrolBot(
  ctx: CanvasRenderingContext2D,
  bot: BotRuntime,
  t: number,
  isCozy: boolean
) {
  ctx.save();
  ctx.translate(bot.x, bot.y);

  const wobble =
    bot.stunTimer > 29.3 && (bot.stunKind === 'chicken' || bot.stunKind === 'boing')
      ? Math.sin(t * 26) * 0.25
      : 0;
  ctx.rotate(wobble);

  ctx.beginPath();
  ctx.ellipse(0, 22, 23, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, bot.def.radius, 0, Math.PI * 2);
  ctx.fillStyle =
    bot.stunTimer > 0
      ? bot.stunKind === 'slime'
        ? '#86EFAC'
        : '#CBD5E1'
      : isCozy
        ? '#6EE7B7'
        : bot.def.color;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Top cel highlight
  ctx.beginPath();
  ctx.arc(-6, -8, bot.def.radius * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fill();

  if (bot.stunTimer > 0) {
    // Sleeping peaceful closed-eye arcs
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    [-7, 7].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, -2, 4.5, 0.15, Math.PI - 0.15);
      ctx.stroke();
    });
  } else {
    const lookX = Math.cos(bot.angle) * 5;
    const lookY = Math.sin(bot.angle) * 5;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-7 + lookX, -3 + lookY, 5.5, 0, Math.PI * 2);
    ctx.arc(7 + lookX, -3 + lookY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-7 + lookX * 1.2, -3 + lookY * 1.2, 2.8, 0, Math.PI * 2);
    ctx.arc(7 + lookX * 1.2, -3 + lookY * 1.2, 2.8, 0, Math.PI * 2);
    ctx.fill();

    if (bot.mode === 'chase') {
      ctx.font = '700 18px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText('!', 0, -bot.def.radius - 10);
      ctx.fillStyle = '#EA580C';
      ctx.fillText('!', 0, -bot.def.radius - 10);
    }
  }

  if (bot.stunTimer > 0 && bot.stunKind === 'bubble') {
    ctx.beginPath();
    ctx.arc(0, 0, bot.def.radius + 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 30-second Nap Countdown Arc + Zzz Timer Label
  if (bot.stunTimer > 0) {
    const frac = clamp(bot.stunTimer / 30.0, 0, 1);
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      bot.def.radius + 8,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * frac
    );
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 4;
    ctx.stroke();

    const secs = Math.ceil(bot.stunTimer);
    ctx.font = '700 14px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(`Zzz ${secs}s`, 0, -bot.def.radius - 16);
    ctx.fillStyle = '#6D28D9';
    ctx.fillText(`Zzz ${secs}s`, 0, -bot.def.radius - 16);
  }

  ctx.restore();
}

function drawHelperPet(
  ctx: CanvasRenderingContext2D,
  pet: PetId,
  x: number,
  y: number,
  t: number
) {
  const bob = Math.sin(t * 5) * 4;
  ctx.save();
  ctx.translate(x, y + bob);

  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.fill();

  if (pet === 'duckbot') {
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.fillRect(9, -2, 7, 5);
  } else if (pet === 'toast') {
    ctx.beginPath();
    ctx.roundRect(-12, -12, 24, 24, 6);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-5, -5, 10, 7);
  } else if (pet === 'pocketbug') {
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#EC4899';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (pet === 'slimecube') {
    ctx.beginPath();
    ctx.roundRect(-12, -11, 24, 22, 6);
    ctx.fillStyle = '#4ADE80';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(-4, -2, 2, 0, Math.PI * 2);
  ctx.arc(4, -2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: GadgetProjectile) {
  ctx.save();
  ctx.translate(proj.x, proj.y);

  if (proj.kind === 'bubble') {
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.58)';
    ctx.fill();
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (proj.kind === 'slime') {
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.82)';
    ctx.fill();
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    const alpha = clamp(1 - proj.age / proj.maxAge, 0, 1);
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.strokeStyle =
      proj.kind === 'chicken'
        ? `rgba(250, 204, 21, ${alpha})`
        : `rgba(249, 115, 22, ${alpha})`;
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  ctx.restore();
}

function drawExplorer(
  ctx: CanvasRenderingContext2D,
  player: {
    x: number;
    y: number;
    facing: number;
    walkPhase: number;
    hopTimer: number;
    springTimer: number;
    shieldTimer: number;
  },
  avatar: AvatarConfig,
  t: number
) {
  const springLift =
    player.springTimer > 0 ? Math.sin((player.springTimer / 0.55) * Math.PI) * 34 : 0;
  const hopLift =
    springLift +
    (player.hopTimer > 0 ? Math.sin((player.hopTimer / 0.3) * Math.PI) * 18 : 0);
  const walkBob = Math.sin(player.walkPhase) * 3;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Contact shadow
  ctx.beginPath();
  ctx.ellipse(0, 21, 20 - hopLift * 0.3, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.fill();

  ctx.translate(0, -hopLift + walkBob);

  if (avatar.cape !== 'none') {
    const capeColor =
      avatar.cape === 'heroRed'
        ? '#EF4444'
        : avatar.cape === 'polkaGold'
          ? '#F59E0B'
          : '#10B981';
    ctx.beginPath();
    ctx.moveTo(-16, -4);
    ctx.lineTo(-24, 18 + Math.sin(t * 6) * 2.5);
    ctx.lineTo(24, 18 - Math.sin(t * 6) * 2.5);
    ctx.lineTo(16, -4);
    ctx.closePath();
    ctx.fillStyle = capeColor;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Backpack
  ctx.beginPath();
  ctx.roundRect(-19, -7, 38, 25, 9);
  ctx.fillStyle = '#4D7C0F';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Body
  ctx.beginPath();
  ctx.arc(0, 3, 18, 0, Math.PI * 2);
  ctx.fillStyle = avatar.outfitColor;
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(0, -14, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#FDE68A';
  ctx.fill();
  ctx.stroke();

  // Boy hair cap + tousled tufts when no hat
  ctx.beginPath();
  ctx.arc(0, -17, 16, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#78350F';
  ctx.fill();
  ctx.stroke();
  if (avatar.hat === 'none') {
    ctx.beginPath();
    ctx.moveTo(-6, -31);
    ctx.quadraticCurveTo(-2, -39, 3, -32);
    ctx.quadraticCurveTo(7, -38, 9, -30);
    ctx.fillStyle = '#78350F';
    ctx.fill();
    ctx.stroke();
  }

  const ex = Math.cos(player.facing) * 4;
  const ey = Math.sin(player.facing) * 3;
  if (avatar.glasses === 'googly') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-6 + ex, -12 + ey, 5, 0, Math.PI * 2);
    ctx.arc(6 + ex, -12 + ey, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-6 + ex + Math.sin(t * 8) * 1.5, -12 + ey, 2.3, 0, Math.PI * 2);
    ctx.arc(6 + ex - Math.sin(t * 8) * 1.5, -12 + ey, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (avatar.glasses === 'star') {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-6 + ex, -12 + ey, 4.5, 0, Math.PI * 2);
    ctx.arc(6 + ex, -12 + ey, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (avatar.glasses === 'goggles') {
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(-11 + ex, -16 + ey, 9, 8);
    ctx.fillRect(2 + ex, -16 + ey, 9, 8);
    ctx.strokeRect(-11 + ex, -16 + ey, 9, 8);
    ctx.strokeRect(2 + ex, -16 + ey, 9, 8);
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-5 + ex, -12 + ey, 2.6, 0, Math.PI * 2);
    ctx.arc(5 + ex, -12 + ey, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (avatar.hat === 'propeller') {
    ctx.beginPath();
    ctx.arc(0, -24, 12, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -37, Math.abs(Math.cos(t * 10)) * 14 + 3, 3.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
  } else if (avatar.hat === 'frog') {
    ctx.beginPath();
    ctx.arc(0, -24, 13, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#22C55E';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(-7, -33, 5, 0, Math.PI * 2);
    ctx.arc(7, -33, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (avatar.hat === 'cheeseCrown') {
    ctx.beginPath();
    ctx.moveTo(-13, -25);
    ctx.lineTo(-9, -38);
    ctx.lineTo(-2, -29);
    ctx.lineTo(0, -40);
    ctx.lineTo(2, -29);
    ctx.lineTo(9, -38);
    ctx.lineTo(13, -25);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
  } else if (avatar.hat === 'wizard') {
    ctx.beginPath();
    ctx.moveTo(-16, -25);
    ctx.lineTo(0, -48);
    ctx.lineTo(16, -25);
    ctx.closePath();
    ctx.fillStyle = '#6366F1';
    ctx.fill();
    ctx.stroke();
  }

  // Magnifying scanner orb held forward
  const magX = Math.cos(player.facing) * 24;
  const magY = Math.sin(player.facing) * 18;
  ctx.beginPath();
  ctx.arc(magX, magY, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}
