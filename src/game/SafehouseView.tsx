import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  FlaskConical,
  GitBranch,
  Package,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import { gameAssets, getArtUrl } from './assets';
import { sound } from './audio';
import {
  PLAYABLE_PATHWAYS,
  SEFIROT_GROUPS,
  getPathwayDef,
  getSefirahGroup,
  getSequenceNode,
} from './pathways';
import {
  ConsumableId,
  PlayablePathwayId,
  PlayerProfile,
  SealedArtifactId,
  SefirahGroupId,
  WeaponId,
  ZoneId,
} from './types';
import {
  CONSUMABLES,
  ITEMS,
  SEALED_ARTIFACTS,
  WEAPONS,
  ZONES,
  getItemDef,
  getPotionRecipe,
} from './worldData';

interface NewGamePickerProps {
  onChoosePathway: (pathwayId: PlayablePathwayId) => void;
  onOpenCodex: () => void;
}

export const NewGameScreen: React.FC<NewGamePickerProps> = ({
  onChoosePathway,
  onOpenCodex,
}) => {
  const [groupId, setGroupId] = useState<SefirahGroupId>('sefirah_castle');
  const [selectedPw, setSelectedPw] = useState<PlayablePathwayId>('fool');

  useEffect(() => {
    gameAssets.preloadAll();
  }, []);

  const group = getSefirahGroup(groupId);
  const pathways = PLAYABLE_PATHWAYS.filter((p) => p.sefirahGroup === groupId);
  const currentPw = getPathwayDef(selectedPw);

  return (
    <div className="min-h-screen min-h-dvh w-full bg-[#0b0c10] px-3 py-5 sm:p-6 flex flex-col items-center justify-start sm:justify-center touch-pan-y">
      <div className="w-full max-w-5xl rounded-2xl border border-[#c8a258]/45 bg-[#12131a]/96 p-4 sm:p-7 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#c8a258]/25 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-[#c8a258]/55 bg-[radial-gradient(circle_at_50%_30%,#2c251c_0%,#111218_100%)] p-1 shadow-lg">
              <img
                src={getArtUrl('player_gentleman')}
                alt="欧洲维多利亚绅士主角"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-[11px] tracking-[0.26em] text-[#c8a258] uppercase">
                LORD OF THE MYSTERIES · EXTRACTION &amp; POTION RITUAL · v1.0.7
              </div>
              <h1 className="mt-1 font-serif text-2xl sm:text-4xl font-bold text-[#efe5d2]">
                灰雾深渊 · 诡秘搜猎与晋升
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#cfc4ad]/85">
                2.5D 欧式维多利亚迷雾街区「搜打撤」 × 坩埚调药 × 塔罗会交易 × 序列 9→0 仪式
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenCodex}
            className="flex items-center gap-1.5 rounded-lg border border-[#c8a258]/35 bg-[#1a1c24] px-3 py-1.5 text-xs text-[#e6c882] hover:border-[#f2c96b]"
          >
            <BookOpen className="h-3.5 w-3.5" /> 22条非凡途径星界图鉴
          </button>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold text-[#e6c882]">第一步：选择你的起始非凡途径（序列 9 起步，序列 4 起可安全转换邻近途径）</div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {SEFIROT_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGroupId(g.id);
                  setSelectedPw(g.pathways[0]);
                }}
                className="rounded-xl border px-3.5 py-2.5 text-left transition"
                style={{
                  borderColor: groupId === g.id ? g.accentColor : 'rgba(255,255,255,0.1)',
                  backgroundColor: groupId === g.id ? `${g.accentColor}1c` : 'rgba(22,23,30,0.85)',
                }}
              >
                <div className="font-serif text-sm font-bold" style={{ color: g.accentColor }}>
                  {g.name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#cfc4ad]/75">{g.aboveSequenceTitle}</div>
              </button>
            ))}
          </div>

          <p className="mt-2 text-xs text-[#73b3a5]">{group.description}</p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {pathways.map((pw) => {
              const active = selectedPw === pw.id;
              return (
                <button
                  key={pw.id}
                  type="button"
                  onClick={() => setSelectedPw(pw.id)}
                  className="flex flex-col justify-between rounded-xl border p-4 text-left transition"
                  style={{
                    borderColor: active ? pw.accentColor : 'rgba(200,162,88,0.22)',
                    backgroundColor: active ? `${pw.accentColor}18` : 'rgba(22,23,31,0.92)',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-lg font-bold text-[#efe5d2]">
                        {pw.emblem} {pw.name}
                      </span>
                      {active && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: `${pw.accentColor}2e`, color: pw.accentColor }}
                        >
                          已选择
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#cfc4ad]/85">{pw.summary}</p>
                    <div className="mt-2.5 rounded-lg bg-black/35 p-2 text-[11px]">
                      <span className="font-bold text-[#f2c96b]">专属破局技：</span>
                      <span className="text-[#efe5d2]">{pw.signatureSkillName}</span>
                    </div>
                  </div>
                  <div className="mt-3 border-t border-white/10 pt-2 text-[11px] flex justify-between">
                    <span className="text-[#cfc4ad]/70">序列9：{pw.sequences[0].name}</span>
                    <span style={{ color: pw.accentColor }}>序列0：「{pw.deityName}」</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#c8a258]/25 pt-4">
          <div className="text-xs text-[#cfc4ad]/80">
            服食初始魔药后进入 <strong className="text-[#efe5d2]">灰雾之上安全屋</strong>，可随时存档继续你的成神之路。
          </div>
          <button
            type="button"
            onClick={() => {
              sound.boonChime();
              onChoosePathway(selectedPw);
            }}
            className="flex items-center gap-2 rounded-xl border border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] px-7 py-3 font-serif text-base font-bold text-[#efe5d2] shadow-lg hover:brightness-115"
          >
            <Play className="h-4 w-4 fill-current" />
            服食序列9「{currentPw.sequences[0].name}」魔药 · 进入灰雾
          </button>
        </div>
      </div>
    </div>
  );
};

interface SafehouseViewProps {
  profile: PlayerProfile;
  initialTab?: 'deploy' | 'cauldron' | 'loadout' | 'tarot';
  onCloseModal?: () => void;
  onStartRaid: (zoneId: ZoneId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onEquipArtifact: (id: SealedArtifactId | null) => void;
  onBuyConsumable: (id: ConsumableId) => void;
  onBuyItem: (itemId: string) => void;
  onBuyArtifact: (id: SealedArtifactId) => void;
  onSellItem: (itemId: string, all?: boolean) => void;
  onSellAllRelics: () => void;
  onStartRitual: (targetPathwayId: PlayablePathwayId, switchType: 'same' | 'neighbor' | 'forbidden') => void;
  onOpenCodex: () => void;
  onResetProfile: () => void;
}

export const SafehouseView: React.FC<SafehouseViewProps> = ({
  profile,
  initialTab = 'deploy',
  onCloseModal,
  onStartRaid,
  onSelectWeapon,
  onEquipArtifact,
  onBuyConsumable,
  onBuyItem,
  onBuyArtifact,
  onSellItem,
  onSellAllRelics,
  onStartRitual,
  onOpenCodex,
  onResetProfile,
}) => {
  const [tab, setTab] = useState<'deploy' | 'cauldron' | 'loadout' | 'tarot'>(initialTab);
  const [selectedZone, setSelectedZone] = useState<ZoneId>('tingen_alleys');
  const [cauldronTargetPw, setCauldronTargetPw] = useState<PlayablePathwayId>(profile.pathwayId);
  const [showForbiddenCauldron, setShowForbiddenCauldron] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const curPw = getPathwayDef(profile.pathwayId);
  const curSeq = getSequenceNode(profile.pathwayId, profile.sequenceLevel);
  const curGroup = getSefirahGroup(curPw.sefirahGroup);

  const nextSeqLevel = Math.max(0, profile.sequenceLevel - 1);
  const canSwitchNow = profile.sequenceLevel > 0 && nextSeqLevel <= curGroup.switchFromSeq;
  const activeCauldronPwId: PlayablePathwayId = canSwitchNow ? cauldronTargetPw : profile.pathwayId;
  const activeCauldronPw = getPathwayDef(activeCauldronPwId);
  const targetSeqNode = getSequenceNode(activeCauldronPwId, nextSeqLevel);
  const recipe = getPotionRecipe(activeCauldronPwId, nextSeqLevel);

  const switchType: 'same' | 'neighbor' | 'forbidden' =
    activeCauldronPwId === profile.pathwayId
      ? 'same'
      : activeCauldronPw.sefirahGroup === curPw.sefirahGroup
        ? 'neighbor'
        : 'forbidden';

  const ownedMain = profile.stash[recipe.mainItemId] ?? 0;
  const ownedSupp = profile.stash[recipe.suppItemId] ?? 0;
  const bossReqOk =
    !targetSeqNode.requiredBossId ||
    profile.clearedBosses.includes(targetSeqNode.requiredBossId) ||
    profile.clearedBosses.includes('boss_amon') ||
    profile.clearedBosses.includes('boss_true_creator');
  const digestionOk = profile.digestion >= 100;
  const readyToAscend =
    profile.sequenceLevel > 0 &&
    digestionOk &&
    ownedMain >= recipe.mainCount &&
    ownedSupp >= recipe.suppCount &&
    bossReqOk;

  const stashEntries = (Object.entries(profile.stash) as [string, number][]).filter(
    ([, qty]) => qty > 0
  );

  const relicTotalValue = stashEntries.reduce((sum, [id, qty]) => {
    const def = getItemDef(id);
    return def.category === 'relic' ? sum + def.sellPrice * qty : sum;
  }, 0);

  useEffect(() => {
    gameAssets.preloadAll();
  }, []);

  return (
    <div className="min-h-screen min-h-dvh w-full bg-[#0b0c10] text-[#efe5d2] pb-12 touch-pan-y">
      <div className="mx-auto w-full max-w-6xl p-3 sm:p-5">
        {/* Top Safe House Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c8a258]/40 bg-[#12131a]/95 p-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div
              className="relative flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border p-0.5 shadow-lg"
              style={{
                borderColor: `${curPw.accentColor}88`,
                background: 'radial-gradient(circle at 50% 30%, #2c251c 0%, #111218 100%)',
              }}
            >
              <img
                src={getArtUrl('player_gentleman')}
                alt="欧洲维多利亚绅士主角"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded px-2 py-0.5 font-mono text-xs font-bold"
                  style={{ backgroundColor: `${curPw.accentColor}26`, color: curPw.accentColor }}
                >
                  {profile.sequenceLevel === 0 ? '真神 · 序列 0' : `序列 ${profile.sequenceLevel}`}
                </span>
                <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#efe5d2]">
                  {curSeq.name} · {curPw.name}
                </h1>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#cfc4ad]/80">
                <span>消化度：{profile.digestion}%</span>
                <span>·</span>
                <span>撤离 {profile.stats.extractions}/{profile.stats.raids} 次</span>
                <span>·</span>
                <span>仪式完成 {profile.stats.ritualsCompleted} 阶</span>
                <span>·</span>
                <span className="font-mono text-[#c8a258]/80">v1.0.7</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#f2c96b]/45 bg-[#f2c96b]/12 px-3.5 py-2 font-mono text-sm font-bold text-[#f2c96b]">
              <Coins className="h-4 w-4" /> £ {profile.gold}
            </div>
            {onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className="flex items-center gap-1.5 rounded-xl border border-[#f2c96b] bg-[#2a2115] px-3.5 py-2 text-xs font-bold text-[#fff3d2] shadow hover:bg-[#3a2d1b]"
              >
                返回据点大厅
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCodex}
              className="flex items-center gap-1.5 rounded-xl border border-[#c8a258]/35 bg-[#1a1c24] px-3 py-2 text-xs text-[#e6c882] hover:border-[#f2c96b]"
            >
              <BookOpen className="h-3.5 w-3.5" /> 22途径图鉴
            </button>
            <button
              type="button"
              onClick={onResetProfile}
              title="重新选择起始途径"
              className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#1a1c24] px-3 py-2 text-xs text-[#cfc4ad]/75 hover:border-[#e0535f] hover:text-[#ff8f99]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 重开
            </button>
          </div>
        </div>

        {/* 4 Main Safe House Tabs */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <TabBtn
            active={tab === 'deploy'}
            onClick={() => setTab('deploy')}
            icon={<Compass className="h-4 w-4" />}
            label="出征行动（搜打撤）"
            color="#e08a3c"
          />
          <TabBtn
            active={tab === 'cauldron'}
            onClick={() => setTab('cauldron')}
            icon={<FlaskConical className="h-4 w-4" />}
            label={readyToAscend ? '魔药坩埚 · 可晋升!' : '魔药坩埚与晋升'}
            color="#f2c96b"
            highlight={readyToAscend}
          />
          <TabBtn
            active={tab === 'loadout'}
            onClick={() => setTab('loadout')}
            icon={<Package className="h-4 w-4" />}
            label="行囊、封印物与仓库"
            color="#73b3a5"
          />
          <TabBtn
            active={tab === 'tarot'}
            onClick={() => setTab('tarot')}
            icon={<ShoppingBag className="h-4 w-4" />}
            label={relicTotalValue > 0 ? `塔罗会交易 (+£${relicTotalValue})` : '塔罗会交易桌'}
            color="#c8a258"
          />
        </div>

        {/* ===================== TAB 1: DEPLOY / EXPEDITION ===================== */}
        {tab === 'deploy' && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* 4 Exploration Maps */}
            <div className="space-y-2.5 lg:col-span-8">
              <div className="text-xs font-bold text-[#e6c882]">选择外出搜猎区域（2560×1760 自由探索地图 · 4秒守点撤离）</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ZONES.map((z) => {
                  const active = selectedZone === z.id;
                  const cleared = profile.clearedBosses.includes(z.bossId);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setSelectedZone(z.id)}
                      className="flex flex-col justify-between rounded-xl border p-4 text-left transition"
                      style={{
                        borderColor: active ? z.accentColor : 'rgba(200,162,88,0.22)',
                        backgroundColor: active ? `${z.accentColor}16` : 'rgba(20,21,28,0.92)',
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif text-lg font-bold text-[#efe5d2]">{z.name}</span>
                          <span
                            className="rounded px-2 py-0.5 text-[10px] font-bold"
                            style={{ backgroundColor: `${z.accentColor}26`, color: z.accentColor }}
                          >
                            {z.recommendedSeq}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#cfc4ad]/85">{z.description}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
                        <span className="text-[#ff8f99]">首领：{z.bossName}</span>
                        {cleared && (
                          <span className="flex items-center gap-0.5 text-[#6ec4a8]">
                            <CheckCircle2 className="h-3 w-3" /> 已讨伐
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Briefing & Launch Panel */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#c8a258]/35 bg-[#14151e] p-4 lg:col-span-4">
              <div className="space-y-3">
                <div className="font-serif text-base font-bold text-[#f2c96b]">本趟行动简报</div>

                {/* Current Acting Method Goal */}
                {profile.sequenceLevel > 0 ? (
                  <div className="rounded-xl border border-[#c8a258]/25 bg-black/35 p-3 text-xs">
                    <div className="flex justify-between font-bold text-[#e6c882]">
                      <span>当前扮演消化</span>
                      <span className="font-mono">{profile.digestion}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/70">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${profile.digestion}%`, backgroundColor: curPw.accentColor }}
                      />
                    </div>
                    <div className="mt-2 text-[#efe5d2]">扮演任务：{curSeq.actingTaskLabel}</div>
                    <div className="mt-1 text-[11px] text-[#73b3a5]">
                      下阶所需主材：{getItemDef(recipe.mainItemId).name}（已有 {ownedMain}/{recipe.mainCount}）
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#f2c96b]/50 bg-[#f2c96b]/10 p-3 text-xs text-[#f2c96b]">
                    <Crown className="mb-1 h-4 w-4" /> 你已登临序列 0 真神「{curSeq.name}」，可前往星界神座废墟讨伐堕落造物主投影！
                  </div>
                )}

                {/* Loadout Summary */}
                <div className="rounded-xl border border-white/10 bg-[#1a1c26] p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#cfc4ad]/70">主武装</span>
                    <span className="font-bold text-[#efe5d2]">
                      {WEAPONS.find((w) => w.id === profile.weaponId)?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#cfc4ad]/70">封印物</span>
                    <span className="font-bold text-[#e08a3c]">
                      {profile.equippedArtifactId
                        ? SEALED_ARTIFACTS.find((a) => a.id === profile.equippedArtifactId)?.name
                        : '未携带'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#cfc4ad]/70">随身道具</span>
                    <span className="font-mono text-[#73b3a5]">
                      阳炎×{profile.consumables.sun_charm} · 药剂×{profile.consumables.calm_potion} · 纸人×
                      {profile.consumables.paper_pack}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] leading-relaxed text-[#cfc4ad]/75">
                  💡 提示：进图后按 <strong>G</strong>（灵摆）定位主材与撤离门，按 <strong>V</strong>（灵视）发现隐身怨灵与隐秘秘匣；稀有主材会自动存入 <strong>灰雾安全箱（阵亡不掉）</strong>。
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartRaid(selectedZone)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] py-3.5 font-serif text-base font-bold tracking-widest text-[#efe5d2] shadow-lg hover:brightness-115 active:scale-98"
              >
                <Play className="h-4 w-4 fill-current" />
                潜入「{ZONES.find((z) => z.id === selectedZone)?.name}」
              </button>
            </div>
          </div>
        )}

        {/* ===================== TAB 2: POTION CAULDRON & ASCENSION ===================== */}
        {tab === 'cauldron' && (
          <div className="mt-4 space-y-4">
            {/* Sequence 9 -> 0 Visual Lineage Bar */}
            <div className="rounded-2xl border border-[#c8a258]/35 bg-[#14151e] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-serif text-sm font-bold text-[#f2c96b]">序列 9 → 0 成神履历</span>
                <span className="text-xs text-[#73b3a5]">
                  {canSwitchNow
                    ? `已达半神门槛！可在【${curGroup.name}】3条邻近途径间安全转换`
                    : '序列 4 半神起解锁同源质邻近途径安全转换'}
                </span>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-1">
                {[9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((lvl) => {
                  const done = profile.lineage.find((l) => l.level === lvl);
                  const isNext = lvl === nextSeqLevel && profile.sequenceLevel > 0;
                  return (
                    <div key={lvl} className="flex min-w-[68px] flex-1 flex-col items-center">
                      <div
                        className="flex h-8 w-full items-center justify-center rounded-lg border font-mono text-xs font-bold"
                        style={{
                          borderColor: isNext ? '#f2c96b' : done ? done.accentColor : 'rgba(255,255,255,0.1)',
                          backgroundColor: isNext
                            ? 'rgba(242,201,107,0.2)'
                            : done
                              ? `${done.accentColor}22`
                              : 'rgba(14,15,20,0.8)',
                          color: isNext ? '#f2c96b' : done ? '#efe5d2' : 'rgba(255,255,255,0.3)',
                        }}
                      >
                        {lvl === 0 ? '👑0' : `S${lvl}`}
                        {done?.switched && <span className="ml-0.5 text-[10px] text-[#73b3a5]">⇄</span>}
                      </div>
                      <span className="mt-1 truncate max-w-[72px] text-[10px] text-[#cfc4ad]/80">
                        {done ? done.sequenceName : isNext ? '下一阶' : lvl === 4 ? '可转途' : `序列${lvl}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {profile.sequenceLevel === 0 ? (
              <div className="rounded-2xl border border-[#f2c96b]/55 bg-[#1a1712] p-6 text-center">
                <Crown className="mx-auto h-10 w-10 text-[#f2c96b]" />
                <h2 className="mt-2 font-serif text-2xl font-bold text-[#f2c96b]">
                  你已登临真神宝座 · 序列 0「{curSeq.name}」
                </h2>
                <p className="mt-1 text-xs text-[#cfc4ad]">
                  你已掌握本途径终极权柄，前往【星界神座废墟】以真神之姿讨伐堕落造物主投影吧！
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left: Target Pathway Switcher (Unlocked at Seq 4..0!) */}
                <div className="space-y-3 rounded-2xl border border-[#c8a258]/35 bg-[#14151e] p-4 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-sm font-bold text-[#efe5d2]">
                      目标配方：晋升序列 {nextSeqLevel}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-[#73b3a5]">
                      <GitBranch className="h-3.5 w-3.5" />
                      {canSwitchNow ? '可自由转途' : '序列4解锁转途'}
                    </span>
                  </div>

                  {/* Same + Neighboring Pathways */}
                  <div className="space-y-2">
                    {curGroup.pathways.map((pid) => {
                      const pw = getPathwayDef(pid);
                      const node = getSequenceNode(pid, nextSeqLevel);
                      const locked = !canSwitchNow && pid !== profile.pathwayId;
                      const active = activeCauldronPwId === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          disabled={locked}
                          onClick={() => setCauldronTargetPw(pid)}
                          className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                            locked ? 'opacity-45 cursor-not-allowed' : ''
                          }`}
                          style={{
                            borderColor: active ? pw.accentColor : 'rgba(255,255,255,0.1)',
                            backgroundColor: active ? `${pw.accentColor}1c` : 'rgba(20,21,28,0.85)',
                          }}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold">
                              <span style={{ color: pw.accentColor }}>{pw.emblem} {pw.name}</span>
                              {pid !== profile.pathwayId && (
                                <span className="rounded bg-[#73b3a5]/20 px-1.5 py-0.5 text-[10px] text-[#9be0d0]">
                                  邻近安全转途
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-serif text-sm font-bold text-[#efe5d2]">
                              序列{node.level} · {node.name}（{node.abilityName}）
                            </div>
                          </div>
                          {locked && <span className="text-[10px] text-[#cfc4ad]/60">序列4解锁</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Forbidden Cross-Group Switch Toggle (at Seq 4..0) */}
                  {canSwitchNow && (
                    <div className="border-t border-[#e04652]/25 pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowForbiddenCauldron((v) => !v)}
                        className="flex w-full items-center justify-between text-xs text-[#ff8f99] hover:text-[#ff5c6a]"
                      >
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" /> 禁忌 · 非邻近跨组强行转途
                        </span>
                        <span>{showForbiddenCauldron ? '收起' : '展开'}</span>
                      </button>
                      {showForbiddenCauldron && (
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          {PLAYABLE_PATHWAYS.filter((p) => p.sefirahGroup !== curPw.sefirahGroup).map((pw) => (
                            <button
                              key={pw.id}
                              type="button"
                              onClick={() => setCauldronTargetPw(pw.id)}
                              className="rounded-lg border p-2 text-left text-[11px] transition"
                              style={{
                                borderColor: activeCauldronPwId === pw.id ? '#ff5c6a' : 'rgba(224,70,82,0.28)',
                                backgroundColor: activeCauldronPwId === pw.id ? 'rgba(224,70,82,0.22)' : 'rgba(30,14,18,0.8)',
                              }}
                            >
                              <div className="font-bold text-[#ff8f99]">{pw.name}</div>
                              <div className="text-[#efe5d2]">S{nextSeqLevel} {getSequenceNode(pw.id, nextSeqLevel).name}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right: Cauldron Ingredients & Start Ritual */}
                <div className="flex flex-col justify-between rounded-2xl border border-[#f2c96b]/40 bg-[#14151e] p-5 lg:col-span-7">
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-[#c8a258]">魔药坩埚 · 调配清单</div>
                        <h3 className="mt-0.5 font-serif text-2xl font-bold text-[#efe5d2]">
                          序列 {targetSeqNode.level} · 「{targetSeqNode.name}」魔药
                        </h3>
                      </div>
                      <span
                        className="rounded-lg px-2.5 py-1 text-xs font-bold"
                        style={{ backgroundColor: `${activeCauldronPw.accentColor}26`, color: activeCauldronPw.accentColor }}
                      >
                        {targetSeqNode.tierLabel}
                      </span>
                    </div>

                    <div className="mt-3 rounded-xl border border-white/10 bg-black/35 p-3 text-xs">
                      <div className="font-bold text-[#f2c96b]">晋升后习得：【{targetSeqNode.abilityName}】</div>
                      <p className="mt-1 text-[#efe5d2]/90">{targetSeqNode.abilityDesc}</p>
                    </div>

                    {/* 4-Step Real Potion Checklist */}
                    <div className="mt-3.5 space-y-2 text-xs">
                      <CheckRow
                        ok={digestionOk}
                        title={`1. 当前魔药扮演消化（${profile.digestion}% / 100%）`}
                        sub={`扮演任务：${curSeq.actingTaskLabel}`}
                      />
                      <CheckRow
                        ok={ownedMain >= recipe.mainCount}
                        title={`2. 主材料：${getItemDef(recipe.mainItemId).name}（${ownedMain} / ${recipe.mainCount}）`}
                        sub={getItemDef(recipe.mainItemId).description}
                      />
                      <CheckRow
                        ok={ownedSupp >= recipe.suppCount}
                        title={`3. 辅助材料：${getItemDef(recipe.suppItemId).name}（${ownedSupp} / ${recipe.suppCount}）`}
                        sub="可通过外出搜刮或在【塔罗会交易桌】购买补齐"
                        action={
                          ownedSupp < recipe.suppCount ? (
                            <button
                              type="button"
                              onClick={() => setTab('tarot')}
                              className="rounded border border-[#c8a258] bg-[#c8a258]/20 px-2 py-1 text-[11px] font-bold text-[#f2c96b]"
                            >
                              去塔罗会买
                            </button>
                          ) : undefined
                        }
                      />
                      {targetSeqNode.ritualNote && (
                        <CheckRow
                          ok={bossReqOk}
                          title={`4. 高序列晋升仪式前置`}
                          sub={targetSeqNode.ritualNote}
                        />
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!readyToAscend}
                    onClick={() => onStartRitual(activeCauldronPwId, switchType)}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl border py-3.5 font-serif text-base font-bold transition ${
                      readyToAscend
                        ? 'border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] text-[#efe5d2] shadow-lg hover:brightness-115'
                        : 'border-white/10 bg-black/40 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    {readyToAscend
                      ? `投入材料调配 · 启动序列 ${targetSeqNode.level} 晋升仪式`
                      : '请先满足上方消化度与魔药材料条件'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================== TAB 3: LOADOUT, ARTIFACTS & STASH ===================== */}
        {tab === 'loadout' && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Weapons & Sealed Artifacts */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-[#c8a258]/30 bg-[#14151e] p-4">
                <div className="mb-2.5 flex items-center gap-2 font-serif text-sm font-bold text-[#f2c96b]">
                  <Swords className="h-4 w-4" /> 主武装切换
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {WEAPONS.map((w) => {
                    const active = profile.weaponId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onSelectWeapon(w.id)}
                        className="rounded-xl border p-3 text-left transition"
                        style={{
                          borderColor: active ? w.accentColor : 'rgba(255,255,255,0.1)',
                          backgroundColor: active ? `${w.accentColor}1c` : 'rgba(20,21,28,0.85)',
                        }}
                      >
                        <div className="font-serif text-sm font-bold text-[#efe5d2]">{w.name}</div>
                        <div className="mt-1 text-[11px] text-[#cfc4ad]/80">{w.pathwayHint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#c8a258]/30 bg-[#14151e] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-2 font-serif text-sm font-bold text-[#e08a3c]">
                    <Shield className="h-4 w-4" /> 封印物佩戴（双刃剑正负效果）
                  </span>
                  {profile.equippedArtifactId && (
                    <button
                      type="button"
                      onClick={() => onEquipArtifact(null)}
                      className="text-xs text-[#cfc4ad] hover:text-[#efe5d2]"
                    >
                      卸下当前封印物
                    </button>
                  )}
                </div>
                {profile.ownedArtifacts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-[#cfc4ad]/70">
                    尚未拥有封印物，可前往【塔罗会交易桌】用金镑换取（如「蠕动的饥饿」「0-08 仿品」）。
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {SEALED_ARTIFACTS.filter((a) => profile.ownedArtifacts.includes(a.id)).map((art) => {
                      const eq = profile.equippedArtifactId === art.id;
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => onEquipArtifact(eq ? null : art.id)}
                          className="rounded-xl border p-3 text-left transition"
                          style={{
                            borderColor: eq ? art.accentColor : 'rgba(255,255,255,0.1)',
                            backgroundColor: eq ? `${art.accentColor}1e` : 'rgba(20,21,28,0.85)',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-serif text-sm font-bold text-[#efe5d2]">{art.name}</span>
                            {eq && <span className="text-[10px] font-bold text-[#f2c96b]">已佩戴</span>}
                          </div>
                          <div className="mt-1 text-[11px] text-[#6ec4a8]">增益：{art.buffText}</div>
                          <div className="mt-1 text-[11px] text-[#ff8f99]">{art.drawbackText}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Gray Fog Stash */}
            <div className="rounded-2xl border border-[#c8a258]/30 bg-[#14151e] p-4 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-serif text-sm font-bold text-[#efe5d2]">灰雾仓库（永久保存）</span>
                {relicTotalValue > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllRelics}
                    className="rounded-lg border border-[#f2c96b] bg-[#f2c96b]/18 px-2.5 py-1 text-xs font-bold text-[#f2c96b]"
                  >
                    一键出售战利品 +£{relicTotalValue}
                  </button>
                )}
              </div>

              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {stashEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#cfc4ad]/60">
                    仓库空空如也，快去迷雾街区搜刮魔药材料与古董吧！
                  </div>
                ) : (
                  stashEntries.map(([itemId, qty]) => {
                      const def = getItemDef(itemId);
                      return (
                        <div
                          key={itemId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1a1c26] p-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold" style={{ color: def.color }}>
                              <span>{def.icon}</span>
                              <span className="truncate">{def.name}</span>
                              <span className="font-mono text-[#efe5d2]">×{qty}</span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#cfc4ad]/70">{def.description}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSellItem(itemId)}
                            className="shrink-0 rounded-lg border border-[#f2c96b]/45 bg-[#f2c96b]/12 px-2.5 py-1 font-mono text-[11px] text-[#f2c96b] hover:bg-[#f2c96b]/25"
                          >
                            售 £{def.sellPrice}
                          </button>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 4: TAROT CLUB TRADING TABLE ===================== */}
        {tab === 'tarot' && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Consumables & Materials */}
            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-[#c8a258]/30 bg-[#14151e] p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="font-serif text-sm font-bold text-[#f2c96b]">
                    「太阳」与「魔术师」补给 · 战前符咒与药剂
                  </span>
                  {relicTotalValue > 0 && (
                    <button
                      type="button"
                      onClick={onSellAllRelics}
                      className="rounded-lg border border-[#f2c96b] bg-[#f2c96b]/18 px-2.5 py-1 text-xs font-bold text-[#f2c96b]"
                    >
                      变卖仓库战利品 +£{relicTotalValue}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {CONSUMABLES.map((c) => {
                    const count = profile.consumables[c.id] ?? 0;
                    const canBuy = profile.gold >= c.price;
                    return (
                      <div key={c.id} className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#1a1c26] p-3 text-xs">
                        <div>
                          <div className="flex justify-between font-bold" style={{ color: c.color }}>
                            <span>{c.name}</span>
                            <span className="font-mono text-[#efe5d2]">×{count}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#cfc4ad]/80">{c.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyConsumable(c.id)}
                          className={`mt-2.5 rounded-lg border py-1.5 font-mono text-xs font-bold ${
                            canBuy
                              ? 'border-[#f2c96b] bg-[#f2c96b]/16 text-[#f2c96b] hover:bg-[#f2c96b]/28'
                              : 'border-white/10 text-white/30'
                          }`}
                        >
                          购入 £{c.price}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#c8a258]/30 bg-[#14151e] p-4">
                <div className="mb-2.5 font-serif text-sm font-bold text-[#73b3a5]">
                  「倒吊人」与「正义」材料交易 · 魔药辅材与非凡特性
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ITEMS.filter((i) => i.buyPrice).map((item) => {
                    const canBuy = profile.gold >= (item.buyPrice ?? 999);
                    const owned = profile.stash[item.id] ?? 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1a1c26] p-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold truncate" style={{ color: item.color }}>
                            {item.icon} {item.name} <span className="font-mono text-[#cfc4ad]/70">(有 {owned})</span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-[#cfc4ad]/70">{item.description}</div>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyItem(item.id)}
                          className={`shrink-0 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold ${
                            canBuy
                              ? 'border-[#f2c96b] bg-[#f2c96b]/16 text-[#f2c96b] hover:bg-[#f2c96b]/28'
                              : 'border-white/10 text-white/30'
                          }`}
                        >
                          £{item.buyPrice}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sealed Artifacts Shop */}
            <div className="rounded-2xl border border-[#e08a3c]/40 bg-[#14151e] p-4 lg:col-span-5">
              <div className="mb-3 font-serif text-sm font-bold text-[#e08a3c]">
                灰雾黑市 · 稀世封印物拍卖（自带双刃剑副作用）
              </div>
              <div className="space-y-2.5">
                {SEALED_ARTIFACTS.map((art) => {
                  const owned = profile.ownedArtifacts.includes(art.id);
                  const canBuy = !owned && profile.gold >= art.price;
                  return (
                    <div key={art.id} className="rounded-xl border border-white/10 bg-[#1a1c26] p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-serif text-sm font-bold text-[#efe5d2]">{art.name}</span>
                          <span className="ml-2 font-mono text-[10px] text-[#cfc4ad]/60">{art.code}</span>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyArtifact(art.id)}
                          className={`rounded-lg border px-3 py-1 font-mono text-xs font-bold ${
                            owned
                              ? 'border-[#6ec4a8]/40 text-[#6ec4a8]'
                              : canBuy
                                ? 'border-[#f2c96b] bg-[#f2c96b]/18 text-[#f2c96b] hover:bg-[#f2c96b]/30'
                                : 'border-white/10 text-white/30'
                          }`}
                        >
                          {owned ? '已收藏' : `£${art.price}`}
                        </button>
                      </div>
                      <div className="mt-1.5 text-[11px] text-[#6ec4a8]">增益：{art.buffText}</div>
                      <div className="mt-1 text-[11px] text-[#ff8f99]">{art.drawbackText}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const TabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  color: string;
  highlight?: boolean;
}> = ({ active, onClick, icon, label, color, highlight }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-bold transition"
    style={{
      borderColor: active ? color : highlight ? '#f2c96b' : 'rgba(200,162,88,0.22)',
      backgroundColor: active ? `${color}22` : highlight ? 'rgba(242,201,107,0.14)' : 'rgba(20,21,28,0.9)',
      color: active || highlight ? '#efe5d2' : '#cfc4ad',
    }}
  >
    <span style={{ color }}>{icon}</span>
    <span className="truncate">{label}</span>
  </button>
);

const CheckRow: React.FC<{
  ok: boolean;
  title: string;
  sub: string;
  action?: React.ReactNode;
}> = ({ ok, title, sub, action }) => (
  <div
    className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
    style={{
      borderColor: ok ? 'rgba(110,196,168,0.45)' : 'rgba(255,255,255,0.1)',
      backgroundColor: ok ? 'rgba(110,196,168,0.1)' : 'rgba(20,21,28,0.85)',
    }}
  >
    <div>
      <div className={`font-bold ${ok ? 'text-[#6ec4a8]' : 'text-[#efe5d2]'}`}>
        {ok ? '✓ ' : '○ '}
        {title}
      </div>
      <div className="mt-0.5 text-[11px] text-[#cfc4ad]/75">{sub}</div>
    </div>
    {action}
  </div>
);
