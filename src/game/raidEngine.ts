import { ArtKey, gameAssets } from './assets';
import { sound } from './audio';
import { getPathwayDef, getSequenceNode } from './pathways';
import {
  BagItem,
  ConsumableId,
  ContextPrompt,
  ControlMode,
  PlayablePathwayId,
  PlayerProfile,
  RaidOutcome,
  RaidSnapshot,
  TouchInputState,
  WeaponDef,
  ZoneDef,
  ZoneId,
} from './types';
import {
  MADNESS_WHISPERS,
  WEAPONS,
  getItemDef,
  getPotionRecipe,
  getZoneDef,
} from './worldData';

const MAP_W = 2560;
const MAP_H = 1760;
const BORDER = 56;

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  thin?: boolean; // Door pathway can phase through!
}

interface LampPost {
  x: number;
  y: number;
}

interface LootContainer {
  id: number;
  x: number;
  y: number;
  kind: 'chest' | 'cabinet' | 'altar' | 'hidden_cache';
  label: string;
  opened: boolean;
  hidden: boolean; // only visible in Spirit Vision!
  items: { itemId: string; qty: number }[];
  gold: number;
}

interface ExtractionGate {
  id: number;
  x: number;
  y: number;
  r: number;
  name: string;
}

type RaidEnemyKind =
  | 'cultist'
  | 'hound'
  | 'marionette'
  | 'watcher'
  | 'knight'
  | 'hidden_wraith'
  | 'elite_keeper'
  | 'boss_lanevus'
  | 'boss_bishop'
  | 'boss_amon'
  | 'boss_true_creator';

interface RaidEnemy {
  id: number;
  kind: RaidEnemyKind;
  name: string;
  isBoss: boolean;
  isElite: boolean;
  invisible: boolean; // requires Spirit Vision or Sun Charm to see clearly
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  madnessOnHit: number;
  facing: number;
  sightRange: number;
  sightCone: number; // half-angle in radians
  alertState: 'patrol' | 'alert';
  attackTimer: number;
  windupTimer: number;
  windupPattern: number;
  hitFlash: number;
  burnTimer: number;
  fragileTimer: number;
  slowTimer: number;
  stunTimer: number;
  stolen: boolean;
  carryItemId?: string;
  bossPhase: number;
}

interface MarionetteAlly {
  id: number;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackCooldown: number;
  color: string;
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
  kind: 'bullet' | 'card' | 'wave' | 'air_bullet' | 'orb' | 'star_bolt';
  madnessOnHit?: number;
  homing?: boolean;
  isCrit?: boolean;
  destroysEnemyBullets?: boolean;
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

interface HazardZone {
  x: number;
  y: number;
  r: number;
  delay: number;
  maxDelay: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  triggered: boolean;
  persistTimer: number;
  madnessOnHit?: number;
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

interface PaperDecoy {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  explodes: boolean;
  dmg: number;
}

export interface RaidCallbacks {
  onSnapshot: (snap: RaidSnapshot) => void;
  onRaidFinished: (outcome: RaidOutcome) => void;
  onError?: (message: string) => void;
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

export class RaidEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: RaidCallbacks;

  private profile: PlayerProfile;
  private zone: ZoneDef;
  private weaponDef: WeaponDef;

  private rafId: number | null = null;
  private lastTime = 0;
  private uiEmitTimer = 0;
  private nextId = 1;
  private finished = false;
  private paused = false;
  private time = 0;

  private controlMode: ControlMode = 'auto';
  private autoAttack = false;
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDownLeft = false;
  private mouseActive = false;
  private touch: TouchInputState = { moveX: 0, moveY: 0, attackHeld: false };

  // Camera
  private camX = 360;
  private camY = 1440;
  private camZoom = 1;
  private shakeAmp = 0;
  private hitstopTimer = 0;

  // Player
  private player = {
    x: 340,
    y: 1460,
    vx: 0,
    vy: 0,
    r: 17,
    aimAngle: -Math.PI / 4,
    moveFacing: Math.PI / 2,
    attackOrientTimer: 0,
    hp: 120,
    maxHp: 120,
    spirit: 100,
    maxSpirit: 100,
    madness: 0,
    dashCharges: 2,
    maxDashCharges: 2,
    dashRechargeTimer: 0,
    dashRechargeDur: 1.15,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    stealthTimer: 0,
    speedBoostTimer: 0,
    shieldTimer: 0,
    attackCooldown: 0,
    specialCooldown: 0,
    signatureCooldown: 0,
    pendulumCooldown: 0,
    pendulumActiveTimer: 0,
    comboStep: 0,
    ammo: 6,
    maxAmmo: 6,
    reloadTimer: 0,
    hitFlash: 0,
    revivesLeft: 0,
    scarfTrail: [] as { x: number; y: number }[],
    stepPhase: 0,
  };

  private spiritVisionOn = false;
  private erosionSec = 0;
  private erosionLevel = 0;
  private erosionSpawnTimer = 28;
  private artifactTimer = 18;
  private autoTargetId: number | null = null;

  // Raid Progression & Loot
  private bag: BagItem[] = [];
  private bagCapacity = 8;
  private secureCase: BagItem[] = [];
  private secureCapacity = 2;
  private consumables: Record<ConsumableId, number>;
  private goldFound = 0;
  private kills = 0;
  private startDigestion: number;
  private digestion: number;
  private actingCount: number;
  private bossDefeatedId: string | null = null;

  // Interaction state
  private contextPrompt: ContextPrompt | null = null;
  private lootTargetId: number | null = null;
  private lootProgress = 0;
  private extractingProgress = 0;
  private activeGateId: number | null = null;

  // World entities
  private walls: WallRect[] = [];
  private lamps: LampPost[] = [];
  private containers: LootContainer[] = [];
  private gates: ExtractionGate[] = [];
  private enemies: RaidEnemy[] = [];
  private marionettes: MarionetteAlly[] = [];
  private projectiles: Projectile[] = [];
  private slashes: SlashVisual[] = [];
  private hazards: HazardZone[] = [];
  private decoys: PaperDecoy[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];

  private banner: { title: string; subtitle: string; color: string; timer: number } | null = null;
  private whisper: { text: string; timer: number } | null = null;
  private whisperCooldown = 7;

  constructor(
    canvas: HTMLCanvasElement,
    profile: PlayerProfile,
    zoneId: ZoneId,
    callbacks: RaidCallbacks
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D canvas context');
    this.ctx = ctx;
    this.profile = profile;
    this.zone = getZoneDef(zoneId);
    this.weaponDef = WEAPONS.find((w) => w.id === profile.weaponId) ?? WEAPONS[0];
    this.callbacks = callbacks;
    this.consumables = { ...profile.consumables };
    this.startDigestion = profile.digestion;
    this.digestion = profile.digestion;
    this.actingCount = profile.actingCount;

    gameAssets.preloadAll();
    this.initPlayerStats();
    this.buildZoneMap();
    this.attachEvents();

    this.showBanner(
      `潜入 · ${this.zone.name}`,
      '按 G（或点击灵摆）定位主材料与撤离门，按 V 开启灵视',
      this.zone.accentColor
    );
  }

  private hasPathwayInLineage(id: PlayablePathwayId, maxLevel = 9): boolean {
    return this.profile.lineage.some((l) => l.pathwayId === id && l.level <= maxLevel);
  }

  private initPlayerStats() {
    let hpBonus = 0;
    let spiritBonus = 0;
    for (const entry of this.profile.lineage) {
      const node = getSequenceNode(entry.pathwayId, entry.level);
      hpBonus += node.hpBonus;
      spiritBonus += node.spiritBonus;
    }

    const maxHp = 115 + hpBonus;
    const maxSpirit = 100 + spiritBonus;
    let maxDashes = 2;
    if (this.hasPathwayInLineage('door', 5) || this.hasPathwayInLineage('darkness', 5) || this.hasPathwayInLineage('visionary', 5) || this.hasPathwayInLineage('twilight_giant', 3)) {
      maxDashes += 1;
    }

    let revives = 0;
    if (this.hasPathwayInLineage('fool', 2) || this.hasPathwayInLineage('death', 4)) revives += 1;
    if (this.profile.equippedArtifactId === 'pale_mask') revives += 1;

    if (this.hasPathwayInLineage('error', 5)) {
      this.secureCapacity = 3;
    }

    this.player.maxHp = maxHp;
    this.player.hp = maxHp;
    this.player.maxSpirit = maxSpirit;
    this.player.spirit = maxSpirit;
    this.player.maxDashCharges = maxDashes;
    this.player.dashCharges = maxDashes;
    this.player.ammo = this.weaponDef.ammoMax ?? 0;
    this.player.maxAmmo = this.weaponDef.ammoMax ?? 0;
    this.player.revivesLeft = revives;

    this.artifactTimer =
      this.profile.equippedArtifactId === 'creeping_hunger'
        ? 18
        : this.profile.equippedArtifactId === 'quill_008'
          ? 24
          : 0;
  }

  private getDamageMult(): number {
    let pct = 0;
    for (const entry of this.profile.lineage) {
      pct += getSequenceNode(entry.pathwayId, entry.level).damagePct;
    }
    let mult = 1 + pct / 100;
    if (this.profile.equippedArtifactId === 'creeping_hunger') mult *= 1.28;
    mult *= 1 + (this.player.madness / 100) * 0.28;
    return mult;
  }

  private getCritChance(): number {
    let c = 0.1;
    if (this.hasPathwayInLineage('fool', 9) || this.hasPathwayInLineage('visionary', 9)) c += 0.08;
    if (this.hasPathwayInLineage('door', 7)) c += 0.14;
    if (this.profile.equippedArtifactId === 'quill_008') c += 0.24;
    return Math.min(0.85, c);
  }

  private buildZoneMap() {
    // Architectural street/dungeon walls creating alleys, rooms, warehouses, and Boss sanctum
    this.walls = [
      // Warehouse block (upper-left) with doorways
      { x: 500, y: 520, w: 220, h: 28, thin: true },
      { x: 820, y: 520, w: 220, h: 28, thin: true },
      { x: 500, y: 520, w: 28, h: 360 },
      { x: 1012, y: 520, w: 28, h: 160 },
      { x: 1012, y: 780, w: 28, h: 160 },
      { x: 500, y: 912, w: 240, h: 28, thin: true },
      { x: 860, y: 912, w: 180, h: 28 },

      // Central Plaza Pillars & Ruins
      { x: 1220, y: 680, w: 48, h: 180 },
      { x: 1460, y: 420, w: 180, h: 32, thin: true },
      { x: 1240, y: 1060, w: 200, h: 32 },

      // Lower-Right Secret Vault / Black Market Room
      { x: 1380, y: 1120, w: 28, h: 220, thin: true },
      { x: 1380, y: 1440, w: 28, h: 140 },
      { x: 1380, y: 1552, w: 480, h: 28 },
      { x: 1832, y: 1120, w: 28, h: 460 },
      { x: 1520, y: 1120, w: 340, h: 28, thin: true },

      // Boss Sanctum (upper-right) with wide entry
      { x: 1840, y: 200, w: 28, h: 220 },
      { x: 1840, y: 560, w: 28, h: 240 },
      { x: 1840, y: 772, w: 260, h: 28 },
      { x: 2220, y: 772, w: 220, h: 28 },

      // Spawn alley cover near bottom-left
      { x: 640, y: 1280, w: 180, h: 28 },
      { x: 960, y: 1360, w: 32, h: 200 },
    ];

    // Atmospheric Victorian gaslamps (including spawn street corner & plaza)
    this.lamps = [
      { x: 245, y: 1385 },
      { x: 515, y: 1475 },
      { x: 380, y: 1120 },
      { x: 760, y: 720 },
      { x: 1030, y: 820 },
      { x: 1290, y: 820 },
      { x: 1580, y: 1320 },
      { x: 1620, y: 640 },
      { x: 2120, y: 460 },
      { x: 460, y: 340 },
      { x: 2160, y: 1380 },
    ];

    // 3 Spirit World Extraction Gates (top-left, bottom-right, far-right)
    this.gates = [
      { id: 1, x: 250, y: 240, r: 66, name: '北巷灵界撤离门' },
      { id: 2, x: 2280, y: 1500, r: 66, name: '东区下水道撤离门' },
      { id: 3, x: 2360, y: 960, r: 66, name: '星界裂隙撤离门' },
    ];

    // Populate 14 Loot Containers (including 2 Hidden Spirit Vision Caches!)
    const targetNextSeq = Math.max(0, this.profile.sequenceLevel - 1);
    const neededRecipe = getPotionRecipe(this.profile.pathwayId, targetNextSeq);
    const zoneMainPool = this.getZoneMainMaterials();

    const chestSpots: {
      x: number;
      y: number;
      kind: LootContainer['kind'];
      label: string;
      hidden?: boolean;
      guaranteedMain?: boolean;
    }[] = [
      { x: 680, y: 690, kind: 'chest', label: '炼金材料箱', guaranteedMain: true },
      { x: 890, y: 740, kind: 'cabinet', label: '仓库密柜' },
      { x: 540, y: 1160, kind: 'chest', label: '暗巷旧箱' },
      { x: 1120, y: 1240, kind: 'altar', label: '秘仪遗骸' },
      { x: 1560, y: 1320, kind: 'cabinet', label: '黑市封印密柜', guaranteedMain: true },
      { x: 1720, y: 1420, kind: 'hidden_cache', label: '灵界隐秘秘匣', hidden: true, guaranteedMain: true },
      { x: 1540, y: 540, kind: 'altar', label: '古旧祭坛' },
      { x: 1160, y: 310, kind: 'chest', label: '钟楼炼金箱' },
      { x: 760, y: 260, kind: 'hidden_cache', label: '灵界隐秘秘匣', hidden: true, guaranteedMain: true },
      { x: 1980, y: 980, kind: 'cabinet', label: '值夜者补给柜' },
      { x: 2220, y: 1220, kind: 'chest', label: '荒废马车箱' },
      { x: 2140, y: 300, kind: 'altar', label: '首领圣坛宝匣', guaranteedMain: true },
    ];

    const quillBonus = this.profile.equippedArtifactId === 'quill_008' ? 0.25 : 0;

    for (const sp of chestSpots) {
      const items: { itemId: string; qty: number }[] = [];
      if (sp.guaranteedMain || Math.random() < 0.35 + quillBonus) {
        const useNeeded = Math.random() < 0.55 && this.zone.dropSeqLevels.includes(targetNextSeq);
        const pickedMain = useNeeded
          ? neededRecipe.mainItemId
          : zoneMainPool[Math.floor(Math.random() * zoneMainPool.length)];
        items.push({ itemId: pickedMain, qty: 1 });
      }
      if (Math.random() < 0.65) {
        items.push({
          itemId: this.zone.id === 'tingen_alleys' ? 'supp_moon_dew' : Math.random() < 0.55 ? 'supp_gold_amber' : 'supp_moon_dew',
          qty: 1,
        });
      }
      if (items.length === 0 || Math.random() < 0.5) {
        const relics = ['relic_coin', 'relic_chalice', 'relic_diary'];
        const pick = relics[Math.floor(Math.random() * (sp.hidden ? 3 : 2.4))];
        items.push({ itemId: pick, qty: 1 });
      }
      this.containers.push({
        id: this.nextId++,
        x: sp.x,
        y: sp.y,
        kind: sp.kind,
        label: sp.label,
        opened: false,
        hidden: Boolean(sp.hidden),
        items,
        gold: 12 + Math.floor(Math.random() * 20),
      });
    }

    // Spawn Patrol Enemies, Elites carrying Main Materials, Invisible Wraiths, and the Zone Boss!
    const patrolSpots: { x: number; y: number; kind: RaidEnemyKind; carryMain?: boolean }[] = [
      { x: 760, y: 780, kind: 'cultist' },
      { x: 920, y: 640, kind: 'hound' },
      { x: 660, y: 1100, kind: 'marionette' },
      { x: 1120, y: 920, kind: 'cultist' },
      { x: 1320, y: 620, kind: 'hidden_wraith' },
      { x: 1580, y: 1260, kind: 'elite_keeper', carryMain: true },
      { x: 1700, y: 1400, kind: 'hound' },
      { x: 1520, y: 500, kind: 'knight' },
      { x: 1080, y: 340, kind: 'watcher' },
      { x: 640, y: 320, kind: 'hidden_wraith' },
      { x: 1960, y: 1040, kind: 'marionette' },
      { x: 2120, y: 1280, kind: 'elite_keeper', carryMain: true },
      { x: 1980, y: 660, kind: 'knight' },
      { x: 2220, y: 1420, kind: 'cultist' },
    ];

    for (const ps of patrolSpots) {
      const carry = ps.carryMain
        ? zoneMainPool[Math.floor(Math.random() * zoneMainPool.length)]
        : undefined;
      this.spawnEnemy(ps.kind, ps.x, ps.y, carry);
    }

    // Spawn Zone Boss in upper-right Boss Sanctum!
    const bossDrop =
      this.zone.id === 'astral_throne' || this.zone.id === 'spirit_reef'
        ? Math.random() < 0.65
          ? 'mat_uniqueness'
          : zoneMainPool[0]
        : zoneMainPool[0];
    this.spawnEnemy(this.zone.bossId, 2140, 440, bossDrop);
  }

  private getZoneMainMaterials(): string[] {
    if (this.zone.id === 'tingen_alleys') return ['mat_sc_low', 'mat_cs_low', 'mat_ed_low'];
    if (this.zone.id === 'backlund_catacombs') return ['mat_sc_mid', 'mat_cs_mid', 'mat_ed_mid'];
    if (this.zone.id === 'spirit_reef') return ['mat_sc_high', 'mat_cs_high', 'mat_ed_high', 'mat_sc_mid', 'mat_cs_mid', 'mat_ed_mid'];
    return ['mat_uniqueness', 'mat_sc_high', 'mat_cs_high', 'mat_ed_high'];
  }

  private spawnEnemy(kind: RaidEnemyKind, x: number, y: number, carryItemId?: string) {
    const zoneScale =
      this.zone.id === 'tingen_alleys'
        ? 1.0
        : this.zone.id === 'backlund_catacombs'
          ? 1.55
          : this.zone.id === 'spirit_reef'
            ? 2.25
            : 3.1;

    const defs: Record<
      RaidEnemyKind,
      { name: string; hp: number; r: number; speed: number; dmg: number; mad: number; sight: number; boss: boolean; elite: boolean; inv: boolean }
    > = {
      cultist: { name: '极光会狂信徒', hp: 62, r: 16, speed: 94, dmg: 11, mad: 7, sight: 270, boss: false, elite: false, inv: false },
      hound: { name: '灵界猎犬', hp: 54, r: 15, speed: 158, dmg: 13, mad: 6, sight: 290, boss: false, elite: false, inv: false },
      marionette: { name: '失控秘偶', hp: 82, r: 18, speed: 108, dmg: 14, mad: 8, sight: 240, boss: false, elite: false, inv: false },
      watcher: { name: '隐秘之眼', hp: 70, r: 18, speed: 80, dmg: 12, mad: 14, sight: 330, boss: false, elite: false, inv: false },
      knight: { name: '堕落铁血骑士', hp: 145, r: 22, speed: 84, dmg: 18, mad: 9, sight: 250, boss: false, elite: true, inv: false },
      hidden_wraith: { name: '隐身怨灵（需灵视）', hp: 78, r: 17, speed: 124, dmg: 14, mad: 14, sight: 260, boss: false, elite: false, inv: true },
      elite_keeper: { name: '特性守护者 · 精英', hp: 195, r: 24, speed: 98, dmg: 19, mad: 11, sight: 280, boss: false, elite: true, inv: false },
      boss_lanevus: { name: '兰尔乌斯 · 堕落残影', hp: 620, r: 34, speed: 105, dmg: 18, mad: 14, sight: 340, boss: true, elite: true, inv: false },
      boss_bishop: { name: '极光会血红主教', hp: 1080, r: 36, speed: 114, dmg: 22, mad: 16, sight: 360, boss: true, elite: true, inv: false },
      boss_amon: { name: '阿蒙分身 · 时之虫', hp: 1680, r: 34, speed: 130, dmg: 25, mad: 19, sight: 380, boss: true, elite: true, inv: false },
      boss_true_creator: { name: '堕落造物主投影', hp: 2550, r: 42, speed: 122, dmg: 29, mad: 22, sight: 400, boss: true, elite: true, inv: false },
    };

    const d = defs[kind];
    const hp = Math.round(d.hp * (d.boss ? 1 : zoneScale));
    this.enemies.push({
      id: this.nextId++,
      kind,
      name: d.name,
      isBoss: d.boss,
      isElite: d.elite,
      invisible: d.inv,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      r: d.r,
      hp,
      maxHp: hp,
      speed: d.speed,
      damage: Math.round(d.dmg * (d.boss ? 1 : Math.sqrt(zoneScale))),
      madnessOnHit: d.mad,
      facing: Math.random() * Math.PI * 2,
      sightRange: d.sight,
      sightCone: 0.72,
      alertState: 'patrol',
      attackTimer: 1.0 + Math.random() * 0.7,
      windupTimer: 0,
      windupPattern: 0,
      hitFlash: 0,
      burnTimer: 0,
      fragileTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      stolen: false,
      carryItemId,
      bossPhase: 1,
    });
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    let reportedError = false;
    const reportErr = (err: unknown) => {
      console.error('RaidEngine frame error:', err);
      if (!reportedError) {
        reportedError = true;
        this.callbacks.onError?.(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
      }
    };

    try {
      this.updateCamera(0.016);
      this.render();
    } catch (err) {
      reportErr(err);
    }

    const tick = (now: number) => {
      if (this.finished) return;
      this.rafId = requestAnimationFrame(tick);
      try {
        const dt = Math.min(Math.max(0, (now - this.lastTime) / 1000), 0.05);
        this.lastTime = now;
        this.update(dt);
        this.render();
      } catch (err) {
        reportErr(err);
      }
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

  public setControlMode(mode: ControlMode) {
    this.controlMode = mode;
  }

  public setTouchInput(partial: Partial<TouchInputState>) {
    this.touch = { ...this.touch, ...partial };
  }

  public toggleAutoAttack() {
    this.autoAttack = !this.autoAttack;
    this.emitSnapshot(true);
  }

  public toggleSpiritVision() {
    if (this.paused || this.finished) return;
    this.spiritVisionOn = !this.spiritVisionOn;
    sound.spiritCast();
    this.addFloatingText(
      this.player.x,
      this.player.y - 34,
      this.spiritVisionOn ? '开启灵视' : '关闭灵视',
      '#73b3a5',
      14
    );
    this.emitSnapshot(true);
  }

  public triggerPendulum() {
    if (this.paused || this.finished) return;
    if (this.player.pendulumCooldown > 0) return;
    const foolBoost = this.hasPathwayInLineage('fool', 9) ? 0.75 : 1.0;
    this.player.pendulumCooldown = 6.5 * foolBoost;
    this.player.pendulumActiveTimer = 8.5;
    sound.boonChime();
    this.spawnRingParticles(this.player.x, this.player.y, '#f2c96b', 18, 160);
    this.addFloatingText(this.player.x, this.player.y - 38, '灵摆占卜 · 显现指引', '#f2c96b', 15);
    this.emitSnapshot(true);
  }

  public triggerPrimaryTap() {
    if (this.paused || this.finished) return;
    this.performPrimaryAttack();
  }

  public triggerSpecial() {
    if (this.paused || this.finished) return;
    this.performSpecialAttack();
  }

  public triggerDash() {
    if (this.paused || this.finished) return;
    this.performDash();
  }

  public triggerSignatureSkill() {
    if (this.paused || this.finished) return;
    this.performSignatureSkill();
  }

  public triggerContextAction() {
    if (this.paused || this.finished || !this.contextPrompt) return;
    const cp = this.contextPrompt;
    if (cp.kind === 'loot') {
      this.lootTargetId = cp.targetId;
      this.lootProgress = Math.max(this.lootProgress, 0.25);
    } else if (cp.kind === 'marionette') {
      this.convertMarionette(cp.targetId);
    } else if (cp.kind === 'steal') {
      this.stealFromEnemy(cp.targetId);
    }
  }

  public useConsumable(id: ConsumableId) {
    if (this.paused || this.finished) return;
    if ((this.consumables[id] ?? 0) <= 0) return;
    this.consumables[id] -= 1;

    if (id === 'sun_charm') {
      sound.ultimate();
      this.shakeAmp = 10;
      this.player.madness = Math.max(0, this.player.madness - 24);
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      this.spawnRingParticles(this.player.x, this.player.y, '#f2b84b', 38, 300);
      this.addFloatingText(this.player.x, this.player.y - 40, '阳炎符咒 · 烈阳净化！', '#f2b84b', 17);
      for (const e of this.enemies) {
        if (dist(this.player.x, this.player.y, e.x, e.y) < 260) {
          e.invisible = false;
          this.damageEnemy(e, Math.round(95 * this.getDamageMult()), true, 0, 0, 140, false);
        }
      }
    } else if (id === 'calm_potion') {
      sound.boonChime();
      const heal = Math.round(this.player.maxHp * 0.45);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.player.madness = Math.max(0, this.player.madness - 34);
      this.addFloatingText(this.player.x, this.player.y - 36, `+${heal} 生命 · 失控净化`, '#6ec4a8', 16);
    } else if (id === 'paper_pack') {
      sound.dash();
      this.player.dashCharges = this.player.maxDashCharges;
      this.player.speedBoostTimer = 2.8;
      this.addFloatingText(this.player.x, this.player.y - 36, '纸人补满 · 疾行！', '#efe5d2', 15);
    }
    this.emitSnapshot(true);
  }

  public moveItemToSecure(uid: string) {
    const idx = this.bag.findIndex((b) => b.uid === uid);
    if (idx === -1) return;
    if (this.secureCase.length >= this.secureCapacity) {
      this.addFloatingText(this.player.x, this.player.y - 34, '安全箱已满！', '#e0535f', 14);
      return;
    }
    const [item] = this.bag.splice(idx, 1);
    this.secureCase.push(item);
    sound.boonChime();
    this.emitSnapshot(true);
  }

  public moveItemFromSecure(uid: string) {
    const idx = this.secureCase.findIndex((b) => b.uid === uid);
    if (idx === -1 || this.bag.length >= this.bagCapacity) return;
    const [item] = this.secureCase.splice(idx, 1);
    this.bag.push(item);
    this.emitSnapshot(true);
  }

  public dropBagItem(uid: string) {
    this.bag = this.bag.filter((b) => b.uid !== uid);
    this.emitSnapshot(true);
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (!p) this.lastTime = performance.now();
    this.emitSnapshot(true);
  }

  public abortToSafehouse() {
    if (this.finished) return;
    this.finishRaid(false);
  }

  // =========================================================================
  // ACTING METHOD & LOOT HELPERS
  // =========================================================================

  private recordActing(trigger: string, bonusDigestion = 16, toast?: string) {
    const node = getSequenceNode(this.profile.pathwayId, this.profile.sequenceLevel);
    if (this.profile.sequenceLevel <= 0) return;

    if (node.actingTrigger === trigger) {
      this.actingCount += 1;
      const gain = Math.round(100 / Math.max(1, node.actingTargetCount)) * 0.6 + bonusDigestion;
      this.digestion = Math.min(100, Math.round(this.digestion + gain));
      this.player.madness = Math.max(0, this.player.madness - 6);
      this.addFloatingText(
        this.player.x,
        this.player.y - 46,
        `${toast ?? '扮演契合！'} 消化 ${this.digestion}%`,
        '#f2c96b',
        15
      );
    } else {
      // Minor passive digestion from active exploration
      this.digestion = Math.min(100, Math.round(this.digestion + bonusDigestion * 0.25));
    }
  }

  private addItemToRaidLoot(itemId: string, qty: number): boolean {
    // Auto-place rare main materials into Secure Case if space available!
    const def = getItemDef(itemId);
    if (def.category === 'main_material' && this.secureCase.length < this.secureCapacity) {
      this.secureCase.push({ uid: `${this.nextId++}`, itemId, qty });
      this.addFloatingText(this.player.x, this.player.y - 38, `安全箱收入：${def.name}`, def.color, 15);
      return true;
    }
    if (this.bag.length < this.bagCapacity) {
      this.bag.push({ uid: `${this.nextId++}`, itemId, qty });
      this.addFloatingText(this.player.x, this.player.y - 34, `获得：${def.name}`, def.color, 14);
      return true;
    }
    this.addFloatingText(this.player.x, this.player.y - 34, '背包已满！（按Tab整理）', '#e0535f', 14);
    return false;
  }

  private convertMarionette(enemyId: number) {
    const idx = this.enemies.findIndex((e) => e.id === enemyId);
    if (idx === -1) return;
    const e = this.enemies[idx];
    if (e.isBoss) return;
    const maxMarionettes =
      this.hasPathwayInLineage('fool', 5) || this.hasPathwayInLineage('death', 5) ? 2 : 1;
    if (this.marionettes.length >= maxMarionettes) {
      this.marionettes.shift();
    }

    this.enemies.splice(idx, 1);
    this.marionettes.push({
      id: this.nextId++,
      name: `秘偶 · ${e.name}`,
      x: e.x,
      y: e.y,
      vx: 0,
      vy: 0,
      r: e.r,
      hp: Math.round(e.maxHp * 0.9),
      maxHp: Math.round(e.maxHp * 0.9),
      damage: Math.round(e.damage * 1.45),
      attackCooldown: 0.4,
      color: getPathwayDef(this.profile.pathwayId).accentColor,
    });

    if (e.carryItemId) {
      this.addItemToRaidLoot(e.carryItemId, 1);
    }

    sound.ultimate();
    this.spawnRingParticles(e.x, e.y, '#c8a258', 24, 200);
    this.recordActing('marionette_kill', 24, '收服秘偶成功！');
    this.emitSnapshot(true);
  }

  private stealFromEnemy(enemyId: number) {
    const e = this.enemies.find((en) => en.id === enemyId);
    if (!e || e.stolen) return;
    e.stolen = true;
    sound.boonChime();
    if (e.carryItemId) {
      this.addItemToRaidLoot(e.carryItemId, 1);
      e.carryItemId = undefined;
    } else {
      const stolenGold = 18 + Math.floor(Math.random() * 20);
      this.goldFound += stolenGold;
      this.addFloatingText(e.x, e.y - 30, `妙手窃取 +£${stolenGold}!`, '#f2c96b', 16);
    }
    this.recordActing('steal_item', 26, '妙手空空！');
    this.emitSnapshot(true);
  }

  // =========================================================================
  // COMBAT ACTIONS
  // =========================================================================

  private performPrimaryAttack() {
    const p = this.player;
    if (p.attackCooldown > 0 || p.dashTimer > 0) return;
    p.attackOrientTimer = 0.34;

    const w = this.weaponDef;
    const spdMult = this.hasPathwayInLineage('tyrant', 8) || this.hasPathwayInLineage('twilight_giant', 8) ? 1.18 : 1.0;

    if (w.id === 'revolver') {
      if (p.reloadTimer > 0) return;
      if (p.ammo <= 0) {
        p.reloadTimer = 0.64;
        this.addFloatingText(p.x, p.y - 26, '装填弹巢…', '#cfc4ad', 13);
        return;
      }
      const isLast = p.ammo === 1;
      p.ammo -= 1;
      p.attackCooldown = w.attackCooldown / spdMult;
      const isCrit = isLast || Math.random() < this.getCritChance();
      const dmg = Math.round(w.baseDamage * (isLast ? 1.65 : 1) * this.getDamageMult() * (isCrit ? 1.55 : 1));
      const mx = p.x + Math.cos(p.aimAngle) * 24;
      const my = p.y + Math.sin(p.aimAngle) * 24;

      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: mx,
        y: my,
        vx: Math.cos(p.aimAngle) * 800,
        vy: Math.sin(p.aimAngle) * 800,
        r: isLast ? 7 : 5,
        damage: dmg,
        color: isLast ? '#f2c96b' : '#ffe4b5',
        glowColor: isLast ? '#e0535f' : '#e08a3c',
        life: 0.62,
        maxLife: 0.62,
        pierce: isLast ? 2 : 0,
        hitIds: new Set(),
        kind: 'bullet',
        isCrit,
      });

      sound.revolverShot(isLast);
      this.shakeAmp = Math.max(this.shakeAmp, isLast ? 6 : 2.5);
      if (p.ammo === 0) p.reloadTimer = 0.62;
    } else if (w.id === 'cane') {
      p.comboStep = (p.comboStep + 1) % 3;
      p.attackCooldown = (p.comboStep === 2 ? w.attackCooldown * 1.3 : w.attackCooldown) / spdMult;
      const radius = p.comboStep === 2 ? 124 : 104;
      p.vx += Math.cos(p.aimAngle) * 180;
      p.vy += Math.sin(p.aimAngle) * 180;
      sound.meleeSwing(p.comboStep === 2);
      this.performMeleeArc(radius, p.comboStep === 2 ? Math.PI * 1.4 : Math.PI * 0.9, w.baseDamage * (p.comboStep === 2 ? 1.45 : 1), '#e6c882', 11);
    } else {
      p.attackCooldown = w.attackCooldown / spdMult;
      p.vx += Math.cos(p.aimAngle) * 135;
      p.vy += Math.sin(p.aimAngle) * 135;
      sound.meleeSwing(true);
      this.shakeAmp = Math.max(this.shakeAmp, 5);
      this.performMeleeArc(142, Math.PI * 1.15, w.baseDamage, '#f2c96b', 18);
    }

    // Break stealth cloak on attack (stealth strike triggers guaranteed ambush!)
    if (p.stealthTimer > 0) {
      p.stealthTimer = 0;
    }
  }

  private performMeleeArc(radius: number, arc: number, baseDmg: number, color: string, thickness: number) {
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

    for (const e of this.enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d <= radius + e.r) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        if (Math.abs(angleDiff(p.aimAngle, ang)) <= arc / 2 + 0.3 || d < e.r + 22) {
          const isAmbush = e.alertState === 'patrol' || p.stealthTimer > 0;
          const isCrit = isAmbush || Math.random() < this.getCritChance();
          const dmg = Math.round(baseDmg * this.getDamageMult() * (isCrit ? 1.55 : 1));
          this.damageEnemy(e, dmg, isCrit, Math.cos(ang), Math.sin(ang), 180, isAmbush);
        }
      }
    }
  }

  private performSpecialAttack() {
    const p = this.player;
    if (p.specialCooldown > 0) return;
    p.specialCooldown = this.weaponDef.specialCooldown;
    p.attackOrientTimer = 0.38;
    const dmgMult = this.getDamageMult();
    const aim = p.aimAngle;

    if (this.weaponDef.id === 'revolver') {
      const target = this.findNearestEnemy(p.x + Math.cos(aim) * 160, p.y + Math.sin(aim) * 160, 280);
      const ix = target ? target.x : p.x + Math.cos(aim) * 180;
      const iy = target ? target.y : p.y + Math.sin(aim) * 180;
      sound.flameSnap();
      this.shakeAmp = 8;
      this.spawnRingParticles(ix, iy, '#e08a3c', 28, 240);
      for (const e of this.enemies) {
        if (dist(ix, iy, e.x, e.y) <= 125 + e.r) {
          const isAmbush = e.alertState === 'patrol';
          this.damageEnemy(e, Math.round(this.weaponDef.specialDamage * dmgMult), true, 0, 0, 200, isAmbush);
        }
      }
    } else if (this.weaponDef.id === 'cane') {
      sound.meleeSwing(false);
      for (let i = 0; i < 5; i++) {
        const a = aim - 0.28 + (0.56 / 4) * i;
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: p.x + Math.cos(a) * 20,
          y: p.y + Math.sin(a) * 20,
          vx: Math.cos(a) * 580,
          vy: Math.sin(a) * 580,
          r: 8,
          damage: Math.round(this.weaponDef.specialDamage * dmgMult),
          color: '#efe5d2',
          glowColor: '#c8a258',
          life: 0.72,
          maxLife: 0.72,
          pierce: 3,
          hitIds: new Set(),
          kind: 'card',
        });
      }
    } else {
      sound.flameSnap();
      p.madness = Math.max(0, p.madness - 12);
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(aim) * 28,
        y: p.y + Math.sin(aim) * 28,
        vx: Math.cos(aim) * 510,
        vy: Math.sin(aim) * 510,
        r: 28,
        damage: Math.round(this.weaponDef.specialDamage * dmgMult),
        color: '#f2c96b',
        glowColor: '#fff0c2',
        life: 0.75,
        maxLife: 0.75,
        pierce: 10,
        hitIds: new Set(),
        kind: 'wave',
        destroysEnemyBullets: true,
      });
    }
  }

  private performSignatureSkill() {
    const p = this.player;
    const cost = 24;
    if (p.signatureCooldown > 0 || p.spirit < cost) return;
    p.spirit -= cost;
    p.signatureCooldown = 3.2;

    const pw = this.profile.pathwayId;
    sound.spiritCast();

    if (pw === 'darkness') {
      // Shadow Stealth Cloak! Resets enemy aggro for ambush backstabs!
      p.stealthTimer = 3.5;
      for (const e of this.enemies) {
        if (!e.isBoss && dist(p.x, p.y, e.x, e.y) < 340) {
          e.alertState = 'patrol';
          e.slowTimer = 2.5;
        }
      }
      this.spawnRingParticles(p.x, p.y, '#d95b66', 22, 180);
      this.addFloatingText(p.x, p.y - 36, '黑夜隐匿 · 抹除仇恨！', '#d95b66', 16);
    } else if (pw === 'visionary') {
      // Mind Placate: cleanses madness & calms nearby alert patrols!
      p.madness = Math.max(0, p.madness - 22);
      p.hp = Math.min(p.maxHp, p.hp + 16);
      for (const e of this.enemies) {
        if (!e.isBoss && dist(p.x, p.y, e.x, e.y) < 280) {
          e.alertState = 'patrol';
          e.stunTimer = 1.6;
        }
      }
      this.spawnRingParticles(p.x, p.y, '#6ec4a8', 26, 220);
      this.addFloatingText(p.x, p.y - 36, '心灵安抚 · 解除警觉', '#6ec4a8', 16);
    } else if (pw === 'sun') {
      // Solar Purge Wave: reveals invisible wraiths + clears bullets + purifies Madness!
      p.madness = Math.max(0, p.madness - 18);
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      this.spawnRingParticles(p.x, p.y, '#f2b84b', 30, 260);
      for (const e of this.enemies) {
        if (dist(p.x, p.y, e.x, e.y) < 220) {
          e.invisible = false;
          e.burnTimer = 4;
          this.damageEnemy(e, Math.round(62 * this.getDamageMult()), false, 0, 0, 140, false);
        }
      }
      this.addFloatingText(p.x, p.y - 36, '阳炎净域 · 驱散隐匿！', '#f2b84b', 16);
    } else if (pw === 'twilight_giant') {
      p.shieldTimer = 3.0;
      this.spawnRingParticles(p.x, p.y, '#e08a3c', 24, 210);
      this.addFloatingText(p.x, p.y - 36, '黎明圣铠 · 护壁展开', '#e08a3c', 16);
    } else if (pw === 'tyrant') {
      sound.lightning();
      p.speedBoostTimer = 2.4;
      this.spawnRingParticles(p.x, p.y, '#5ea7cf', 24, 240);
      for (const e of this.enemies) {
        if (dist(p.x, p.y, e.x, e.y) < 240) {
          e.stunTimer = e.isBoss ? 0 : 1.1;
          this.damageEnemy(e, Math.round(70 * this.getDamageMult()), true, 0, 0, 120, false);
        }
      }
      this.addFloatingText(p.x, p.y - 36, '风暴雷殛！', '#5ea7cf', 16);
    } else {
      // Fool / Door / Error / Death: Piercing Air Bullet + Homing Spirit Bolts!
      this.projectiles.push({
        id: this.nextId++,
        fromPlayer: true,
        x: p.x + Math.cos(p.aimAngle) * 24,
        y: p.y + Math.sin(p.aimAngle) * 24,
        vx: Math.cos(p.aimAngle) * 640,
        vy: Math.sin(p.aimAngle) * 640,
        r: 15,
        damage: Math.round(62 * this.getDamageMult()),
        color: '#c8d2dc',
        glowColor: getPathwayDef(pw).accentColor,
        life: 0.85,
        maxLife: 0.85,
        pierce: 4,
        hitIds: new Set(),
        kind: 'air_bullet',
      });
      for (let i = 0; i < 2; i++) {
        const a = p.aimAngle + (i === 0 ? -0.35 : 0.35);
        this.projectiles.push({
          id: this.nextId++,
          fromPlayer: true,
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * 400,
          vy: Math.sin(a) * 400,
          r: 6,
          damage: Math.round(30 * this.getDamageMult()),
          color: '#73b3a5',
          glowColor: '#c8f5eb',
          life: 1.3,
          maxLife: 1.3,
          pierce: 0,
          hitIds: new Set(),
          kind: 'star_bolt',
          homing: true,
        });
      }
    }
    this.emitSnapshot(true);
  }

  private performDash() {
    const p = this.player;
    if (p.dashCharges <= 0 || p.dashTimer > 0) return;

    const mv = this.getMovementVector();
    let dx = mv.x;
    let dy = mv.y;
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
    const isDoor = this.hasPathwayInLineage('door', 9);
    p.dashTimer = isDoor ? 0.2 : 0.15;
    p.invulnTimer = Math.max(p.invulnTimer, p.dashTimer + 0.1);

    const nearBullet = this.projectiles.some((pr) => !pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) < 64);
    if (nearBullet) {
      p.spirit = Math.min(p.maxSpirit, p.spirit + 18);
      this.recordActing('perfect_dash', 22, '完美纸人替身！');
      this.hitstopTimer = 0.032;
    }

    const explodes = this.hasPathwayInLineage('fool', 7);
    this.decoys.push({
      x: p.x,
      y: p.y,
      life: explodes ? 0.45 : 0.85,
      maxLife: explodes ? 0.45 : 0.85,
      explodes,
      dmg: Math.round(54 * this.getDamageMult()),
    });

    sound.dash();
    this.spawnRingParticles(p.x, p.y, '#efe5d2', 10, 140);
  }

  private damageEnemy(
    e: RaidEnemy,
    rawDmg: number,
    isCrit: boolean,
    dx: number,
    dy: number,
    kb: number,
    isAmbush: boolean
  ) {
    if (e.hp <= 0) return;
    let dmg = rawDmg;

    if (isAmbush) {
      const ambushMult =
        this.hasPathwayInLineage('darkness', 9) || this.profile.equippedArtifactId === 'pale_mask'
          ? 2.4
          : 2.0;
      dmg = Math.round(dmg * ambushMult);
      this.recordActing('ambush', 22, '暗影伏击！');
      this.addFloatingText(e.x, e.y - e.r - 24, '暗影伏击!', '#f2c96b', 16);
    }

    if (e.fragileTimer > 0) dmg = Math.round(dmg * 1.25);
    if (e.invisible && !this.spiritVisionOn) {
      dmg = Math.round(dmg * 0.45);
      this.addFloatingText(e.x, e.y - 26, '隐身减伤(开灵视!)', '#9fb3c4', 12);
    }

    e.hp -= dmg;
    e.hitFlash = 0.12;
    e.alertState = 'alert';
    const resist = e.isBoss ? 0.1 : e.isElite ? 0.35 : 1;
    e.vx += dx * kb * resist;
    e.vy += dy * kb * resist;

    if (this.hasPathwayInLineage('sun', 7)) e.burnTimer = 3.2;
    if (this.hasPathwayInLineage('visionary', 8) || this.hasPathwayInLineage('error', 7)) e.fragileTimer = 4.0;

    sound.hit(isCrit || isAmbush);
    this.addFloatingText(
      e.x + (Math.random() - 0.5) * 18,
      e.y - e.r - 6,
      isCrit || isAmbush ? `${dmg}!` : `${dmg}`,
      isCrit || isAmbush ? '#f2c96b' : '#efe5d2',
      isCrit || isAmbush ? 18 : 14
    );
    this.spawnRingParticles(e.x, e.y, isCrit ? '#f2c96b' : '#e0535f', 6, 150);

    if (e.hp <= 0) {
      this.onEnemyKilled(e);
    }
  }

  private onEnemyKilled(e: RaidEnemy) {
    this.kills += 1;
    this.spawnRingParticles(e.x, e.y, e.isBoss ? '#f2c96b' : '#b82936', e.isBoss ? 50 : 18, e.isBoss ? 300 : 180);
    this.shakeAmp = Math.max(this.shakeAmp, e.isBoss ? 14 : 4);

    // Creeping Hunger reset & lifesteal!
    if (this.profile.equippedArtifactId === 'creeping_hunger') {
      this.artifactTimer = 18;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 10);
      this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + 15);
    }

    // Gold & Material Drops
    const goldMult = this.hasPathwayInLineage('error', 9) ? 1.4 : 1;
    const goldGain = Math.round((e.isBoss ? 65 : e.isElite ? 22 : 8) * goldMult);
    this.goldFound += goldGain;
    this.addFloatingText(e.x, e.y - 24, `+£${goldGain}`, '#f2c96b', 14);

    if (e.carryItemId) {
      this.addItemToRaidLoot(e.carryItemId, 1);
    } else if (e.isElite && Math.random() < 0.5) {
      this.addItemToRaidLoot('relic_chalice', 1);
    }

    if (this.spiritVisionOn) {
      this.recordActing('spirit_vision_kill', 16, '灵视猎杀');
    } else {
      this.digestion = Math.min(100, Math.round(this.digestion + (e.isBoss ? 45 : 6)));
    }

    if (e.isBoss) {
      this.bossDefeatedId = e.kind;
      this.recordActing('boss_kill', 50, '斩杀区域首领！');
      this.showBanner(`已斩杀 · ${e.name}`, '快携带非凡特性前往绿色灵界撤离门！', '#f2c96b');
    }

    this.player.madness = Math.max(0, this.player.madness - (e.isBoss ? 35 : 4));
  }

  private damagePlayer(amount: number, madnessAdd: number) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.finished) return;

    if (p.shieldTimer > 0) {
      amount = Math.round(amount * 0.4);
    }

    const sunBrooch = this.profile.equippedArtifactId === 'sun_brooch' ? 0.6 : 1;
    const finalDmg = Math.max(1, amount);
    p.hp -= finalDmg;
    p.hitFlash = 0.22;
    p.invulnTimer = 0.72;
    p.madness = Math.min(100, p.madness + madnessAdd * sunBrooch);

    sound.playerHurt();
    this.shakeAmp = Math.max(this.shakeAmp, 9);
    this.addFloatingText(p.x, p.y - 26, `-${finalDmg}`, '#e0535f', 18);

    if (p.madness >= 100 && p.hp > 0) {
      p.madness = 48;
      const back = Math.round(p.maxHp * 0.16);
      p.hp -= back;
      this.showBanner('失控反噬！', '立即使用安神药剂或奔向撤离门！', '#e0535f');
    }

    if (p.hp <= 0) {
      if (p.revivesLeft > 0) {
        p.revivesLeft -= 1;
        p.hp = Math.round(p.maxHp * 0.6);
        p.madness = 0;
        p.invulnTimer = 2.0;
        sound.ultimate();
        this.spawnRingParticles(p.x, p.y, '#f2c96b', 36, 280);
        this.showBanner('奇迹复活！', '借灰雾之力重返人间，速去撤离！', '#f2c96b');
      } else {
        p.hp = 0;
        this.finishRaid(false);
      }
    }
    this.emitSnapshot(true);
  }

  private finishRaid(extracted: boolean) {
    if (this.finished) return;
    this.finished = true;

    if (extracted) {
      sound.ultimate();
      this.recordActing('clean_extract', 25);
    }

    const keptItems = extracted ? [...this.secureCase, ...this.bag] : [...this.secureCase];
    const lostItems = extracted ? [] : [...this.bag];

    this.callbacks.onRaidFinished({
      extracted,
      zoneId: this.zone.id,
      zoneName: this.zone.name,
      keptItems,
      lostItems,
      goldEarned: extracted ? this.goldFound : Math.floor(this.goldFound * 0.25),
      kills: this.kills,
      digestionGained: Math.max(0, this.digestion - this.startDigestion),
      newDigestion: this.digestion,
      actingCount: this.actingCount,
      bossDefeatedId: this.bossDefeatedId,
      durationSec: Math.floor(this.erosionSec),
    });
  }

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================

  private getMovementVector() {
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

  private findNearestEnemy(x: number, y: number, maxRange: number): RaidEnemy | null {
    let best: RaidEnemy | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.invisible && !this.spiritVisionOn && e.alertState === 'patrol') continue;
      const d = dist(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private resolveWalls(entity: { x: number; y: number; r: number }, canPhaseThin: boolean) {
    entity.x = clamp(entity.x, BORDER + entity.r, MAP_W - BORDER - entity.r);
    entity.y = clamp(entity.y, BORDER + entity.r, MAP_H - BORDER - entity.r);

    for (const w of this.walls) {
      if (canPhaseThin && w.thin) continue;
      const closestX = clamp(entity.x, w.x, w.x + w.w);
      const closestY = clamp(entity.y, w.y, w.y + w.h);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const d = Math.hypot(dx, dy);
      if (d < entity.r && d > 0.0001) {
        const push = entity.r - d;
        entity.x += (dx / d) * push;
        entity.y += (dy / d) * push;
      } else if (d === 0) {
        entity.y -= entity.r;
      }
    }
  }

  private update(dt: number) {
    this.time += dt;
    if (this.paused || this.finished) return;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.erosionSec += dt;
    const newErosion = Math.min(3, Math.floor(this.erosionSec / 65));
    if (newErosion > this.erosionLevel) {
      this.erosionLevel = newErosion;
      this.showBanner(`绯红之月侵蚀 · 阶段 ${newErosion}`, '空气中的失控低语加剧，请择机撤离！', '#e0535f');
    }

    // Erosion slowly builds madness at level 2+
    if (this.erosionLevel >= 2) {
      this.player.madness = Math.min(99, this.player.madness + this.erosionLevel * 0.55 * dt);
      this.erosionSpawnTimer -= dt;
      if (this.erosionSpawnTimer <= 0 && this.enemies.length < 22) {
        this.erosionSpawnTimer = 26;
        const a = Math.random() * Math.PI * 2;
        this.spawnEnemy('hound', clamp(this.player.x + Math.cos(a) * 520, 120, MAP_W - 120), clamp(this.player.y + Math.sin(a) * 420, 120, MAP_H - 120));
      }
    }

    // Sealed Artifact Drawbacks!
    if (this.profile.equippedArtifactId === 'creeping_hunger') {
      this.artifactTimer -= dt;
      if (this.artifactTimer <= 0) {
        this.artifactTimer = 18;
        this.player.madness = Math.min(100, this.player.madness + 14);
        this.addFloatingText(this.player.x, this.player.y - 42, '蠕动的饥饿反噬 +14 失控！', '#e04652', 15);
      }
    } else if (this.profile.equippedArtifactId === 'quill_008') {
      this.artifactTimer -= dt;
      if (this.artifactTimer <= 0) {
        this.artifactTimer = 24;
        const a = Math.random() * Math.PI * 2;
        this.spawnEnemy('cultist', clamp(this.player.x + Math.cos(a) * 340, 120, MAP_W - 120), clamp(this.player.y + Math.sin(a) * 340, 120, MAP_H - 120));
        this.addFloatingText(this.player.x, this.player.y - 42, '0-08 巧合：追兵现身！', '#e6c882', 15);
      }
    }

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.whisper) {
      this.whisper.timer -= dt;
      if (this.whisper.timer <= 0) this.whisper = null;
    } else if (this.player.madness >= 40) {
      this.whisperCooldown -= dt;
      if (this.whisperCooldown <= 0) {
        this.whisper = { text: MADNESS_WHISPERS[Math.floor(Math.random() * MADNESS_WHISPERS.length)], timer: 3.4 };
        this.whisperCooldown = 7 + Math.random() * 4;
      }
    }

    this.updatePlayer(dt);
    this.updateMarionettes(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateHazardsAndDecoys(dt);
    this.updateContextAndExtraction(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    this.uiEmitTimer -= dt;
    if (this.uiEmitTimer <= 0) {
      this.uiEmitTimer = 0.08;
      this.emitSnapshot(false);
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.specialCooldown = Math.max(0, p.specialCooldown - dt);
    p.signatureCooldown = Math.max(0, p.signatureCooldown - dt);
    p.pendulumCooldown = Math.max(0, p.pendulumCooldown - dt);
    p.pendulumActiveTimer = Math.max(0, p.pendulumActiveTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.stealthTimer = Math.max(0, p.stealthTimer - dt);
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);

    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) p.ammo = p.maxAmmo;
    }

    // Spirit Vision drain
    if (this.spiritVisionOn) {
      const drain = this.hasPathwayInLineage('fool', 9) ? 4.5 : 7.5;
      p.spirit = Math.max(0, p.spirit - drain * dt);
      if (this.profile.equippedArtifactId !== 'sun_brooch') {
        p.madness = Math.min(99, p.madness + 1.1 * dt);
      }
      if (p.spirit <= 1) {
        this.spiritVisionOn = false;
      }
    } else {
      p.spirit = Math.min(p.maxSpirit, p.spirit + 8.5 * dt);
    }

    if (p.dashCharges < p.maxDashCharges) {
      p.dashRechargeTimer += dt;
      if (p.dashRechargeTimer >= p.dashRechargeDur) {
        p.dashRechargeTimer = 0;
        p.dashCharges += 1;
      }
    }

    let moveSpd = 268;
    if (this.profile.equippedArtifactId === 'pale_mask') moveSpd *= 0.92;
    if (p.speedBoostTimer > 0) moveSpd *= 1.38;
    if (this.hasPathwayInLineage('fool', 8) || this.hasPathwayInLineage('darkness', 9)) moveSpd *= 1.1;

    p.attackOrientTimer = Math.max(0, p.attackOrientTimer - dt);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const spd = this.hasPathwayInLineage('door', 9) ? 800 : 680;
      p.x += p.dashDirX * spd * dt;
      p.y += p.dashDirY * spd * dt;
      p.moveFacing = Math.atan2(p.dashDirY, p.dashDirX);
      this.resolveWalls(p, this.hasPathwayInLineage('door', 9));
    } else {
      const mv = this.getMovementVector();
      p.vx += (mv.x * moveSpd - p.vx) * Math.min(1, dt * 15);
      p.vy += (mv.y * moveSpd - p.vy) * Math.min(1, dt * 15);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.resolveWalls(p, false);
      if (Math.hypot(mv.x, mv.y) > 0.1) {
        p.stepPhase += dt * 11;
        p.moveFacing = Math.atan2(mv.y, mv.x);
      }
    }

    const useAutoAim =
      this.autoAttack ||
      this.controlMode === 'touch' ||
      (this.controlMode === 'auto' && !this.mouseActive);

    if (useAutoAim) {
      const near = this.findNearestEnemy(p.x, p.y, 440);
      this.autoTargetId = near ? near.id : null;
      if (near) {
        p.aimAngle = Math.atan2(near.y - p.y, near.x - p.x);
      } else {
        const mv = this.getMovementVector();
        if (Math.hypot(mv.x, mv.y) > 0.15) p.aimAngle = Math.atan2(mv.y, mv.x);
      }
    } else {
      this.autoTargetId = null;
      const wm = this.screenToWorld(this.mouseScreenX, this.mouseScreenY);
      p.aimAngle = Math.atan2(wm.y - p.y, wm.x - p.x);
    }

    // Auto-attack only fires at alerted enemies (so stealth isn't accidentally broken!) or when player holds attack
    const nearestAlert = this.enemies.find(
      (e) => e.hp > 0 && e.alertState === 'alert' && dist(p.x, p.y, e.x, e.y) < (this.weaponDef.id === 'revolver' ? 400 : 145)
    );
    if (this.mouseDownLeft || this.touch.attackHeld || this.keys.has('KeyJ') || (this.autoAttack && nearestAlert)) {
      this.performPrimaryAttack();
    }

    p.scarfTrail.unshift({ x: p.x, y: p.y - 4 });
    if (p.scarfTrail.length > 8) p.scarfTrail.pop();
  }

  private updateMarionettes(dt: number) {
    const p = this.player;
    for (let i = this.marionettes.length - 1; i >= 0; i--) {
      const m = this.marionettes[i];
      if (m.hp <= 0) {
        this.marionettes.splice(i, 1);
        continue;
      }
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      const target = this.findNearestEnemy(m.x, m.y, 380);
      if (target && target.alertState === 'alert') {
        const d = dist(m.x, m.y, target.x, target.y);
        const a = Math.atan2(target.y - m.y, target.x - m.x);
        if (d > 58) {
          m.x += Math.cos(a) * 165 * dt;
          m.y += Math.sin(a) * 165 * dt;
        } else if (m.attackCooldown <= 0) {
          m.attackCooldown = 0.85;
          this.damageEnemy(target, m.damage, false, Math.cos(a), Math.sin(a), 80, false);
          if (target.hp <= 0) {
            this.recordActing('marionette_kill', 26, '秘偶协同击杀！');
          }
        }
      } else {
        // Orbit faithfully behind Klein
        const d = dist(m.x, m.y, p.x, p.y);
        if (d > 82) {
          const a = Math.atan2(p.y - m.y, p.x - m.x);
          m.x += Math.cos(a) * 210 * dt;
          m.y += Math.sin(a) * 210 * dt;
        }
      }
      this.resolveWalls(m, false);
    }
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const sightMod =
      (this.profile.equippedArtifactId === 'sun_brooch' ? 1.22 : 1) *
      (this.hasPathwayInLineage('fool', 6) || this.hasPathwayInLineage('error', 8) ? 0.78 : 1);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.fragileTimer = Math.max(0, e.fragileTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= 16 * dt;
        if (e.hp <= 0) {
          this.onEnemyKilled(e);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      const dPlayer = dist(e.x, e.y, p.x, p.y);
      const angPlayer = Math.atan2(p.y - e.y, p.x - e.x);

      // Vision cone detection!
      if (e.alertState === 'patrol') {
        // Gentle patrol sway
        e.facing += Math.sin(this.time * 0.7 + e.id) * 0.45 * dt;
        const detectDist = e.sightRange * sightMod;
        const inCone = Math.abs(angleDiff(e.facing, angPlayer)) <= e.sightCone;
        const superClose = dPlayer < 95;
        if (p.stealthTimer <= 0 && ((dPlayer < detectDist && inCone) || superClose)) {
          e.alertState = 'alert';
          this.addFloatingText(e.x, e.y - e.r - 12, '!', '#e04652', 18);
        }
        continue;
      }

      // Alerted combat AI!
      if (dPlayer > 680 && !e.isBoss) {
        e.alertState = 'patrol';
        continue;
      }

      // Target nearest decoy or marionette if closer
      let tx = p.x;
      let ty = p.y;
      for (const m of this.marionettes) {
        if (dist(e.x, e.y, m.x, m.y) < dPlayer * 0.85) {
          tx = m.x;
          ty = m.y;
          break;
        }
      }
      for (const dec of this.decoys) {
        if (dist(e.x, e.y, dec.x, dec.y) < 170) {
          tx = dec.x;
          ty = dec.y;
          break;
        }
      }

      const dTarget = dist(e.x, e.y, tx, ty);
      const angTarget = Math.atan2(ty - e.y, tx - e.x);
      e.facing = angTarget;
      const slow = e.slowTimer > 0 ? 0.6 : 1;

      const keepDist = e.kind === 'cultist' || e.kind === 'watcher' ? 240 : 62;
      if (dTarget > keepDist) {
        e.x += Math.cos(angTarget) * e.speed * slow * dt;
        e.y += Math.sin(angTarget) * e.speed * slow * dt;
      }

      e.attackTimer -= dt;
      if (e.attackTimer <= 0 && dTarget < (e.isBoss ? 440 : 340)) {
        if (e.windupTimer <= 0) {
          e.windupTimer = 0.5;
          e.windupPattern = (e.windupPattern + 1) % 3;
        }
      }

      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          this.executeEnemyAttack(e, angTarget);
          e.attackTimer = e.isBoss ? 1.45 : 1.75;
        }
      }

      e.vx *= Math.pow(0.06, dt);
      e.vy *= Math.pow(0.06, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      this.resolveWalls(e, e.kind === 'hidden_wraith');

      if (dist(p.x, p.y, e.x, e.y) < p.r + e.r - 3) {
        this.damagePlayer(e.damage, e.madnessOnHit);
      }
    }
  }

  private executeEnemyAttack(e: RaidEnemy, ang: number) {
    if (e.isBoss) {
      if (e.windupPattern === 0) {
        const cnt = 12;
        for (let k = 0; k < cnt; k++) {
          this.spawnEnemyOrb(e.x, e.y, ang + (k / cnt) * Math.PI * 2, 235, e.damage, e.madnessOnHit, '#e04652', 8);
        }
      } else if (e.windupPattern === 1) {
        for (let k = 0; k < 3; k++) {
          this.hazards.push({
            x: this.player.x + (Math.random() - 0.5) * 180,
            y: this.player.y + (Math.random() - 0.5) * 160,
            r: 86,
            delay: 0.78 + k * 0.18,
            maxDelay: 0.78 + k * 0.18,
            damage: e.damage + 5,
            fromPlayer: false,
            color: e.kind === 'boss_amon' ? '#f2c96b' : '#e04652',
            triggered: false,
            persistTimer: 0.25,
            madnessOnHit: 16,
          });
        }
      } else {
        for (let k = -2; k <= 2; k++) {
          this.spawnEnemyOrb(e.x, e.y, ang + k * 0.2, 310, e.damage, e.madnessOnHit, '#f2c96b', 8);
        }
      }
      return;
    }

    if (e.kind === 'cultist' || e.kind === 'watcher' || e.kind === 'elite_keeper') {
      const spread = e.kind === 'elite_keeper' ? 2 : 1;
      for (let k = -spread; k <= spread; k++) {
        this.spawnEnemyOrb(e.x, e.y, ang + k * 0.22, 255, e.damage, e.madnessOnHit, '#e04652', 7);
      }
    } else if (e.kind === 'hound') {
      e.vx = Math.cos(ang) * 520;
      e.vy = Math.sin(ang) * 520;
    } else {
      this.slashes.push({
        x: e.x,
        y: e.y,
        angle: ang,
        radius: 76,
        arc: Math.PI * 1.2,
        color: '#e04652',
        life: 0.18,
        maxLife: 0.18,
        thickness: 9,
      });
      if (dist(this.player.x, this.player.y, e.x, e.y) < 76 + this.player.r) {
        this.damagePlayer(e.damage, e.madnessOnHit);
      }
    }
  }

  private spawnEnemyOrb(
    x: number,
    y: number,
    ang: number,
    speed: number,
    dmg: number,
    mad: number,
    color: string,
    r: number
  ) {
    this.projectiles.push({
      id: this.nextId++,
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      r,
      damage: dmg,
      color,
      glowColor: color,
      life: 2.8,
      maxLife: 2.8,
      pierce: 0,
      hitIds: new Set(),
      kind: 'orb',
      madnessOnHit: mad,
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
        const t = this.findNearestEnemy(pr.x, pr.y, 400);
        if (t) {
          const des = Math.atan2(t.y - pr.y, t.x - pr.x);
          const cur = Math.atan2(pr.vy, pr.vx);
          const spd = Math.hypot(pr.vx, pr.vy);
          const na = cur + clamp(angleDiff(cur, des), -dt * 7, dt * 7);
          pr.vx = Math.cos(na) * spd;
          pr.vy = Math.sin(na) * spd;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Wall hit
      const hitWall =
        pr.kind !== 'wave' &&
        pr.kind !== 'air_bullet' &&
        this.walls.some(
          (w) => pr.x + pr.r > w.x && pr.x - pr.r < w.x + w.w && pr.y + pr.r > w.y && pr.y - pr.r < w.y + w.h
        );
      if (hitWall || pr.x < BORDER || pr.x > MAP_W - BORDER || pr.y < BORDER || pr.y > MAP_H - BORDER) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        if (pr.destroysEnemyBullets) {
          for (let j = this.projectiles.length - 1; j >= 0; j--) {
            const o = this.projectiles[j];
            if (!o.fromPlayer && dist(pr.x, pr.y, o.x, o.y) < pr.r + o.r + 8) {
              this.projectiles.splice(j, 1);
              if (j < i) i--;
            }
          }
        }
        let gone = false;
        for (const e of this.enemies) {
          if (e.hp <= 0 || pr.hitIds.has(e.id)) continue;
          if (dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
            pr.hitIds.add(e.id);
            const isAmbush = e.alertState === 'patrol';
            const len = Math.max(1, Math.hypot(pr.vx, pr.vy));
            this.damageEnemy(e, pr.damage, Boolean(pr.isCrit), pr.vx / len, pr.vy / len, 100, isAmbush);
            if (pr.pierce > 0) pr.pierce -= 1;
            else {
              this.projectiles.splice(i, 1);
              gone = true;
              break;
            }
          }
        }
        if (gone) continue;
      } else {
        if (dist(pr.x, pr.y, p.x, p.y) < pr.r + p.r - 2) {
          this.damagePlayer(pr.damage, pr.madnessOnHit ?? 8);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateHazardsAndDecoys(dt: number) {
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const dec = this.decoys[i];
      dec.life -= dt;
      if (dec.life <= 0) {
        if (dec.explodes) {
          sound.flameSnap();
          this.spawnRingParticles(dec.x, dec.y, '#e6c882', 18, 200);
          for (const e of this.enemies) {
            if (dist(dec.x, dec.y, e.x, e.y) < 115 + e.r) {
              this.damageEnemy(e, dec.dmg, false, 0, 0, 180, false);
            }
          }
        }
        this.decoys.splice(i, 1);
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.triggered) {
        h.delay -= dt;
        if (h.delay <= 0) {
          h.triggered = true;
          sound.flameSnap();
          this.spawnRingParticles(h.x, h.y, h.color, 20, 210);
          if (!h.fromPlayer && dist(h.x, h.y, this.player.x, this.player.y) <= h.r + this.player.r - 6) {
            this.damagePlayer(h.damage, h.madnessOnHit ?? 14);
          }
        }
      } else {
        h.persistTimer -= dt;
        if (h.persistTimer <= 0) this.hazards.splice(i, 1);
      }
    }
  }

  private updateContextAndExtraction(dt: number) {
    const p = this.player;

    // 1. Check Extraction Gate holdout (4.0s, or 2.8s for Door/Traveler!)
    const gate = this.gates.find((g) => dist(p.x, p.y, g.x, g.y) <= g.r + 12);
    if (gate) {
      this.activeGateId = gate.id;
      const dur = this.hasPathwayInLineage('door', 5) ? 2.8 : 4.0;
      this.extractingProgress = Math.min(1, this.extractingProgress + dt / dur);
      // Extraction light draws nearby patrol attention!
      for (const e of this.enemies) {
        if (e.alertState === 'patrol' && dist(e.x, e.y, gate.x, gate.y) < 340) {
          e.alertState = 'alert';
        }
      }
      this.contextPrompt = {
        kind: 'extract',
        label: `坚守撤离中… ${Math.ceil((1 - this.extractingProgress) * dur)}s`,
        sublabel: gate.name,
        targetId: gate.id,
        progress: this.extractingProgress,
        accentColor: '#6ec4a8',
      };
      if (this.extractingProgress >= 1) {
        this.finishRaid(true);
      }
      return;
    } else {
      this.activeGateId = null;
      this.extractingProgress = 0;
    }

    // 2. Check nearby unlooted Container
    const nearChest = this.containers.find(
      (c) => !c.opened && (!c.hidden || this.spiritVisionOn) && dist(p.x, p.y, c.x, c.y) < 76
    );
    if (nearChest) {
      const fastLoot = this.hasPathwayInLineage('error', 7) ? 1.55 : 1.0;
      const autoLooting = this.lootTargetId === nearChest.id || this.keys.has('KeyE') || this.keys.has('KeyF');
      if (autoLooting) {
        this.lootTargetId = nearChest.id;
        this.lootProgress += dt * 1.25 * fastLoot;
        if (this.lootProgress >= 1) {
          nearChest.opened = true;
          this.lootProgress = 0;
          this.lootTargetId = null;
          this.goldFound += nearChest.gold;
          sound.boonChime();
          this.spawnRingParticles(nearChest.x, nearChest.y, '#f2c96b', 16, 150);
          for (const it of nearChest.items) {
            this.addItemToRaidLoot(it.itemId, it.qty);
          }
          this.recordActing('loot_container', 20, '搜刮秘宝！');
          this.emitSnapshot(true);
        }
      } else {
        this.lootProgress = 0;
      }
      this.contextPrompt = {
        kind: 'loot',
        label: this.lootProgress > 0 ? '正在搜刮…' : `搜刮 · ${nearChest.label}`,
        sublabel: '按 E / 点击搜刮',
        targetId: nearChest.id,
        progress: this.lootProgress,
        accentColor: '#f2c96b',
      };
      return;
    } else {
      this.lootTargetId = null;
      this.lootProgress = 0;
    }

    // 3. Check Marionette Conversion (low HP non-boss enemy!)
    const marionetteRatio = this.hasPathwayInLineage('fool', 5) || this.hasPathwayInLineage('death', 7) ? 0.65 : 0.45;
    const convertible = this.enemies.find(
      (e) => !e.isBoss && e.hp > 0 && e.hp / e.maxHp <= marionetteRatio && dist(p.x, p.y, e.x, e.y) < 120
    );
    if (convertible) {
      this.contextPrompt = {
        kind: 'marionette',
        label: `灵体之线 · 收服「${convertible.name}」`,
        sublabel: '按 E / 点击收为随行秘偶',
        targetId: convertible.id,
        progress: 0,
        accentColor: '#c8a258',
      };
      return;
    }

    // 4. Check Steal (Error pathway or behind unalerted enemy!)
    const canStealAny = this.hasPathwayInLineage('error', 9);
    const stealable = this.enemies.find(
      (e) =>
        !e.stolen &&
        !e.isBoss &&
        dist(p.x, p.y, e.x, e.y) < 92 &&
        (canStealAny || e.alertState === 'patrol')
    );
    if (stealable) {
      this.contextPrompt = {
        kind: 'steal',
        label: `妙手窃取 · ${stealable.name}`,
        sublabel: stealable.carryItemId ? '发现稀有非凡材料！按 E 窃取' : '按 E / 点击顺手牵羊',
        targetId: stealable.id,
        progress: 0,
        accentColor: '#e6b85c',
      };
      return;
    }

    this.contextPrompt = null;
  }

  private updateParticles(dt: number) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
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

  private updateCamera(dt: number) {
    const viewW = this.canvas.clientWidth || window.innerWidth;
    const viewH = this.canvas.clientHeight || window.innerHeight;
    const isNarrowPhone = viewW < 520;
    const isShortLandscape = viewH < 480;
    if (isNarrowPhone) {
      this.camZoom = clamp(viewW / 540, 0.64, 0.86);
    } else if (isShortLandscape) {
      this.camZoom = clamp(viewH / 500, 0.66, 0.96);
    } else {
      this.camZoom = clamp(Math.min(viewW / 1040, viewH / 680), 0.78, 1.22);
    }
    const tx = this.player.x + Math.cos(this.player.aimAngle) * (isNarrowPhone ? 24 : 42);
    const ty = this.player.y + Math.sin(this.player.aimAngle) * (isNarrowPhone ? 18 : 32);
    this.camX += (tx - this.camX) * Math.min(1, dt * 7);
    this.camY += (ty - this.camY) * Math.min(1, dt * 7);
  }

  private screenToWorld(sx: number, sy: number) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: this.camX + (sx - rect.width / 2) / this.camZoom,
      y: this.camY + (sy - rect.height / 2) / this.camZoom,
    };
  }

  private spawnRingParticles(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 4,
        color,
        alpha: 0.95,
        life: 0.25 + Math.random() * 0.3,
        maxLife: 0.55,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, size: number) {
    this.texts.push({ x, y, vy: -44, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  private showBanner(title: string, subtitle: string, color: string) {
    this.banner = { title, subtitle, color, timer: 3.3 };
  }

  // =========================================================================
  // RENDERING (2.5D Victorian Cobblestone Map + Hand-Painted Sprites + Minimap)
  // =========================================================================

  private getFloorArtKey(): ArtKey {
    switch (this.zone.theme) {
      case 'tingen':
        return 'floor_tingen';
      case 'backlund':
        return 'floor_backlund';
      case 'spirit':
        return 'floor_spirit';
      case 'astral':
      default:
        return 'floor_cathedral';
    }
  }

  private getEnemyArtKey(e: RaidEnemy): ArtKey {
    if (e.isBoss) return 'enemy_boss_amon';
    if (e.kind === 'hound') return 'enemy_hound';
    if (e.kind === 'knight' || e.kind === 'elite_keeper') return 'enemy_knight';
    if (e.invisible || e.kind === 'hidden_wraith') return 'enemy_wraith';
    return 'enemy_cultist';
  }

  private drawGroundedSprite(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    footY: number,
    targetHeight: number,
    flipX = false,
    tiltRad = 0
  ) {
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const drawH = targetHeight;
    const drawW = drawH * aspect;
    ctx.save();
    ctx.translate(x, footY);
    if (tiltRad !== 0) ctx.rotate(tiltRad);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  private render() {
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const fallbackW = Math.round(vv?.width || window.innerWidth || 390);
    const fallbackH = Math.round(vv?.height || window.innerHeight || 720);
    const cssW = Math.max(1, canvas.clientWidth || fallbackW);
    const cssH = Math.max(1, canvas.clientHeight || fallbackH);
    const targetW = Math.max(1, Math.floor(cssW * dpr));
    const targetH = Math.max(1, Math.floor(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Base outer void backdrop
    ctx.fillStyle = this.spiritVisionOn ? '#0a181e' : '#111218';
    ctx.fillRect(0, 0, cssW, cssH);

    const sx = (Math.random() - 0.5) * this.shakeAmp * 2;
    const sy = (Math.random() - 0.5) * this.shakeAmp * 2;
    ctx.save();
    ctx.translate(cssW / 2 + sx, cssH / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Ground Terrain, Architectural Courtyards & Gaslight Pools
    this.drawMapTerrain(ctx);
    this.drawExtractionGates(ctx);
    this.drawGroundIndicators(ctx);
    this.drawHazardsAndDecoys(ctx);

    // 2. 2.5D Y-Sorted World Layer (Walls, Fountain, Gaslamps, Chests/Altars, Marionettes, Enemies, Gentleman)
    this.drawYSortedWorld(ctx);

    // 3. Foreground FX (Gaslight atmospheric flares, Pendulum, Slashes, Bullets, Particles, Floating Text)
    this.drawGaslampFlares(ctx);
    this.drawPendulumGuides(ctx);
    this.drawSlashes(ctx);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Softened Atmospheric Vignette + Subtle London Night Drizzle & Drifting Mist
    this.drawLondonWeatherOverlay(ctx, cssW, cssH);

    const vGrad = ctx.createRadialGradient(
      cssW / 2,
      cssH / 2,
      Math.min(cssW, cssH) * (this.spiritVisionOn ? 0.44 : 0.36),
      cssW / 2,
      cssH / 2,
      Math.max(cssW, cssH) * 0.8
    );
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    if (this.spiritVisionOn) {
      vGrad.addColorStop(1, 'rgba(14, 58, 66, 0.38)');
    } else if (this.player.madness > 45 || this.erosionLevel >= 2) {
      vGrad.addColorStop(1, 'rgba(128, 18, 30, 0.44)');
    } else {
      vGrad.addColorStop(1, 'rgba(6, 7, 11, 0.38)');
    }
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Corner Tactical Minimap
    this.drawMinimap(ctx, cssW, cssH);

    ctx.restore();
  }

  private drawLondonWeatherOverlay(ctx: CanvasRenderingContext2D, cssW: number, cssH: number) {
    ctx.save();
    // Subtle drifting London silver-blue fog bands
    for (let i = 0; i < 3; i++) {
      const fx = ((this.time * (18 + i * 9) + i * 270) % (cssW + 320)) - 160;
      const fy = cssH * (0.2 + i * 0.28);
      const fg = ctx.createRadialGradient(fx, fy, 12, fx, fy, 190);
      fg.addColorStop(0, this.spiritVisionOn ? 'rgba(115, 200, 190, 0.08)' : 'rgba(175, 190, 210, 0.065)');
      fg.addColorStop(1, 'rgba(175, 190, 210, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 190, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine diagonal 19th-century London drizzle streaks (super lightweight)
    ctx.strokeStyle = this.spiritVisionOn ? 'rgba(140, 224, 214, 0.14)' : 'rgba(205, 218, 234, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const rx = ((i * 97 + this.time * 95) % (cssW + 60)) - 30;
      const ry = ((i * 139 + this.time * 430) % (cssH + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 16);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawMapTerrain(ctx: CanvasRenderingContext2D) {
    const floorPattern = gameAssets.getPattern(ctx, this.getFloorArtKey());
    if (floorPattern) {
      ctx.fillStyle = floorPattern;
      ctx.fillRect(BORDER, BORDER, MAP_W - BORDER * 2, MAP_H - BORDER * 2);
      if (this.spiritVisionOn) {
        ctx.fillStyle = 'rgba(16, 64, 72, 0.36)';
        ctx.fillRect(BORDER, BORDER, MAP_W - BORDER * 2, MAP_H - BORDER * 2);
      }
    } else {
      const theme = this.zone.theme;
      const base =
        this.spiritVisionOn
          ? '#14262d'
          : theme === 'tingen'
            ? '#1e212a'
            : theme === 'backlund'
              ? '#24181e'
              : theme === 'spirit'
                ? '#1a252e'
                : '#26181c';
      ctx.fillStyle = base;
      ctx.fillRect(BORDER, BORDER, MAP_W - BORDER * 2, MAP_H - BORDER * 2);
    }

    // 19th-Century Victorian London Granite Carriage Roads, Raised Sidewalk Curbs & Wet Puddles!
    ctx.save();
    const drawLondonRoad = (rx: number, ry: number, rw: number, rh: number, horizontal: boolean) => {
      // Darker wet granite carriage road surface
      ctx.fillStyle = this.spiritVisionOn ? 'rgba(10, 32, 40, 0.42)' : 'rgba(14, 16, 22, 0.44)';
      ctx.fillRect(rx, ry, rw, rh);
      // Raised Victorian limestone curbstones lining both sides
      ctx.strokeStyle = this.spiritVisionOn ? 'rgba(115, 195, 185, 0.34)' : 'rgba(182, 164, 132, 0.36)';
      ctx.lineWidth = 4;
      if (horizontal) {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + rw, ry);
        ctx.moveTo(rx, ry + rh);
        ctx.lineTo(rx + rw, ry + rh);
        ctx.stroke();
        // Subtle twin iron tram/carriage wheel tracks
        ctx.strokeStyle = 'rgba(215, 198, 162, 0.14)';
        ctx.lineWidth = 2;
        ctx.setLineDash([28, 18]);
        ctx.beginPath();
        ctx.moveTo(rx + 24, ry + rh * 0.35);
        ctx.lineTo(rx + rw - 24, ry + rh * 0.35);
        ctx.moveTo(rx + 24, ry + rh * 0.65);
        ctx.lineTo(rx + rw - 24, ry + rh * 0.65);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx, ry + rh);
        ctx.moveTo(rx + rw, ry);
        ctx.lineTo(rx + rw, ry + rh);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(215, 198, 162, 0.14)';
        ctx.lineWidth = 2;
        ctx.setLineDash([28, 18]);
        ctx.beginPath();
        ctx.moveTo(rx + rw * 0.35, ry + 24);
        ctx.lineTo(rx + rw * 0.35, ry + rh - 24);
        ctx.moveTo(rx + rw * 0.65, ry + 24);
        ctx.lineTo(rx + rw * 0.65, ry + rh - 24);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };

    // Main East-West Backlund/Whitechapel Carriage Avenue
    drawLondonRoad(BORDER + 16, 955, MAP_W - BORDER * 2 - 32, 138, true);
    // Spawn High Street running North-South from Blackthorn Security
    drawLondonRoad(255, 955, 200, MAP_H - BORDER - 975, false);
    // Central Westminster Boulevard leading North to the Clocktower Plaza
    drawLondonRoad(1045, BORDER + 16, 175, MAP_H - BORDER * 2 - 32, false);
    // Eastern Dockside Carriage Lane
    drawLondonRoad(1910, 815, 165, MAP_H - BORDER - 835, false);

    // Shimmering London rain puddles reflecting warm amber gaslight on the granite avenues
    const puddles = [
      { x: 350, y: 1365, rx: 38, ry: 18 },
      { x: 430, y: 1520, rx: 32, ry: 14 },
      { x: 760, y: 1020, rx: 46, ry: 18 },
      { x: 1130, y: 1140, rx: 42, ry: 18 },
      { x: 1560, y: 1015, rx: 48, ry: 20 },
      { x: 1980, y: 1050, rx: 40, ry: 16 },
    ];
    for (const pd of puddles) {
      const pg = ctx.createRadialGradient(pd.x, pd.y, 4, pd.x, pd.y, pd.rx);
      pg.addColorStop(0, this.spiritVisionOn ? 'rgba(110, 198, 190, 0.22)' : 'rgba(240, 182, 92, 0.18)');
      pg.addColorStop(0.65, 'rgba(30, 44, 62, 0.28)');
      pg.addColorStop(1, 'rgba(16, 20, 30, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central Plaza octagonal gothic paving ring around the fountain & clocktower
    ctx.strokeStyle = this.spiritVisionOn ? 'rgba(115, 179, 165, 0.26)' : 'rgba(200, 162, 88, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1140, 860, 162, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = this.spiritVisionOn ? 'rgba(28, 72, 80, 0.20)' : 'rgba(38, 32, 26, 0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1140, 860, 118, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Spawn courtyard antique stone emblem ring around Blackthorn Security (340, 1460)
    ctx.beginPath();
    ctx.arc(340, 1460, 92, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(200, 162, 88, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Boss Sanctum crimson-gold ritual circle (2120, 470)
    ctx.beginPath();
    ctx.arc(2120, 470, 175, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(92, 16, 26, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 70, 82, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // Warm Victorian gaslamp light pools cast across wet cobblestones
    for (const lp of this.lamps) {
      const fl = 0.92 + Math.sin(this.time * 5.5 + lp.x) * 0.08;
      const g = ctx.createRadialGradient(lp.x, lp.y, 14, lp.x, lp.y, 265 * fl);
      g.addColorStop(
        0,
        this.spiritVisionOn ? 'rgba(115, 205, 195, 0.28)' : 'rgba(244, 176, 86, 0.30)'
      );
      g.addColorStop(
        0.55,
        this.spiritVisionOn ? 'rgba(58, 128, 126, 0.12)' : 'rgba(212, 124, 48, 0.11)'
      );
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, 265 * fl, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landmark brass-etched street plaques
    ctx.save();
    ctx.font = 'bold 15px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'center';
    for (const lm of this.zone.landmarks) {
      ctx.fillStyle = 'rgba(8, 9, 14, 0.55)';
      ctx.fillText(lm.name, lm.x + 1, lm.y + 1);
      ctx.fillStyle = 'rgba(236, 212, 152, 0.58)';
      ctx.fillText(lm.name, lm.x, lm.y);
    }
    ctx.restore();

    // Outer Medieval Stone Fortress Perimeter Frame
    const wallPat = gameAssets.getPattern(ctx, 'wall_gothic');
    ctx.save();
    ctx.fillStyle = wallPat || '#201e24';
    ctx.fillRect(0, 0, MAP_W, BORDER);
    ctx.fillRect(0, MAP_H - BORDER, MAP_W, BORDER);
    ctx.fillRect(0, BORDER, BORDER, MAP_H - BORDER * 2);
    ctx.fillRect(MAP_W - BORDER, BORDER, BORDER, MAP_H - BORDER * 2);

    ctx.strokeStyle = '#c8a258';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(BORDER, BORDER, MAP_W - BORDER * 2, MAP_H - BORDER * 2);
    ctx.strokeStyle = 'rgba(230, 200, 130, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(BORDER + 6, BORDER + 6, MAP_W - (BORDER + 6) * 2, MAP_H - (BORDER + 6) * 2);
    ctx.restore();
  }

  private drawSingleWall(ctx: CanvasRenderingContext2D, w: WallRect) {
    const canPhase = this.hasPathwayInLineage('door', 9);
    const roofLift = w.thin ? 10 : 16;
    const isThinSpecial = Boolean(w.thin);

    // 1. Deep architectural cast shadow onto cobblestones
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(w.x + 8, w.y + 10, w.w + 4, w.h + 6);

    // 2. Front vertical gothic masonry facade (visible lower elevation)
    const wallPat = gameAssets.getPattern(ctx, isThinSpecial ? 'wall_thin' : 'wall_gothic');
    ctx.save();
    ctx.fillStyle = wallPat || (isThinSpecial && canPhase ? '#23363b' : '#2a282e');
    ctx.fillRect(w.x, w.y, w.w, w.h);
    // Darken lower masonry face slightly to separate it from the raised roof cap
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(w.x, w.y, w.w, w.h);

    // 3. Elevated 2.5D roof parapet / stone cornice cap
    ctx.fillStyle = wallPat || (isThinSpecial && canPhase ? '#2d4950' : '#35323a');
    ctx.fillRect(w.x, w.y - roofLift, w.w, w.h);
    // Subtle top cornice sheen
    ctx.fillStyle = isThinSpecial && canPhase ? 'rgba(115, 179, 165, 0.22)' : 'rgba(230, 204, 154, 0.10)';
    ctx.fillRect(w.x + 2, w.y - roofLift + 2, Math.max(0, w.w - 4), 4);

    // 4. Carved stone border & tarnished brass/teal trim
    ctx.strokeStyle = isThinSpecial && canPhase ? '#73b3a5' : isThinSpecial ? '#8b7a58' : '#7b6849';
    ctx.lineWidth = isThinSpecial && canPhase ? 2.2 : 1.8;
    ctx.strokeRect(w.x, w.y - roofLift, w.w, w.h);

    // Base plinth line separating facade from street
    ctx.strokeStyle = 'rgba(10, 10, 14, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y + w.h);
    ctx.lineTo(w.x + w.w, w.y + w.h);
    ctx.stroke();
    ctx.restore();
  }

  private drawExtractionGates(ctx: CanvasRenderingContext2D) {
    for (const g of this.gates) {
      const isExtracting = this.activeGateId === g.id;
      // Ethereal ground glow
      const grad = ctx.createRadialGradient(g.x, g.y, 8, g.x, g.y, g.r * 1.55);
      grad.addColorStop(0, 'rgba(110, 212, 184, 0.42)');
      grad.addColorStop(0.55, 'rgba(64, 154, 140, 0.18)');
      grad.addColorStop(1, 'rgba(110, 196, 168, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Rotating antique-gold & emerald Hermetic ritual circle
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(this.time * 0.55);
      ctx.strokeStyle = '#6ec4a8';
      ctx.lineWidth = isExtracting ? 3.5 : 2.2;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, g.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(230, 200, 130, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Gothic carved stone archway pillars flanking the rift
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.fillStyle = '#25232b';
      ctx.strokeStyle = '#c8a258';
      ctx.lineWidth = 2;
      // Left & right carved stone columns
      ctx.fillRect(-44, -64, 14, 62);
      ctx.strokeRect(-44, -64, 14, 62);
      ctx.fillRect(30, -64, 14, 62);
      ctx.strokeRect(30, -64, 14, 62);
      // Pointed gothic iron arch header
      ctx.beginPath();
      ctx.moveTo(-46, -62);
      ctx.quadraticCurveTo(-22, -96, 0, -104);
      ctx.quadraticCurveTo(22, -96, 46, -62);
      ctx.strokeStyle = '#e6c882';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      if (isExtracting && this.extractingProgress > 0) {
        ctx.strokeStyle = '#f2c96b';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r - 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.extractingProgress);
        ctx.stroke();
      }

      ctx.save();
      ctx.font = 'bold 13px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillText(g.name, g.x + 1, g.y - g.r - 45);
      ctx.fillStyle = '#9be0d0';
      ctx.fillText(g.name, g.x, g.y - g.r - 46);
      ctx.restore();
    }
  }

  private drawGroundIndicators(ctx: CanvasRenderingContext2D) {
    // Draw patrolling enemy vision cones flat on the cobblestone floor underneath entities
    for (const e of this.enemies) {
      if (e.alertState === 'patrol' && !e.isBoss) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.facing);
        ctx.fillStyle = this.spiritVisionOn
          ? 'rgba(230, 152, 68, 0.22)'
          : 'rgba(230, 146, 64, 0.11)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, e.sightRange * 0.72, -e.sightCone, e.sightCone);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Golden Spirit Body Threads linking gentleman to marionettes
    const p = this.player;
    for (const m of this.marionettes) {
      ctx.save();
      ctx.strokeStyle = 'rgba(242, 201, 107, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26);
      ctx.lineTo(m.x, m.y - 24);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawYSortedWorld(ctx: CanvasRenderingContext2D) {
    type DrawItem = { sortY: number; draw: () => void };
    const queue: DrawItem[] = [];

    // Walls (sorted by bottom edge y + h)
    for (const w of this.walls) {
      queue.push({ sortY: w.y + w.h, draw: () => this.drawSingleWall(ctx, w) });
    }

    // 19th-Century Victorian London Brick Townhouses flanking alleys & squares
    const townhouses = [
      { x: 170, y: 1270, h: 215, flip: false },
      { x: 730, y: 1295, h: 215, flip: true },
      { x: 640, y: 530, h: 220, flip: false },
      { x: 920, y: 530, h: 220, flip: true },
      { x: 1550, y: 440, h: 225, flip: false },
      { x: 1680, y: 1130, h: 220, flip: true },
      { x: 2010, y: 785, h: 220, flip: false },
      { x: 165, y: 690, h: 215, flip: false },
    ];
    for (const th of townhouses) {
      queue.push({
        sortY: th.y + 18,
        draw: () => this.drawLondonProp(ctx, 'london_townhouse', th.x, th.y + 24, th.h, th.flip, 88),
      });
    }

    // Parked 19th-Century Victorian Black-Lacquer London Carriages along the granite avenues
    const carriages = [
      { x: 475, y: 1565, flip: false },
      { x: 790, y: 1020, flip: true },
      { x: 1410, y: 1030, flip: false },
      { x: 1995, y: 1220, flip: true },
    ];
    for (const car of carriages) {
      queue.push({
        sortY: car.y + 14,
        draw: () => this.drawLondonProp(ctx, 'london_carriage', car.x, car.y + 24, 108, car.flip, 52),
      });
    }

    // Iconic London Victorian Gothic Clocktower Landmark overlooking Central Plaza
    queue.push({
      sortY: 750 + 30,
      draw: () => this.drawLondonProp(ctx, 'london_clocktower', 1245, 785, 255, false, 64),
    });

    // Central Gothic Plaza Fountain Landmark
    queue.push({
      sortY: 860 + 26,
      draw: () => this.drawPlazaFountain(ctx, 1110, 865),
    });

    // Victorian Cast-Iron Gaslamps
    for (const lp of this.lamps) {
      queue.push({
        sortY: lp.y + 4,
        draw: () => this.drawSingleGaslamp(ctx, lp.x, lp.y),
      });
    }

    // Loot Containers (Mahogany Alchemy Chests & Carved Stone Altars)
    for (const c of this.containers) {
      if (c.hidden && !this.spiritVisionOn) continue;
      queue.push({
        sortY: c.y + 8,
        draw: () => this.drawSingleContainer(ctx, c),
      });
    }

    // Marionettes
    for (const m of this.marionettes) {
      queue.push({
        sortY: m.y + 12,
        draw: () => this.drawSingleMarionette(ctx, m),
      });
    }

    // Enemies & Bosses
    for (const e of this.enemies) {
      queue.push({
        sortY: e.y + e.r * 0.7,
        draw: () => this.drawSingleEnemy(ctx, e),
      });
    }

    // Protagonist: European Victorian Gentleman
    queue.push({
      sortY: this.player.y + 14,
      draw: () => this.drawPlayer(ctx),
    });

    queue.sort((a, b) => a.sortY - b.sortY);
    for (const item of queue) {
      item.draw();
    }
  }

  private drawLondonProp(
    ctx: CanvasRenderingContext2D,
    key: ArtKey,
    x: number,
    footY: number,
    height: number,
    flipX: boolean,
    shadowRx: number
  ) {
    const img = gameAssets.getImage(key);
    if (!img) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(x, footY - 12, shadowRx, shadowRx * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    this.drawGroundedSprite(ctx, img, x, footY, height, flipX, 0);
    ctx.restore();
  }

  private drawPlazaFountain(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const img = gameAssets.getImage('prop_fountain');
    // Ground shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 72, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      this.drawGroundedSprite(ctx, img, x, y + 44, 152, false, 0);
    }
    ctx.restore();
  }

  private drawSingleGaslamp(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const img = gameAssets.getImage('prop_gaslamp');
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (img) {
      this.drawGroundedSprite(ctx, img, x, y + 6, 114, false, 0);
    } else {
      ctx.fillStyle = '#2d2b30';
      ctx.fillRect(x - 3, y - 54, 6, 56);
      ctx.fillStyle = '#f2c96b';
      ctx.beginPath();
      ctx.arc(x, y - 58, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGaslampFlares(ctx: CanvasRenderingContext2D) {
    for (const lp of this.lamps) {
      const fl = 0.88 + Math.sin(this.time * 7 + lp.y) * 0.12;
      const ly = lp.y - 84;
      const g = ctx.createRadialGradient(lp.x, ly, 2, lp.x, ly, 36 * fl);
      g.addColorStop(0, 'rgba(255, 232, 168, 0.65)');
      g.addColorStop(0.45, 'rgba(242, 168, 68, 0.24)');
      g.addColorStop(1, 'rgba(242, 168, 68, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lp.x, ly, 36 * fl, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSingleContainer(ctx: CanvasRenderingContext2D, c: LootContainer) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Elliptical ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!c.opened) {
      const pulse = 0.65 + Math.sin(this.time * 4 + c.id) * 0.35;
      ctx.strokeStyle = c.hidden ? `rgba(115, 210, 196, ${pulse})` : `rgba(242, 201, 107, ${pulse * 0.8})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 8, 30, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const key: ArtKey =
      c.kind === 'altar' ? 'prop_altar' : c.opened ? 'prop_chest_open' : 'prop_chest';
    const img = gameAssets.getImage(key);
    if (img) {
      if (c.opened && c.kind === 'altar') ctx.globalAlpha = 0.58;
      const h = c.kind === 'altar' ? 68 : 54;
      this.drawGroundedSprite(ctx, img, 0, 18, h, false, 0);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = c.opened ? '#1c1d22' : c.hidden ? '#1c3b3d' : '#3a2c1c';
      ctx.strokeStyle = c.opened ? '#4a4a52' : c.hidden ? '#73b3a5' : '#e6c882';
      ctx.lineWidth = 2;
      ctx.fillRect(-15, -12, 30, 24);
      ctx.strokeRect(-15, -12, 30, 24);
    }

    if (this.lootTargetId === c.id && this.lootProgress > 0) {
      ctx.strokeStyle = '#f2c96b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -10, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.lootProgress);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHazardsAndDecoys(ctx: CanvasRenderingContext2D) {
    for (const dec of this.decoys) {
      ctx.save();
      ctx.translate(dec.x, dec.y);
      ctx.fillStyle = '#efe5d2';
      ctx.beginPath();
      ctx.arc(0, -10, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5, -4, 10, 14);
      ctx.restore();
    }

    for (const h of this.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (!h.triggered) {
        const ratio = 1 - Math.max(0, h.delay / h.maxDelay);
        ctx.fillStyle = `${h.color}26`;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = `${h.color}44`;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * ratio, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = h.color;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSingleMarionette(ctx: CanvasRenderingContext2D, m: MarionetteAlly) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden marionette ring
    ctx.strokeStyle = '#f2c96b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 10, 22, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    const img = gameAssets.getImage('enemy_cultist');
    if (img) {
      ctx.globalAlpha = 0.88;
      this.drawGroundedSprite(ctx, img, 0, 14, 62, m.vx < -5, 0);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = '#252936';
      ctx.beginPath();
      ctx.arc(0, 0, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#f2c96b';
    ctx.font = 'bold 11px "Noto Serif SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('秘偶', 0, -52);
    ctx.restore();
  }

  private drawSingleEnemy(ctx: CanvasRenderingContext2D, e: RaidEnemy) {
    const hiddenAlpha = e.invisible && !this.spiritVisionOn ? 0.16 : 1;
    ctx.save();
    ctx.translate(e.x, e.y);

    // Elliptical ground shadow
    const shadowR = e.isBoss ? 36 : e.isElite ? 24 : 18;
    ctx.fillStyle = `rgba(0, 0, 0, ${0.46 * hiddenAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 12, shadowR, shadowR * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Spirit Vision Aura: Golden halo indicates enemy carries a Rare Main Material!
    if (this.spiritVisionOn && e.carryItemId) {
      ctx.strokeStyle = '#f2c96b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 11, shadowR + 9 + Math.sin(this.time * 6) * 2, (shadowR + 9) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Auto-aim target reticle ring
    if (this.autoTargetId === e.id) {
      ctx.strokeStyle = '#f2c96b';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 11, shadowR + 6, (shadowR + 6) * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.globalAlpha = hiddenAlpha;

    const artKey = this.getEnemyArtKey(e);
    const img = gameAssets.getImage(artKey);
    const speed = Math.hypot(e.vx, e.vy);
    const bob = speed > 10 ? Math.abs(Math.sin(this.time * 10 + e.id)) * 4.5 : Math.sin(this.time * 3 + e.id) * 1.6;
    const tilt = speed > 10 ? Math.sin(this.time * 10 + e.id) * 0.04 : 0;
    const facingLeft = Math.cos(e.facing) < 0;
    // Note: enemy_hound faces left by default; other sprites face slightly right/front
    const flipX = e.kind === 'hound' ? !facingLeft : facingLeft;
    const targetH = e.isBoss ? 124 : e.isElite ? 84 : e.kind === 'hound' ? 62 : e.kind === 'knight' ? 82 : 70;

    if (img) {
      this.drawGroundedSprite(ctx, img, 0, 16 - bob, targetH, flipX, tilt);
      if (e.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, -targetH * 0.4, shadowR * 0.9, targetH * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.isBoss ? '#3b1018' : '#4d1a22';
      ctx.strokeStyle = e.isBoss ? '#f2c96b' : '#e04652';
      ctx.lineWidth = e.isBoss ? 3 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Alert exclamation mark above alerted enemy
    if (e.alertState === 'alert' && !e.isBoss && e.hp === e.maxHp) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ff6b78';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -targetH + 6);
    }

    // HP bar above sprite
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = Math.max(42, e.r * 2.2);
      const barY = -targetH + 10;
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(-bw / 2 - 1, barY - 1, bw + 2, 7);
      ctx.fillStyle = '#e04652';
      ctx.fillRect(-bw / 2, barY, bw * clamp(e.hp / e.maxHp, 0, 1), 5);
    }

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    const pw = getPathwayDef(this.profile.pathwayId);
    ctx.save();

    // Subtle crimson silk cravat / dash trail when sprinting or dashing
    if (p.scarfTrail.length > 2 && (p.dashTimer > 0 || p.speedBoostTimer > 0)) {
      ctx.strokeStyle = p.stealthTimer > 0 ? 'rgba(217,91,102,0.28)' : 'rgba(184,41,54,0.68)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarfTrail[0].x, p.scarfTrail[0].y - 18);
      for (let i = 1; i < p.scarfTrail.length; i++) {
        ctx.lineTo(p.scarfTrail[i].x, p.scarfTrail[i].y - 18);
      }
      ctx.stroke();
    }

    ctx.translate(p.x, p.y);
    if (p.stealthTimer > 0) ctx.globalAlpha = 0.45;

    // Grounded elliptical shadow & subtle pathway sigil ring beneath gentleman's boots
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 21, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `${pw.accentColor}88`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const displayAngle = p.attackOrientTimer > 0 ? p.aimAngle : p.moveFacing;

    // Subtle golden movement/aim chevron around boots
    ctx.save();
    ctx.translate(Math.cos(displayAngle) * 29, 10 + Math.sin(displayAngle) * 14);
    ctx.rotate(displayAngle);
    ctx.fillStyle = p.attackOrientTimer > 0 ? '#ff8f70' : '#f2c96b';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-3, -4);
    ctx.lineTo(-3, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sequence 2..0 Angel Wings & Seq 0 Deity Halo!
    if (this.profile.sequenceLevel <= 2) {
      ctx.strokeStyle = `${pw.accentColor}bb`;
      ctx.fillStyle = `${pw.accentColor}2e`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-28, -32, 18, 9, -0.4, 0, Math.PI * 2);
      ctx.ellipse(28, -32, 18, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (this.profile.sequenceLevel === 0) {
      ctx.save();
      ctx.translate(0, -78);
      ctx.rotate(this.time);
      ctx.strokeStyle = pw.accentColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (p.shieldTimer > 0) {
      ctx.strokeStyle = '#f2c96b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -24, 38, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4-Directional European Victorian Gentleman Sprite (follows movement angle & snaps to aim on attack!)
    const s = Math.sin(displayAngle);
    const c = Math.cos(displayAngle);
    let dirKey: ArtKey = 'player_gentleman_side';
    if (s < -0.58) {
      dirKey = 'player_gentleman_back';
    } else if (s > 0.58) {
      dirKey = 'player_gentleman';
    }
    const img = gameAssets.getImage(dirKey) || gameAssets.getImage('player_gentleman');
    const moving = Math.hypot(p.vx, p.vy) > 12;
    const walkBob = moving ? Math.abs(Math.sin(p.stepPhase)) * 5 : Math.sin(this.time * 2.6) * 1.4;
    const walkTilt = moving ? Math.sin(p.stepPhase) * 0.045 : 0;
    const flipX = c < 0;

    if (img) {
      this.drawGroundedSprite(ctx, img, 0, 18 - walkBob, 92, flipX, walkTilt);
      if (p.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 190, 190, 0.45)';
        ctx.beginPath();
        ctx.ellipse(0, -28, 20, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Fallback silhouette while decoding
      ctx.fillStyle = p.hitFlash > 0 ? '#fff' : '#1b1d24';
      ctx.strokeStyle = pw.accentColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2, 15, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#efe5d2';
      ctx.beginPath();
      ctx.arc(0, -7, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#121318';
      ctx.fillRect(-8, -23, 16, 12);
    }

    ctx.restore();
  }

  private drawPendulumGuides(ctx: CanvasRenderingContext2D) {
    if (this.player.pendulumActiveTimer <= 0) return;
    const p = this.player;

    // 1. Gold pointer -> nearest Elite / Boss carrying Main Material
    let bestMat: { x: number; y: number } | null = null;
    let bestMatD = Infinity;
    for (const e of this.enemies) {
      if (e.carryItemId && dist(p.x, p.y, e.x, e.y) < bestMatD) {
        bestMatD = dist(p.x, p.y, e.x, e.y);
        bestMat = e;
      }
    }
    // 2. Cyan pointer -> nearest unlooted Chest
    let bestChest: { x: number; y: number } | null = null;
    let bestChestD = Infinity;
    for (const c of this.containers) {
      if (!c.opened && dist(p.x, p.y, c.x, c.y) < bestChestD) {
        bestChestD = dist(p.x, p.y, c.x, c.y);
        bestChest = c;
      }
    }
    // 3. Emerald pointer -> nearest Extraction Gate
    let bestGate: { x: number; y: number } | null = null;
    let bestGateD = Infinity;
    for (const g of this.gates) {
      if (dist(p.x, p.y, g.x, g.y) < bestGateD) {
        bestGateD = dist(p.x, p.y, g.x, g.y);
        bestGate = g;
      }
    }

    const drawArrow = (target: { x: number; y: number } | null, color: string, label: string, radius: number) => {
      if (!target) return;
      const a = Math.atan2(target.y - p.y, target.x - p.x);
      const px = p.x + Math.cos(a) * radius;
      const py = p.y + Math.sin(a) * radius;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = color;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x + Math.cos(a) * (radius + 18), p.y + Math.sin(a) * (radius + 18) + 4);
    };

    drawArrow(bestMat, '#f2c96b', '主材', 62);
    drawArrow(bestChest, '#73b3a5', '秘宝', 76);
    drawArrow(bestGate, '#6ec4a8', '撤离', 90);
  }

  private drawSlashes(ctx: CanvasRenderingContext2D) {
    for (const s of this.slashes) {
      const r = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = r * 0.9;
      ctx.lineWidth = s.thickness * r;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -s.arc / 2, s.arc / 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D) {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
      ctx.fill();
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

  private drawMinimap(ctx: CanvasRenderingContext2D, cssW: number, cssH: number) {
    const isNarrow = cssW < 540;
    const isShort = cssH < 480;
    const mw = isNarrow ? 104 : isShort ? 108 : 152;
    const mh = isNarrow ? 72 : isShort ? 72 : 104;
    const mx = cssW - mw - (isNarrow ? 10 : 14);
    const my = isNarrow ? 108 : isShort ? 106 : 112;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = 'rgba(14, 15, 20, 0.86)';
    ctx.strokeStyle = 'rgba(200, 162, 88, 0.55)';
    ctx.lineWidth = 1.5;
    const rad = 10;
    ctx.beginPath();
    ctx.moveTo(rad, 0);
    ctx.lineTo(mw - rad, 0);
    ctx.quadraticCurveTo(mw, 0, mw, rad);
    ctx.lineTo(mw, mh - rad);
    ctx.quadraticCurveTo(mw, mh, mw - rad, mh);
    ctx.lineTo(rad, mh);
    ctx.quadraticCurveTo(0, mh, 0, mh - rad);
    ctx.lineTo(0, rad);
    ctx.quadraticCurveTo(0, 0, rad, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Walls
    ctx.fillStyle = 'rgba(130, 120, 100, 0.42)';
    for (const w of this.walls) {
      ctx.fillRect(w.x * sx, w.y * sy, Math.max(2, w.w * sx), Math.max(2, w.h * sy));
    }

    // Extraction Gates (Emerald circles)
    ctx.fillStyle = '#6ec4a8';
    for (const g of this.gates) {
      ctx.beginPath();
      ctx.arc(g.x * sx, g.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unlooted Chests (Gold dots when Pendulum or Spirit Vision active)
    if (this.player.pendulumActiveTimer > 0 || this.spiritVisionOn) {
      ctx.fillStyle = '#f2c96b';
      for (const c of this.containers) {
        if (!c.opened) {
          ctx.fillRect(c.x * sx - 1.5, c.y * sy - 1.5, 3, 3);
        }
      }
    }

    // Boss Skull dot
    for (const e of this.enemies) {
      if (e.isBoss) {
        ctx.fillStyle = '#ff5260';
        ctx.beginPath();
        ctx.arc(e.x * sx, e.y * sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.spiritVisionOn && e.carryItemId) {
        ctx.fillStyle = '#f2c96b';
        ctx.beginPath();
        ctx.arc(e.x * sx, e.y * sy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.player.x * sx, this.player.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private emitSnapshot(_force: boolean) {
    const p = this.player;
    const pw = getPathwayDef(this.profile.pathwayId);
    const seqNode = getSequenceNode(this.profile.pathwayId, this.profile.sequenceLevel);
    const bossEnemy = this.enemies.find((e) => e.isBoss && dist(p.x, p.y, e.x, e.y) < 520);

    const snap: RaidSnapshot = {
      zoneName: this.zone.name,
      zoneSubtitle: this.zone.subtitle,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      spirit: Math.floor(p.spirit),
      maxSpirit: p.maxSpirit,
      madness: Math.round(p.madness),
      digestion: Math.round(this.digestion),
      actingCount: this.actingCount,
      actingTargetCount: seqNode.actingTargetCount,
      actingTaskLabel: seqNode.actingTaskLabel,
      sequenceLevel: this.profile.sequenceLevel,
      sequenceName: seqNode.name,
      pathwayId: pw.id,
      pathwayName: pw.name,
      pathwayColor: pw.accentColor,
      signatureSkillName: pw.signatureSkillName,
      weaponId: this.weaponDef.id,
      ammo: this.weaponDef.ammoMax ? p.ammo : undefined,
      maxAmmo: this.weaponDef.ammoMax,
      reloading: p.reloadTimer > 0,
      dashCharges: p.dashCharges,
      maxDashCharges: p.maxDashCharges,
      specialCooldownRatio: 1 - clamp(p.specialCooldown / this.weaponDef.specialCooldown, 0, 1),
      signatureCooldownRatio: 1 - clamp(p.signatureCooldown / 3.2, 0, 1),
      pendulumCooldownRatio: 1 - clamp(p.pendulumCooldown / 6.5, 0, 1),
      spiritVisionOn: this.spiritVisionOn,
      pendulumActive: p.pendulumActiveTimer > 0,
      autoAttack: this.autoAttack,
      erosionSec: Math.floor(this.erosionSec),
      erosionLevel: this.erosionLevel,
      artifactId: this.profile.equippedArtifactId,
      artifactTimer: Math.ceil(this.artifactTimer),
      marionetteCount: this.marionettes.length,
      bag: [...this.bag],
      bagCapacity: this.bagCapacity,
      secureCase: [...this.secureCase],
      secureCapacity: this.secureCapacity,
      consumables: { ...this.consumables },
      goldFound: this.goldFound,
      kills: this.kills,
      contextPrompt: this.contextPrompt,
      extractingProgress: this.extractingProgress,
      boss: bossEnemy
        ? {
            name: bossEnemy.name,
            hp: Math.max(0, Math.ceil(bossEnemy.hp)),
            maxHp: bossEnemy.maxHp,
            phase: bossEnemy.bossPhase,
          }
        : null,
      banner: this.banner
        ? { title: this.banner.title, subtitle: this.banner.subtitle, color: this.banner.color }
        : null,
      whisper: this.whisper ? this.whisper.text : null,
      paused: this.paused,
    };
    this.callbacks.onSnapshot(snap);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (this.finished) return;
    if (e.code === 'Escape') {
      this.setPaused(!this.paused);
      return;
    }
    if (this.paused) return;

    if (e.code === 'Space' || e.code === 'ShiftLeft') {
      e.preventDefault();
      this.performDash();
    } else if (e.code === 'KeyK') {
      this.performSpecialAttack();
    } else if (e.code === 'KeyQ') {
      this.performSignatureSkill();
    } else if (e.code === 'KeyV') {
      this.toggleSpiritVision();
    } else if (e.code === 'KeyG') {
      this.triggerPendulum();
    } else if (e.code === 'KeyE' || e.code === 'KeyF') {
      this.triggerContextAction();
    } else if (e.code === 'Digit1') {
      this.useConsumable('sun_charm');
    } else if (e.code === 'Digit2') {
      this.useConsumable('calm_potion');
    } else if (e.code === 'Digit3') {
      this.useConsumable('paper_pack');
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
    if (this.paused || this.finished) return;
    this.mouseActive = true;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.performPrimaryAttack();
    } else if (e.button === 2) {
      this.performSpecialAttack();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
  };

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();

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
