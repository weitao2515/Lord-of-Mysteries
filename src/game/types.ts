export type WeaponId = 'revolver' | 'cane' | 'greatsword';

export type TarotId = 'fool' | 'sun' | 'justice' | 'hanged_man' | 'star' | 'magician';

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';

export type RoomRewardType = 'boon' | 'sequence' | 'shop' | 'anchor' | 'gold' | 'boss';

export type ControlMode = 'auto' | 'touch' | 'keyboard';

export type GamePhase =
  | 'sanctuary'
  | 'playing'
  | 'boon_select'
  | 'shop'
  | 'paused'
  | 'victory'
  | 'defeat';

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

export interface BoonDef {
  id: string;
  tarotId: TarotId;
  tarotTitle: string;
  tarotHolder: string;
  pathwayName: string;
  name: string;
  description: string;
  accentColor: string;
  rarity: Rarity;
  /** Effect tags applied in engine */
  effectKey:
    | 'fool_paper_bomb'
    | 'fool_spirit_threads'
    | 'fool_fate_crit'
    | 'fool_historical_echo'
    | 'sun_holy_burn'
    | 'sun_notary_power'
    | 'sun_solar_spear'
    | 'sun_purify_dash'
    | 'justice_psychic_fragile'
    | 'justice_placate'
    | 'justice_frenzy_whisper'
    | 'justice_mental_shield'
    | 'hanged_storm_lightning'
    | 'hanged_wind_dash'
    | 'hanged_sea_wrath'
    | 'hanged_thunder_crit'
    | 'star_requiem_freeze'
    | 'star_red_glove_exec'
    | 'star_shadow_step'
    | 'star_midnight_regen'
    | 'magician_astral_blink'
    | 'magician_record_cast'
    | 'magician_space_vortex'
    | 'magician_door_mastery';
  /** Base numeric value scaled by rarity */
  baseValue: number;
}

export interface ActiveBoon {
  def: BoonDef;
  rarity: Rarity;
  level: number;
  value: number;
}

export interface MetaUpgradeDef {
  id: 'vitality' | 'spirituality' | 'paper_stock' | 'potion_mastery' | 'anchor_revive';
  name: string;
  subtitle: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface MetaSave {
  shards: number;
  bestChamber: number;
  runsCompleted: number;
  totalKills: number;
  upgrades: Record<MetaUpgradeDef['id'], number>;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: 'potion' | 'anchor' | 'vitality' | 'boon' | 'spirit';
  purchased: boolean;
}

export interface DoorOption {
  id: string;
  side: 'left' | 'right';
  rewardType: RoomRewardType;
  tarotId?: TarotId;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  accentColor: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  madness: number; // 0..100
  ultimateCharge: number; // 0..100
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownRatio: number; // 0..1
  specialCooldownRatio: number; // 0..1
  castCooldownRatio: number; // 0..1
  ammo?: number;
  maxAmmo?: number;
  reloading?: boolean;
  gold: number;
  shardsEarned: number;
  chamber: number;
  totalChambers: number;
  actName: string;
  sequenceLevel: number; // 9 down to 5
  sequenceName: string;
  weaponId: WeaponId;
  revivesLeft: number;
  enemiesRemaining: number;
  roomCleared: boolean;
  comboCount: number;
  kills: number;
  elapsedSec: number;
  boons: ActiveBoon[];
  boonChoices: ActiveBoon[];
  shopItems: ShopItem[];
  boss: {
    name: string;
    title: string;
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
  nearbyDoorLabel: string | null;
}

export interface TouchInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  attackHeld: boolean;
  aimX: number;
  aimY: number;
  hasManualAim: boolean;
}
