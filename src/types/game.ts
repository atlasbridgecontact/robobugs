export type ZoneId =
  | 'garden'
  | 'fridge'
  | 'workshop'
  | 'toybox'
  | 'laundry'
  | 'attic'
  | 'muddy';

export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'DISCOVERY_MODAL'
  | 'GUIDE_OPEN'
  | 'SETTINGS_OPEN'
  | 'SHOP_OPEN';

export type BugShape =
  | 'ladybug'
  | 'bee'
  | 'pillbug'
  | 'firefly'
  | 'beetle'
  | 'cicada'
  | 'moth'
  | 'weevil'
  | 'cricket'
  | 'ant'
  | 'snail'
  | 'mantis'
  | 'dragonfly'
  | 'caterpillar'
  | 'rhino'
  | 'butterfly'
  | 'grasshopper'
  | 'spiderbot'
  | 'stagbeetle'
  | 'roboroly';

export type TraitIconName =
  | 'sun'
  | 'leaf'
  | 'snowflake'
  | 'apple'
  | 'wrench'
  | 'zap'
  | 'feather'
  | 'shield'
  | 'magnet'
  | 'droplet';

export interface BugTrait {
  icon: TraitIconName;
  label: string;
}

export interface BugQuiz {
  question: string;
  options: [string, string];
  correctIndex: 0 | 1;
  funnyPraise: string;
  gentleRetry: string;
}

export interface RobotBug {
  id: string;
  name: string;
  zone: ZoneId;
  bugShape: BugShape;
  color: string;
  accentColor: string;
  traits: [BugTrait, BugTrait];
  shortFact: string;
  hint: string;
  quiz: BugQuiz;
  spawn: { x: number; y: number };
  moveStyle: 'orbit' | 'flutter' | 'scurry' | 'hop';
  greetWord?: string;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind:
    | 'planter'
    | 'pond'
    | 'picnic'
    | 'bush'
    | 'hedgeWall'
    | 'milk'
    | 'ice'
    | 'iceWall'
    | 'berryBowl'
    | 'yogurt'
    | 'blocks'
    | 'blockWall'
    | 'cardboard'
    | 'gearBoard'
    | 'workbench'
    | 'woodWall'
    | 'duckPond'
    | 'toyPile'
    | 'sockPile'
    | 'washer'
    | 'towelHill'
    | 'towelWall'
    | 'cookieJar'
    | 'treasureChest'
    | 'crateWall'
    | 'mudPuddle'
    | 'rainBoots'
    | 'mudBank';
  label?: string;
}

export type SparkKind =
  | 'nectar'
  | 'clover'
  | 'berry'
  | 'milkdrop'
  | 'icecube'
  | 'cheese'
  | 'gear'
  | 'coil'
  | 'ducky'
  | 'sock'
  | 'cookie'
  | 'mudpie'
  | 'star'
  | 'pretzel';

export interface CollectibleSpark {
  id: string;
  zone: ZoneId;
  x: number;
  y: number;
  kind: SparkKind;
  wordPop: string;
  color: string;
}

export type InteractableKind = 'jumpPad' | 'mysteryCrate' | 'turboStar' | 'zoneToy';

export type ZoneToyVariant =
  | 'flowerBell'
  | 'fridgeFizz'
  | 'gearHorn'
  | 'giantDucky'
  | 'bubbleTub'
  | 'jackBox'
  | 'frogTrampoline';

export interface MapInteractable {
  id: string;
  zone: ZoneId;
  x: number;
  y: number;
  kind: InteractableKind;
  toyVariant?: ZoneToyVariant;
  label: string;
  reactionWord: string;
  color: string;
}

export interface Portal {
  id: string;
  x: number;
  y: number;
  radius: number;
  targetZone: ZoneId;
  targetSpawn: { x: number; y: number };
  label: string;
}

export interface PatrolBotDef {
  id: string;
  name: string;
  zone: ZoneId;
  kind: 'crab' | 'sweeper' | 'roller';
  color: string;
  waypoints: { x: number; y: number }[];
  speed: number;
  chaseRadius?: number;
  chaseSpeed?: number;
  radius: number;
  bumpRadius: number;
}

export interface ZoneConfig {
  id: ZoneId;
  name: string;
  shortName: string;
  subtitle: string;
  unlockCost: number;
  floorColor: string;
  floorAccent: string;
  borderColor: string;
  bannerImage: string;
  defaultSpawn: { x: number; y: number };
  obstacles: Obstacle[];
  portals: Portal[];
}

export type GadgetId = 'bubble' | 'slime' | 'chicken' | 'boing';
export type UpgradeId = 'sneakers' | 'magnet';
export type HatId = 'none' | 'propeller' | 'frog' | 'cheeseCrown' | 'wizard';
export type GlassesId = 'none' | 'googly' | 'star' | 'goggles';
export type CapeId = 'none' | 'heroRed' | 'polkaGold' | 'frogGreen';
export type PetId = 'none' | 'duckbot' | 'toast' | 'pocketbug' | 'slimecube';

export interface AvatarConfig {
  hat: HatId;
  glasses: GlassesId;
  cape: CapeId;
  outfitColor: string;
  pet: PetId;
}

export interface PlayerSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  autoReadAloud: boolean;
  cozyShieldMode: boolean;
}

export interface SaveData {
  points: number;
  collectedBugIds: string[];
  collectedSparkIds: string[];
  answeredQuizBugIds: string[];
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
  currentZone: ZoneId;
  settings: PlayerSettings;
}
