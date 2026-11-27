export type GraphicsPresetId = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type AntiAliasingMode = 'off' | 'fxaa' | 'smaa';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type ParticleDensity = 'low' | 'medium' | 'high';

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  renderScale: number; // 0.5 .. 1.25
  shadows: ShadowQuality;
  ssao: boolean;
  bloom: boolean;
  antiAliasing: AntiAliasingMode;
  textureDetail: 'low' | 'medium' | 'high';
  particles: ParticleDensity;
  weatherEffects: boolean;
  reflections: boolean;
  fpsLimit: 0 | 30 | 60 | 120 | 144;
  fullscreen: boolean;
  showTelemetry: boolean;
}

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number;
  ambientVolume: number;
  uiVolume: number;
}

export interface GameplaySettings {
  cameraShake: number; // 0..1
  autoReload: boolean;
  showLaserSight: boolean;
  playerName: string;
}

export interface KeyBindings {
  moveUp: string;
  moveDown: string;
  moveLeft: string;
  moveRight: string;
  sprint: string;
  crouch: string;
  reload: string;
  interact: string;
  flashlight: string;
  inventory: string;
  quickHeal: string;
}

export interface AllSettings {
  graphics: GraphicsSettings;
  audio: AudioSettings;
  gameplay: GameplaySettings;
  keybindings: KeyBindings;
}

export type ItemCategory =
  | 'weapon'
  | 'ammo'
  | 'head'
  | 'torso'
  | 'armor'
  | 'legs'
  | 'boots'
  | 'backpack'
  | 'breacher'
  | 'medical'
  | 'valuable'
  | 'material';

export type EquipSlotId =
  | 'primaryWeapon'
  | 'secondaryWeapon'
  | 'head'
  | 'torso'
  | 'armor'
  | 'legs'
  | 'boots'
  | 'backpack'
  | 'breacher';

export type AmmoTypeId = 'ammo_9mm' | 'ammo_45' | 'ammo_12g' | 'ammo_545' | 'ammo_762';

export interface WeaponSpec {
  damage: number;
  rpm: number;
  magSize: number;
  reloadSec: number;
  spreadDeg: number;
  pellets: number;
  range: number;
  muzzleSpeed: number;
  suppressed: boolean;
  noiseRadius: number;
  ammoId: AmmoTypeId;
  auto: boolean;
  recoilKick: number;
  color: string;
  lengthClass: 'pistol' | 'smg' | 'shotgun' | 'carbine' | 'rifle' | 'dmr';
}

export interface GearBuffs {
  armorRating?: number;
  moveSpeedMult?: number;
  noiseMult?: number;
  breachSpeedMult?: number;
  extraSlots?: number;
  maxWeightBonus?: number;
  staminaRegenMult?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  shortName: string;
  category: ItemCategory;
  description: string;
  valueRub: number;
  weightKg: number;
  stackMax: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  colorHex: string;
  weapon?: WeaponSpec;
  buffs?: GearBuffs;
  breachTier?: number; // 1 = lockpick, 2 = decoder, 3 = crypto key, 4 = thermal cutter
  healAmount?: number;
  staminaRestore?: number;
}

export interface ItemStack {
  uid: string;
  itemId: string;
  qty: number;
  ammoInMag?: number;
}

export type EquipmentLoadout = Record<EquipSlotId, ItemStack | null>;

export interface ComputedOperatorStats {
  armor: number;
  moveSpeedMult: number;
  noiseMult: number;
  breachSpeedMult: number;
  backpackSlots: number;
  staminaRegenMult: number;
}

export interface CustomizationState {
  skinTone: string;
  tattooId: string;
  outfitAccent: string;
  headgearStyle: 'default' | 'balaclava' | 'visor' | 'skullmask';
  weaponSkinId: string;
}

export type BaseModuleId =
  | 'stash'
  | 'armory'
  | 'decryption_lab'
  | 'atelier'
  | 'medbay'
  | 'range';

export interface BaseModuleDef {
  id: BaseModuleId;
  name: string;
  shortTitle: string;
  description: string;
  maxLevel: number;
  position: { x: number; z: number };
  upgradeCosts: Array<{
    level: number;
    rub: number;
    materials: Record<string, number>;
    bonusText: string;
  }>;
}

export interface TechNodeDef {
  id: string;
  branch: 'breaching' | 'weapons' | 'gear' | 'base';
  tier: number;
  name: string;
  description: string;
  costRub: number;
  materials: Record<string, number>;
  prereqs: string[];
  unlocksRecipes: string[];
  passiveBonus?: string;
}

export interface CraftRecipeDef {
  id: string;
  station: BaseModuleId;
  requiredStationLevel: number;
  requiredTech?: string;
  outputItemId: string;
  outputQty: number;
  costRub: number;
  materials: Record<string, number>;
}

export interface DistrictDef {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  difficultyLabel: string;
  recommendedTier: number;
  artPath: string;
  weather: 'clear' | 'drizzle' | 'storm' | 'fog';
  ambientHex: string;
  fogHex: string;
  accentHex: string;
  lootMultiplier: number;
  raidDurationSec: number;
  size: number;
  enemyCount: number;
  safeTiers: number[];
  hasBoss: boolean;
  description: string;
}

export interface PlayerProfile {
  version: number;
  callsign: string;
  rubles: number;
  prestigeRank: number;
  totalRaids: number;
  successfulExtractions: number;
  totalKills: number;
  safesCracked: number;
  unlockedTechs: string[];
  unlockedCosmetics: string[];
  baseLevels: Record<BaseModuleId, number>;
  equipment: EquipmentLoadout;
  backpack: ItemStack[];
  safeBox: ItemStack[];
  stash: ItemStack[];
  customization: CustomizationState;
}

export type EnemyArchetype = 'scav' | 'raider' | 'security' | 'marksman' | 'boss';

export interface WorldBox {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: 'wall' | 'building_wall' | 'container' | 'crate' | 'van' | 'pillar' | 'desk';
  blocksSight: boolean;
  indoor?: boolean;
  tint?: string;
}

export interface WorldFloorZone {
  x: number;
  z: number;
  w: number;
  d: number;
  material: 'asphalt' | 'concrete' | 'tile' | 'steel' | 'carpet';
  indoor: boolean;
}

export interface WorldLightPoint {
  x: number;
  y: number;
  z: number;
  color: string;
  intensity: number;
  distance: number;
}

export interface LootContainerState {
  id: string;
  x: number;
  z: number;
  rotY: number;
  kind: 'crate' | 'locker' | 'safe_t1' | 'safe_t2' | 'safe_t3' | 'vault_t4';
  requiredBreachTier: number;
  breachDurationSec: number;
  breachProgress: number;
  breached: boolean;
  opened: boolean;
  alarmed: boolean;
  items: ItemStack[];
}

export interface ExtractionZoneState {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  active: boolean;
  progressSec: number;
  requiredSec: number;
}

export interface WorldMapData {
  seed: number;
  districtId: string;
  width: number;
  depth: number;
  spawns: Array<{ x: number; z: number }>;
  boxes: WorldBox[];
  floors: WorldFloorZone[];
  lights: WorldLightPoint[];
  containers: LootContainerState[];
  extractions: ExtractionZoneState[];
  enemySpawns: Array<{
    x: number;
    z: number;
    archetype: EnemyArchetype;
    patrol: Array<{ x: number; z: number }>;
  }>;
}

export interface SimPlayerInput {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  sprint: boolean;
  crouch: boolean;
  fire: boolean;
  reload: boolean;
  interact: boolean;
  flashlight: boolean;
  activeSlot: 1 | 2;
  useHealSlot?: number;
}

export interface SimPlayerState {
  id: string;
  name: string;
  isHost: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  downed: boolean;
  downedTimer: number;
  extracted: boolean;
  dead: boolean;
  activeSlot: 1 | 2;
  magAmmo1: number;
  magAmmo2: number;
  reloadingTimer: number;
  flashlightOn: boolean;
  crouching: boolean;
  sprinting: boolean;
  interactedId: string | null;
  reviveProgress: number;
  kills: number;
  customization: CustomizationState;
  equipment: EquipmentLoadout;
  backpack: ItemStack[];
  safeBox: ItemStack[];
}

export interface SimEnemyState {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  alertState: 'patrol' | 'suspicious' | 'combat';
  alive: boolean;
  weaponId: string;
  speed: number;
  patrol: Array<{ x: number; z: number }>;
  patrolIndex: number;
  fireCooldown: number;
  investigateX: number;
  investigateZ: number;
  alertTimer: number;
}

export interface SimProjectileEvent {
  id: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
  color: string;
  shooterId: string;
  hitKind: 'none' | 'wall' | 'enemy' | 'player';
  timestamp: number;
}

export interface RaidHudEvent {
  id: string;
  text: string;
  tone: 'info' | 'warn' | 'danger' | 'success';
  timestamp: number;
}

export interface RaidSnapshot {
  tick: number;
  mode: 'base' | 'raid';
  districtId: string;
  seed: number;
  timeRemainingSec: number;
  alarmActive: boolean;
  alarmTimerSec: number;
  players: SimPlayerState[];
  enemies: SimEnemyState[];
  containers: LootContainerState[];
  extractions: ExtractionZoneState[];
  projectiles: SimProjectileEvent[];
  events: RaidHudEvent[];
}

export interface LanServerAdvert {
  id: string;
  hostName: string;
  roomTitle: string;
  ip: string;
  port: number;
  players: number;
  maxPlayers: number;
  mode: 'base' | 'raid';
  districtId: string;
}

export type NetClientMessage =
  | { type: 'hello'; name: string; profile: PlayerProfile }
  | { type: 'input'; input: SimPlayerInput }
  | { type: 'sync_profile'; profile: PlayerProfile }
  | { type: 'start_raid'; districtId: string }
  | { type: 'return_base' }
  | { type: 'loot_take'; containerId: string; itemUid: string }
  | { type: 'loot_take_all'; containerId: string }
  | { type: 'equip_swap'; fromArea: 'backpack' | 'safeBox'; uid: string; targetSlot?: EquipSlotId };

export type NetServerMessage =
  | { type: 'welcome'; playerId: string; seed: number; map: WorldMapData; mode: 'base' | 'raid'; districtId: string }
  | { type: 'world_change'; seed: number; map: WorldMapData; mode: 'base' | 'raid'; districtId: string }
  | { type: 'snapshot'; snapshot: RaidSnapshot }
  | { type: 'raid_result'; extracted: boolean; playerId: string; earnedRub: number; backpack: ItemStack[]; safeBox: ItemStack[]; kills: number; safesCracked: number }
  | { type: 'error'; message: string };
