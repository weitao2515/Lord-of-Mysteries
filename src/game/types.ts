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

export type TarotId = 'fool' | 'sun' | 'justice' | 'hanged_man' | 'star' | 'magician';

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';

export type RoomRewardType = 'boon' | 'shop' | 'anchor' | 'gold' | 'boss';

export type ControlMode = 'auto' | 'touch' | 'keyboard';

export type GamePhase =
  | 'sanctuary'
  | 'playing'
  | 'ascension'
  | 'boon_select'
  | 'shop'
  | 'paused'
  | 'victory'
  | 'defeat';

export type SequencePerkTag =
  | 'spirit_sight'
  | 'clown_agility'
  | 'magician_flame'
  | 'faceless_evade'
  | 'marionette_threads'
  | 'bizarro_aoe'
  | 'historical_echo'
  | 'miracle_revive'
  | 'attendant_domain'
  | 'deity_fool'
  | 'door_phase'
  | 'trickmaster_bolts'
  | 'astrologer_crit'
  | 'scribe_cast'
  | 'traveler_blink'
  | 'secrets_vortex'
  | 'wanderer_speed'
  | 'planeswalker_multicast'
  | 'key_of_stars'
  | 'deity_door'
  | 'marauder_gold'
  | 'swindler_dodge'
  | 'cryptologist_fragile'
  | 'prometheus_lifesteal'
  | 'dream_stealer'
  | 'parasite_drain'
  | 'mentor_confusion'
  | 'trojan_crit'
  | 'worm_of_time'
  | 'deity_error'
  | 'bard_purify'
  | 'light_suppliant'
  | 'solar_priest_burn'
  | 'notary_power'
  | 'priest_of_light'
  | 'unshadowed_spear'
  | 'justice_mentor'
  | 'lightseeker_nova'
  | 'white_angel_heal'
  | 'deity_sun'
  | 'sailor_vigor'
  | 'folk_of_rage'
  | 'seafarer_storm'
  | 'wind_blessed'
  | 'ocean_songster'
  | 'cataclysm_lightning'
  | 'sea_king_wrath'
  | 'calamity_speed'
  | 'thunder_god'
  | 'deity_tyrant'
  | 'spectator_calm'
  | 'telepathist_crit'
  | 'psychiatrist_placate'
  | 'hypnotist_stun'
  | 'dreamwalker_dodge'
  | 'manipulator_fragile'
  | 'dream_weaver'
  | 'discerner_shield'
  | 'author_fate'
  | 'deity_visionary'
  | 'sleepless_night'
  | 'midnight_poet'
  | 'nightmare_sleep'
  | 'requiem_control'
  | 'spirit_warlock'
  | 'nightwatcher_exec'
  | 'horror_bishop'
  | 'servant_conceal'
  | 'knight_misfortune'
  | 'deity_darkness'
  | 'warrior_body'
  | 'pugilist_melee'
  | 'weapon_master'
  | 'dawn_paladin'
  | 'guardian_shield'
  | 'demon_hunter'
  | 'silver_knight'
  | 'glory_aura'
  | 'hand_of_god'
  | 'deity_twilight'
  | 'corpse_collector'
  | 'gravedigger_drain'
  | 'spirit_medium'
  | 'spirit_guide'
  | 'gatekeeper_summon'
  | 'undying_revive'
  | 'ferryman_exec'
  | 'death_consul'
  | 'pale_emperor'
  | 'deity_death';

export interface SequenceNodeDef {
  level: number; // 9 down to 0
  name: string;
  tierLabel: string; // 低序列 / 中序列 / 半神·圣者 / 天使 / 真神
  actingRule: string;
  abilityName: string;
  abilityDesc: string;
  perkTag: SequencePerkTag;
  hpBonus: number;
  damagePct: number; // additive %
  spiritBonus: number;
}

export interface PlayablePathwayDef {
  id: PlayablePathwayId;
  name: string; // e.g. 占卜家途径
  deityName: string; // e.g. 愚者
  sefirahGroup: SefirahGroupId;
  accentColor: string;
  emblem: string;
  recommendedWeapon: WeaponId;
  summary: string;
  sequences: SequenceNodeDef[]; // index 0 = seq 9, index 9 = seq 0
}

export interface SefirahGroupDef {
  id: SefirahGroupId;
  name: string; // e.g. 源堡 · 诡秘之主
  aboveSequenceTitle: string;
  accentColor: string;
  description: string;
  pathways: PlayablePathwayId[];
  switchFromSeq: number; // canon: 4 (Demigod)
}

export interface LineageEntry {
  level: number;
  pathwayId: PlayablePathwayId;
  pathwayName: string;
  sequenceName: string;
  abilityName: string;
  perkTag: SequencePerkTag;
  switched: boolean;
  switchType?: 'same' | 'neighbor' | 'forbidden';
  accentColor: string;
}

export interface AscensionOption {
  pathwayId: PlayablePathwayId;
  pathwayName: string;
  deityName: string;
  sequence: SequenceNodeDef;
  switchType: 'same' | 'neighbor' | 'forbidden';
  madnessCost: number;
  accentColor: string;
  emblem: string;
  warning?: string;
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
  bestSequence: number; // 9 down to 0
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
  digestion: number; // 0..100 potion digestion progress
  ultimateCharge: number; // 0..100
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownRatio: number;
  specialCooldownRatio: number;
  castCooldownRatio: number;
  ammo?: number;
  maxAmmo?: number;
  reloading?: boolean;
  gold: number;
  shardsEarned: number;
  chamber: number;
  totalChambers: number;
  actName: string;
  sequenceLevel: number; // 9 down to 0
  sequenceName: string;
  sequenceTierLabel: string;
  actingRule: string;
  pathwayId: PlayablePathwayId;
  pathwayName: string;
  pathwayColor: string;
  sefirahGroupId: SefirahGroupId;
  lineage: LineageEntry[];
  ascensionOptions: AscensionOption[];
  canSwitchPathwayNext: boolean;
  weaponId: WeaponId;
  revivesLeft: number;
  enemiesRemaining: number;
  roomCleared: boolean;
  doors: DoorOption[];
  autoAttack: boolean;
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
  moveX: number;
  moveY: number;
  attackHeld: boolean;
  aimX: number;
  aimY: number;
  hasManualAim: boolean;
}
