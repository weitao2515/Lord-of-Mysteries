import {
  ConsumableDef,
  ItemDef,
  PlayablePathwayId,
  PlayerProfile,
  SealedArtifactDef,
  SefirahGroupId,
  WeaponDef,
  ZoneDef,
} from './types';
import { getPathwayDef, getSequenceNode } from './pathways';

export const WEAPONS: WeaponDef[] = [
  {
    id: 'revolver',
    name: '丧钟左轮',
    subtitle: 'Death Knell · 猎魔左轮',
    pathwayHint: '中远距离精准点射 · 暗影伏击利器',
    description: '六发银质猎魔左轮，第六发必定暴击处决；特技「火焰响指」在目标处引爆炽热气浪。',
    primaryName: '猎魔射击',
    specialName: '火焰响指',
    baseDamage: 24,
    specialDamage: 56,
    attackCooldown: 0.24,
    specialCooldown: 2.2,
    range: 430,
    ammoMax: 6,
    accentColor: '#e08a3c',
  },
  {
    id: 'cane',
    name: '黑曜手杖',
    subtitle: 'Seer’s Cane · 绅士秘杖',
    pathwayHint: '敏捷近战连击 · 纸牌飞刃远程补刀',
    description: '三段高速挥砍附带突进，背刺伏击手感极佳；特技「塔罗飞牌」扇形掷出五枚穿透钢刃纸牌。',
    primaryName: '手杖连击',
    specialName: '塔罗飞牌',
    baseDamage: 29,
    specialDamage: 24,
    attackCooldown: 0.21,
    specialCooldown: 1.8,
    range: 108,
    accentColor: '#d4af5f',
  },
  {
    id: 'greatsword',
    name: '黎明巨剑',
    subtitle: 'Dawn Greatsword · 晨曦重刃',
    pathwayHint: '大范围重斩破盾 · 撤离守点神兵',
    description: '黄金巨剑宽幅横扫击退敌人；特技「晨曦净波」斩出净化光波，击碎弹幕并降低 12 点失控值。',
    primaryName: '黎明重斩',
    specialName: '晨曦净波',
    baseDamage: 45,
    specialDamage: 64,
    attackCooldown: 0.4,
    specialCooldown: 2.4,
    range: 140,
    accentColor: '#f2c96b',
  },
];

export const SEALED_ARTIFACTS: SealedArtifactDef[] = [
  {
    id: 'creeping_hunger',
    code: '1-63 牧羊人手套',
    name: '蠕动的饥饿',
    price: 160,
    accentColor: '#e04652',
    buffText: '全伤害 +28%，每次击杀回复 10 生命与 15 灵性。',
    drawbackText: '副作用：每 18 秒若未击杀敌人，手套将吞噬理智，失控值 +14！',
  },
  {
    id: 'quill_008',
    code: '0-08 仿品',
    name: '阿勒苏霍德之笔（残片）',
    price: 190,
    accentColor: '#e6c882',
    buffText: '暴击率 +24%，搜刮出的稀有主材料概率大幅提升。',
    drawbackText: '副作用：“巧合”书写——每 24 秒在附近暗处刷出一名追踪狂信徒！',
  },
  {
    id: 'pale_mask',
    code: '2-049 苍白遗物',
    name: '苍白死神面具',
    price: 150,
    accentColor: '#9fb3c4',
    buffText: '每趟行动额外获得 1 次免疫致命伤复活，且背刺伤害 +30%。',
    drawbackText: '副作用：移速降低 8%，且敌人更容易在近距离察觉你的寒意。',
  },
  {
    id: 'sun_brooch',
    code: '2-105 圣徽',
    name: '永恒烈阳圣徽',
    price: 135,
    accentColor: '#f2b84b',
    buffText: '失控值累积减缓 40%，开启灵视时不再额外增长失控值。',
    drawbackText: '副作用：圣光耀眼，敌人视野发现你的距离增加 22%。',
  },
];

export const CONSUMABLES: ConsumableDef[] = [
  {
    id: 'sun_charm',
    name: '阳炎符咒',
    price: 22,
    hotkey: '1',
    description: '念出古赫密斯语引爆炽白烈阳，驱散隐身怨灵、清弹幕并净化 22 失控值。',
    color: '#f2b84b',
  },
  {
    id: 'calm_potion',
    name: '安神治疗魔药',
    price: 24,
    hotkey: '2',
    description: '立刻回复 45% 最大生命值并净化 32 点失控值。',
    color: '#6ec4a8',
  },
  {
    id: 'paper_pack',
    name: '精制纸人包',
    price: 18,
    hotkey: '3',
    description: '立刻补满全部纸人替身充能，并获得 2.5 秒疾速移动。',
    color: '#efe5d2',
  },
];

/**
 * Potion Materials mapped cleanly to Sequence Tiers (8 -> 0) and Sefirot Groups,
 * so every expedition has crystal-clear, rewarding hunting targets without tedious bloat!
 */
export const ITEMS: ItemDef[] = [
  // ---- Main Materials (by Sefirah Group & Tier) ----
  // Seq 8..6 Low-Mid Materials (shared by Sefirah group so switching & farming feel crisp!)
  {
    id: 'mat_sc_low',
    name: '成年角羊独角 / 灵界结晶',
    category: 'main_material',
    rarity: 'rare',
    sellPrice: 32,
    buyPrice: 68,
    description: '【源堡组】晋升序列 8 / 7 / 6（小丑、魔术师、无面人等）的核心主材料。',
    targetSeqLevel: 8,
    sefirahGroup: 'sefirah_castle',
    color: '#c8a258',
    icon: '✦',
  },
  {
    id: 'mat_cs_low',
    name: '炽白太阳鸟羽 / 巨龙鳞粉',
    category: 'main_material',
    rarity: 'rare',
    sellPrice: 32,
    buyPrice: 68,
    description: '【混沌海组】晋升序列 8 / 7 / 6（祈光人、暴怒之民、读心者等）的核心主材料。',
    targetSeqLevel: 8,
    sefirahGroup: 'chaos_sea',
    color: '#f2b84b',
    icon: '☀',
  },
  {
    id: 'mat_ed_low',
    name: '黑夜魔狼心脏 / 冥界骨髓',
    category: 'main_material',
    rarity: 'rare',
    sellPrice: 32,
    buyPrice: 68,
    description: '【永暗之河组】晋升序列 8 / 7 / 6（午夜诗人、格斗家、掘墓人等）的核心主材料。',
    targetSeqLevel: 8,
    sefirahGroup: 'eternal_darkness',
    color: '#d95b66',
    icon: '☽',
  },

  // Seq 5..4 Peak-Mid & Demigod Characteristics (unlocks Neighboring Switch!)
  {
    id: 'mat_sc_mid',
    name: '灵界掠夺者特性 · 源堡残辉',
    category: 'main_material',
    rarity: 'epic',
    sellPrice: 65,
    buyPrice: 135,
    description: '【源堡组】晋升序列 5 / 4（秘偶大师、诡法师、秘法师、寄生者）的主材料，可在序列 4 安全转途！',
    targetSeqLevel: 5,
    sefirahGroup: 'sefirah_castle',
    color: '#e6c882',
    icon: '◎',
  },
  {
    id: 'mat_cs_mid',
    name: '无暗圣血 / 心灵巨龙脑垂体',
    category: 'main_material',
    rarity: 'epic',
    sellPrice: 65,
    buyPrice: 135,
    description: '【混沌海组】晋升序列 5 / 4（无暗者、灾难主祭、操纵师）的主材料，可在序列 4 安全转途！',
    targetSeqLevel: 5,
    sefirahGroup: 'chaos_sea',
    color: '#f2c96b',
    icon: '⚡',
  },
  {
    id: 'mat_ed_mid',
    name: '猎魔者银心 / 不死者灰烬',
    category: 'main_material',
    rarity: 'epic',
    sellPrice: 65,
    buyPrice: 135,
    description: '【永暗之河组】晋升序列 5 / 4（守夜人、猎魔者、不死者）的主材料，可在序列 4 安全转途！',
    targetSeqLevel: 5,
    sefirahGroup: 'eternal_darkness',
    color: '#e0535f',
    icon: '⚔',
  },

  // Seq 3..1 Saint & Angel Characteristics
  {
    id: 'mat_sc_high',
    name: '时之虫残骸 · 星界源质碎片',
    category: 'main_material',
    rarity: 'mythic',
    sellPrice: 120,
    buyPrice: 240,
    description: '【源堡组】晋升序列 3 / 2 / 1（古代学者、奇迹师、旅法师、时之虫）的天使级非凡特性。',
    targetSeqLevel: 3,
    sefirahGroup: 'sefirah_castle',
    color: '#f2c96b',
    icon: '◷',
  },
  {
    id: 'mat_cs_high',
    name: '纯白天使羽翼 · 雷神神血',
    category: 'main_material',
    rarity: 'mythic',
    sellPrice: 120,
    buyPrice: 240,
    description: '【混沌海组】晋升序列 3 / 2 / 1（逐光者、雷神、作家）的天使级非凡特性。',
    targetSeqLevel: 3,
    sefirahGroup: 'chaos_sea',
    color: '#ffda75',
    icon: '☀',
  },
  {
    id: 'mat_ed_high',
    name: '厄难骑士徽记 · 苍白王冠碎屑',
    category: 'main_material',
    rarity: 'mythic',
    sellPrice: 120,
    buyPrice: 240,
    description: '【永暗之河组】晋升序列 3 / 2 / 1（银骑士、隐秘之仆、苍白皇帝）的天使级非凡特性。',
    targetSeqLevel: 3,
    sefirahGroup: 'eternal_darkness',
    color: '#ff6b78',
    icon: '☥',
  },

  // Seq 0 Uniqueness / Apotheosis Core
  {
    id: 'mat_uniqueness',
    name: '途径唯一性 · 真神神格结晶',
    category: 'main_material',
    rarity: 'mythic',
    sellPrice: 260,
    description: '容纳途径「唯一性」的稀世神格结晶，用于执行序列 0 成神仪式！产自灵界/星界首领或高危秘库。',
    targetSeqLevel: 0,
    color: '#ffe08a',
    icon: '👑',
  },

  // ---- Supplementary Materials ----
  {
    id: 'supp_moon_dew',
    name: '深眠花纯露（辅材）',
    category: 'supp_material',
    rarity: 'common',
    sellPrice: 12,
    buyPrice: 22,
    description: '低中序列魔药通用辅助材料：80毫升纯水配深眠花提取液，调和魔药灵性。',
    color: '#73b3a5',
    icon: '⚗',
  },
  {
    id: 'supp_gold_amber',
    name: '星界琥珀粉（高阶辅材）',
    category: 'supp_material',
    rarity: 'rare',
    sellPrice: 28,
    buyPrice: 54,
    description: '半神、天使与真神魔药所需的珍贵稳定辅材，能有效降低仪式失控冲击。',
    color: '#e6b85c',
    icon: '✧',
  },

  // ---- Sellable Relics & Intel (High Gold Value for Tarot Club!) ----
  {
    id: 'relic_diary',
    name: '罗塞尔日记残页',
    category: 'relic',
    rarity: 'epic',
    sellPrice: 58,
    description: '写满简体中文的古旧羊皮纸，塔罗会成员愿意高价收购这份无价秘闻。',
    color: '#efe5d2',
    icon: '📜',
  },
  {
    id: 'relic_chalice',
    name: '极光会猩红圣杯',
    category: 'relic',
    rarity: 'rare',
    sellPrice: 40,
    description: '沾染污染的黄金仪式酒杯，净化后可在黑市或塔罗会换取丰厚金镑。',
    color: '#e0535f',
    icon: '🏆',
  },
  {
    id: 'relic_coin',
    name: '第四纪古金币袋',
    category: 'relic',
    rarity: 'common',
    sellPrice: 24,
    description: '图铎与特伦索斯特帝国时期的古金币，在灰雾之上流通极广。',
    color: '#f2c96b',
    icon: '🪙',
  },
];

export const ZONES: ZoneDef[] = [
  {
    id: 'tingen_alleys',
    name: '廷根雾巷',
    subtitle: '低序列搜猎区 · 推荐序列 9 – 7',
    recommendedSeq: '序列 9 – 7',
    minSeqHint: 9,
    bossName: '兰尔乌斯 · 堕落残影',
    bossId: 'boss_lanevus',
    accentColor: '#e08a3c',
    theme: 'tingen',
    description: '铁十字街与煤气灯笼罩的潮湿暗巷。适合新手熟悉潜行背刺、灵摆寻宝与安全撤离，稳定产出序列 8–6 主辅材料。',
    dropSeqLevels: [8, 7, 6],
    landmarks: [
      { name: '黑荆棘安保暗门（出生点）', x: 340, y: 1460 },
      { name: '铁十字街废弃仓库', x: 760, y: 740 },
      { name: '地下黑市密室', x: 1580, y: 1220 },
      { name: '极光会下水道祭坛（首领）', x: 2120, y: 460 },
    ],
  },
  {
    id: 'backlund_catacombs',
    name: '贝克兰德地下墓穴',
    subtitle: '中序列半神区 · 推荐序列 7 – 4',
    recommendedSeq: '序列 7 – 4',
    minSeqHint: 7,
    bossName: '极光会血红主教',
    bossId: 'boss_bishop',
    accentColor: '#d95b66',
    theme: 'backlund',
    description: '盘踞着极光会祭司、堕落骑士与隐身怨灵的宏大地下石室。产出序列 5–4 半神主材料（解锁邻近转途！）与高阶秘宝。',
    dropSeqLevels: [6, 5, 4],
    landmarks: [
      { name: '圣赛缪尔教堂暗梯', x: 340, y: 1460 },
      { name: '贵族骸骨长廊', x: 960, y: 520 },
      { name: '教会封印密库', x: 1560, y: 1300 },
      { name: '绯红审判礼堂（首领）', x: 2140, y: 460 },
    ],
  },
  {
    id: 'spirit_reef',
    name: '灵界暗礁古堡',
    subtitle: '天使猎场 · 推荐序列 4 – 2',
    recommendedSeq: '序列 4 – 2',
    minSeqHint: 5,
    bossName: '阿蒙分身 · 时之虫',
    bossId: 'boss_amon',
    accentColor: '#73b3a5',
    theme: 'spirit',
    description: '悬浮于七光与灰雾间的古老废墟，遍布灵界掠夺者与时间陷阱。产出序列 3–1 天使级非凡特性与唯一性线索。',
    dropSeqLevels: [4, 3, 2, 1],
    landmarks: [
      { name: '灰雾降临石阶', x: 340, y: 1460 },
      { name: '扭曲星界回廊', x: 880, y: 660 },
      { name: '时空秘宝残殿', x: 1620, y: 1260 },
      { name: '单片眼镜钟楼（阿蒙）', x: 2160, y: 460 },
    ],
  },
  {
    id: 'astral_throne',
    name: '星界神座废墟',
    subtitle: '真神终局区 · 推荐序列 2 – 0',
    recommendedSeq: '序列 2 – 0',
    minSeqHint: 2,
    bossName: '堕落造物主投影',
    bossId: 'boss_true_creator',
    accentColor: '#f2c96b',
    theme: 'astral',
    description: '直面星空污染与倒吊巨影的终极神域！稳定掉落天使特性与「途径唯一性」，击败堕落造物主投影见证真神登基。',
    dropSeqLevels: [2, 1, 0],
    landmarks: [
      { name: '源堡锚点入口', x: 340, y: 1460 },
      { name: '破碎天使碑林', x: 940, y: 640 },
      { name: '神格祭坛密库', x: 1600, y: 1280 },
      { name: '倒吊猩红神座（终局首领）', x: 2160, y: 460 },
    ],
  },
];

export function getItemDef(id: string): ItemDef {
  return ITEMS.find((i) => i.id === id) ?? ITEMS[0];
}

export function getArtifactDef(id: SealedArtifactDef['id']): SealedArtifactDef {
  return SEALED_ARTIFACTS.find((a) => a.id === id) ?? SEALED_ARTIFACTS[0];
}

export function getZoneDef(id: ZoneDef['id']): ZoneDef {
  return ZONES.find((z) => z.id === id) ?? ZONES[0];
}

/**
 * Exact potion recipe required to ascend to `targetSeqLevel` on `targetPathwayId`.
 */
export function getPotionRecipe(
  targetPathwayId: PlayablePathwayId,
  targetSeqLevel: number
): {
  mainItemId: string;
  mainCount: number;
  suppItemId: string;
  suppCount: number;
} {
  const pw = getPathwayDef(targetPathwayId);
  const group: SefirahGroupId = pw.sefirahGroup;
  const prefix = group === 'sefirah_castle' ? 'sc' : group === 'chaos_sea' ? 'cs' : 'ed';

  if (targetSeqLevel === 0) {
    return {
      mainItemId: 'mat_uniqueness',
      mainCount: 1,
      suppItemId: 'supp_gold_amber',
      suppCount: 2,
    };
  }
  if (targetSeqLevel <= 3) {
    return {
      mainItemId: `mat_${prefix}_high`,
      mainCount: targetSeqLevel === 1 ? 2 : 1,
      suppItemId: 'supp_gold_amber',
      suppCount: 1,
    };
  }
  if (targetSeqLevel <= 5) {
    return {
      mainItemId: `mat_${prefix}_mid`,
      mainCount: 1,
      suppItemId: targetSeqLevel === 4 ? 'supp_gold_amber' : 'supp_moon_dew',
      suppCount: 1,
    };
  }
  return {
    mainItemId: `mat_${prefix}_low`,
    mainCount: 1,
    suppItemId: 'supp_moon_dew',
    suppCount: 1,
  };
}

export const MADNESS_WHISPERS: string[] = [
  '“霍纳奇斯……弗雷格拉……”',
  '“不要直视神灵，抓紧你的锚……”',
  '“暗处有单片眼镜折射出微光……”',
  '“绯红侵蚀加深，速往灵界撤离门！”',
  '“魔术师从不打无准备之仗……”',
  '“你听见耳边的呓语了吗？”',
];

const PROFILE_SAVE_KEY = 'lotm_extraction_profile_v2';

export function createFreshProfile(pathwayId: PlayablePathwayId): PlayerProfile {
  const pw = getPathwayDef(pathwayId);
  const seq9 = getSequenceNode(pathwayId, 9);
  return {
    initialized: true,
    pathwayId,
    sequenceLevel: 9,
    digestion: 0,
    actingCount: 0,
    lineage: [
      {
        level: 9,
        pathwayId: pw.id,
        pathwayName: pw.name,
        sequenceName: seq9.name,
        abilityName: seq9.abilityName,
        switched: false,
        switchType: 'same',
        accentColor: pw.accentColor,
      },
    ],
    gold: 65,
    weaponId: pw.recommendedWeapon,
    equippedArtifactId: null,
    ownedArtifacts: [],
    stash: {
      supp_moon_dew: 1,
    },
    consumables: {
      sun_charm: 2,
      calm_potion: 2,
      paper_pack: 1,
    },
    clearedBosses: [],
    stats: {
      raids: 0,
      extractions: 0,
      kills: 0,
      ritualsCompleted: 0,
    },
  };
}

export function loadProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (parsed && parsed.initialized && parsed.pathwayId) {
      const base = createFreshProfile(parsed.pathwayId);
      return {
        ...base,
        ...parsed,
        pathwayId: base.pathwayId,
        sequenceLevel: typeof parsed.sequenceLevel === 'number' ? Math.max(0, Math.min(9, parsed.sequenceLevel)) : base.sequenceLevel,
        digestion: typeof parsed.digestion === 'number' ? parsed.digestion : 0,
        actingCount: typeof parsed.actingCount === 'number' ? parsed.actingCount : 0,
        gold: typeof parsed.gold === 'number' ? parsed.gold : base.gold,
        lineage: Array.isArray(parsed.lineage) && parsed.lineage.length > 0 ? parsed.lineage : base.lineage,
        ownedArtifacts: Array.isArray(parsed.ownedArtifacts) ? parsed.ownedArtifacts : [],
        stash: parsed.stash && typeof parsed.stash === 'object' ? parsed.stash : base.stash,
        consumables: {
          ...base.consumables,
          ...(parsed.consumables && typeof parsed.consumables === 'object' ? parsed.consumables : {}),
        },
        clearedBosses: Array.isArray(parsed.clearedBosses) ? parsed.clearedBosses : [],
        stats: {
          ...base.stats,
          ...(parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {}),
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_SAVE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function clearProfile(): void {
  try {
    localStorage.removeItem(PROFILE_SAVE_KEY);
  } catch {
    // ignore
  }
}
