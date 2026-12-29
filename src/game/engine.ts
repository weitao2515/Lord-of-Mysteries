import { sound } from './audio';
import {
  ACT_NAMES,
  BOON_POOL,
  MADNESS_WHISPERS,
  RARITY_CONFIG,
  TAROT_META,
  TOTAL_CHAMBERS,
  WEAPONS,
  rollRarity,
} from './content';
import {
  buildAscensionOptions,
  getPathwayDef,
  getSefirahGroup,
  getSequenceNode,
} from './pathways';
import {
  ActiveBoon,
  AscensionOption,
  BoonDef,
  ControlMode,
  DoorOption,
  GamePhase,
  HudSnapshot,
  LineageEntry,
  MetaSave,
  PlayablePathwayId,
  RoomRewardType,
  SequencePerkTag,
  ShopItem,
  TarotId,
  TouchInputState,
  WeaponDef,
  WeaponId,
} from './types';

const WORLD_W = 1240;
const WORLD_H = 740;
const WALL_PAD = 64;

interface Pillar {
  x: number;
  y: number;
  r: number;
  hasLamp?: boolean;
}

interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  spirit: number;
  maxSpirit: number;
  madness: number;
  ultimateCharge: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargeTimer: number;
  dashRechargeDuration: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  castCooldown: number;
  comboStep: number;
  comboResetTimer: number;
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  hitFlash: number;
  revivesLeft: number;
  scarfTrail: { x: number; y: number }[];
  stepPhase: number;
}

type EnemyKind =
  | 'cultist'
  | 'hound'
  | 'marionette'
  | 'watcher'
  | 'knight'
  | 'wraith'
  | 'boss_lanevus'
  | 'boss_bishop'
  | 'boss_amon'
  | 'boss_true_creator';

interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  madnessOnHit: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover';
  stateTimer: number;
  attackPattern: number;
  aimAngle: number;
  targetX: number;
  targetY: number;
  hitFlash: number;
  burnTimer: number;
  burnDps: number;
  fragileTimer: number;
  fragileMult: number;
  slowTimer: number;
  stunTimer: number;
  tetheredTimer: number;
  bossPhase: number;
  monoclePulse: number;
}

interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: Set<number>;
  kind: 'bullet' | 'card' | 'wave' | 'air_bullet' | 'orb' | 'spear' | 'star_bolt';
  madnessOnHit?: number;
  homing?: boolean;
  isCrit?: boolean;
  destroysEnemyBullets?: boolean;
}

interface PaperDecoy {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  explodes: boolean;
  explosionDamage: number;
  rotation: number;
}

interface HazardZone {
  x: number;
  y: number;
  r: number;
  delay: number;
  maxDelay: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  kind: 'meteor' | 'solar' | 'lightning' | 'vortex' | 'clock_bomb' | 'fog_pillar';
  triggered: boolean;
  persistTimer: number;
  madnessOnHit?: number;
}

interface SlashVisual {
  x: number;
  y: number;
  angle: number;
  radius: number;
  arc: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'gold' | 'shard' | 'heal' | 'anchor';
  amount: number;
  life: number;
}

interface DelayedAction {
  timer: number;
  run: () => void;
}

export interface EngineCallbacks {
  onSnapshot: (snap: HudSnapshot) => void;
  onRunFinished: (result: {
    victory: boolean;
    chamber: number;
    sequenceLevel: number;
    kills: number;
    shardsEarned: number;
  }) => void;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function dist(x1: number, y1: number, x2: number, y2: number) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function angleDiff(a: number, b: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private uiEmitTimer = 0;
  private nextId = 1;

  private phase: GamePhase = 'sanctuary';
  private meta: MetaSave;
  private weaponDef: WeaponDef = WEAPONS[0];
  private controlMode: ControlMode = 'auto';
  private autoAttack = false;

  // Input & buffering
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDownLeft = false;
  private mouseActive = false;
  private dashBuffer = 0;
  private specialBuffer = 0;
  private castBuffer = 0;
  private touch: TouchInputState = {
    moveX: 0,
    moveY: 0,
    attackHeld: false,
    aimX: 1,
    aimY: 0,
    hasManualAim: false,
  };

  private cameraX = WORLD_W / 2;
  private cameraY = WORLD_H / 2;
  private cameraZoom = 1;
  private shakeAmp = 0;
  private hitstopTimer = 0;
  private time = 0;

  private player!: PlayerState;
  private pillars: Pillar[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private decoys: PaperDecoy[] = [];
  private hazards: HazardZone[] = [];
  private slashes: SlashVisual[] = [];
  private bolts: LightningBolt[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private pickups: Pickup[] = [];
  private delayedActions: DelayedAction[] = [];

  private doors: DoorOption[] = [];
  private doorEnterProgress = 0;
  private activeDoorId: string | null = null;

  // Progression: Sequence 9 -> 0 & Pathway Switching
  private chamber = 1;
  private pathwayId: PlayablePathwayId = 'fool';
  private sequenceLevel = 9; // 9 down to 0!
  private digestion = 0; // 0..100
  private lineage: LineageEntry[] = [];
  private perkSet = new Set<SequencePerkTag>();
  private sequenceDamagePct = 0;
  private ascensionOptions: AscensionOption[] = [];
  private pendingPostAscensionBoon: TarotId | undefined;
  private shouldOpenBoonAfterAscension = false;

  private gold = 0;
  private shardsEarned = 0;
  private kills = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private elapsedSec = 0;
  private roomCleared = false;
  private roomRewardPending: RoomRewardType | null = null;
  private roomRewardTarot: TarotId | undefined;
  private waveQueue: EnemyKind[][] = [];

  private boons: ActiveBoon[] = [];
  private boonChoices: ActiveBoon[] = [];
  private shopItems: ShopItem[] = [];

  private banner: { title: string; subtitle: string; color: string; timer: number } | null = null;
  private whisper: { text: string; timer: number } | null = null;
  private whisperCooldown = 4;
  private fogWisps: { x: number; y: number; r: number; vx: number; alpha: number }[] = [];
  private autoTargetId: number | null = null;

  constructor(canvas: HTMLCanvasElement, meta: MetaSave, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D context');
    this.ctx = ctx;
    this.meta = meta;
    this.callbacks = callbacks;

    for (let i = 0; i < 24; i++) {
      this.fogWisps.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        r: 70 + Math.random() * 140,
        vx: 8 + Math.random() * 18,
        alpha: 0.03 + Math.random() * 0.05,
      });
    }

    this.initPlayer(WEAPONS[0], 'fool');
    this.setupPillars(1);
    this.attachEvents();
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
    this.emitSnapshot(true);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.detachEvents();
  }

  public updateMeta(meta: MetaSave) {
    this.meta = meta;
  }

  public setControlMode(mode: ControlMode) {
    this.controlMode = mode;
  }

  public setAutoAttack(enabled: boolean) {
    this.autoAttack = enabled;
    this.emitSnapshot(true);
  }

  public toggleAutoAttack(): boolean {
    this.autoAttack = !this.autoAttack;
    this.emitSnapshot(true);
    return this.autoAttack;
  }

  public setTouchInput(partial: Partial<TouchInputState>) {
    this.touch = { ...this.touch, ...partial };
  }

  public triggerPrimaryTap() {
    if (this.phase !== 'playing') return;
    this.performPrimaryAttack();
  }

  public triggerSpecial() {
    if (this.phase !== 'playing') return;
    this.specialBuffer = 0.14;
    this.performSpecialAttack();
  }

  public triggerDash() {
    if (this.phase !== 'playing') return;
    this.dashBuffer = 0.14;
    this.performDash();
  }

  public triggerCast() {
    if (this.phase !== 'playing') return;
    this.castBuffer = 0.14;
    this.performSpiritCast();
  }

  public triggerUltimate() {
    if (this.phase !== 'playing') return;
    this.performUltimate();
  }

  public enterDoorById(doorId: string) {
    if (this.phase !== 'playing' || !this.roomCleared) return;
    const door = this.doors.find((d) => d.id === doorId);
    if (!door) return;
    this.enterChamber(this.chamber + 1, door.rewardType, door.tarotId);
  }

  public setPaused(paused: boolean) {
    if (this.phase === 'playing' && paused) {
      this.phase = 'paused';
      this.emitSnapshot(true);
    } else if (this.phase === 'paused' && !paused) {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitSnapshot(true);
    }
  }

  public returnToSanctuary() {
    this.phase = 'sanctuary';
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.doors = [];
    this.emitSnapshot(true);
  }

  public startNewRun(weaponId: WeaponId, pathwayId: PlayablePathwayId = 'fool') {
    const def = WEAPONS.find((w) => w.id === weaponId) ?? WEAPONS[0];
    this.weaponDef = def;
    this.chamber = 1;
    this.pathwayId = pathwayId;
    this.sequenceLevel = 9;
    this.digestion = 0;
    this.lineage = [];
    this.perkSet.clear();
    this.sequenceDamagePct = 0;
    this.ascensionOptions = [];
    this.shouldOpenBoonAfterAscension = false;

    this.gold = 25;
    this.shardsEarned = 0;
    this.kills = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.elapsedSec = 0;
    this.boons = [];
    this.boonChoices = [];
    this.shopItems = [];
    this.initPlayer(def, pathwayId);
    this.phase = 'playing';
    this.enterChamber(1, 'boon', 'fool');
    this.emitSnapshot(true);
  }

  public chooseAscension(index: number) {
    if (this.phase !== 'ascension') return;
    const picked = this.ascensionOptions[index];
    if (!picked) return;

    const prevPathway = this.pathwayId;
    this.pathwayId = picked.pathwayId;
    this.sequenceLevel = picked.sequence.level;
    this.digestion = 0;

    // Record into Lineage & activate perk permanently (multi-pathway synergy!)
    const entry: LineageEntry = {
      level: picked.sequence.level,
      pathwayId: picked.pathwayId,
      pathwayName: picked.pathwayName,
      sequenceName: picked.sequence.name,
      abilityName: picked.sequence.abilityName,
      perkTag: picked.sequence.perkTag,
      switched: picked.pathwayId !== prevPathway,
      switchType: picked.switchType,
      accentColor: picked.accentColor,
    };
    this.lineage.push(entry);
    this.perkSet.add(picked.sequence.perkTag);
    this.sequenceDamagePct += picked.sequence.damagePct;

    // Apply immediate stats
    this.player.maxHp += picked.sequence.hpBonus;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(picked.sequence.hpBonus * 1.15) + 18);
    this.player.maxSpirit += picked.sequence.spiritBonus;
    this.player.spirit = this.player.maxSpirit;

    // Madness adjustment: orthodox cleanses slightly, neighbor adds +10, forbidden adds +38!
    if (picked.madnessCost > 0) {
      this.player.madness = Math.min(96, this.player.madness + picked.madnessCost);
    } else {
      this.player.madness = Math.max(0, this.player.madness - 12);
    }

    // Immediate special sequence triggers
    if (
      picked.sequence.perkTag === 'traveler_blink' ||
      picked.sequence.perkTag === 'calamity_speed' ||
      picked.sequence.perkTag === 'dreamwalker_dodge' ||
      picked.sequence.perkTag === 'spirit_warlock' ||
      picked.sequence.perkTag === 'silver_knight'
    ) {
      this.player.maxDashCharges += 1;
      this.player.dashCharges = this.player.maxDashCharges;
    }
    if (
      picked.sequence.perkTag === 'miracle_revive' ||
      picked.sequence.perkTag === 'undying_revive'
    ) {
      this.player.revivesLeft += 1;
    }
    if (picked.sequence.level === 0) {
      this.player.hp = this.player.maxHp;
      this.player.ultimateCharge = 100;
      this.player.madness = Math.max(0, this.player.madness - 40);
    }

    sound.ultimate();
    this.shakeAmp = picked.sequence.level === 0 ? 15 : 8;
    this.spawnRingParticles(this.player.x, this.player.y, picked.accentColor, picked.sequence.level === 0 ? 55 : 32, 280);

    const switchTag =
      picked.switchType === 'neighbor'
        ? ' · 邻近转途成功！'
        : picked.switchType === 'forbidden'
          ? ' · 禁忌跨组转途！'
          : '';
    this.showBanner(
      picked.sequence.level === 0
        ? `成神仪式完成 · 序列0「${picked.sequence.name}」`
        : `晋升序列${picked.sequence.level} · 「${picked.sequence.name}」${switchTag}`,
      `习得【${picked.sequence.abilityName}】· ${picked.sequence.tierLabel}`,
      picked.accentColor
    );

    this.ascensionOptions = [];

    if (this.shouldOpenBoonAfterAscension) {
      this.shouldOpenBoonAfterAscension = false;
      this.openBoonSelection(this.pendingPostAscensionBoon);
    } else {
      this.phase = 'playing';
      this.spawnExitDoors();
      this.emitSnapshot(true);
    }
  }

  public chooseBoon(index: number) {
    if (this.phase !== 'boon_select') return;
    const picked = this.boonChoices[index];
    if (!picked) return;

    const existing = this.boons.find((b) => b.def.id === picked.def.id);
    if (existing) {
      existing.level += 1;
      existing.value = Math.round((existing.value + picked.value * 0.55) * 10) / 10;
    } else {
      this.boons.push(picked);
    }

    if (picked.def.effectKey === 'star_shadow_step') {
      this.player.maxDashCharges += 1;
      this.player.dashCharges = this.player.maxDashCharges;
      this.player.dashRechargeDuration = Math.max(0.65, this.player.dashRechargeDuration * 0.85);
    }
    if (picked.def.effectKey === 'justice_placate') {
      this.player.maxHp += 15;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 15);
    }

    sound.boonChime();
    this.spawnRingParticles(this.player.x, this.player.y, picked.def.accentColor, 26, 220);
    this.addFloatingText(this.player.x, this.player.y - 36, `赐福：${picked.def.name}`, picked.def.accentColor, 17);
    this.boonChoices = [];
    this.phase = 'playing';
    if (this.doors.length === 0) {
      this.spawnExitDoors();
    }
    this.emitSnapshot(true);
  }

  public buyShopItem(itemId: string) {
    if (this.phase !== 'shop') return;
    const item = this.shopItems.find((i) => i.id === itemId);
    if (!item || item.purchased || this.gold < item.cost) return;

    this.gold -= item.cost;
    item.purchased = true;
    sound.boonChime();

    if (item.icon === 'potion') {
      const heal = Math.round(this.player.maxHp * 0.45);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.addFloatingText(this.player.x, this.player.y - 32, `+${heal} 生命`, '#6ec4a8', 17);
    } else if (item.icon === 'anchor') {
      this.player.madness = Math.max(0, this.player.madness - 60);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.addFloatingText(this.player.x, this.player.y - 32, '理智稳固', '#e6c882', 17);
    } else if (item.icon === 'vitality') {
      this.player.maxHp += 32;
      this.player.hp += 32;
      this.addFloatingText(this.player.x, this.player.y - 32, '+32 生命上限', '#f2b84b', 17);
    } else if (item.icon === 'spirit') {
      this.player.maxSpirit += 25;
      this.player.spirit = this.player.maxSpirit;
      this.player.ultimateCharge = Math.min(100, this.player.ultimateCharge + 55);
      this.addFloatingText(this.player.x, this.player.y - 32, '灵性暴涨', '#5ea7cf', 17);
    } else if (item.icon === 'boon') {
      this.openBoonSelection(undefined);
      return;
    }

    this.emitSnapshot(true);
  }

  public closeShop() {
    if (this.phase !== 'shop') return;
    if (this.sequenceLevel > Math.max(0, 9 - this.chamber)) {
      this.triggerChamberAscension(false, undefined);
      return;
    }
    this.phase = 'playing';
    if (this.doors.length === 0) {
      this.spawnExitDoors();
    }
    this.emitSnapshot(true);
  }

  private hasPerk(tag: SequencePerkTag): boolean {
    return this.perkSet.has(tag);
  }

  private initPlayer(def: WeaponDef, pathwayId: PlayablePathwayId) {
    const pw = getPathwayDef(pathwayId);
    const seq9 = getSequenceNode(pathwayId, 9);
    const vit = this.meta.upgrades.vitality;
    const spi = this.meta.upgrades.spirituality;
    const papers = this.meta.upgrades.paper_stock;
    const revives = this.meta.upgrades.anchor_revive;

    this.lineage = [
      {
        level: 9,
        pathwayId: pw.id,
        pathwayName: pw.name,
        sequenceName: seq9.name,
        abilityName: seq9.abilityName,
        perkTag: seq9.perkTag,
        switched: false,
        switchType: 'same',
        accentColor: pw.accentColor,
      },
    ];
    this.perkSet = new Set([seq9.perkTag]);
    this.sequenceDamagePct = seq9.damagePct;

    const maxHp = 115 + vit * 18 + seq9.hpBonus;
    const maxSpirit = 100 + spi * 15 + seq9.spiritBonus;
    const maxDashes = 2 + papers;

    this.player = {
      x: WORLD_W / 2,
      y: WORLD_H - 135,
      vx: 0,
      vy: 0,
      r: 17,
      aimAngle: -Math.PI / 2,
      hp: maxHp,
      maxHp,
      spirit: maxSpirit,
      maxSpirit,
      madness: 0,
      ultimateCharge: 22,
      dashCharges: maxDashes,
      maxDashCharges: maxDashes,
      dashRechargeTimer: 0,
      dashRechargeDuration: 1.12,
      dashTimer: 0,
      dashDirX: 0,
      dashDirY: -1,
      invulnTimer: 0,
      attackCooldown: 0,
      specialCooldown: 0,
      castCooldown: 0,
      comboStep: 0,
      comboResetTimer: 0,
      ammo: def.ammoMax ?? 0,
      maxAmmo: def.ammoMax ?? 0,
      reloadTimer: 0,
      hitFlash: 0,
      revivesLeft: revives,
      scarfTrail: [],
      stepPhase: 0,
    };
  }

  private getBoon(key: BoonDef['effectKey']): ActiveBoon | undefined {
    return this.boons.find((b) => b.def.effectKey === key);
  }

  private getActNumber(): number {
    if (this.chamber <= 3) return 1;
    if (this.chamber <= 6) return 2;
    if (this.chamber <= 9) return 3;
    return 4;
  }

  private setupPillars(chamber: number) {
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    if (chamber === 3 || chamber === 6 || chamber === 9 || chamber === 10) {
      this.pillars = [
        { x: cx - 325, y: cy - 150, r: 30, hasLamp: true },
        { x: cx + 325, y: cy - 150, r: 30, hasLamp: true },
        { x: cx - 325, y: cy + 150, r: 30, hasLamp: true },
        { x: cx + 325, y: cy + 150, r: 30, hasLamp: true },
      ];
    } else if (chamber % 3 === 1) {
      this.pillars = [
        { x: cx - 240, y: cy - 90, r: 28, hasLamp: true },
        { x: cx + 240, y: cy - 90, r: 28, hasLamp: true },
        { x: cx - 240, y: cy + 100, r: 28 },
        { x: cx + 240, y: cy + 100, r: 28 },
      ];
    } else if (chamber % 3 === 2) {
      this.pillars = [
        { x: cx, y: cy - 10, r: 34, hasLamp: true },
        { x: cx - 350, y: cy, r: 26, hasLamp: true },
        { x: cx + 350, y: cy, r: 26, hasLamp: true },
      ];
    } else {
      this.pillars = [
        { x: cx - 190, y: cy, r: 28, hasLamp: true },
        { x: cx + 190, y: cy, r: 28, hasLamp: true },
      ];
    }
  }

  private enterChamber(chamberNum: number, rewardType: RoomRewardType, tarotId?: TarotId) {
    this.chamber = chamberNum;
    this.roomCleared = false;
    this.roomRewardPending = rewardType;
    this.roomRewardTarot = tarotId;
    this.doors = [];
    this.doorEnterProgress = 0;
    this.activeDoorId = null;

    this.enemies = [];
    this.projectiles = [];
    this.decoys = [];
    this.hazards = [];
    this.slashes = [];
    this.bolts = [];
    this.pickups = [];
    this.delayedActions = [];
    this.waveQueue = [];

    this.player.x = WORLD_W / 2;
    this.player.y = WORLD_H - 125;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.invulnTimer = 0.85;
    this.setupPillars(chamberNum);

    const actInfo = ACT_NAMES[this.getActNumber()];

    // Non-combat utility chambers still advance sequence digestion by 1 step so players NEVER get stuck below Seq 0!
    if (rewardType === 'shop') {
      this.roomCleared = true;
      this.digestion = 100;
      this.generateShopItems();
      this.showBanner('廷根黑市 · 非凡交易', '补给完毕后可消化魔药并晋升序列', '#e6c882');
      this.phase = 'shop';
      this.emitSnapshot(true);
      return;
    }

    if (rewardType === 'anchor') {
      this.roomCleared = true;
      this.digestion = 100;
      const heal = Math.round(this.player.maxHp * 0.45);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.player.madness = Math.max(0, this.player.madness - 65);
      this.player.spirit = this.player.maxSpirit;
      sound.boonChime();
      this.spawnRingParticles(this.player.x, this.player.y, '#6ec4a8', 32, 240);
      this.showBanner('理性之锚 · 灰雾庇护', `生命 +${heal}，失控大幅净化，魔药已完全消化`, '#6ec4a8');
      this.delayedActions.push({
        timer: 0.75,
        run: () => this.triggerChamberAscension(false, undefined),
      });
      this.emitSnapshot(true);
      return;
    }

    if (chamberNum === 3) {
      this.showBanner('首领战 · 兰尔乌斯残影', '击败后晋升序列 6', '#e0535f');
      this.spawnEnemy('boss_lanevus', WORLD_W / 2, 200);
    } else if (chamberNum === 6) {
      this.showBanner('首领战 · 极光会血红主教', '击败后晋升序列 3（圣者）', '#e0535f');
      this.spawnEnemy('boss_bishop', WORLD_W / 2, 200);
    } else if (chamberNum === 9) {
      this.showBanner('天使之战 · 阿蒙分身「时之虫」', '击败后开启序列 0 成神仪式！', '#f2c96b');
      this.spawnEnemy('boss_amon', WORLD_W / 2, 200);
    } else if (chamberNum === 10) {
      const pw = getPathwayDef(this.pathwayId);
      this.showBanner(
        `终局神战 · 序列0「${pw.deityName}」vs 堕落造物主投影`,
        '释放真神权柄，终结星空污染！',
        pw.accentColor
      );
      this.spawnEnemy('boss_true_creator', WORLD_W / 2, 200);
    } else {
      const targetSeq = Math.max(0, 9 - chamberNum);
      this.showBanner(
        `第 ${chamberNum} 厅 · ${actInfo.act}`,
        `肃清邪祟以完全消化魔药 → 晋升序列 ${targetSeq}`,
        '#c8a258'
      );
      this.populateWaves(chamberNum);
      this.spawnNextWave();
    }

    this.emitSnapshot(true);
  }

  private populateWaves(chamberNum: number) {
    if (chamberNum === 1) {
      this.waveQueue = [
        ['cultist', 'hound', 'hound', 'marionette'],
        ['cultist', 'marionette', 'hound', 'cultist'],
      ];
    } else if (chamberNum === 2) {
      this.waveQueue = [
        ['hound', 'marionette', 'cultist', 'watcher'],
        ['knight', 'cultist', 'hound', 'marionette'],
      ];
    } else if (chamberNum <= 5) {
      this.waveQueue = [
        ['marionette', 'watcher', 'cultist', 'knight', 'hound'],
        ['wraith', 'watcher', 'knight', 'cultist', 'marionette'],
      ];
    } else {
      this.waveQueue = [
        ['wraith', 'watcher', 'knight', 'marionette', 'hound', 'cultist'],
        ['knight', 'wraith', 'watcher', 'wraith', 'marionette', 'knight'],
      ];
    }
  }

  private spawnNextWave() {
    const wave = this.waveQueue.shift();
    if (!wave) return;
    for (const kind of wave) {
      let sx = 0;
      let sy = 0;
      for (let attempt = 0; attempt < 20; attempt++) {
        sx = WALL_PAD + 70 + Math.random() * (WORLD_W - (WALL_PAD + 70) * 2);
        sy = WALL_PAD + 60 + Math.random() * (WORLD_H * 0.56);
        const farPlayer = dist(sx, sy, this.player.x, this.player.y) > 190;
        const clearPillar = this.pillars.every((p) => dist(sx, sy, p.x, p.y) > p.r + 36);
        if (farPlayer && clearPillar) break;
      }
      this.spawnEnemy(kind, sx, sy);
      this.spawnRingParticles(sx, sy, '#b82936', 12, 110);
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number) {
    const scale = 1 + (this.chamber - 1) * 0.16;
    const configs: Record<
      EnemyKind,
      { name: string; hp: number; r: number; speed: number; damage: number; madness: number; isBoss: boolean }
    > = {
      cultist: { name: '极光会狂信徒', hp: 58, r: 16, speed: 92, damage: 11, madness: 6, isBoss: false },
      hound: { name: '灵界猎犬', hp: 50, r: 15, speed: 165, damage: 13, madness: 5, isBoss: false },
      marionette: { name: '失控秘偶', hp: 78, r: 18, speed: 112, damage: 14, madness: 7, isBoss: false },
      watcher: { name: '隐秘之眼', hp: 66, r: 18, speed: 78, damage: 12, madness: 14, isBoss: false },
      knight: { name: '堕落铁血骑士', hp: 138, r: 23, speed: 84, damage: 18, madness: 8, isBoss: false },
      wraith: { name: '灰雾怨灵', hp: 74, r: 17, speed: 122, damage: 13, madness: 12, isBoss: false },
      boss_lanevus: {
        name: '兰尔乌斯 · 堕落残影',
        hp: 680,
        r: 34,
        speed: 105,
        damage: 18,
        madness: 13,
        isBoss: true,
      },
      boss_bishop: {
        name: '极光会血红主教',
        hp: 1120,
        r: 36,
        speed: 118,
        damage: 21,
        madness: 15,
        isBoss: true,
      },
      boss_amon: {
        name: '阿蒙分身 · 时之虫',
        hp: 1680,
        r: 34,
        speed: 134,
        damage: 24,
        madness: 18,
        isBoss: true,
      },
      boss_true_creator: {
        name: '堕落造物主投影 · 真实造物主',
        hp: 2650,
        r: 44,
        speed: 125,
        damage: 28,
        madness: 22,
        isBoss: true,
      },
    };
    const c = configs[kind];
    const hp = Math.round(c.hp * (c.isBoss ? 1 : scale));
    this.enemies.push({
      id: this.nextId++,
      kind,
      name: c.name,
      isBoss: c.isBoss,
      x,
      y,
      vx: 0,
      vy: 0,
      r: c.r,
      hp,
      maxHp: hp,
      speed: c.speed,
      damage: Math.round(c.damage * (1 + (this.chamber - 1) * 0.05)),
      madnessOnHit: c.madness,
      state: 'chase',
      stateTimer: 0.7 + Math.random() * 0.8,
      attackPattern: 0,
      aimAngle: Math.atan2(this.player.y - y, this.player.x - x),
      targetX: this.player.x,
      targetY: this.player.y,
      hitFlash: 0,
      burnTimer: 0,
      burnDps: 0,
      fragileTimer: 0,
      fragileMult: 1,
      slowTimer: 0,
      stunTimer: 0,
      tetheredTimer: 0,
      bossPhase: 1,
      monoclePulse: 0,
    });
  }

  private showBanner(title: string, subtitle: string, color: string) {
    this.banner = { title, subtitle, color, timer: 3.1 };
  }

  private triggerChamberAscension(openBoonAfter: boolean, tarotId?: TarotId) {
    if (this.sequenceLevel <= 0) {
      if (openBoonAfter) this.openBoonSelection(tarotId);
      else this.spawnExitDoors();
      return;
    }

    const nextSeq = this.sequenceLevel - 1;
    this.ascensionOptions = buildAscensionOptions(this.pathwayId, nextSeq);
    this.shouldOpenBoonAfterAscension = openBoonAfter;
    this.pendingPostAscensionBoon = tarotId;
    this.phase = 'ascension';
    sound.boonChime();
    this.emitSnapshot(true);
  }

  private openBoonSelection(forcedTarot?: TarotId) {
    const tarotPool: TarotId[] = ['fool', 'sun', 'justice', 'hanged_man', 'star', 'magician'];
    const chosenTarot = forcedTarot ?? tarotPool[Math.floor(Math.random() * tarotPool.length)];
    const pool = BOON_POOL.filter((b) => b.tarotId === chosenTarot);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);

    this.boonChoices = shuffled.map((def) => {
      const rarity = rollRarity(this.chamber);
      const mult = RARITY_CONFIG[rarity].mult;
      const value = Math.round(def.baseValue * mult * 10) / 10;
      return { def, rarity, level: 1, value };
    });

    this.phase = 'boon_select';
    sound.boonChime();
    this.emitSnapshot(true);
  }

  private generateShopItems() {
    this.shopItems = [
      {
        id: 'shop_potion',
        name: '安神治疗魔药',
        description: '立即恢复 45% 最大生命值。',
        cost: 28,
        icon: 'potion',
        purchased: false,
      },
      {
        id: 'shop_anchor',
        name: '银制护身符（锚）',
        description: '净化 60 点失控值，并回复 20 生命。',
        cost: 26,
        icon: 'anchor',
        purchased: false,
      },
      {
        id: 'shop_vitality',
        name: '巨人血脉精华',
        description: '本局最大生命值永久 +32，并立即等量回复。',
        cost: 42,
        icon: 'vitality',
        purchased: false,
      },
      {
        id: 'shop_spirit',
        name: '灵界星尘结晶',
        description: '灵性上限 +25、灵性回满，且终极技充能 +55%。',
        cost: 34,
        icon: 'spirit',
        purchased: false,
      },
      {
        id: 'shop_boon',
        name: '神秘塔罗启示',
        description: '立刻触发一次塔罗会赐福三选一。',
        cost: 46,
        icon: 'boon',
        purchased: false,
      },
    ];
  }

  private spawnExitDoors() {
    if (this.chamber >= TOTAL_CHAMBERS) return;
    sound.doorOpen();
    const nextChamber = this.chamber + 1;

    if (nextChamber === 3 || nextChamber === 6 || nextChamber === 9 || nextChamber === 10) {
      const bossLabel =
        nextChamber === 3
          ? '首领 · 兰尔乌斯残影'
          : nextChamber === 6
            ? '首领 · 极光会血红主教'
            : nextChamber === 9
              ? '天使首领 · 阿蒙分身'
              : '终局神战 · 堕落造物主投影';
      this.doors = [
        {
          id: 'door_boss',
          side: 'left',
          rewardType: 'boss',
          label: bossLabel,
          sublabel: nextChamber === 10 ? '以真神之躯降临神座' : '踏入猩红雾门',
          x: WORLD_W / 2,
          y: WALL_PAD + 14,
          accentColor: nextChamber === 10 ? '#f2c96b' : '#e0535f',
        },
      ];
      this.emitSnapshot(true);
      return;
    }

    const tarots: TarotId[] = ['fool', 'sun', 'justice', 'hanged_man', 'star', 'magician'];
    const pickTarot = () => tarots[Math.floor(Math.random() * tarots.length)];

    const buildDoor = (side: 'left' | 'right', rewardType: RoomRewardType): DoorOption => {
      const x = side === 'left' ? WORLD_W / 2 - 220 : WORLD_W / 2 + 220;
      const y = WALL_PAD + 14;
      if (rewardType === 'boon') {
        const t = pickTarot();
        const meta = TAROT_META[t];
        return {
          id: `door_${side}`,
          side,
          rewardType,
          tarotId: t,
          label: `${meta.title}赐福`,
          sublabel: `${meta.pathway} · 通往序列${Math.max(0, this.sequenceLevel - 1)}`,
          x,
          y,
          accentColor: meta.color,
        };
      }
      if (rewardType === 'shop') {
        return {
          id: `door_${side}`,
          side,
          rewardType,
          label: '廷根黑市商铺',
          sublabel: '金镑交易与魔药补给',
          x,
          y,
          accentColor: '#e08a3c',
        };
      }
      return {
        id: `door_${side}`,
        side,
        rewardType: 'anchor',
        label: '理性之锚圣坛',
        sublabel: '回血净化并稳固晋升',
        x,
        y,
        accentColor: '#6ec4a8',
      };
    };

    const rightOptions: RoomRewardType[] =
      this.player.madness > 42 || this.player.hp < this.player.maxHp * 0.55
        ? ['anchor', 'shop']
        : ['boon', 'shop', 'anchor'];
    const rightType = rightOptions[Math.floor(Math.random() * rightOptions.length)];

    this.doors = [buildDoor('left', 'boon'), buildDoor('right', rightType)];
    this.emitSnapshot(true);
  }

  private addDigestion(amount: number, label?: string) {
    if (this.sequenceLevel <= 0 || this.digestion >= 100) return;
    const prev = this.digestion;
    this.digestion = Math.min(100, this.digestion + amount);
    if (label && Math.floor(this.digestion / 25) > Math.floor(prev / 25)) {
      this.addFloatingText(this.player.x, this.player.y - 44, `${label} · 魔药消化 ${Math.round(this.digestion)}%`, '#e6c882', 13);
    }
  }

  private getDamageMultiplier(): number {
    const seqBonus = 1 + this.sequenceDamagePct / 100;
    const metaBonus = 1 + this.meta.upgrades.potion_mastery * 0.09;
    const notary = this.getBoon('sun_notary_power');
    const notaryBonus = notary ? 1 + notary.value / 100 : 1;
    const rageBonus = this.hasPerk('folk_of_rage') ? 1 + Math.min(0.25, this.comboCount * 0.015) : 1;
    const madnessBonus = 1 + (this.player.madness / 100) * 0.32;
    return seqBonus * metaBonus * notaryBonus * rageBonus * madnessBonus;
  }

  private getCritChance(): number {
    let chance = 0.08 + this.meta.upgrades.potion_mastery * 0.04;
    if (this.hasPerk('spirit_sight') || this.hasPerk('spectator_calm') || this.hasPerk('sleepless_night')) chance += 0.08;
    if (this.hasPerk('astrologer_crit')) chance += 0.14;
    if (this.hasPerk('mentor_confusion') || this.hasPerk('death_consul')) chance += 0.15;
    if (this.hasPerk('discerner_shield')) chance += 0.2;
    if (this.hasPerk('weapon_master')) chance += 0.1;
    const fate = this.getBoon('fool_fate_crit');
    if (fate) chance += fate.value / 100;
    return Math.min(0.85, chance);
  }

  private getCritMultiplier(): number {
    let mult = 1.55;
    if (this.hasPerk('miracle_revive')) mult += 0.35;
    if (this.hasPerk('cataclysm_lightning')) mult += 0.3;
    if (this.hasPerk('servant_conceal')) mult += 0.4;
    if (this.hasPerk('hand_of_god')) mult += 0.45;
    return mult;
  }

  private getAttackSpeedMult(): number {
    let mult = 1;
    const storm = this.getBoon('hanged_thunder_crit');
    if (storm) mult += storm.value / 100;
    if (this.hasPerk('folk_of_rage')) mult += 0.16;
    if (this.hasPerk('pugilist_melee')) mult += 0.14;
    if (this.hasPerk('wanderer_speed')) mult += 0.18;
    if (this.hasPerk('calamity_speed')) mult += 0.22;
    if (this.hasPerk('worm_of_time')) mult += 0.25;
    if (this.hasPerk('knight_misfortune')) mult += 0.2;
    return mult;
  }

  private performPrimaryAttack() {
    const p = this.player;
    if (p.attackCooldown > 0 || p.dashTimer > 0) return;

    const w = this.weaponDef;
    const speedMult = this.getAttackSpeedMult();
    const areaMult =
      (this.getBoon('sun_notary_power') ? 1.2 : 1.0) *
      (this.hasPerk('notary_power') || this.hasPerk('weapon_master') ? 1.2 : 1.0);

    if (w.id === 'revolver') {
      if (p.reloadTimer > 0) return;
      if (p.ammo <= 0) {
        p.reloadTimer = 0.65;
        this.addFloatingText(p.x, p.y - 28, '装填弹巢…', '#cfc4ad', 13);
        return;
      }
      const isLastBullet = p.ammo === 1;
      p.ammo -= 1;
      p.attackCooldown = w.attackCooldown / speedMult;
      const isCrit = isLastBullet || Math.random() < this.getCritChance();
      const baseDmg = w.baseDamage * (isLastBullet ? 1.65 : 1) * this.getDamageMultiplier();
      const dmg = Math.round(baseDmg * (isCrit ? this.getCritMultiplier() : 1));
      const speed = 790;
      const muzzleX = p.x + Math.cos(p.aimAngle) * 24;
      const muzzleY = p.y + Math.sin(p.aimAngle) * 24;

      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(p.aimAngle) * speed,
        vy: Math.sin(p.aimAngle) * speed,
        r: isLastBullet ? 7 : 5,
        damage: dmg,
        color: isLastBullet ? '#f2c96b' : '#ffe4b5',
        glowColor: isLastBullet ? '#e0535f' : '#e08a3c',
        life: 0.62,
        maxLife: 0.62,
        pierce: isLastBullet ? 2 : 0,
        hitIds: new Set(),
        kind: 'bullet',
        isCrit,
      });

      sound.revolverShot(isLastBullet);
      this.shakeAmp = Math.max(this.shakeAmp, isLastBullet ? 7 : 3);
      this.spawnDirectionalParticles(muzzleX, muzzleY, p.aimAngle, isLastBullet ? '#f2c96b' : '#e08a3c', isLastBullet ? 12 : 6, 220);

      if (p.ammo === 0) {
        p.reloadTimer = 0.62;
      }
    } else if (w.id === 'cane') {
      p.comboStep = (p.comboStep + 1) % 3;
      p.comboResetTimer = 0.75;
      p.attackCooldown = (p.comboStep === 2 ? w.attackCooldown * 1.32 : w.attackCooldown) / speedMult;
      const radius = (p.comboStep === 2 ? 124 : 102) * areaMult;
      const arc = p.comboStep === 2 ? Math.PI * 1.4 : Math.PI * 0.85;
      const dmgMult = p.comboStep === 2 ? 1.45 : 1.0;

      p.vx += Math.cos(p.aimAngle) * 190;
      p.vy += Math.sin(p.aimAngle) * 190;

      sound.meleeSwing(p.comboStep === 2);
      this.performMeleeArc(radius, arc, w.baseDamage * dmgMult, p.comboStep === 2 ? '#e0535f' : '#e6c882', 11);
    } else {
      p.comboStep = (p.comboStep + 1) % 2;
      p.comboResetTimer = 0.9;
      p.attackCooldown = w.attackCooldown / speedMult;
      const radius = 142 * areaMult;
      const arc = Math.PI * 1.12;
      p.vx += Math.cos(p.aimAngle) * 140;
      p.vy += Math.sin(p.aimAngle) * 140;

      sound.meleeSwing(true);
      this.shakeAmp = Math.max(this.shakeAmp, 5);
      this.performMeleeArc(radius, arc, w.baseDamage, '#f2c96b', 18, true);
    }

    // Sequence bonus projectiles on primary attack!
    if (this.hasPerk('attendant_domain') || (this.hasPerk('planeswalker_multicast') && Math.random() < 0.3)) {
      this.fireStarBolts(p.x, p.y, Math.round(28 * this.getDamageMultiplier()), this.hasPerk('planeswalker_multicast') ? 2 : 1);
    }
    if (this.hasPerk('clown_agility') && Math.random() < 0.25) {
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(p.aimAngle) * 20,
        y: p.y + Math.sin(p.aimAngle) * 20,
        vx: Math.cos(p.aimAngle) * 600,
        vy: Math.sin(p.aimAngle) * 600,
        r: 7,
        damage: Math.round(18 * this.getDamageMultiplier()),
        color: '#efe5d2',
        glowColor: '#c8a258',
        life: 0.55,
        maxLife: 0.55,
        pierce: 1,
        hitIds: new Set(),
        kind: 'card',
      });
    }
  }

  private performMeleeArc(
    radius: number,
    arc: number,
    baseDamage: number,
    color: string,
    thickness: number,
    heavyKnock = false
  ) {
    const p = this.player;
    this.slashes.push({
      x: p.x,
      y: p.y,
      angle: p.aimAngle,
      radius,
      arc,
      color,
      life: 0.16,
      maxLife: 0.16,
      thickness,
    });

    for (const enemy of this.enemies) {
      const d = dist(p.x, p.y, enemy.x, enemy.y);
      if (d <= radius + enemy.r) {
        const ang = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        if (Math.abs(angleDiff(p.aimAngle, ang)) <= arc / 2 + 0.28 || d < enemy.r + 22) {
          const isCrit = Math.random() < this.getCritChance();
          const dmg = Math.round(baseDamage * this.getDamageMultiplier() * (isCrit ? this.getCritMultiplier() : 1));
          this.damageEnemy(enemy, dmg, isCrit, Math.cos(ang), Math.sin(ang), heavyKnock ? 260 : 120, 'primary');
        }
      }
    }
  }

  private performSpecialAttack(isEcho = false) {
    const p = this.player;
    if (!isEcho && p.specialCooldown > 0) return;

    this.specialBuffer = 0;
    const w = this.weaponDef;
    let cdMult = 1;
    const cdBoon = this.getBoon('magician_door_mastery');
    if (cdBoon) cdMult -= cdBoon.value / 100;
    if (this.hasPerk('attendant_domain') || this.hasPerk('author_fate')) cdMult -= 0.22;
    if (this.hasPerk('key_of_stars')) cdMult -= 0.28;
    if (!isEcho) {
      p.specialCooldown = w.specialCooldown * Math.max(0.38, cdMult);
      this.addDigestion(4.5, '扮演契合');
    }

    const echoMult = isEcho ? (this.getBoon('fool_historical_echo')?.value ?? 60) / 100 : 1;
    const dmgMult = this.getDamageMultiplier() * echoMult;
    const aim = p.aimAngle;

    let impactX = p.x + Math.cos(aim) * 180;
    let impactY = p.y + Math.sin(aim) * 180;

    if (w.id === 'revolver') {
      const target = this.findNearestEnemy(p.x + Math.cos(aim) * 160, p.y + Math.sin(aim) * 160, 270);
      if (target) {
        impactX = target.x;
        impactY = target.y;
      }
      impactX = clamp(impactX, WALL_PAD + 20, WORLD_W - WALL_PAD - 20);
      impactY = clamp(impactY, WALL_PAD + 20, WORLD_H - WALL_PAD - 20);

      sound.flameSnap();
      this.shakeAmp = Math.max(this.shakeAmp, 9);
      this.spawnRingParticles(impactX, impactY, '#e08a3c', 28, 250);
      this.spawnRingParticles(impactX, impactY, '#f2c96b', 14, 150);

      const radius = this.getBoon('sun_notary_power') || this.hasPerk('notary_power') ? 145 : 120;
      for (const e of this.enemies) {
        if (dist(impactX, impactY, e.x, e.y) <= radius + e.r) {
          const isCrit = Math.random() < this.getCritChance();
          const dmg = Math.round(w.specialDamage * dmgMult * (isCrit ? this.getCritMultiplier() : 1));
          const ang = Math.atan2(e.y - impactY, e.x - impactX);
          this.damageEnemy(e, dmg, isCrit, Math.cos(ang), Math.sin(ang), 200, 'special');
        }
      }
    } else if (w.id === 'cane') {
      sound.meleeSwing(false);
      const count = 5;
      const spread = 0.56;
      for (let i = 0; i < count; i++) {
        const a = aim - spread / 2 + (spread / (count - 1)) * i;
        const isCrit = Math.random() < this.getCritChance();
        const dmg = Math.round(w.specialDamage * dmgMult * (isCrit ? this.getCritMultiplier() : 1));
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: p.x + Math.cos(a) * 20,
          y: p.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 580,
          vy: Math.sin(a) * 580,
          r: 8,
          damage: dmg,
          color: '#efe5d2',
          glowColor: '#c8a258',
          life: 0.72,
          maxLife: 0.72,
          pierce: 3,
          hitIds: new Set(),
          kind: 'card',
          isCrit,
        });
      }
    } else {
      sound.flameSnap();
      this.shakeAmp = Math.max(this.shakeAmp, 8);
      if (!isEcho) {
        p.madness = Math.max(0, p.madness - 12);
      }
      const isCrit = Math.random() < this.getCritChance();
      const dmg = Math.round(w.specialDamage * dmgMult * (isCrit ? this.getCritMultiplier() : 1));
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(aim) * 28,
        y: p.y + Math.sin(aim) * 28,
        vx: Math.cos(aim) * 500,
        vy: Math.sin(aim) * 500,
        r: 28,
        damage: dmg,
        color: '#f2c96b',
        glowColor: '#fff0c2',
        life: 0.75,
        maxLife: 0.75,
        pierce: 10,
        hitIds: new Set(),
        kind: 'wave',
        isCrit,
        destroysEnemyBullets: true,
      });
    }

    // Sequence & Boon synergies on Special!
    const vortexBoon = this.getBoon('magician_space_vortex');
    if (vortexBoon || this.hasPerk('secrets_vortex') || this.hasPerk('gatekeeper_summon')) {
      this.hazards.push({
        x: impactX,
        y: impactY,
        r: 112,
        delay: 0.05,
        maxDelay: 0.05,
        damage: Math.round((vortexBoon?.value ?? 34) * this.getDamageMultiplier()),
        fromPlayer: true,
        color: this.hasPerk('gatekeeper_summon') ? '#9fb3c4' : '#73b3a5',
        kind: 'vortex',
        triggered: false,
        persistTimer: 2.0,
      });
    }

    const seaWrath = this.getBoon('hanged_sea_wrath');
    if (seaWrath || this.hasPerk('ocean_songster') || this.hasPerk('author_fate')) {
      const target = this.findNearestEnemy(impactX, impactY, 340);
      const tx = target ? target.x : impactX;
      const ty = target ? target.y : impactY;
      this.hazards.push({
        x: tx,
        y: ty,
        r: 82,
        delay: 0.22,
        maxDelay: 0.22,
        damage: Math.round((seaWrath?.value ?? 68) * this.getDamageMultiplier()),
        fromPlayer: true,
        color: '#5ea7cf',
        kind: 'lightning',
        triggered: false,
        persistTimer: 0.25,
      });
    }

    if (this.hasPerk('bizarro_aoe') || this.hasPerk('lightseeker_nova') || this.hasPerk('hand_of_god') || this.hasPerk('worm_of_time')) {
      const novaX = this.hasPerk('lightseeker_nova') ? p.x : impactX;
      const novaY = this.hasPerk('lightseeker_nova') ? p.y : impactY;
      this.hazards.push({
        x: novaX,
        y: novaY,
        r: 120,
        delay: 0.12,
        maxDelay: 0.12,
        damage: Math.round(58 * this.getDamageMultiplier()),
        fromPlayer: true,
        color: this.hasPerk('worm_of_time') ? '#f2c96b' : '#e08a3c',
        kind: this.hasPerk('worm_of_time') ? 'clock_bomb' : 'solar',
        triggered: false,
        persistTimer: 0.25,
      });
    }

    if (!isEcho && (this.getBoon('fool_historical_echo') || this.hasPerk('historical_echo'))) {
      this.delayedActions.push({
        timer: 0.35,
        run: () => {
          if (this.phase === 'playing') {
            this.addFloatingText(this.player.x, this.player.y - 36, '历史孔隙投影', '#c8a258', 13);
            this.performSpecialAttack(true);
          }
        },
      });
    }
  }

  private performSpiritCast() {
    const p = this.player;
    const record = this.getBoon('magician_record_cast') || this.hasPerk('scribe_cast');
    const cost = record || this.hasPerk('astrologer_crit') ? 18 : 25;
    if (p.castCooldown > 0 || p.spirit < cost) return;

    this.castBuffer = 0;
    p.spirit -= cost;
    p.castCooldown = this.hasPerk('key_of_stars') ? 0.36 : 0.52;
    sound.spiritCast();
    this.addDigestion(3.5);

    if (this.hasPerk('requiem_control')) {
      p.madness = Math.max(0, p.madness - 8);
    }

    const angles = record ? [p.aimAngle, p.aimAngle - 0.24, p.aimAngle + 0.24] : [p.aimAngle];
    const baseDmg = 54 * this.getDamageMultiplier();

    for (const ang of angles) {
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(ang) * 24,
        y: p.y + Math.sin(ang) * 24,
        vx: Math.cos(ang) * 630,
        vy: Math.sin(ang) * 630,
        r: 14,
        damage: Math.round(baseDmg),
        color: '#c8d2dc',
        glowColor: getPathwayDef(this.pathwayId).accentColor,
        life: 0.85,
        maxLife: 0.85,
        pierce: 4,
        hitIds: new Set(),
        kind: 'air_bullet',
        isCrit: Math.random() < this.getCritChance(),
      });
    }

    if (this.hasPerk('spirit_medium')) {
      this.fireStarBolts(p.x, p.y, Math.round(32 * this.getDamageMultiplier()), 2);
    }

    const solarSpear = this.getBoon('sun_solar_spear');
    if (solarSpear || this.hasPerk('unshadowed_spear') || this.hasPerk('cataclysm_lightning')) {
      const target = this.findNearestEnemy(p.x, p.y, 460);
      const tx = target ? target.x : p.x + Math.cos(p.aimAngle) * 220;
      const ty = target ? target.y : p.y + Math.sin(p.aimAngle) * 220;
      this.hazards.push({
        x: tx,
        y: ty,
        r: 96,
        delay: 0.24,
        maxDelay: 0.24,
        damage: Math.round((solarSpear?.value ?? 82) * this.getDamageMultiplier()),
        fromPlayer: true,
        color: this.hasPerk('cataclysm_lightning') ? '#5ea7cf' : '#f2b84b',
        kind: this.hasPerk('cataclysm_lightning') ? 'lightning' : 'solar',
        triggered: false,
        persistTimer: 0.3,
      });
    }

    this.shakeAmp = Math.max(this.shakeAmp, 5);
  }

  private performDash() {
    const p = this.player;
    if (p.dashCharges <= 0 || p.dashTimer > 0) return;

    this.dashBuffer = 0;
    const input = this.getMovementVector();
    let dx = input.x;
    let dy = input.y;
    if (Math.hypot(dx, dy) < 0.1) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    p.dashCharges -= 1;
    p.dashDirX = dx;
    p.dashDirY = dy;
    const longBlink = Boolean(this.getBoon('magician_astral_blink')) || this.hasPerk('door_phase');
    p.dashTimer = longBlink ? 0.19 : 0.15;
    p.invulnTimer = Math.max(p.invulnTimer, p.dashTimer + 0.1);

    const nearThreat = this.projectiles.some(
      (pr) => !pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) < 62
    );
    if (nearThreat) {
      p.spirit = Math.min(p.maxSpirit, p.spirit + (this.hasPerk('spirit_sight') ? 26 : 16));
      p.ultimateCharge = Math.min(100, p.ultimateCharge + 10);
      this.addDigestion(8, '完美扮演');
      this.addFloatingText(p.x, p.y - 34, '完美纸人替身!', '#f2c96b', 16);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
    }

    const bombBoon = this.getBoon('fool_paper_bomb');
    const paperExplodes = Boolean(bombBoon) || this.hasPerk('magician_flame');
    this.decoys.push({
      x: p.x,
      y: p.y,
      life: paperExplodes ? 0.45 : 0.8,
      maxLife: paperExplodes ? 0.45 : 0.8,
      explodes: paperExplodes,
      explosionDamage: paperExplodes
        ? Math.round((bombBoon?.value ?? 52) * this.getDamageMultiplier())
        : 0,
      rotation: (Math.random() - 0.5) * 0.5,
    });

    const purify = this.getBoon('sun_purify_dash');
    if (purify || this.hasPerk('light_suppliant') || this.hasPerk('priest_of_light') || this.hasPerk('wanderer_speed') || this.hasPerk('silver_knight')) {
      p.madness = Math.max(0, p.madness - (purify?.value ?? 5));
      if (purify || this.hasPerk('priest_of_light') || this.hasPerk('wanderer_speed') || this.hasPerk('silver_knight')) {
        this.projectiles = this.projectiles.filter(
          (pr) => pr.fromPlayer || dist(p.x, p.y, pr.x, pr.y) > 105
        );
      }
    }

    const astral = this.getBoon('magician_astral_blink');
    if (astral || this.hasPerk('trickmaster_bolts')) {
      this.fireStarBolts(p.x, p.y, Math.round((astral?.value ?? 26) * this.getDamageMultiplier()), 2);
    }

    if (this.hasPerk('horror_bishop')) {
      for (const e of this.enemies) {
        if (dist(p.x, p.y, e.x, e.y) < 150) {
          e.fragileTimer = Math.max(e.fragileTimer, 3.5);
          e.fragileMult = Math.max(e.fragileMult, 1.25);
          e.slowTimer = Math.max(e.slowTimer, 2.0);
        }
      }
    }

    sound.dash();
    this.spawnRingParticles(p.x, p.y, '#efe5d2', 10, 140);
  }

  private fireStarBolts(x: number, y: number, dmg: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x,
        y,
        vx: Math.cos(a) * 390,
        vy: Math.sin(a) * 390,
        r: 6,
        damage: dmg,
        color: '#73b3a5',
        glowColor: '#c8f5eb',
        life: 1.35,
        maxLife: 1.35,
        pierce: 0,
        hitIds: new Set(),
        kind: 'star_bolt',
        homing: true,
      });
    }
  }

  private performUltimate() {
    const p = this.player;
    if (p.ultimateCharge < 100) return;

    p.ultimateCharge = 0;
    const isDeity = this.sequenceLevel === 0;
    const pw = getPathwayDef(this.pathwayId);

    p.invulnTimer = Math.max(p.invulnTimer, isDeity ? 2.0 : 1.25);
    p.madness = Math.max(0, p.madness - (isDeity ? 75 : 42));
    p.hp = Math.min(p.maxHp, p.hp + (isDeity ? 45 : 22));
    if (isDeity) {
      p.spirit = p.maxSpirit;
    }

    this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
    sound.ultimate();
    this.shakeAmp = isDeity ? 18 : 14;
    this.hitstopTimer = 0.06;

    const title = isDeity
      ? `序列0真神权柄 · 【${pw.deityName}神国降临】`
      : '灰雾降临 · 源堡的凝视';
    const sub = isDeity
      ? `以${pw.deityName}之名统御战场，粉碎一切敌手！`
      : '失控净化，源堡威压碾碎万物';
    this.showBanner(title, sub, pw.accentColor);
    this.spawnRingParticles(p.x, p.y, pw.accentColor, isDeity ? 64 : 42, 360);

    const targets = [...this.enemies].sort(() => Math.random() - 0.5);
    const pillarCount = isDeity ? 8 : 5;
    const pillarDmg = Math.round((isDeity ? 155 : 115) * this.getDamageMultiplier());

    for (let i = 0; i < pillarCount; i++) {
      const t = targets[i % Math.max(1, targets.length)];
      const tx = t ? t.x + (Math.random() - 0.5) * 44 : p.x + Math.cos((i / pillarCount) * Math.PI * 2) * 210;
      const ty = t ? t.y + (Math.random() - 0.5) * 44 : p.y + Math.sin((i / pillarCount) * Math.PI * 2) * 210;
      this.hazards.push({
        x: clamp(tx, WALL_PAD + 30, WORLD_W - WALL_PAD - 30),
        y: clamp(ty, WALL_PAD + 30, WORLD_H - WALL_PAD - 30),
        r: isDeity ? 132 : 112,
        delay: 0.14 + i * 0.09,
        maxDelay: 0.14 + i * 0.09,
        damage: pillarDmg,
        fromPlayer: true,
        color: pw.accentColor,
        kind: 'fog_pillar',
        triggered: false,
        persistTimer: 0.45,
      });
    }

    if (isDeity) {
      for (const e of this.enemies) {
        if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.8);
        else e.slowTimer = Math.max(e.slowTimer, 2.5);
      }
    }

    this.emitSnapshot(true);
  }

  private damageEnemy(
    enemy: Enemy,
    rawDamage: number,
    isCrit: boolean,
    dirX: number,
    dirY: number,
    knockback: number,
    source: 'primary' | 'special' | 'cast' | 'boon'
  ) {
    if (enemy.hp <= 0) return;

    let dmg = rawDamage;
    if (enemy.fragileTimer > 0) {
      dmg = Math.round(dmg * enemy.fragileMult);
    }

    // Nightmare bonus against slowed/stunned targets
    if (this.hasPerk('nightmare_sleep') && (enemy.slowTimer > 0 || enemy.stunTimer > 0)) {
      dmg = Math.round(dmg * 1.35);
    }

    // Demon Hunter bonus vs Bosses/Knights
    if (this.hasPerk('demon_hunter') && (enemy.isBoss || enemy.kind === 'knight')) {
      dmg = Math.round(dmg * 1.3);
    }

    // Execution perks (Red Glove / Nightwatcher / Trojan Horse / Ferryman)
    const execBoon = this.getBoon('star_red_glove_exec');
    if (
      (execBoon || this.hasPerk('nightwatcher_exec') || this.hasPerk('trojan_crit') || this.hasPerk('ferryman_exec')) &&
      enemy.hp / enemy.maxHp <= 0.48
    ) {
      const pct = execBoon ? execBoon.value : 44;
      dmg = Math.round(dmg * (1 + pct / 100));
    }

    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    const kbResist = enemy.isBoss ? 0.12 : enemy.kind === 'knight' ? 0.35 : 1;
    enemy.vx += dirX * knockback * kbResist;
    enemy.vy += dirY * knockback * kbResist;

    this.comboCount += 1;
    this.comboTimer = 2.6;
    const ultBoost =
      (this.hasPerk('sea_king_wrath') ? 1.35 : 1) * (this.hasPerk('death_consul') ? 1.4 : 1);
    this.player.ultimateCharge = Math.min(100, this.player.ultimateCharge + (isCrit ? 2.8 : 1.6) * ultBoost);
    this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 2.2);
    this.addDigestion(isCrit ? 2.5 : 1.1);

    // Parasite / Pale Emperor on-hit sustain
    if (source !== 'boon' && (this.hasPerk('parasite_drain') || this.hasPerk('pale_emperor'))) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (this.hasPerk('pale_emperor') ? 2.2 : 1.2));
      if (this.hasPerk('parasite_drain')) {
        this.player.madness = Math.max(0, this.player.madness - 0.6);
      }
    }

    sound.hit(isCrit);
    if (isCrit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);
      this.shakeAmp = Math.max(this.shakeAmp, 5.5);
    }

    this.addFloatingText(
      enemy.x + (Math.random() - 0.5) * 20,
      enemy.y - enemy.r - 8,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#f2c96b' : '#efe5d2',
      isCrit ? 19 : 14
    );
    this.spawnDirectionalParticles(
      enemy.x,
      enemy.y,
      Math.atan2(dirY, dirX),
      isCrit ? '#f2c96b' : '#e0535f',
      isCrit ? 10 : 5,
      190
    );

    if (source !== 'boon') {
      const burn = this.getBoon('sun_holy_burn');
      if (burn || this.hasPerk('solar_priest_burn') || this.hasPerk('dawn_paladin') || this.hasPerk('magician_flame')) {
        enemy.burnTimer = 3.2;
        const mult = this.hasPerk('white_angel_heal') ? 2.0 : 1.0;
        enemy.burnDps = (burn?.value ?? 18) * this.getDamageMultiplier() * mult;
      }

      const fragile = this.getBoon('justice_psychic_fragile');
      if (fragile || this.hasPerk('cryptologist_fragile') || this.hasPerk('telepathist_crit') || this.hasPerk('manipulator_fragile') || this.hasPerk('spirit_guide')) {
        enemy.fragileTimer = 4.0;
        const fBonus = this.hasPerk('manipulator_fragile') ? 1.35 : fragile ? 1 + fragile.value / 100 : 1.22;
        enemy.fragileMult = Math.max(enemy.fragileMult, fBonus);
      }

      const threads = this.getBoon('fool_spirit_threads');
      if (threads || this.hasPerk('marionette_threads') || this.hasPerk('spirit_guide')) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
        if (threads || this.hasPerk('marionette_threads')) {
          enemy.tetheredTimer = 3.0;
          const pct = threads ? threads.value : 25;
          const shared = Math.round((dmg * pct) / 100);
          for (const other of this.enemies) {
            if (other.id !== enemy.id && other.hp > 0 && other.tetheredTimer > 0) {
              other.hp -= shared;
              other.hitFlash = 0.08;
              this.bolts.push({
                points: [
                  { x: enemy.x, y: enemy.y },
                  { x: (enemy.x + other.x) / 2, y: (enemy.y + other.y) / 2 - 14 },
                  { x: other.x, y: other.y },
                ],
                color: '#c8a258',
                life: 0.16,
                maxLife: 0.16,
              });
            }
          }
        }
      }

      const requiem = this.getBoon('star_requiem_freeze');
      if (
        (requiem || this.hasPerk('midnight_poet') || this.hasPerk('dream_stealer') || this.hasPerk('dream_weaver')) &&
        (source === 'special' || source === 'cast')
      ) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 3.0);
        if (!enemy.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, requiem ? requiem.value * 0.55 : 0.9);
        }
      }

      const lightning = this.getBoon('hanged_storm_lightning');
      const lightningChance = this.hasPerk('thunder_god') ? 1.0 : lightning || this.hasPerk('seafarer_storm') ? 0.42 : 0;
      if (lightningChance > 0 && source === 'primary' && Math.random() < lightningChance) {
        this.triggerChainLightning(enemy, Math.round((lightning?.value ?? 24) * this.getDamageMultiplier()));
      }

      if (isCrit && this.hasPerk('knight_misfortune')) {
        this.spawnRingParticles(enemy.x, enemy.y, '#d95b66', 12, 160);
      }
    }

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy);
    }
  }

  private triggerChainLightning(origin: Enemy, dmg: number) {
    sound.lightning();
    const visited = new Set<number>([origin.id]);
    let curr = origin;
    const pts: { x: number; y: number }[] = [{ x: origin.x, y: origin.y }];

    for (let bounce = 0; bounce < 3; bounce++) {
      let next: Enemy | null = null;
      let bestD = 240;
      for (const e of this.enemies) {
        if (e.hp > 0 && !visited.has(e.id)) {
          const d = dist(curr.x, curr.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            next = e;
          }
        }
      }
      if (!next) break;
      visited.add(next.id);
      pts.push({
        x: (curr.x + next.x) / 2 + (Math.random() - 0.5) * 24,
        y: (curr.y + next.y) / 2 + (Math.random() - 0.5) * 24,
      });
      pts.push({ x: next.x, y: next.y });
      this.damageEnemy(next, dmg, false, 0, 0, 40, 'boon');
      curr = next;
    }

    if (pts.length > 1) {
      this.bolts.push({ points: pts, color: '#7dd3fc', life: 0.2, maxLife: 0.2 });
    }
  }

  private onEnemyKilled(enemy: Enemy) {
    this.kills += 1;
    this.addDigestion(enemy.isBoss ? 100 : 12, '魔药消化');
    this.spawnRingParticles(enemy.x, enemy.y, enemy.isBoss ? '#f2c96b' : '#b82936', enemy.isBoss ? 52 : 18, enemy.isBoss ? 320 : 190);
    this.shakeAmp = Math.max(this.shakeAmp, enemy.isBoss ? 14 : 4.5);
    if (enemy.isBoss) {
      this.hitstopTimer = 0.08;
    }

    const goldMult = this.hasPerk('marauder_gold') ? 1.4 : 1;
    const goldCount = enemy.isBoss ? 7 : 2;
    for (let i = 0; i < goldCount; i++) {
      const a = Math.random() * Math.PI * 2;
      this.pickups.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * (80 + Math.random() * 90),
        vy: Math.sin(a) * (80 + Math.random() * 90),
        kind: 'gold',
        amount: Math.round((enemy.isBoss ? 10 : 5 + Math.floor(this.chamber * 0.8)) * goldMult),
        life: 16,
      });
    }

    if (enemy.isBoss || Math.random() < 0.38) {
      const shardAmt = enemy.isBoss ? 20 + this.chamber * 2 : 3;
      this.pickups.push({
        x: enemy.x,
        y: enemy.y,
        vx: (Math.random() - 0.5) * 110,
        vy: (Math.random() - 0.5) * 110,
        kind: 'shard',
        amount: shardAmt,
        life: 16,
      });
    }

    if (Math.random() < 0.14) {
      this.pickups.push({
        x: enemy.x,
        y: enemy.y,
        vx: 0,
        vy: -50,
        kind: 'heal',
        amount: 14,
        life: 16,
      });
    }

    const whisper = this.getBoon('justice_frenzy_whisper');
    if (whisper || this.hasPerk('hypnotist_stun')) {
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + (whisper?.value ?? 14));
      this.spawnRingParticles(enemy.x, enemy.y, '#6ec4a8', 14, 170);
      for (const other of this.enemies) {
        if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) < 165) {
          if (!other.isBoss) other.stunTimer = Math.max(other.stunTimer, 1.1);
        }
      }
    }

    const palles = this.getBoon('star_midnight_regen');
    if (palles || this.hasPerk('prometheus_lifesteal') || this.hasPerk('spirit_warlock') || this.hasPerk('gravedigger_drain') || this.hasPerk('discerner_shield')) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(palles?.value ?? 5));
      this.player.ultimateCharge = Math.min(100, this.player.ultimateCharge + 5);
    }

    this.player.madness = Math.max(0, this.player.madness - (enemy.isBoss ? 35 : this.hasPerk('gravedigger_drain') ? 6 : 3.5));
  }

  private damagePlayer(amount: number, madnessAdd: number) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.phase !== 'playing') return;

    // Deflection / Concealment dodge perks
    let dodgeChance = 0;
    if (this.getBoon('fool_fate_crit')) dodgeChance += 0.12;
    if (this.hasPerk('faceless_evade')) dodgeChance += 0.12;
    if (this.hasPerk('swindler_dodge')) dodgeChance += 0.1;
    if (this.hasPerk('dreamwalker_dodge')) dodgeChance += 0.12;
    if (this.hasPerk('servant_conceal')) dodgeChance += 0.18;

    if (dodgeChance > 0 && Math.random() < Math.min(0.45, dodgeChance)) {
      p.invulnTimer = 0.45;
      this.addFloatingText(p.x, p.y - 30, '命运偏转!', '#c8a258', 16);
      sound.dash();
      return;
    }

    const shield = this.getBoon('justice_mental_shield');
    let dmgReduction = shield ? 1 - shield.value / 100 : 1;
    if (this.hasPerk('pugilist_melee')) dmgReduction *= 0.92;
    if (this.hasPerk('dawn_paladin')) dmgReduction *= 0.9;
    if (this.hasPerk('justice_mentor') || this.hasPerk('mentor_confusion') || this.hasPerk('manipulator_fragile')) dmgReduction *= 0.84;
    if (this.hasPerk('glory_aura')) dmgReduction *= 0.85;

    let madReduction = shield ? 0.65 : 1;
    if (this.hasPerk('bard_purify') || this.hasPerk('guardian_shield') || this.hasPerk('corpse_collector')) madReduction *= 0.7;
    if (this.hasPerk('spectator_calm')) madReduction *= 0.65;
    if (this.hasPerk('white_angel_heal')) madReduction *= 0.4;

    const finalDmg = Math.max(1, Math.round(amount * Math.max(0.35, dmgReduction)));
    p.hp -= finalDmg;
    p.hitFlash = 0.24;
    p.invulnTimer = this.hasPerk('faceless_evade') ? 0.95 : 0.72;
    p.ultimateCharge = Math.min(100, p.ultimateCharge + 5);
    p.madness = Math.min(100, p.madness + madnessAdd * madReduction);

    sound.playerHurt();
    this.shakeAmp = Math.max(this.shakeAmp, 10);
    this.hitstopTimer = 0.04;
    this.addFloatingText(p.x, p.y - 26, `-${finalDmg}`, '#e0535f', 18);
    this.spawnRingParticles(p.x, p.y, '#e0535f', 16, 180);

    if (p.madness >= 100 && p.hp > 0) {
      p.madness = 45;
      const backlash = Math.round(p.maxHp * 0.16);
      p.hp -= backlash;
      this.shakeAmp = 14;
      this.showBanner('失控反噬！', '耳边回荡不可名状的呓语……', '#e0535f');
      this.addFloatingText(p.x, p.y - 46, `失控 -${backlash}`, '#ff6b78', 20);
    }

    if (p.hp <= 0) {
      if (p.revivesLeft > 0) {
        p.revivesLeft -= 1;
        p.hp = Math.round(p.maxHp * 0.6);
        p.madness = 0;
        p.invulnTimer = 2.0;
        this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
        sound.ultimate();
        this.shakeAmp = 14;
        this.spawnRingParticles(p.x, p.y, '#f2c96b', 42, 320);
        this.showBanner('奇迹 · 死而复生', '从灰雾之上重返人间！', '#f2c96b');
      } else {
        p.hp = 0;
        this.phase = 'defeat';
        this.callbacks.onRunFinished({
          victory: false,
          chamber: this.chamber,
          sequenceLevel: this.sequenceLevel,
          kills: this.kills,
          shardsEarned: this.shardsEarned,
        });
      }
    }

    this.emitSnapshot(true);
  }

  private getMovementVector(): { x: number; y: number } {
    let x = this.touch.moveX;
    let y = this.touch.moveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private update(dt: number) {
    this.time += dt;

    for (const w of this.fogWisps) {
      w.x += w.vx * dt;
      if (w.x - w.r > WORLD_W) w.x = -w.r;
    }

    if (this.phase !== 'playing') {
      this.cameraX += (WORLD_W / 2 - this.cameraX) * Math.min(1, dt * 4);
      this.cameraY += (WORLD_H / 2 - this.cameraY) * Math.min(1, dt * 4);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.elapsedSec += dt;

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.whisper) {
      this.whisper.timer -= dt;
      if (this.whisper.timer <= 0) this.whisper = null;
    } else if (this.player.madness >= 45) {
      this.whisperCooldown -= dt;
      if (this.whisperCooldown <= 0) {
        this.whisper = {
          text: MADNESS_WHISPERS[Math.floor(Math.random() * MADNESS_WHISPERS.length)],
          timer: 3.4,
        };
        this.whisperCooldown = 6 + Math.random() * 4;
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Consume buffered inputs for buttery Hades responsiveness
    if (this.dashBuffer > 0) {
      this.dashBuffer -= dt;
      if (this.player.dashCharges > 0 && this.player.dashTimer <= 0) this.performDash();
    }
    if (this.specialBuffer > 0) {
      this.specialBuffer -= dt;
      if (this.player.specialCooldown <= 0) this.performSpecialAttack();
    }
    if (this.castBuffer > 0) {
      this.castBuffer -= dt;
      if (this.player.castCooldown <= 0) this.performSpiritCast();
    }

    this.updateDelayedActions(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateDecoys(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);
    this.checkChamberClear();
    this.updateDoors(dt);
    this.updateCamera(dt);

    this.uiEmitTimer -= dt;
    if (this.uiEmitTimer <= 0) {
      this.uiEmitTimer = 0.08;
      this.emitSnapshot(false);
    }
  }

  private updateDelayedActions(dt: number) {
    for (let i = this.delayedActions.length - 1; i >= 0; i--) {
      this.delayedActions[i].timer -= dt;
      if (this.delayedActions[i].timer <= 0) {
        const fn = this.delayedActions[i].run;
        this.delayedActions.splice(i, 1);
        fn();
      }
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    p.castCooldown = Math.max(0, p.castCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);

    if (this.hasPerk('white_angel_heal')) {
      p.hp = Math.min(p.maxHp, p.hp + 3.2 * dt);
      p.madness = Math.max(0, p.madness - 3.5 * dt);
    }

    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.ammo = p.maxAmmo;
      }
    }

    const dashCdDur = this.hasPerk('clown_agility') ? p.dashRechargeDuration * 0.85 : p.dashRechargeDuration;
    if (p.dashCharges < p.maxDashCharges) {
      p.dashRechargeTimer += dt;
      if (p.dashRechargeTimer >= dashCdDur) {
        p.dashRechargeTimer = 0;
        p.dashCharges += 1;
      }
    } else {
      p.dashRechargeTimer = 0;
    }

    const regenMult =
      (this.getBoon('magician_door_mastery') || this.hasPerk('key_of_stars') ? 2.0 : 1.0) *
      (this.hasPerk('traveler_blink') ? 1.4 : 1.0);
    const spiritRegen = (7 + this.meta.upgrades.spirituality * 2.2) * regenMult;
    p.spirit = Math.min(p.maxSpirit, p.spirit + spiritRegen * dt);

    let speedBoost = 1;
    const stormSpeed = this.getBoon('hanged_thunder_crit');
    if (stormSpeed) speedBoost += stormSpeed.value / 140;
    if (this.hasPerk('clown_agility') || this.hasPerk('swindler_dodge') || this.hasPerk('sleepless_night')) speedBoost += 0.1;
    if (this.hasPerk('sailor_vigor')) speedBoost += 0.08;
    if (this.hasPerk('wanderer_speed')) speedBoost += 0.18;
    if (this.hasPerk('calamity_speed')) speedBoost += 0.16;
    const moveSpeed = 282 * speedBoost;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = this.getBoon('magician_astral_blink') || this.hasPerk('door_phase') ? 830 : 695;
      p.x += p.dashDirX * dashSpeed * dt;
      p.y += p.dashDirY * dashSpeed * dt;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: -p.dashDirX * 40,
          vy: -p.dashDirY * 40,
          size: 7,
          color: getPathwayDef(this.pathwayId).accentColor,
          alpha: 0.55,
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (p.dashTimer <= 0) {
        const wind = this.getBoon('hanged_wind_dash');
        if (wind || this.hasPerk('wind_blessed')) {
          this.spawnRingParticles(p.x, p.y, '#5ea7cf', 16, 190);
          for (const e of this.enemies) {
            if (dist(p.x, p.y, e.x, e.y) < 112 + e.r) {
              const ang = Math.atan2(e.y - p.y, e.x - p.x);
              this.damageEnemy(
                e,
                Math.round((wind?.value ?? 40) * this.getDamageMultiplier()),
                false,
                Math.cos(ang),
                Math.sin(ang),
                240,
                'boon'
              );
            }
          }
        }
        const astral = this.getBoon('magician_astral_blink');
        if (astral) {
          this.fireStarBolts(p.x, p.y, Math.round(astral.value * this.getDamageMultiplier()), 2);
        }
      }
    } else {
      const move = this.getMovementVector();
      const targetVx = move.x * moveSpeed;
      const targetVy = move.y * moveSpeed;
      p.vx += (targetVx - p.vx) * Math.min(1, dt * 16);
      p.vy += (targetVy - p.vy) * Math.min(1, dt * 16);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.hypot(move.x, move.y) > 0.1) {
        p.stepPhase += dt * 11;
      }
    }

    p.x = clamp(p.x, WALL_PAD + p.r, WORLD_W - WALL_PAD - p.r);
    p.y = clamp(p.y, WALL_PAD + p.r, WORLD_H - WALL_PAD - p.r);
    const ignorePillars = p.dashTimer > 0 && (Boolean(this.getBoon('magician_astral_blink')) || this.hasPerk('door_phase'));
    if (!ignorePillars) {
      this.resolvePillarCollision(p);
    }

    const useTouchAutoAim =
      this.autoAttack ||
      this.controlMode === 'touch' ||
      (this.controlMode === 'auto' && !this.mouseActive);

    if (useTouchAutoAim) {
      const nearest = this.findNearestEnemy(p.x, p.y, 560);
      this.autoTargetId = nearest ? nearest.id : null;
      if (nearest) {
        p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else {
        const mv = this.getMovementVector();
        if (Math.hypot(mv.x, mv.y) > 0.15) {
          p.aimAngle = Math.atan2(mv.y, mv.x);
        }
      }
    } else {
      this.autoTargetId = null;
      const worldMouse = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      p.aimAngle = Math.atan2(worldMouse.y - p.y, worldMouse.x - p.x);
    }

    // Fire / combo when held OR when Auto-Attack is enabled and enemies are present
    const shouldAutoFire = this.autoAttack && this.enemies.length > 0;
    if (this.mouseDownLeft || this.touch.attackHeld || this.keys.has('KeyJ') || shouldAutoFire) {
      this.performPrimaryAttack();
    }

    p.scarfTrail.unshift({ x: p.x, y: p.y - 4 });
    if (p.scarfTrail.length > 9) p.scarfTrail.pop();
  }

  private resolvePillarCollision(entity: { x: number; y: number; r: number }) {
    for (const pil of this.pillars) {
      const dx = entity.x - pil.x;
      const dy = entity.y - pil.y;
      const d = Math.hypot(dx, dy);
      const minD = entity.r + pil.r;
      if (d < minD && d > 0.001) {
        const push = minD - d;
        entity.x += (dx / d) * push;
        entity.y += (dy / d) * push;
      }
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.fragileTimer = Math.max(0, e.fragileTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.tetheredTimer = Math.max(0, e.tetheredTimer - dt);
      e.monoclePulse += dt * 4;

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (Math.random() < 0.25) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.r,
            y: e.y + (Math.random() - 0.5) * e.r,
            vx: 0,
            vy: -35,
            size: 3.5,
            color: '#f2b84b',
            alpha: 0.85,
            life: 0.3,
            maxLife: 0.3,
          });
        }
        if (e.hp <= 0) {
          this.onEnemyKilled(e);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.vx *= 0.85;
        e.vy *= 0.85;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        continue;
      }

      if (e.isBoss && e.bossPhase === 1 && e.hp / e.maxHp <= 0.52) {
        e.bossPhase = 2;
        this.shakeAmp = 14;
        this.spawnRingParticles(e.x, e.y, '#e0535f', 40, 280);
        const phrase =
          e.kind === 'boss_true_creator'
            ? '“跪下吧，伪神！万物终将归于堕落！”'
            : e.kind === 'boss_amon'
              ? '“有趣，把你的灵性借我用用！”'
              : e.kind === 'boss_bishop'
                ? '“绯红之月降临，献上祭品！”'
                : '“真实造物主正在注视此地！”';
        this.showBanner(`${e.name} · 二阶段`, phrase, '#e0535f');
      }

      let tx = p.x;
      let ty = p.y;
      for (const dec of this.decoys) {
        if (dist(e.x, e.y, dec.x, dec.y) < 170) {
          tx = dec.x;
          ty = dec.y;
          break;
        }
      }

      const dToTarget = dist(e.x, e.y, tx, ty);
      const angToTarget = Math.atan2(ty - e.y, tx - e.x);
      const slowMult = e.slowTimer > 0 ? 0.62 : 1.0;

      e.stateTimer -= dt;

      if (e.isBoss) {
        this.updateBossAI(e, dt, tx, ty, dToTarget, angToTarget, slowMult);
      } else {
        this.updateStandardEnemyAI(e, dt, tx, ty, dToTarget, angToTarget, slowMult);
      }

      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);
      e.x = clamp(e.x + e.vx * dt, WALL_PAD + e.r, WORLD_W - WALL_PAD - e.r);
      e.y = clamp(e.y + e.vy * dt, WALL_PAD + e.r, WORLD_H - WALL_PAD - e.r);
      if (e.kind !== 'wraith') {
        this.resolvePillarCollision(e);
      }

      for (let j = i - 1; j >= 0; j--) {
        const o = this.enemies[j];
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const dd = Math.hypot(dx, dy);
        const minD = e.r + o.r;
        if (dd < minD && dd > 0.01) {
          const push = (minD - dd) * 0.35;
          e.x += (dx / dd) * push;
          e.y += (dy / dd) * push;
          o.x -= (dx / dd) * push;
          o.y -= (dy / dd) * push;
        }
      }

      if (dist(p.x, p.y, e.x, e.y) < p.r + e.r - 3) {
        this.damagePlayer(e.damage, e.madnessOnHit);
      }
    }
  }

  private updateStandardEnemyAI(
    e: Enemy,
    dt: number,
    tx: number,
    ty: number,
    d: number,
    ang: number,
    slowMult: number
  ) {
    if (e.state === 'chase') {
      const desiredRange =
        e.kind === 'cultist' || e.kind === 'watcher'
          ? 275
          : e.kind === 'hound'
            ? 210
            : e.kind === 'wraith'
              ? 185
              : 74;

      if (d > desiredRange) {
        e.x += Math.cos(ang) * e.speed * slowMult * dt;
        e.y += Math.sin(ang) * e.speed * slowMult * dt;
      } else if (e.kind === 'cultist' || e.kind === 'watcher') {
        e.x += Math.cos(ang + Math.PI / 2) * e.speed * 0.45 * slowMult * dt;
        e.y += Math.sin(ang + Math.PI / 2) * e.speed * 0.45 * slowMult * dt;
      }

      if (e.stateTimer <= 0 && d < desiredRange + 90) {
        e.state = 'windup';
        e.aimAngle = ang;
        e.targetX = tx;
        e.targetY = ty;
        e.stateTimer = e.kind === 'knight' ? 0.68 : e.kind === 'hound' ? 0.48 : 0.52;
      }
    } else if (e.state === 'windup') {
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        if (e.kind === 'cultist') {
          for (let k = -1; k <= 1; k++) {
            this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + k * 0.22, 260, e.damage, e.madnessOnHit, '#e04652', 7);
          }
          e.state = 'recover';
          e.stateTimer = 1.1;
        } else if (e.kind === 'watcher') {
          for (let k = 0; k < 5; k++) {
            this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + (k - 2) * 0.24, 240, e.damage, e.madnessOnHit, '#d95b66', 6);
          }
          e.state = 'recover';
          e.stateTimer = 1.4;
        } else if (e.kind === 'hound') {
          e.vx = Math.cos(e.aimAngle) * 560;
          e.vy = Math.sin(e.aimAngle) * 560;
          e.stateTimer = 0.26;
        } else if (e.kind === 'marionette') {
          this.slashes.push({
            x: e.x,
            y: e.y,
            angle: e.aimAngle,
            radius: 78,
            arc: Math.PI * 1.4,
            color: '#e04652',
            life: 0.2,
            maxLife: 0.2,
            thickness: 10,
          });
          if (dist(this.player.x, this.player.y, e.x, e.y) < 78 + this.player.r) {
            this.damagePlayer(e.damage, e.madnessOnHit);
          }
          e.state = 'recover';
          e.stateTimer = 0.9;
        } else if (e.kind === 'knight') {
          this.hazards.push({
            x: e.x,
            y: e.y,
            r: 108,
            delay: 0.08,
            maxDelay: 0.08,
            damage: e.damage + 4,
            fromPlayer: false,
            color: '#e04652',
            kind: 'meteor',
            triggered: false,
            persistTimer: 0.22,
            madnessOnHit: e.madnessOnHit,
          });
          e.state = 'recover';
          e.stateTimer = 1.2;
        } else if (e.kind === 'wraith') {
          const blinkAng = Math.random() * Math.PI * 2;
          e.x = clamp(this.player.x + Math.cos(blinkAng) * 145, WALL_PAD + 30, WORLD_W - WALL_PAD - 30);
          e.y = clamp(this.player.y + Math.sin(blinkAng) * 145, WALL_PAD + 30, WORLD_H - WALL_PAD - 30);
          this.spawnRingParticles(e.x, e.y, '#c8d2dc', 14, 150);
          for (let k = 0; k < 6; k++) {
            this.spawnEnemyProjectile(e.x, e.y, (k / 6) * Math.PI * 2, 200, e.damage, e.madnessOnHit, '#8c9aa8', 7);
          }
          e.state = 'recover';
          e.stateTimer = 1.25;
        }
      }
    } else if (e.state === 'attack') {
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.75;
      }
    } else if (e.state === 'recover') {
      if (e.stateTimer <= 0) {
        e.state = 'chase';
        e.stateTimer = 0.9 + Math.random() * 0.7;
      }
    }
  }

  private updateBossAI(
    e: Enemy,
    dt: number,
    tx: number,
    ty: number,
    d: number,
    ang: number,
    slowMult: number
  ) {
    const fast = e.bossPhase === 2 ? 0.76 : 1.0;

    if (e.state === 'chase') {
      if (d > 165) {
        e.x += Math.cos(ang) * e.speed * slowMult * dt;
        e.y += Math.sin(ang) * e.speed * slowMult * dt;
      }
      if (e.stateTimer <= 0) {
        e.state = 'windup';
        e.attackPattern = (e.attackPattern + 1) % 3;
        e.aimAngle = ang;
        e.targetX = tx;
        e.targetY = ty;
        e.stateTimer = 0.6 * fast;
      }
    } else if (e.state === 'windup') {
      if (e.stateTimer <= 0) {
        if (e.kind === 'boss_lanevus') {
          if (e.attackPattern === 0) {
            const count = e.bossPhase === 2 ? 14 : 10;
            for (let k = 0; k < count; k++) {
              this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + (k / count) * Math.PI * 2, 235, e.damage, e.madnessOnHit, '#e04652', 8);
            }
          } else if (e.attackPattern === 1) {
            const cnt = e.bossPhase === 2 ? 4 : 3;
            for (let k = 0; k < cnt; k++) {
              this.hazards.push({
                x: clamp(this.player.x + (Math.random() - 0.5) * 200, WALL_PAD + 50, WORLD_W - WALL_PAD - 50),
                y: clamp(this.player.y + (Math.random() - 0.5) * 160, WALL_PAD + 50, WORLD_H - WALL_PAD - 50),
                r: 84,
                delay: 0.75 + k * 0.2,
                maxDelay: 0.75 + k * 0.2,
                damage: e.damage + 4,
                fromPlayer: false,
                color: '#e04652',
                kind: 'meteor',
                triggered: false,
                persistTimer: 0.28,
                madnessOnHit: 14,
              });
            }
          } else {
            e.vx = Math.cos(e.aimAngle) * 620;
            e.vy = Math.sin(e.aimAngle) * 620;
            if (this.enemies.length < 3) this.spawnEnemy('cultist', e.x + 70, e.y);
          }
        } else if (e.kind === 'boss_bishop') {
          if (e.attackPattern === 0) {
            const fan = e.bossPhase === 2 ? 9 : 7;
            for (let k = 0; k < fan; k++) {
              const a = e.aimAngle - 0.8 + (1.6 / (fan - 1)) * k;
              this.spawnEnemyProjectile(e.x, e.y, a, 285, e.damage, e.madnessOnHit, '#e04652', 8);
            }
          } else if (e.attackPattern === 1) {
            const arms = e.bossPhase === 2 ? 16 : 12;
            for (let k = 0; k < arms; k++) {
              this.spawnEnemyProjectile(e.x, e.y, this.time + (k / arms) * Math.PI * 2, 220, e.damage, e.madnessOnHit, '#f2b84b', 7);
            }
          } else {
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * Math.PI * 2 + this.time;
              this.hazards.push({
                x: clamp(this.player.x + Math.cos(a) * 95, WALL_PAD + 60, WORLD_W - WALL_PAD - 60),
                y: clamp(this.player.y + Math.sin(a) * 95, WALL_PAD + 60, WORLD_H - WALL_PAD - 60),
                r: 86,
                delay: 0.72,
                maxDelay: 0.72,
                damage: e.damage + 5,
                fromPlayer: false,
                color: '#e04652',
                kind: 'meteor',
                triggered: false,
                persistTimer: 0.25,
                madnessOnHit: 16,
              });
            }
          }
        } else if (e.kind === 'boss_amon') {
          if (e.attackPattern === 0) {
            const oldX = e.x;
            const oldY = e.y;
            const blinkA = Math.random() * Math.PI * 2;
            e.x = clamp(this.player.x + Math.cos(blinkA) * 230, WALL_PAD + 70, WORLD_W - WALL_PAD - 70);
            e.y = clamp(this.player.y + Math.sin(blinkA) * 190, WALL_PAD + 70, WORLD_H - WALL_PAD - 70);
            this.spawnRingParticles(oldX, oldY, '#f2c96b', 16, 160);
            this.spawnRingParticles(e.x, e.y, '#f2c96b', 20, 180);
            const bombs = e.bossPhase === 2 ? 5 : 3;
            for (let k = 0; k < bombs; k++) {
              this.hazards.push({
                x: clamp(this.player.x + (Math.random() - 0.5) * 260, WALL_PAD + 50, WORLD_W - WALL_PAD - 50),
                y: clamp(this.player.y + (Math.random() - 0.5) * 200, WALL_PAD + 50, WORLD_H - WALL_PAD - 50),
                r: 90,
                delay: 0.8 + k * 0.14,
                maxDelay: 0.8 + k * 0.14,
                damage: e.damage + 6,
                fromPlayer: false,
                color: '#f2c96b',
                kind: 'clock_bomb',
                triggered: false,
                persistTimer: 0.3,
                madnessOnHit: 18,
              });
            }
          } else if (e.attackPattern === 1) {
            const spokes = e.bossPhase === 2 ? 12 : 8;
            for (let k = 0; k < spokes; k++) {
              this.spawnEnemyProjectile(e.x, e.y, (k / spokes) * Math.PI * 2 + e.aimAngle, 255, e.damage, e.madnessOnHit, '#f2c96b', 8);
            }
            for (let k = -1; k <= 1; k++) {
              this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + k * 0.14, 380, e.damage + 3, 18, '#e04652', 9);
            }
          } else {
            e.vx = Math.cos(e.aimAngle) * 700;
            e.vy = Math.sin(e.aimAngle) * 700;
            for (let k = 0; k < 8; k++) {
              this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + (k / 8) * Math.PI * 2, 210, e.damage, 15, '#c8d2dc', 7);
            }
            if (this.enemies.length < 3) this.spawnEnemy('wraith', WORLD_W - e.x, WORLD_H - e.y);
          }
        } else {
          // Chamber 10 Final Cosmic Boss: True Creator's Projection!
          if (e.attackPattern === 0) {
            // Dual counter-rotating crimson blood-sun rings
            const count = e.bossPhase === 2 ? 18 : 14;
            for (let k = 0; k < count; k++) {
              const a = (k / count) * Math.PI * 2 + this.time;
              this.spawnEnemyProjectile(e.x, e.y, a, 245, e.damage, 18, '#e04652', 9);
              if (e.bossPhase === 2 && k % 2 === 0) {
                this.spawnEnemyProjectile(e.x, e.y, a + 0.18, 310, e.damage, 18, '#f2c96b', 7);
              }
            }
          } else if (e.attackPattern === 1) {
            // 5 Fallen Cross ritual slams around arena & player
            const slams = e.bossPhase === 2 ? 6 : 4;
            for (let k = 0; k < slams; k++) {
              this.hazards.push({
                x: clamp(this.player.x + (Math.random() - 0.5) * 320, WALL_PAD + 55, WORLD_W - WALL_PAD - 55),
                y: clamp(this.player.y + (Math.random() - 0.5) * 240, WALL_PAD + 55, WORLD_H - WALL_PAD - 55),
                r: 96,
                delay: 0.78 + k * 0.12,
                maxDelay: 0.78 + k * 0.12,
                damage: e.damage + 6,
                fromPlayer: false,
                color: '#e04652',
                kind: 'meteor',
                triggered: false,
                persistTimer: 0.3,
                madnessOnHit: 20,
              });
            }
          } else {
            // Sweeping crimson barrage + shadow herald
            for (let k = -3; k <= 3; k++) {
              this.spawnEnemyProjectile(e.x, e.y, e.aimAngle + k * 0.18, 330, e.damage, 18, '#ff5c6a', 8);
            }
            if (this.enemies.length < 3) {
              this.spawnEnemy('watcher', WORLD_W / 2 + (Math.random() > 0.5 ? 240 : -240), 220);
            }
          }
        }

        e.state = 'recover';
        e.stateTimer = 1.0 * fast;
      }
    } else if (e.state === 'recover') {
      if (e.stateTimer <= 0) {
        e.state = 'chase';
        e.stateTimer = 0.85 * fast;
      }
    }
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    madnessOnHit: number,
    color: string,
    r: number
  ) {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r,
      damage,
      color,
      glowColor: color,
      life: 3.2,
      maxLife: 3.2,
      pierce: 0,
      hitIds: new Set(),
      kind: 'orb',
      madnessOnHit,
    });
  }

  private updateProjectiles(dt: number) {
    const p = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.homing && pr.fromPlayer) {
        const target = this.findNearestEnemy(pr.x, pr.y, 440);
        if (target) {
          const desired = Math.atan2(target.y - pr.y, target.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const speed = Math.hypot(pr.vx, pr.vy);
          const diff = angleDiff(cur, desired);
          const nextA = cur + clamp(diff, -dt * 7.5, dt * 7.5);
          pr.vx = Math.cos(nextA) * speed;
          pr.vy = Math.sin(nextA) * speed;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.x < WALL_PAD || pr.x > WORLD_W - WALL_PAD || pr.y < WALL_PAD || pr.y > WORLD_H - WALL_PAD) {
        this.spawnRingParticles(pr.x, pr.y, pr.color, 5, 90);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind !== 'wave' && pr.kind !== 'air_bullet') {
        const hitPillar = this.pillars.some((pil) => dist(pr.x, pr.y, pil.x, pil.y) < pil.r + pr.r);
        if (hitPillar) {
          this.spawnRingParticles(pr.x, pr.y, pr.color, 5, 90);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.fromPlayer) {
        if (pr.destroysEnemyBullets) {
          for (let j = this.projectiles.length - 1; j >= 0; j--) {
            const other = this.projectiles[j];
            if (!other.fromPlayer && dist(pr.x, pr.y, other.x, other.y) < pr.r + other.r + 8) {
              this.spawnRingParticles(other.x, other.y, '#f2c96b', 4, 80);
              this.projectiles.splice(j, 1);
              if (j < i) i--;
            }
          }
        }

        let removed = false;
        for (const e of this.enemies) {
          if (e.hp <= 0 || pr.hitIds.has(e.id)) continue;
          if (dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
            pr.hitIds.add(e.id);
            const len = Math.max(1, Math.hypot(pr.vx, pr.vy));
            const src = pr.kind === 'air_bullet' ? 'cast' : pr.kind === 'card' || pr.kind === 'wave' ? 'special' : 'primary';
            this.damageEnemy(e, pr.damage, Boolean(pr.isCrit), pr.vx / len, pr.vy / len, 110, src);
            if (pr.pierce > 0) {
              pr.pierce -= 1;
            } else {
              this.projectiles.splice(i, 1);
              removed = true;
              break;
            }
          }
        }
        if (removed) continue;
      } else {
        if (dist(pr.x, pr.y, p.x, p.y) < pr.r + p.r - 2) {
          this.damagePlayer(pr.damage, pr.madnessOnHit ?? 8);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateDecoys(dt: number) {
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const dec = this.decoys[i];
      dec.life -= dt;
      if (dec.life <= 0) {
        if (dec.explodes) {
          sound.flameSnap();
          this.shakeAmp = Math.max(this.shakeAmp, 6);
          this.spawnRingParticles(dec.x, dec.y, '#e6c882', 20, 220);
          for (const e of this.enemies) {
            if (dist(dec.x, dec.y, e.x, e.y) < 115 + e.r) {
              const ang = Math.atan2(e.y - dec.y, e.x - dec.x);
              this.damageEnemy(e, dec.explosionDamage, false, Math.cos(ang), Math.sin(ang), 210, 'boon');
            }
          }
        }
        this.decoys.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number) {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.triggered) {
        h.delay -= dt;
        if (h.delay <= 0) {
          h.triggered = true;
          if (h.kind === 'lightning' || h.kind === 'fog_pillar') sound.lightning();
          else if (h.kind !== 'vortex') sound.flameSnap();

          this.shakeAmp = Math.max(this.shakeAmp, h.kind === 'fog_pillar' ? 9 : 6);
          this.spawnRingParticles(h.x, h.y, h.color, 22, 220);

          if (h.fromPlayer && h.kind !== 'vortex') {
            for (const e of this.enemies) {
              if (dist(h.x, h.y, e.x, e.y) <= h.r + e.r) {
                const ang = Math.atan2(e.y - h.y, e.x - h.x);
                this.damageEnemy(e, h.damage, h.kind === 'fog_pillar', Math.cos(ang), Math.sin(ang), 180, 'boon');
                if ((h.kind === 'lightning' || h.kind === 'clock_bomb') && !e.isBoss) {
                  e.stunTimer = Math.max(e.stunTimer, 0.8);
                }
              }
            }
          } else if (!h.fromPlayer) {
            if (dist(h.x, h.y, p.x, p.y) <= h.r + p.r - 6) {
              this.damagePlayer(h.damage, h.madnessOnHit ?? 12);
            }
          }
        }
      } else {
        h.persistTimer -= dt;
        if (h.kind === 'vortex' && h.fromPlayer) {
          for (const e of this.enemies) {
            const d = dist(h.x, h.y, e.x, e.y);
            if (d < h.r + e.r + 35 && d > 8) {
              const pull = e.isBoss ? 55 : 190;
              e.x += ((h.x - e.x) / d) * pull * dt;
              e.y += ((h.y - e.y) / d) * pull * dt;
              e.hp -= h.damage * 0.75 * dt;
              if (e.hp <= 0) this.onEnemyKilled(e);
            }
          }
        }
        if (h.persistTimer <= 0) {
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  private updatePickups(dt: number) {
    const p = this.player;
    const extraMagnet = this.hasPerk('marauder_gold') ? 260 : 155;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.vx *= Math.pow(0.08, dt);
      pk.vy *= Math.pow(0.08, dt);

      const d = dist(pk.x, pk.y, p.x, p.y);
      const magnetRange = this.roomCleared ? 950 : extraMagnet;
      if (d < magnetRange && d > 1) {
        const pull = this.roomCleared ? 540 : 350;
        pk.vx += ((p.x - pk.x) / d) * pull * dt * 6;
        pk.vy += ((p.y - pk.y) / d) * pull * dt * 6;
      }

      pk.x = clamp(pk.x + pk.vx * dt, WALL_PAD, WORLD_W - WALL_PAD);
      pk.y = clamp(pk.y + pk.vy * dt, WALL_PAD, WORLD_H - WALL_PAD);

      if (d < p.r + 16) {
        if (pk.kind === 'gold') {
          this.gold += pk.amount;
          this.addFloatingText(p.x, p.y - 24, `+${pk.amount} 金镑`, '#f2c96b', 13);
        } else if (pk.kind === 'shard') {
          this.shardsEarned += pk.amount;
          this.addFloatingText(p.x, p.y - 24, `+${pk.amount} 灵性结晶`, '#73b3a5', 14);
        } else if (pk.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + pk.amount);
          this.addFloatingText(p.x, p.y - 24, `+${pk.amount} 生命`, '#6ec4a8', 14);
        }
        this.pickups.splice(i, 1);
      } else if (pk.life <= 0) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.25, dt);
      pt.vy *= Math.pow(0.25, dt);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    this.shakeAmp *= Math.pow(0.0008, dt);
    if (this.shakeAmp < 0.2) this.shakeAmp = 0;
  }

  private checkChamberClear() {
    if (this.roomCleared) return;
    if (this.enemies.length > 0) return;

    if (this.waveQueue.length > 0) {
      this.spawnNextWave();
      return;
    }

    this.roomCleared = true;
    this.digestion = 100;
    this.projectiles = [];
    this.hazards = [];

    // Room-clear sustain perks
    let clearHeal = 0;
    let clearMad = 0;
    const placate = this.getBoon('justice_placate');
    if (placate) {
      clearHeal += Math.round(placate.value);
      clearMad += 22;
    }
    if (this.hasPerk('bard_purify')) clearMad += 15;
    if (this.hasPerk('light_suppliant')) clearHeal += 18;
    if (this.hasPerk('psychiatrist_placate')) {
      clearHeal += 22;
      clearMad += 25;
    }
    if (this.hasPerk('glory_aura')) clearHeal += 35;

    if (clearHeal > 0 || clearMad > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + clearHeal);
      this.player.madness = Math.max(0, this.player.madness - clearMad);
      if (clearHeal > 0) {
        this.addFloatingText(this.player.x, this.player.y - 40, `安抚 +${clearHeal} 生命`, '#6ec4a8', 15);
      }
    }

    // Victory after Chamber 10 Final Deity Battle!
    if (this.chamber >= TOTAL_CHAMBERS) {
      this.shardsEarned += 90;
      this.phase = 'victory';
      sound.ultimate();
      this.callbacks.onRunFinished({
        victory: true,
        chamber: this.chamber,
        sequenceLevel: this.sequenceLevel,
        kills: this.kills,
        shardsEarned: this.shardsEarned,
      });
      this.emitSnapshot(true);
      return;
    }

    // Every cleared chamber 1..9 advances 1 full Sequence step (Seq 9 -> 8 -> ... -> 0!)
    const reward = this.roomRewardPending;
    const tarot = this.roomRewardTarot;
    this.roomRewardPending = null;
    const openBoonAfter = reward === 'boon' || reward === 'boss';

    this.delayedActions.push({
      timer: 0.6,
      run: () => this.triggerChamberAscension(openBoonAfter, tarot),
    });

    this.emitSnapshot(true);
  }

  private updateDoors(dt: number) {
    if (!this.roomCleared || this.doors.length === 0) return;

    let near: DoorOption | null = null;
    for (const door of this.doors) {
      if (dist(this.player.x, this.player.y, door.x, door.y + 28) < 76) {
        near = door;
        break;
      }
    }

    if (near) {
      if (this.activeDoorId !== near.id) {
        this.activeDoorId = near.id;
        this.doorEnterProgress = 0;
      }
      this.doorEnterProgress += dt * 1.8;
      if (this.doorEnterProgress >= 1 || this.keys.has('KeyF')) {
        this.enterChamber(this.chamber + 1, near.rewardType, near.tarotId);
      }
    } else {
      this.activeDoorId = null;
      this.doorEnterProgress = 0;
    }
  }

  private updateCamera(dt: number) {
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;

    const zoomX = viewW / (WORLD_W * 0.94);
    const zoomY = viewH / (WORLD_H * 0.94);
    this.cameraZoom = clamp(Math.min(zoomX, zoomY), 0.52, 1.35);

    const lookX = Math.cos(this.player.aimAngle) * 32;
    const lookY = Math.sin(this.player.aimAngle) * 22;
    const targetX = clamp(this.player.x + lookX, WORLD_W * 0.34, WORLD_W * 0.66);
    const targetY = clamp(this.player.y + lookY, WORLD_H * 0.36, WORLD_H * 0.64);

    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 6);
    this.cameraY += (targetY - this.cameraY) * Math.min(1, dt * 6);
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      x: this.cameraX + (sx - cx) / this.cameraZoom,
      y: this.cameraY + (sy - cy) / this.cameraZoom,
    };
  }

  private spawnRingParticles(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 4.5,
        color,
        alpha: 0.95,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
      });
    }
  }

  private spawnDirectionalParticles(x: number, y: number, angle: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * 0.9;
      const spd = speed * (0.45 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color,
        alpha: 0.95,
        life: 0.2 + Math.random() * 0.26,
        maxLife: 0.46,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size: number) {
    this.texts.push({
      x,
      y,
      vy: -44,
      text,
      color,
      size,
      life: 0.82,
      maxLife: 0.82,
    });
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  private render() {
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || window.innerWidth;
    const cssH = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const act = this.getActNumber();
    ctx.fillStyle = act === 1 ? '#0c0d10' : act === 2 ? '#120b0d' : act === 3 ? '#0f1217' : '#140c10';
    ctx.fillRect(0, 0, cssW, cssH);

    const shakeX = (Math.random() - 0.5) * this.shakeAmp * 2;
    const shakeY = (Math.random() - 0.5) * this.shakeAmp * 2;
    ctx.save();
    ctx.translate(cssW / 2 + shakeX, cssH / 2 + shakeY);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-this.cameraX, -this.cameraY);

    this.drawArenaFloor(ctx, act);
    this.drawDoors(ctx);
    this.drawHazards(ctx);
    this.drawDecoys(ctx);
    this.drawPickups(ctx);
    this.drawPillars(ctx, act);
    this.drawEnemies(ctx);
    this.drawPlayer(ctx);
    this.drawEnemyPointers(ctx);
    this.drawSlashes(ctx);
    this.drawProjectiles(ctx);
    this.drawBolts(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);
    this.drawFogOverlay(ctx, act);
    this.drawAimIndicator(ctx);

    ctx.restore();

    const madRatio = this.player.madness / 100;
    const grad = ctx.createRadialGradient(
      cssW / 2,
      cssH / 2,
      Math.min(cssW, cssH) * 0.28,
      cssW / 2,
      cssH / 2,
      Math.max(cssW, cssH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    if (madRatio > 0.35) {
      const pulse = 0.28 + Math.sin(this.time * 5) * 0.08;
      grad.addColorStop(1, `rgba(170, 24, 38, ${Math.min(0.62, (madRatio - 0.25) * 0.8 + pulse * 0.3)})`);
    } else {
      grad.addColorStop(1, 'rgba(6, 7, 10, 0.58)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.restore();
  }

  private drawArenaFloor(ctx: CanvasRenderingContext2D, act: number) {
    const floorColors =
      act === 1
        ? { base: '#17191e', tile: '#1e2128', border: '#4f422b', rune: 'rgba(200,162,88,0.14)' }
        : act === 2
          ? { base: '#1b1215', tile: '#24171c', border: '#6b2832', rune: 'rgba(224,70,82,0.16)' }
          : act === 3
            ? { base: '#1a1f26', tile: '#222832', border: '#7b6c4a', rune: 'rgba(200,210,220,0.16)' }
            : { base: '#1e1216', tile: '#2a181e', border: '#c8a258', rune: 'rgba(242,201,107,0.22)' };

    ctx.fillStyle = '#0c0d10';
    ctx.fillRect(WALL_PAD - 22, WALL_PAD - 22, WORLD_W - (WALL_PAD - 22) * 2, WORLD_H - (WALL_PAD - 22) * 2);

    ctx.fillStyle = floorColors.base;
    ctx.fillRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    ctx.strokeStyle = floorColors.tile;
    ctx.lineWidth = 1.5;
    const tileSize = 62;
    for (let x = WALL_PAD; x <= WORLD_W - WALL_PAD; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, WALL_PAD);
      ctx.lineTo(x, WORLD_H - WALL_PAD);
      ctx.stroke();
    }
    for (let y = WALL_PAD; y <= WORLD_H - WALL_PAD; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(WALL_PAD, y);
      ctx.lineTo(WORLD_W - WALL_PAD, y);
      ctx.stroke();
    }

    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = floorColors.rune;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 175, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 130, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(this.time * 0.06);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 130, Math.sin(a) * 130);
      ctx.lineTo(Math.cos(a) * 175, Math.sin(a) * 175);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = floorColors.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);
    ctx.strokeStyle = 'rgba(230,200,130,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(WALL_PAD + 8, WALL_PAD + 8, WORLD_W - (WALL_PAD + 8) * 2, WORLD_H - (WALL_PAD + 8) * 2);
  }

  private drawPillars(ctx: CanvasRenderingContext2D, act: number) {
    for (const pil of this.pillars) {
      if (pil.hasLamp) {
        const flicker = 0.88 + Math.sin(this.time * 7 + pil.x) * 0.12;
        const lampColor =
          act === 2 || act === 4 ? 'rgba(224,70,82,' : act === 3 ? 'rgba(200,210,220,' : 'rgba(224,138,60,';
        const g = ctx.createRadialGradient(pil.x, pil.y, 10, pil.x, pil.y, 155 * flicker);
        g.addColorStop(0, `${lampColor}${0.22 * flicker})`);
        g.addColorStop(1, `${lampColor}0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pil.x, pil.y, 155 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(pil.x + 8, pil.y + 10, pil.r * 1.08, pil.r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = act === 3 ? '#2c3440' : '#262426';
      ctx.beginPath();
      ctx.arc(pil.x, pil.y, pil.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = act === 3 ? '#3b4654' : '#35312d';
      ctx.beginPath();
      ctx.arc(pil.x, pil.y - 6, pil.r * 0.84, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#c8a258';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (pil.hasLamp) {
        ctx.fillStyle = act === 2 || act === 4 ? '#ff6b78' : act === 3 ? '#e2ecf5' : '#f2c96b';
        ctx.beginPath();
        ctx.arc(pil.x, pil.y - 6, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawDoors(ctx: CanvasRenderingContext2D) {
    for (const door of this.doors) {
      const pulse = 0.85 + Math.sin(this.time * 4) * 0.15;
      const isNear = this.activeDoorId === door.id;

      const g = ctx.createRadialGradient(door.x, door.y + 18, 8, door.x, door.y + 18, 96);
      g.addColorStop(0, `${door.accentColor}55`);
      g.addColorStop(1, `${door.accentColor}00`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(door.x, door.y + 18, 96, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(door.x, door.y);
      ctx.fillStyle = '#14151a';
      ctx.strokeStyle = door.accentColor;
      ctx.lineWidth = isNear ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.roundRect(-52, -24, 104, 36, [18, 18, 4, 4]);
      ctx.fill();
      ctx.stroke();

      if (isNear && this.doorEnterProgress > 0) {
        ctx.strokeStyle = '#f2c96b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 26, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.doorEnterProgress));
        ctx.stroke();
      }

      ctx.fillStyle = '#efe5d2';
      ctx.font = 'bold 14px serif';
      ctx.textAlign = 'center';
      ctx.fillText(door.label, 0, -2);
      ctx.fillStyle = door.accentColor;
      ctx.font = '11px sans-serif';
      ctx.fillText(isNear ? '进入中…' : door.sublabel, 0, 26 + (pulse > 0.9 ? 0 : 1));
      ctx.restore();
    }
  }

  private drawHazards(ctx: CanvasRenderingContext2D) {
    for (const h of this.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (!h.triggered) {
        const ratio = 1 - Math.max(0, h.delay / h.maxDelay);
        ctx.fillStyle = `${h.color}22`;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `${h.color}40`;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * ratio, 0, Math.PI * 2);
        ctx.fill();

        if (h.kind === 'clock_bomb') {
          ctx.strokeStyle = '#f2c96b';
          ctx.lineWidth = 2.5;
          const handAngle = ratio * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(handAngle) * h.r * 0.72, Math.sin(handAngle) * h.r * 0.72);
          ctx.stroke();
        }
      } else if (h.kind === 'vortex') {
        ctx.strokeStyle = `${h.color}bb`;
        ctx.lineWidth = 2.5;
        ctx.rotate(this.time * 5);
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(0, 0, h.r * (0.35 + k * 0.25), k, k + Math.PI * 1.2);
          ctx.stroke();
        }
      } else {
        const a = Math.max(0, h.persistTimer / 0.35);
        ctx.fillStyle = `${h.color}`;
        ctx.globalAlpha = Math.min(0.65, a);
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();

        if (h.kind === 'fog_pillar' || h.kind === 'solar' || h.kind === 'lightning') {
          ctx.fillStyle = '#fff7df';
          ctx.globalAlpha = Math.min(0.85, a);
          ctx.fillRect(-h.r * 0.25, -520, h.r * 0.5, 520);
        }
      }
      ctx.restore();
    }
  }

  private drawDecoys(ctx: CanvasRenderingContext2D) {
    for (const dec of this.decoys) {
      ctx.save();
      ctx.translate(dec.x, dec.y);
      ctx.rotate(dec.rotation + Math.sin(this.time * 12) * 0.08);
      const ratio = dec.life / dec.maxLife;
      if (dec.explodes) {
        ctx.strokeStyle = '#e6c882';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 115 * (1 - ratio), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = dec.explodes && ratio < 0.3 ? '#f2c96b' : '#efe5d2';
      ctx.globalAlpha = Math.min(1, ratio * 1.6);
      ctx.beginPath();
      ctx.arc(0, -10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, -4, 10, 14);
      ctx.fillRect(-11, -2, 22, 4);
      ctx.restore();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D) {
    for (const pk of this.pickups) {
      const bob = Math.sin(this.time * 6 + pk.x) * 3;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      if (pk.kind === 'gold') {
        ctx.fillStyle = '#f2c96b';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#78571a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (pk.kind === 'shard') {
        ctx.fillStyle = '#73b3a5';
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(7, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#6ec4a8';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#efe5d2';
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.fillRect(-1.5, -4, 3, 8);
      }
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    const pw = getPathwayDef(this.pathwayId);
    ctx.save();

    // Scarf trail
    if (p.scarfTrail.length > 2) {
      ctx.strokeStyle = this.sequenceLevel <= 2 ? `${pw.accentColor}cc` : 'rgba(184, 41, 54, 0.72)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarfTrail[0].x, p.scarfTrail[0].y);
      for (let i = 1; i < p.scarfTrail.length; i++) {
        ctx.lineTo(p.scarfTrail[i].x, p.scarfTrail[i].y);
      }
      ctx.stroke();
    }

    ctx.translate(p.x, p.y);
    if (p.invulnTimer > 0 && Math.floor(this.time * 24) % 2 === 0 && p.dashTimer <= 0) {
      ctx.globalAlpha = 0.55;
    }

    // Visual Evolution by Sequence Tier!
    // Seq 4..0: Demigod Mythical Creature Aura Ring
    if (this.sequenceLevel <= 4) {
      ctx.save();
      ctx.strokeStyle = `${pw.accentColor}88`;
      ctx.lineWidth = this.sequenceLevel === 0 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 10, this.sequenceLevel === 0 ? 38 : 28, this.sequenceLevel === 0 ? 19 : 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Seq 2..0: Ethereal Angel Wings!
    if (this.sequenceLevel <= 2) {
      const flap = Math.sin(this.time * 5.5) * 4;
      ctx.save();
      ctx.fillStyle = `${pw.accentColor}38`;
      ctx.strokeStyle = `${pw.accentColor}aa`;
      ctx.lineWidth = 1.4;
      // Left wing
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(-36, -24 + flap, -42, 4 + flap);
      ctx.quadraticCurveTo(-24, 6, -10, 4);
      ctx.fill();
      ctx.stroke();
      // Right wing
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.quadraticCurveTo(36, -24 + flap, 42, 4 + flap);
      ctx.quadraticCurveTo(24, 6, 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Seq 0: Rotating True Deity Halo Crown!
    if (this.sequenceLevel === 0) {
      ctx.save();
      ctx.translate(0, -14);
      ctx.rotate(this.time * 0.9);
      ctx.strokeStyle = pw.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 33);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base spiritual ring
    ctx.strokeStyle = p.madness > 60 ? 'rgba(224,70,82,0.55)' : `${pw.accentColor}77`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    const bob = Math.sin(p.stepPhase) * 2;

    // Frock coat
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#1b1d24';
    ctx.strokeStyle = pw.accentColor;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, 2 + bob * 0.5, 15, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Weapon in hand
    ctx.save();
    ctx.rotate(p.aimAngle);
    if (this.weaponDef.id === 'revolver') {
      ctx.fillStyle = '#5c4b3b';
      ctx.fillRect(10, -2.5, 8, 5);
      ctx.fillStyle = '#c8a258';
      ctx.fillRect(16, -3, 14, 4.5);
    } else if (this.weaponDef.id === 'cane') {
      ctx.strokeStyle = '#d4af5f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(8, 2);
      ctx.lineTo(36, 2);
      ctx.stroke();
      ctx.fillStyle = '#efe5d2';
      ctx.beginPath();
      ctx.arc(36, 2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f2c96b';
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(44, 0);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c8a258';
      ctx.fillRect(8, -9, 4, 18);
    }
    ctx.restore();

    // Head & Victorian Silk Top Hat
    ctx.fillStyle = '#efe5d2';
    ctx.beginPath();
    ctx.arc(0, -7 + bob, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#121318';
    ctx.beginPath();
    ctx.ellipse(0, -11 + bob, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-8, -23 + bob, 16, 12);
    ctx.fillStyle = pw.accentColor;
    ctx.fillRect(-8, -14 + bob, 16, 3);

    ctx.restore();
  }

  /** Subtle crimson chevron around player pointing to distant stragglers */
  private drawEnemyPointers(ctx: CanvasRenderingContext2D) {
    if (this.enemies.length === 0 || this.enemies.length > 4) return;
    const p = this.player;
    for (const e of this.enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < 340) continue;
      const ang = Math.atan2(e.y - p.y, e.x - p.x);
      ctx.save();
      ctx.translate(p.x + Math.cos(ang) * 46, p.y + Math.sin(ang) * 46);
      ctx.rotate(ang);
      ctx.fillStyle = e.isBoss ? '#f2c96b' : 'rgba(224, 70, 82, 0.85)';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D) {
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.state === 'windup') {
        const pulse = 0.55 + Math.sin(this.time * 28) * 0.35;
        ctx.strokeStyle = `rgba(224, 70, 82, ${pulse})`;
        ctx.lineWidth = 2.5;
        if (e.kind === 'hound' || e.kind === 'boss_lanevus' || e.kind === 'boss_amon') {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(e.aimAngle) * 185, Math.sin(e.aimAngle) * 185);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 18, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (this.autoTargetId === e.id) {
        ctx.strokeStyle = 'rgba(242, 201, 107, 0.88)';
        ctx.lineWidth = 2;
        ctx.save();
        ctx.rotate(this.time * 2.5);
        ctx.strokeRect(-e.r - 8, -e.r - 8, (e.r + 8) * 2, (e.r + 8) * 2);
        ctx.restore();
      }

      if (e.kind === 'marionette' || e.tetheredTimer > 0) {
        ctx.strokeStyle = 'rgba(200, 162, 88, 0.45)';
        ctx.lineWidth = 1.2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 7, -e.r * 0.4);
          ctx.lineTo(k * 14, -e.r - 48);
          ctx.stroke();
        }
      }

      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, e.r * 0.72, e.r * 0.95, e.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      const flash = e.hitFlash > 0;
      if (e.kind === 'watcher') {
        ctx.fillStyle = flash ? '#fff' : '#efe5d2';
        ctx.beginPath();
        ctx.arc(0, -4, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b82936';
        ctx.beginPath();
        ctx.arc(Math.cos(e.aimAngle) * 4, -4 + Math.sin(e.aimAngle) * 4, e.r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c0d10';
        ctx.beginPath();
        ctx.arc(Math.cos(e.aimAngle) * 5, -4 + Math.sin(e.aimAngle) * 5, e.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'boss_amon') {
        ctx.fillStyle = flash ? '#fff' : '#181b24';
        ctx.strokeStyle = '#f2c96b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#12141b';
        ctx.beginPath();
        ctx.moveTo(-26, -12);
        ctx.lineTo(26, -12);
        ctx.lineTo(4, -52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#c8a258';
        ctx.stroke();

        const monocleR = 7 + Math.sin(e.monoclePulse) * 1.2;
        ctx.strokeStyle = '#f2c96b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(9, -4, monocleR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(242, 201, 107, 0.45)';
        ctx.fill();
      } else if (e.kind === 'boss_true_creator') {
        // Inverted Crimson Cross & Shadow Halo!
        ctx.save();
        ctx.rotate(-this.time * 0.6);
        ctx.strokeStyle = 'rgba(224,70,82,0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = flash ? '#fff' : '#2a090f';
        ctx.strokeStyle = '#e04652';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inverted glowing crimson cross emblem
        ctx.fillStyle = '#ff5c6a';
        ctx.fillRect(-4, -22, 8, 44);
        ctx.fillRect(-16, 4, 32, 7);
      } else {
        const bodyColors: Record<EnemyKind, string> = {
          cultist: '#5c1822',
          hound: '#3d2126',
          marionette: '#3b3733',
          watcher: '#efe5d2',
          knight: '#2f323b',
          wraith: 'rgba(150,168,184,0.68)',
          boss_lanevus: '#4a151d',
          boss_bishop: '#781724',
          boss_amon: '#181b24',
          boss_true_creator: '#2a090f',
        };
        ctx.fillStyle = flash ? '#ffffff' : bodyColors[e.kind];
        ctx.strokeStyle = e.isBoss ? '#f2c96b' : e.fragileTimer > 0 ? '#6ec4a8' : '#b82936';
        ctx.lineWidth = e.isBoss ? 2.8 : 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = e.stunTimer > 0 ? '#6ec4a8' : '#ff5260';
        ctx.beginPath();
        ctx.arc(-e.r * 0.28, -4, e.isBoss ? 4.5 : 2.6, 0, Math.PI * 2);
        ctx.arc(e.r * 0.28, -4, e.isBoss ? 4.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = e.r * 2.1;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-bw / 2, -e.r - 12, bw, 4.5);
        ctx.fillStyle = e.burnTimer > 0 ? '#f2b84b' : '#e04652';
        ctx.fillRect(-bw / 2, -e.r - 12, bw * clamp(e.hp / e.maxHp, 0, 1), 4.5);
      }

      ctx.restore();
    }
  }

  private drawSlashes(ctx: CanvasRenderingContext2D) {
    for (const s of this.slashes) {
      const ratio = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = ratio * 0.9;
      ctx.lineWidth = s.thickness * ratio;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * (0.9 + (1 - ratio) * 0.14), -s.arc / 2, s.arc / 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D) {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.rotate(ang);

      if (pr.kind === 'card') {
        ctx.fillStyle = '#efe5d2';
        ctx.strokeStyle = '#c8a258';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-8, -5, 16, 10);
        ctx.strokeRect(-8, -5, 16, 10);
      } else if (pr.kind === 'wave') {
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(-10, 0, pr.r, -0.95, 0.95);
        ctx.stroke();
      } else if (pr.kind === 'air_bullet') {
        ctx.strokeStyle = pr.glowColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(200,210,220,0.45)';
        ctx.fill();
      } else {
        ctx.fillStyle = pr.glowColor;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.r * (pr.kind === 'bullet' ? 1.7 : 1), pr.r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawBolts(ctx: CanvasRenderingContext2D) {
    for (const b of this.bolts) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = b.life / b.maxLife;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(b.points[0].x, b.points[0].y);
      for (let i = 1; i < b.points.length; i++) {
        ctx.lineTo(b.points[i].x, b.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = clamp((pt.life / pt.maxLife) * pt.alpha, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D) {
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.font = `bold ${t.size}px serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  private drawFogOverlay(ctx: CanvasRenderingContext2D, act: number) {
    const tint = act === 2 || act === 4 ? '210,130,140' : '200,210,220';
    for (const w of this.fogWisps) {
      const g = ctx.createRadialGradient(w.x, w.y, 10, w.x, w.y, w.r);
      g.addColorStop(0, `rgba(${tint},${w.alpha})`);
      g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawAimIndicator(ctx: CanvasRenderingContext2D) {
    if (this.phase !== 'playing' || this.autoAttack) return;
    const useMouse = this.controlMode === 'keyboard' || (this.controlMode === 'auto' && this.mouseActive);
    if (!useMouse) return;

    const wm = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
    ctx.save();
    ctx.translate(wm.x, wm.y);
    ctx.strokeStyle = 'rgba(230,200,130,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(15, 0);
    ctx.moveTo(0, -15);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 15);
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // SNAPSHOT & INPUT HANDLERS
  // =========================================================================

  private emitSnapshot(_force: boolean) {
    const p = this.player;
    const pw = getPathwayDef(this.pathwayId);
    const seqNode = getSequenceNode(this.pathwayId, this.sequenceLevel);
    const group = getSefirahGroup(pw.sefirahGroup);
    const bossEnemy = this.enemies.find((e) => e.isBoss);
    const activeDoor = this.doors.find((d) => d.id === this.activeDoorId);

    const snap: HudSnapshot = {
      phase: this.phase,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      spirit: Math.floor(p.spirit),
      maxSpirit: p.maxSpirit,
      madness: Math.round(p.madness),
      digestion: Math.round(this.digestion),
      ultimateCharge: Math.floor(p.ultimateCharge),
      dashCharges: p.dashCharges,
      maxDashCharges: p.maxDashCharges,
      dashCooldownRatio: p.dashCharges < p.maxDashCharges ? p.dashRechargeTimer / p.dashRechargeDuration : 1,
      specialCooldownRatio:
        this.weaponDef.specialCooldown > 0
          ? 1 - clamp(p.specialCooldown / this.weaponDef.specialCooldown, 0, 1)
          : 1,
      castCooldownRatio: 1 - clamp(p.castCooldown / 0.55, 0, 1),
      ammo: this.weaponDef.ammoMax ? p.ammo : undefined,
      maxAmmo: this.weaponDef.ammoMax,
      reloading: p.reloadTimer > 0,
      gold: this.gold,
      shardsEarned: this.shardsEarned,
      chamber: this.chamber,
      totalChambers: TOTAL_CHAMBERS,
      actName: ACT_NAMES[this.getActNumber()].act,
      sequenceLevel: this.sequenceLevel,
      sequenceName: seqNode.name,
      sequenceTierLabel: seqNode.tierLabel,
      actingRule: seqNode.actingRule,
      pathwayId: pw.id,
      pathwayName: pw.name,
      pathwayColor: pw.accentColor,
      sefirahGroupId: pw.sefirahGroup,
      lineage: [...this.lineage],
      ascensionOptions: [...this.ascensionOptions],
      canSwitchPathwayNext: this.sequenceLevel - 1 <= group.switchFromSeq && this.sequenceLevel > 0,
      weaponId: this.weaponDef.id,
      revivesLeft: p.revivesLeft,
      enemiesRemaining: this.enemies.length + this.waveQueue.reduce((acc, w) => acc + w.length, 0),
      roomCleared: this.roomCleared,
      doors: [...this.doors],
      autoAttack: this.autoAttack,
      comboCount: this.comboCount,
      kills: this.kills,
      elapsedSec: Math.floor(this.elapsedSec),
      boons: [...this.boons],
      boonChoices: [...this.boonChoices],
      shopItems: [...this.shopItems],
      boss: bossEnemy
        ? {
            name: bossEnemy.name,
            title: bossEnemy.bossPhase === 2 ? '第二阶段 · 失控狂怒' : '首领威压',
            hp: Math.max(0, Math.ceil(bossEnemy.hp)),
            maxHp: bossEnemy.maxHp,
            phase: bossEnemy.bossPhase,
          }
        : null,
      banner: this.banner
        ? { title: this.banner.title, subtitle: this.banner.subtitle, color: this.banner.color }
        : null,
      whisper: this.whisper ? this.whisper.text : null,
      nearbyDoorLabel: activeDoor ? activeDoor.label : null,
    };

    this.callbacks.onSnapshot(snap);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'Escape') {
      if (this.phase === 'playing') this.setPaused(true);
      else if (this.phase === 'paused') this.setPaused(false);
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.dashBuffer = 0.14;
      this.performDash();
    } else if (e.code === 'KeyK') {
      this.specialBuffer = 0.14;
      this.performSpecialAttack();
    } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
      this.castBuffer = 0.14;
      this.performSpiritCast();
    } else if (e.code === 'KeyR') {
      this.performUltimate();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.mouseActive = true;
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    this.mouseActive = true;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.performPrimaryAttack();
    } else if (e.button === 2) {
      this.specialBuffer = 0.14;
      this.performSpecialAttack();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private attachEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private detachEvents() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }
}
