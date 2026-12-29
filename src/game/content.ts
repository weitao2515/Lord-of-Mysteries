import { BoonDef, MetaSave, MetaUpgradeDef, Rarity, TarotId, WeaponDef } from './types';

export const TOTAL_CHAMBERS = 10;

export const ACT_NAMES: Record<number, { act: string; subtitle: string }> = {
  1: { act: '第一幕 · 廷根雾巷', subtitle: '低中序列试炼 · 煤气灯下的低语' },
  2: { act: '第二幕 · 贝克兰德地窖', subtitle: '半神门槛 · 绯红之月与极光秘仪' },
  3: { act: '第三幕 · 灵界与星界裂隙', subtitle: '天使阶梯 · 直面时间窃贼阿蒙' },
  4: { act: '终幕 · 星空神座', subtitle: '序列0真神降临 · 决战堕落造物主投影' },
};

export const SEQUENCE_LADDER: { level: number; name: string; title: string }[] = [
  { level: 9, name: '占卜家', title: '序列9 · 灵视初开' },
  { level: 8, name: '小丑', title: '序列8 · 格斗与直觉' },
  { level: 7, name: '魔术师', title: '序列7 · 纸人替身与焰火' },
  { level: 6, name: '无面人', title: '序列6 · 千面诡诈' },
  { level: 5, name: '秘偶大师', title: '序列5 · 灵体之线掌控者' },
];

export const WEAPONS: WeaponDef[] = [
  {
    id: 'revolver',
    name: '丧钟左轮',
    subtitle: 'Death Knell · 猎魔左轮',
    pathwayHint: '魔术师 / 格尔曼·斯帕罗',
    description: '六发银质猎魔左轮，第六发必定暴击处决；特技「火焰响指」在目标处引爆炽热气浪。',
    primaryName: '猎魔射击',
    specialName: '火焰响指',
    baseDamage: 24,
    specialDamage: 54,
    attackCooldown: 0.24,
    specialCooldown: 2.1,
    range: 420,
    ammoMax: 6,
    accentColor: '#e08a3c',
  },
  {
    id: 'cane',
    name: '黑曜手杖',
    subtitle: 'Seer’s Cane · 绅士秘杖',
    pathwayHint: '小丑 / 纸牌飞刃',
    description: '敏捷三段连击挥舞黑曜手杖，附带高机动突进；特技「塔罗飞牌」扇形掷出五枚穿透钢刃纸牌。',
    primaryName: '手杖三连击',
    specialName: '塔罗飞牌',
    baseDamage: 28,
    specialDamage: 22,
    attackCooldown: 0.22,
    specialCooldown: 1.75,
    range: 105,
    accentColor: '#d4af5f',
  },
  {
    id: 'greatsword',
    name: '黎明巨剑',
    subtitle: 'Dawn Greatsword · 晨曦重刃',
    pathwayHint: '黎明骑士 / 净化重击',
    description: '大范围黄金重剑横扫，附带强力击退与破盾；特技「晨曦波动」斩出净化光波，击碎弹幕并降低失控值。',
    primaryName: '黎明重斩',
    specialName: '晨曦净波',
    baseDamage: 44,
    specialDamage: 62,
    attackCooldown: 0.42,
    specialCooldown: 2.5,
    range: 138,
    accentColor: '#f2c96b',
  },
];

export const TAROT_META: Record<
  TarotId,
  { title: string; holder: string; pathway: string; color: string; emblem: string }
> = {
  fool: {
    title: '「愚者」',
    holder: '克莱恩 · 灰雾之主',
    pathway: '占卜家途径',
    color: '#c8a258',
    emblem: '◎',
  },
  sun: {
    title: '「太阳」',
    holder: '戴里克 · 白银城',
    pathway: '歌颂者途径',
    color: '#f2b84b',
    emblem: '☀',
  },
  justice: {
    title: '「正义」',
    holder: '奥黛丽 · 霍尔',
    pathway: '观众途径',
    color: '#6ec4a8',
    emblem: '⚖',
  },
  hanged_man: {
    title: '「倒吊人」',
    holder: '阿尔杰 · 幽灵船长',
    pathway: '水手途径',
    color: '#5ea7cf',
    emblem: '⚡',
  },
  star: {
    title: '「星星」',
    holder: '伦纳德 · 红手套',
    pathway: '不眠者途径',
    color: '#d95b66',
    emblem: '✦',
  },
  magician: {
    title: '「魔术师」',
    holder: '佛尔思 · 沃尔',
    pathway: '学徒途径',
    color: '#73b3a5',
    emblem: '◈',
  },
};

export const BOON_POOL: BoonDef[] = [
  // THE FOOL
  {
    id: 'fool_paper_bomb',
    tarotId: 'fool',
    tarotTitle: TAROT_META.fool.title,
    tarotHolder: TAROT_META.fool.holder,
    pathwayName: TAROT_META.fool.pathway,
    name: '纸人爆裂替身',
    description: '闪避留下的纸人替身会在 0.45 秒后爆炸，对周围敌人造成范围伤害并击退。',
    accentColor: TAROT_META.fool.color,
    rarity: 'common',
    effectKey: 'fool_paper_bomb',
    baseValue: 48,
  },
  {
    id: 'fool_spirit_threads',
    tarotId: 'fool',
    tarotTitle: TAROT_META.fool.title,
    tarotHolder: TAROT_META.fool.holder,
    pathwayName: TAROT_META.fool.pathway,
    name: '灵体之线牵引',
    description: '攻击有几率勾连敌人灵体之线，降低其 35% 移速，并使其承受的伤害额外传递。',
    accentColor: TAROT_META.fool.color,
    rarity: 'common',
    effectKey: 'fool_spirit_threads',
    baseValue: 26,
  },
  {
    id: 'fool_fate_crit',
    tarotId: 'fool',
    tarotTitle: TAROT_META.fool.title,
    tarotHolder: TAROT_META.fool.holder,
    pathwayName: TAROT_META.fool.pathway,
    name: '命运幸运偏转',
    description: '暴击率大幅提升，暴击伤害提升 40%，并有几率直接偏转敌方攻击。',
    accentColor: TAROT_META.fool.color,
    rarity: 'common',
    effectKey: 'fool_fate_crit',
    baseValue: 18,
  },
  {
    id: 'fool_historical_echo',
    tarotId: 'fool',
    tarotTitle: TAROT_META.fool.title,
    tarotHolder: TAROT_META.fool.holder,
    pathwayName: TAROT_META.fool.pathway,
    name: '历史孔隙投影',
    description: '释放特技后，召唤一道历史虚影延迟 0.35 秒再次释放同款特技。',
    accentColor: TAROT_META.fool.color,
    rarity: 'common',
    effectKey: 'fool_historical_echo',
    baseValue: 55,
  },

  // THE SUN
  {
    id: 'sun_holy_burn',
    tarotId: 'sun',
    tarotTitle: TAROT_META.sun.title,
    tarotHolder: TAROT_META.sun.holder,
    pathwayName: TAROT_META.sun.pathway,
    name: '炽白神圣灼烧',
    description: '普通攻击与特技附加神圣炽焰，持续灼烧邪祟并压制敌人回复。',
    accentColor: TAROT_META.sun.color,
    rarity: 'common',
    effectKey: 'sun_holy_burn',
    baseValue: 18,
  },
  {
    id: 'sun_notary_power',
    tarotId: 'sun',
    tarotTitle: TAROT_META.sun.title,
    tarotHolder: TAROT_META.sun.holder,
    pathwayName: TAROT_META.sun.pathway,
    name: '公证：有效增幅',
    description: '所有攻击与特技伤害永久提高，且攻击范围扩大 20%。',
    accentColor: TAROT_META.sun.color,
    rarity: 'common',
    effectKey: 'sun_notary_power',
    baseValue: 24,
  },
  {
    id: 'sun_solar_spear',
    tarotId: 'sun',
    tarotTitle: TAROT_META.sun.title,
    tarotHolder: TAROT_META.sun.holder,
    pathwayName: TAROT_META.sun.pathway,
    name: '无暗之枪降临',
    description: '施放秘术（空气弹）时额外降下一道贯穿日轮光矛，造成高额净化爆发。',
    accentColor: TAROT_META.sun.color,
    rarity: 'common',
    effectKey: 'sun_solar_spear',
    baseValue: 75,
  },
  {
    id: 'sun_purify_dash',
    tarotId: 'sun',
    tarotTitle: TAROT_META.sun.title,
    tarotHolder: TAROT_META.sun.holder,
    pathwayName: TAROT_META.sun.pathway,
    name: '阳炎净化步伐',
    description: '每次闪避时净化自身少量失控值，并消融路径上的敌方低阶弹幕。',
    accentColor: TAROT_META.sun.color,
    rarity: 'common',
    effectKey: 'sun_purify_dash',
    baseValue: 7,
  },

  // JUSTICE
  {
    id: 'justice_psychic_fragile',
    tarotId: 'justice',
    tarotTitle: TAROT_META.justice.title,
    tarotHolder: TAROT_META.justice.holder,
    pathwayName: TAROT_META.justice.pathway,
    name: '心理震慑 · 易伤',
    description: '命中敌人时瓦解其心理防线，使其在 4 秒内受到的伤害大幅增加。',
    accentColor: TAROT_META.justice.color,
    rarity: 'common',
    effectKey: 'justice_psychic_fragile',
    baseValue: 26,
  },
  {
    id: 'justice_placate',
    tarotId: 'justice',
    tarotTitle: TAROT_META.justice.title,
    tarotHolder: TAROT_META.justice.holder,
    pathwayName: TAROT_META.justice.pathway,
    name: '安抚：理性之锚',
    description: '每清空一个房间回复生命值与大量理智，并提升最大生命上限。',
    accentColor: TAROT_META.justice.color,
    rarity: 'common',
    effectKey: 'justice_placate',
    baseValue: 20,
  },
  {
    id: 'justice_frenzy_whisper',
    tarotId: 'justice',
    tarotTitle: TAROT_META.justice.title,
    tarotHolder: TAROT_META.justice.holder,
    pathwayName: TAROT_META.justice.pathway,
    name: '心理暗示 · 混乱',
    description: '击杀敌人时释放心灵冲击波，震晕附近敌人并回复灵性值。',
    accentColor: TAROT_META.justice.color,
    rarity: 'common',
    effectKey: 'justice_frenzy_whisper',
    baseValue: 18,
  },
  {
    id: 'justice_mental_shield',
    tarotId: 'justice',
    tarotTitle: TAROT_META.justice.title,
    tarotHolder: TAROT_META.justice.holder,
    pathwayName: TAROT_META.justice.pathway,
    name: '巨龙威压护壁',
    description: '所受失控侵蚀减少 35%，且受到伤害降低一定百分比。',
    accentColor: TAROT_META.justice.color,
    rarity: 'common',
    effectKey: 'justice_mental_shield',
    baseValue: 16,
  },

  // THE HANGED MAN
  {
    id: 'hanged_storm_lightning',
    tarotId: 'hanged_man',
    tarotTitle: TAROT_META.hanged_man.title,
    tarotHolder: TAROT_META.hanged_man.holder,
    pathwayName: TAROT_META.hanged_man.pathway,
    name: '风暴连锁闪电',
    description: '普通攻击命中时触发风暴电弧，在最多 3 名附近敌人之间弹射。',
    accentColor: TAROT_META.hanged_man.color,
    rarity: 'common',
    effectKey: 'hanged_storm_lightning',
    baseValue: 22,
  },
  {
    id: 'hanged_wind_dash',
    tarotId: 'hanged_man',
    tarotTitle: TAROT_META.hanged_man.title,
    tarotHolder: TAROT_META.hanged_man.holder,
    pathwayName: TAROT_META.hanged_man.pathway,
    name: '飓风之刃冲刺',
    description: '闪避终点卷起海风涡流，击退敌人并造成风暴切割伤害。',
    accentColor: TAROT_META.hanged_man.color,
    rarity: 'common',
    effectKey: 'hanged_wind_dash',
    baseValue: 38,
  },
  {
    id: 'hanged_sea_wrath',
    tarotId: 'hanged_man',
    tarotTitle: TAROT_META.hanged_man.title,
    tarotHolder: TAROT_META.hanged_man.holder,
    pathwayName: TAROT_META.hanged_man.pathway,
    name: '海神权杖 · 雷罚',
    description: '释放特技时在目标头顶召来一道狂暴落雷，附带短暂麻痹。',
    accentColor: TAROT_META.hanged_man.color,
    rarity: 'common',
    effectKey: 'hanged_sea_wrath',
    baseValue: 64,
  },
  {
    id: 'hanged_thunder_crit',
    tarotId: 'hanged_man',
    tarotTitle: TAROT_META.hanged_man.title,
    tarotHolder: TAROT_META.hanged_man.holder,
    pathwayName: TAROT_META.hanged_man.pathway,
    name: '暴怒海潮攻速',
    description: '攻击速度与移动速度显著提升，让你如风暴般穿梭战场。',
    accentColor: TAROT_META.hanged_man.color,
    rarity: 'common',
    effectKey: 'hanged_thunder_crit',
    baseValue: 18,
  },

  // THE STAR
  {
    id: 'star_requiem_freeze',
    tarotId: 'star',
    tarotTitle: TAROT_META.star.title,
    tarotHolder: TAROT_META.star.holder,
    pathwayName: TAROT_META.star.pathway,
    name: '安魂诗篇 · 沉眠',
    description: '秘术与特技附加黑夜静谧效果，使敌人行动迟缓甚至陷入沉眠。',
    accentColor: TAROT_META.star.color,
    rarity: 'common',
    effectKey: 'star_requiem_freeze',
    baseValue: 1.4,
  },
  {
    id: 'star_red_glove_exec',
    tarotId: 'star',
    tarotTitle: TAROT_META.star.title,
    tarotHolder: TAROT_META.star.holder,
    pathwayName: TAROT_META.star.pathway,
    name: '红手套处决秘技',
    description: '对生命值低于 45% 的敌人造成巨额额外处决伤害。',
    accentColor: TAROT_META.star.color,
    rarity: 'common',
    effectKey: 'star_red_glove_exec',
    baseValue: 42,
  },
  {
    id: 'star_shadow_step',
    tarotId: 'star',
    tarotTitle: TAROT_META.star.title,
    tarotHolder: TAROT_META.star.holder,
    pathwayName: TAROT_META.star.pathway,
    name: '黑夜暗影步',
    description: '获得额外 1 次闪避充能，并缩短闪避恢复时间。',
    accentColor: TAROT_META.star.color,
    rarity: 'common',
    effectKey: 'star_shadow_step',
    baseValue: 1,
  },
  {
    id: 'star_midnight_regen',
    tarotId: 'star',
    tarotTitle: TAROT_META.star.title,
    tarotHolder: TAROT_META.star.holder,
    pathwayName: TAROT_META.star.pathway,
    name: '帕列斯的窃取',
    description: '击杀敌人时偷取生命与终极技「灰雾降临」充能。',
    accentColor: TAROT_META.star.color,
    rarity: 'common',
    effectKey: 'star_midnight_regen',
    baseValue: 4,
  },

  // THE MAGICIAN
  {
    id: 'magician_astral_blink',
    tarotId: 'magician',
    tarotTitle: TAROT_META.magician.title,
    tarotHolder: TAROT_META.magician.holder,
    pathwayName: TAROT_META.magician.pathway,
    name: '旅行家 · 灵界闪烁',
    description: '闪避距离增加 30%，并在起点与终点射出追踪星光飞弹。',
    accentColor: TAROT_META.magician.color,
    rarity: 'common',
    effectKey: 'magician_astral_blink',
    baseValue: 26,
  },
  {
    id: 'magician_record_cast',
    tarotId: 'magician',
    tarotTitle: TAROT_META.magician.title,
    tarotHolder: TAROT_META.magician.holder,
    pathwayName: TAROT_META.magician.pathway,
    name: '记录官 · 秘术复现',
    description: '秘术灵性消耗降低 30%，并额外发射两道侧翼空气冲击波。',
    accentColor: TAROT_META.magician.color,
    rarity: 'common',
    effectKey: 'magician_record_cast',
    baseValue: 30,
  },
  {
    id: 'magician_space_vortex',
    tarotId: 'magician',
    tarotTitle: TAROT_META.magician.title,
    tarotHolder: TAROT_META.magician.holder,
    pathwayName: TAROT_META.magician.pathway,
    name: '门之裂隙牵引',
    description: '特技命中区域生成短暂空间旋涡，将周围敌人向中心拉扯并持续割裂。',
    accentColor: TAROT_META.magician.color,
    rarity: 'common',
    effectKey: 'magician_space_vortex',
    baseValue: 30,
  },
  {
    id: 'magician_door_mastery',
    tarotId: 'magician',
    tarotTitle: TAROT_META.magician.title,
    tarotHolder: TAROT_META.magician.holder,
    pathwayName: TAROT_META.magician.pathway,
    name: '星之钥匙回能',
    description: '灵性自动回复速度翻倍，特技冷却大幅缩短。',
    accentColor: TAROT_META.magician.color,
    rarity: 'common',
    effectKey: 'magician_door_mastery',
    baseValue: 22,
  },
];

export const RARITY_CONFIG: Record<
  Rarity,
  { label: string; mult: number; color: string; bg: string }
> = {
  common: { label: '普通 · 序列赐福', mult: 1.0, color: '#cfc4ad', bg: 'rgba(207,196,173,0.12)' },
  rare: { label: '稀有 · 灵界恩典', mult: 1.32, color: '#6ec4a8', bg: 'rgba(110,196,168,0.14)' },
  epic: { label: '史诗 · 源堡共鸣', mult: 1.65, color: '#e6b85c', bg: 'rgba(230,184,92,0.16)' },
  mythic: { label: '神话 · 真神注视', mult: 2.1, color: '#e0535f', bg: 'rgba(224,83,95,0.18)' },
};

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'vitality',
    name: '序列体质',
    subtitle: '+18 初始生命上限 / 级',
    description: '强化凡人之躯，承受更多来自黑夜与绯红的创伤。',
    maxLevel: 5,
    baseCost: 20,
    costStep: 18,
  },
  {
    id: 'spirituality',
    name: '灵性之海',
    subtitle: '+15 灵性上限与回复 / 级',
    description: '拓展灵性储备，更频繁地驱动空气弹与封印物秘术。',
    maxLevel: 4,
    baseCost: 22,
    costStep: 20,
  },
  {
    id: 'paper_stock',
    name: '怀中纸人',
    subtitle: '+1 闪避充能（最高+2）',
    description: '预备更多剪纸替身，危机时刻连续穿梭灵界。',
    maxLevel: 2,
    baseCost: 35,
    costStep: 45,
  },
  {
    id: 'potion_mastery',
    name: '扮演法消化',
    subtitle: '+9% 全伤害与 +4% 暴击 / 级',
    description: '深刻践行扮演守则，魔药消化速度与非凡威能同步飙升。',
    maxLevel: 5,
    baseCost: 25,
    costStep: 22,
  },
  {
    id: 'anchor_revive',
    name: '愚者的复活',
    subtitle: '+1 死而复生次数（最高2次）',
    description: '借助灰雾之上的奇迹，在致命伤瞬间以 50% 生命重返战场并清空失控值。',
    maxLevel: 2,
    baseCost: 45,
    costStep: 60,
  },
];

export const MADNESS_WHISPERS: string[] = [
  '“霍纳奇斯……弗雷格拉……”',
  '“不要直视神灵……”',
  '“单片眼镜在暗处折射出微光……”',
  '“赞美愚者……还是堕落造物主？”',
  '“你听见耳边的呓语了吗？”',
  '“谨防失控，紧守你的锚！”',
];

const SAVE_KEY = 'lotm_grayfog_abyss_save_v1';

export function loadMetaSave(): MetaSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MetaSave>;
      return {
        shards: typeof parsed.shards === 'number' ? parsed.shards : 40,
        bestChamber: typeof parsed.bestChamber === 'number' ? parsed.bestChamber : 0,
        bestSequence: typeof parsed.bestSequence === 'number' ? parsed.bestSequence : 9,
        runsCompleted: typeof parsed.runsCompleted === 'number' ? parsed.runsCompleted : 0,
        totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
        upgrades: {
          vitality: parsed.upgrades?.vitality ?? 0,
          spirituality: parsed.upgrades?.spirituality ?? 0,
          paper_stock: parsed.upgrades?.paper_stock ?? 0,
          potion_mastery: parsed.upgrades?.potion_mastery ?? 0,
          anchor_revive: parsed.upgrades?.anchor_revive ?? 0,
        },
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    shards: 40,
    bestChamber: 0,
    bestSequence: 9,
    runsCompleted: 0,
    totalKills: 0,
    upgrades: {
      vitality: 0,
      spirituality: 0,
      paper_stock: 0,
      potion_mastery: 0,
      anchor_revive: 0,
    },
  };
}

export function persistMetaSave(save: MetaSave): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

export function getUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export function rollRarity(chamber: number): Rarity {
  const r = Math.random();
  const bonus = chamber * 0.035;
  if (r < 0.07 + bonus * 0.5) return 'mythic';
  if (r < 0.24 + bonus) return 'epic';
  if (r < 0.58 + bonus) return 'rare';
  return 'common';
}
