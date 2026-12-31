export type WeaponId = 'revolver' | 'cane' | 'greatsword';

export type SefirahGroupId = 'sefirah_castle' | 'chaos_sea' | 'eternal_darkness';

export type PlayablePathwayId =
  | 'fool'
  | 'door'
  | 'error'
  | 'sun'
  | 'tyrant'
  | 'visionary'
  | 'darkness'
  | 'twilight_giant'
  | 'death';

export type ZoneId = 'tingen_alleys' | 'backlund_catacombs' | 'spirit_reef' | 'astral_throne';

export type ControlMode = 'auto' | 'touch' | 'keyboard';

export type AppScreen = 'title' | 'new_game' | 'safehouse' | 'raid' | 'raid_summary';

export type ItemCategory = 'main_material' | 'supp_material' | 'relic' | 'consumable';

export type ActingTriggerType =
  | 'ambush'
  | 'perfect_dash'
  | 'spirit_vision_kill'
  | 'loot_container'
  | 'marionette_kill'
  | 'steal_item'
  | 'boss_kill'
  | 'clean_extract';

export type ConsumableId = 'sun_charm' | 'calm_potion' | 'paper_pack';

export type SealedArtifactId =
  | 'creeping_hunger'
  | 'quill_008'
  | 'pale_mask'
  | 'sun_brooch';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: 'common' | 'rare' | 'epic' | 'mythic';
  sellPrice: number;
  buyPrice?: number;
  description: string;
  /** For main_material: which sequence tier & sefirah/pathway it advances */
  targetSeqLevel?: number;
  sefirahGroup?: SefirahGroupId;
  color: string;
  icon: string;
}

export interface BagItem {
  uid: string;
  itemId: string;
  qty: number;
}

export interface SealedArtifactDef {
  id: SealedArtifactId;
  code: string;
  name: string;
  price: number;
  accentColor: string;
  buffText: string;
  drawbackText: string;
}

export interface ConsumableDef {
  id: ConsumableId;
  name: string;
  price: number;
  hotkey: string;
  description: string;
  color: string;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  recommendedSeq: string;
  minSeqHint: number; // e.g. 9 for Tingen, 7 for Backlund, 5 for Spirit Reef, 2 for Astral Throne
  bossName: string;
  bossId: 'boss_lanevus' | 'boss_bishop' | 'boss_amon' | 'boss_true_creator';
  accentColor: string;
  theme: 'tingen' | 'backlund' | 'spirit' | 'astral';
  description: string;
  dropSeqLevels: number[];
  landmarks: { name: string; x: number; y: number }[];
}

export interface SequenceNodeDef {
  level: number; // 9 down to 0
  name: string;
  tierLabel: string;
  actingRule: string;
  actingTrigger: ActingTriggerType;
  actingTargetCount: number;
  actingTaskLabel: string;
  abilityName: string;
  abilityDesc: string;
  hpBonus: number;
  damagePct: number;
  spiritBonus: number;
  /** Canon ritual requirement text for Demigod+ (Seq 4..0) */
  ritualNote?: string;
  requiredBossId?: ZoneDef['bossId'];
}

export interface PlayablePathwayDef {
  id: PlayablePathwayId;
  name: string;
  deityName: string;
  sefirahGroup: SefirahGroupId;
  accentColor: string;
  emblem: string;
  recommendedWeapon: WeaponId;
  signatureSkillName: string;
  signatureSkillDesc: string;
  summary: string;
  sequences: SequenceNodeDef[]; // index 0 = Seq 9, index 9 = Seq 0
}

export interface SefirahGroupDef {
  id: SefirahGroupId;
  name: string;
  aboveSequenceTitle: string;
  accentColor: string;
  description: string;
  pathways: PlayablePathwayId[];
  switchFromSeq: number; // 4
}

export interface LineageEntry {
  level: number;
  pathwayId: PlayablePathwayId;
  pathwayName: string;
  sequenceName: string;
  abilityName: string;
  switched: boolean;
  switchType: 'same' | 'neighbor' | 'forbidden';
  accentColor: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  subtitle: string;
  pathwayHint: string;
  description: string;
  primaryName: string;
  specialName: string;
  baseDamage: number;
  specialDamage: number;
  attackCooldown: number;
  specialCooldown: number;
  range: number;
  ammoMax?: number;
  accentColor: string;
}

export interface PlayerProfile {
  initialized: boolean;
  pathwayId: PlayablePathwayId;
  sequenceLevel: number; // 9 down to 0
  digestion: number; // 0..100
  actingCount: number;
  lineage: LineageEntry[];
  gold: number;
  weaponId: WeaponId;
  equippedArtifactId: SealedArtifactId | null;
  ownedArtifacts: SealedArtifactId[];
  /** ItemId -> count in Gray Fog Stash */
  stash: Record<string, number>;
  consumables: Record<ConsumableId, number>;
  clearedBosses: string[];
  stats: {
    raids: number;
    extractions: number;
    kills: number;
    ritualsCompleted: number;
  };
}

export interface ContextPrompt {
  kind: 'loot' | 'extract' | 'marionette' | 'steal';
  label: string;
  sublabel: string;
  targetId: number;
  progress: number; // 0..1
  accentColor: string;
}

export interface RaidSnapshot {
  zoneName: string;
  zoneSubtitle: string;
  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  madness: number; // 0..100
  digestion: number; // 0..100
  actingCount: number;
  actingTargetCount: number;
  actingTaskLabel: string;
  sequenceLevel: number;
  sequenceName: string;
  pathwayId: PlayablePathwayId;
  pathwayName: string;
  pathwayColor: string;
  signatureSkillName: string;
  weaponId: WeaponId;
  ammo?: number;
  maxAmmo?: number;
  reloading?: boolean;
  dashCharges: number;
  maxDashCharges: number;
  specialCooldownRatio: number;
  signatureCooldownRatio: number;
  pendulumCooldownRatio: number;
  spiritVisionOn: boolean;
  pendulumActive: boolean;
  autoAttack: boolean;
  erosionSec: number; // time elapsed in raid
  erosionLevel: number; // 0..3
  artifactId: SealedArtifactId | null;
  artifactTimer: number; // e.g. Creeping Hunger countdown
  marionetteCount: number;
  bag: BagItem[];
  bagCapacity: number;
  secureCase: BagItem[];
  secureCapacity: number;
  consumables: Record<ConsumableId, number>;
  goldFound: number;
  kills: number;
  contextPrompt: ContextPrompt | null;
  extractingProgress: number; // 0..1
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  banner: {
    title: string;
    subtitle: string;
    color: string;
  } | null;
  whisper: string | null;
  paused: boolean;
}

export interface RaidOutcome {
  extracted: boolean;
  zoneId: ZoneId;
  zoneName: string;
  keptItems: BagItem[];
  lostItems: BagItem[];
  goldEarned: number;
  kills: number;
  digestionGained: number;
  newDigestion: number;
  actingCount: number;
  bossDefeatedId: string | null;
  durationSec: number;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  attackHeld: boolean;
}
