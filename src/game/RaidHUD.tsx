import React from 'react';
import {
  AlertTriangle,
  Backpack,
  CheckCircle2,
  Compass,
  Crosshair,
  Eye,
  Gamepad2,
  Keyboard,
  Lock,
  Pause,
  Play,
  Shield,
  Skull,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ConsumableId,
  ControlMode,
  RaidOutcome,
  RaidSnapshot,
} from './types';
import { CONSUMABLES, WEAPONS, getArtifactDef, getItemDef } from './worldData';

interface RaidHUDProps {
  snap: RaidSnapshot;
  muted: boolean;
  controlMode: ControlMode;
  showTouchOverlay: boolean;
  showBagModal: boolean;
  onToggleBag: () => void;
  onToggleMute: () => void;
  onToggleControlMode: () => void;
  onToggleAutoAttack: () => void;
  onToggleSpiritVision: () => void;
  onTriggerPendulum: () => void;
  onTriggerContext: () => void;
  onUseConsumable: (id: ConsumableId) => void;
  onMoveToSecure: (uid: string) => void;
  onMoveFromSecure: (uid: string) => void;
  onDropItem: (uid: string) => void;
  onPause: () => void;
  onResume: () => void;
  onAbort: () => void;
}

export const RaidHUD: React.FC<RaidHUDProps> = ({
  snap,
  muted,
  controlMode,
  showTouchOverlay,
  showBagModal,
  onToggleBag,
  onToggleMute,
  onToggleControlMode,
  onToggleAutoAttack,
  onToggleSpiritVision,
  onTriggerPendulum,
  onTriggerContext,
  onUseConsumable,
  onMoveToSecure,
  onMoveFromSecure,
  onDropItem,
  onPause,
  onResume,
  onAbort,
}) => {
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const spPct = Math.max(0, Math.min(100, (snap.spirit / Math.max(1, snap.maxSpirit)) * 100));
  const weapon = WEAPONS.find((w) => w.id === snap.weaponId) ?? WEAPONS[0];
  const art = snap.artifactId ? getArtifactDef(snap.artifactId) : null;
  const mins = Math.floor(snap.erosionSec / 60);
  const secs = String(snap.erosionSec % 60).padStart(2, '0');

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-4 select-none">
        {/* Top Row */}
        <div className="flex items-start justify-between gap-1.5 sm:gap-2">
          {/* Top-Left Vital & Acting Plaque */}
          <div className="w-[158px] sm:w-72 rounded-xl border border-[#c8a258]/35 bg-[#101116]/90 px-2.5 py-1.5 sm:px-3 sm:py-2.5 shadow-xl backdrop-blur-md">
            <div className="mb-1 flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <span
                  className="shrink-0 rounded px-1 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold"
                  style={{ backgroundColor: `${snap.pathwayColor}2a`, color: snap.pathwayColor }}
                >
                  {snap.sequenceLevel === 0 ? '真神0' : `S${snap.sequenceLevel}`}
                </span>
                <span className="truncate font-serif text-xs sm:text-sm font-bold text-[#efe5d2]">
                  {snap.sequenceName}
                </span>
              </div>
              {snap.marionetteCount > 0 && (
                <span className="rounded bg-[#c8a258]/20 px-1 py-0.5 text-[9px] sm:text-[10px] font-bold text-[#f2c96b]">
                  偶×{snap.marionetteCount}
                </span>
              )}
            </div>

            {/* HP */}
            <div className="mb-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#cfc4ad]">生命</span>
                <span className="font-mono text-[#efe5d2]">{snap.hp}/{snap.maxHp}</span>
              </div>
              <div className="h-1.5 sm:h-2 overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{ width: `${hpPct}%`, background: 'linear-gradient(90deg, #8e1e29, #d9414e)' }}
                />
              </div>
            </div>

            {/* Spirit */}
            <div className="mb-1">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#9be0d0]">灵性{snap.spiritVisionOn ? '·视' : ''}</span>
                <span className="font-mono text-[#cfc4ad]">{snap.spirit}/{snap.maxSpirit}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{ width: `${spPct}%`, background: 'linear-gradient(90deg, #2d6e66, #73b3a5)' }}
                />
              </div>
            </div>

            {/* Madness */}
            <div className="mb-1">
              <div className="flex justify-between text-[10px]">
                <span className={snap.madness >= 65 ? 'font-bold text-[#ff6b78]' : 'text-[#c8a258]'}>
                  失控
                </span>
                <span className="font-mono text-[#cfc4ad]">{snap.madness}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${snap.madness}%`,
                    background: snap.madness >= 70 ? '#e04652' : '#e08a3c',
                  }}
                />
              </div>
            </div>

            {/* Acting Method & Digestion */}
            {snap.sequenceLevel > 0 && (
              <div className="rounded-lg bg-black/40 px-1.5 py-0.5 text-[10px]">
                <div className="flex justify-between text-[#f2c96b]">
                  <span className="truncate">{snap.actingTaskLabel}</span>
                  <span className="ml-1 shrink-0 font-mono">{snap.digestion}%</span>
                </div>
              </div>
            )}

            {/* Artifact Drawback Timer */}
            {art && snap.artifactTimer > 0 && (
              <div className="mt-1 flex items-center justify-between rounded bg-[#2b1015] px-1.5 py-0.5 text-[10px] text-[#ff8f99]">
                <span className="flex items-center gap-0.5 truncate">
                  <AlertTriangle className="h-3 w-3 shrink-0" /> {art.name}
                </span>
                <span className="font-mono font-bold">{snap.artifactTimer}s</span>
              </div>
            )}
          </div>

          {/* Center Boss Bar */}
          <div className="hidden flex-1 flex-col items-center md:flex">
            {snap.boss && (
              <div className="w-full max-w-md rounded-xl border border-[#e04652]/65 bg-[#140c0f]/92 px-4 py-2 shadow-2xl">
                <div className="mb-1 flex justify-between text-xs font-bold">
                  <span className="font-serif text-[#efe5d2]">{snap.boss.name}</span>
                  <span className="font-mono text-[#ff8f99]">
                    {snap.boss.hp}/{snap.boss.maxHp}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-black/70">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100}%`,
                      background: 'linear-gradient(90deg, #8c1623, #e04652, #f2b84b)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Top-Right Zone Info, Erosion Timer & Controls (Minimap sits directly below!) */}
          <div className="pointer-events-auto flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[#c8a258]/35 bg-[#101116]/90 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs shadow-xl backdrop-blur-md">
              <div className="text-right">
                <div className="font-serif font-bold text-[#efe5d2]">{snap.zoneName}</div>
                <div className={`font-mono text-[9px] sm:text-[10px] ${snap.erosionLevel >= 2 ? 'text-[#ff6b78]' : 'text-[#c8a258]'}`}>
                  侵蚀 {mins}:{secs}
                </div>
              </div>
              <div className="h-5 w-px bg-[#c8a258]/25" />
              <div className="text-right font-mono text-[10px] sm:text-xs">
                <div className="text-[#f2c96b]">£{snap.goldFound}</div>
                <div className="text-[#73b3a5]">
                  包{snap.bag.length}/{snap.bagCapacity}·箱{snap.secureCase.length}/{snap.secureCapacity}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleBag}
                title="整理背包与灰雾安全箱 (Tab)"
                className="flex items-center gap-1 rounded-lg border border-[#73b3a5]/55 bg-[#10181b]/90 px-2 py-1.5 text-[11px] sm:text-xs font-bold text-[#9be0d0] hover:border-[#9be0d0]"
              >
                <Backpack className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">背包</span>
              </button>
              <button
                type="button"
                onClick={onToggleAutoAttack}
                title="自动攻击警觉敌人"
                className={`flex items-center gap-1 rounded-lg border px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs ${
                  snap.autoAttack
                    ? 'border-[#f2c96b] bg-[#c8a258]/25 font-bold text-[#f2c96b]'
                    : 'border-[#c8a258]/35 bg-[#101116]/90 text-[#cfc4ad]'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{snap.autoAttack ? '自动·开' : '自动'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleControlMode}
                title="切换触控/键鼠"
                className="flex items-center gap-1 rounded-lg border border-[#c8a258]/35 bg-[#101116]/90 px-1.5 sm:px-2 py-1.5 text-[11px] sm:text-xs text-[#efe5d2]"
              >
                {showTouchOverlay ? <Gamepad2 className="h-3.5 w-3.5 text-[#f2c96b]" /> : <Keyboard className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{controlMode === 'touch' ? '触控' : controlMode === 'keyboard' ? '键鼠' : '自动'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="rounded-lg border border-[#c8a258]/35 bg-[#101116]/90 p-1.5 text-[#efe5d2]"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 text-[#e0535f]" /> : <Volume2 className="h-3.5 w-3.5 text-[#e6c882]" />}
              </button>
              <button
                type="button"
                onClick={onPause}
                className="rounded-lg border border-[#c8a258]/35 bg-[#101116]/90 p-1.5 text-[#efe5d2]"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Center Banner, Whispers & Interactive Context Action Pill */}
        <div className="flex flex-col items-center justify-center gap-2">
          {snap.banner && (
            <div
              className="pointer-events-none rounded-xl border bg-[#101116]/88 px-5 py-2.5 text-center shadow-2xl"
              style={{ borderColor: `${snap.banner.color}88` }}
            >
              <div className="font-serif text-base sm:text-lg font-bold" style={{ color: snap.banner.color }}>
                {snap.banner.title}
              </div>
              <div className="text-xs text-[#efe5d2]/85">{snap.banner.subtitle}</div>
            </div>
          )}
          {snap.whisper && !snap.banner && (
            <div className="pointer-events-none rounded-full bg-[#1a0b0e]/75 px-4 py-1 font-serif text-xs italic text-[#ff8f99]">
              {snap.whisper}
            </div>
          )}

          {/* Contextual Interactive Action Pill (Loot / Extract / Marionette / Steal) */}
          {snap.contextPrompt && (
            <button
              type="button"
              onClick={onTriggerContext}
              className="pointer-events-auto relative overflow-hidden rounded-2xl border-2 bg-[#12131a]/95 px-5 py-2.5 text-center shadow-2xl transition active:scale-95"
              style={{ borderColor: snap.contextPrompt.accentColor }}
            >
              {snap.contextPrompt.progress > 0 && (
                <div
                  className="absolute inset-y-0 left-0 opacity-30"
                  style={{
                    width: `${Math.round(snap.contextPrompt.progress * 100)}%`,
                    backgroundColor: snap.contextPrompt.accentColor,
                  }}
                />
              )}
              <div className="relative z-10 font-serif text-sm font-bold text-[#efe5d2]">
                {snap.contextPrompt.label}
              </div>
              <div className="relative z-10 text-[11px]" style={{ color: snap.contextPrompt.accentColor }}>
                {snap.contextPrompt.sublabel}
              </div>
            </button>
          )}
        </div>

        {/* Bottom Row: Desktop Hotkey & Consumable Dock */}
        {!showTouchOverlay && (
          <div className="hidden md:flex items-end justify-between gap-2">
            {/* Consumables [1][2][3] */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {CONSUMABLES.map((c) => {
                const count = snap.consumables[c.id] ?? 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={count <= 0}
                    onClick={() => onUseConsumable(c.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                      count > 0
                        ? 'border-[#c8a258]/40 bg-[#101116]/90 text-[#efe5d2] hover:border-[#f2c96b]'
                        : 'border-white/10 bg-black/50 text-white/30'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-[#f2c96b]">[{c.hotkey}]</span>
                    <span>{c.name}</span>
                    <span className="font-mono text-[10px]" style={{ color: c.color }}>×{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Skill Bar */}
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#c8a258]/35 bg-[#101116]/90 px-3 py-1.5 text-xs shadow-xl">
              <div className="text-center px-1.5">
                <div className="font-mono text-[10px] text-[#c8a258]">左键 / 右键</div>
                <div className="text-[#efe5d2]">{weapon.primaryName} / {weapon.specialName}</div>
              </div>
              <div className="h-5 w-px bg-[#c8a258]/20" />
              <div className="text-center px-1.5">
                <div className="font-mono text-[10px] text-[#73b3a5]">Q</div>
                <div className="text-[#9be0d0]">{snap.signatureSkillName.split(' ')[0]}</div>
              </div>
              <div className="h-5 w-px bg-[#c8a258]/20" />
              <button
                type="button"
                onClick={onToggleSpiritVision}
                className={`flex items-center gap-1 rounded px-2 py-1 ${
                  snap.spiritVisionOn ? 'bg-[#73b3a5]/25 text-[#9be0d0] font-bold' : 'text-[#cfc4ad]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> V 灵视
              </button>
              <button
                type="button"
                onClick={onTriggerPendulum}
                className={`flex items-center gap-1 rounded px-2 py-1 ${
                  snap.pendulumActive ? 'bg-[#f2c96b]/25 text-[#f2c96b] font-bold' : 'text-[#cfc4ad]'
                }`}
              >
                <Compass className="h-3.5 w-3.5" /> G 灵摆
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mid-Raid Backpack & Gray Fog Secure Case Modal */}
      {showBagModal && (
        <div
          className="fixed inset-0 z-40 flex items-start sm:items-center justify-center overflow-y-auto bg-[#08090d]/82 p-3 sm:p-4 backdrop-blur-sm touch-pan-y"
          onClick={onToggleBag}
        >
          <div
            className="my-auto w-full max-w-2xl rounded-2xl border border-[#c8a258]/45 bg-[#12131a]/98 p-4 sm:p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#c8a258]/25 pb-3">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#efe5d2]">随身行囊 &amp; 灰雾安全箱</h3>
                <p className="text-xs text-[#73b3a5]">点击背包物品可立即转入「灰雾安全箱」——即使撤离失败也不会掉落！</p>
              </div>
              <button
                type="button"
                onClick={onToggleBag}
                className="rounded-lg border border-white/15 p-1.5 text-[#cfc4ad] hover:text-[#efe5d2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Secure Case */}
            <div className="mt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#f2c96b]">
                <Lock className="h-3.5 w-3.5" /> 灰雾安全箱（{snap.secureCase.length} / {snap.secureCapacity} 格 · 阵亡不掉）
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {snap.secureCase.length === 0 ? (
                  <div className="col-span-2 rounded-xl border border-dashed border-[#f2c96b]/30 p-3 text-center text-xs text-[#cfc4ad]/65">
                    安全箱空置（点击下方背包中的稀有材料即可锁入）
                  </div>
                ) : (
                  snap.secureCase.map((it) => {
                    const def = getItemDef(it.itemId);
                    return (
                      <div
                        key={it.uid}
                        className="flex items-center justify-between rounded-xl border border-[#f2c96b]/45 bg-[#f2c96b]/10 p-2.5 text-xs"
                      >
                        <span className="font-bold" style={{ color: def.color }}>
                          {def.icon} {def.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onMoveFromSecure(it.uid)}
                          className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-[#cfc4ad]"
                        >
                          移回背包
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Raid Bag */}
            <div className="mt-4">
              <div className="mb-2 text-xs font-bold text-[#efe5d2]">
                外出背包（{snap.bag.length} / {snap.bagCapacity} 格 · 需活着撤离带出）
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {snap.bag.length === 0 ? (
                  <div className="rounded-xl border border-white/10 p-4 text-center text-xs text-[#cfc4ad]/60">
                    背包暂无物品，按 G 用灵摆寻找秘宝箱与精英猎物吧！
                  </div>
                ) : (
                  snap.bag.map((it) => {
                    const def = getItemDef(it.itemId);
                    return (
                      <div
                        key={it.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#1a1c26] p-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold" style={{ color: def.color }}>
                            {def.icon} {def.name}
                          </div>
                          <div className="text-[10px] text-[#cfc4ad]/70">{def.description}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onMoveToSecure(it.uid)}
                            className="rounded border border-[#f2c96b]/55 bg-[#f2c96b]/16 px-2 py-1 text-[10px] font-bold text-[#f2c96b]"
                          >
                            锁入安全箱
                          </button>
                          <button
                            type="button"
                            onClick={() => onDropItem(it.uid)}
                            className="rounded border border-white/10 p-1 text-[#ff8f99]"
                            title="丢弃"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {snap.paused && !showBagModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08090d]/82 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-[#c8a258]/45 bg-[#12131a] p-6 text-center shadow-2xl">
            <h3 className="font-serif text-2xl font-bold text-[#efe5d2]">行动暂停</h3>
            <p className="mt-1 text-xs text-[#cfc4ad]/80">
              当前位于「{snap.zoneName}」· 背包 {snap.bag.length} 件 · 安全箱 {snap.secureCase.length} 件
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#f2c96b] bg-[#b82936] py-2.5 font-serif text-sm font-bold text-[#efe5d2]"
              >
                <Play className="h-4 w-4 fill-current" /> 继续探索
              </button>
              <button
                type="button"
                onClick={onAbort}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1a1c24] py-2.5 text-xs text-[#ff8f99]"
              >
                <Shield className="h-3.5 w-3.5" /> 放弃本次行动（仅保留安全箱）
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const RaidSummaryModal: React.FC<{
  outcome: RaidOutcome;
  onReturnSafehouse: () => void;
}> = ({ outcome, onReturnSafehouse }) => {
  return (
    <div className="min-h-screen min-h-dvh w-full bg-[#0b0c10] px-3 py-6 sm:p-6 flex flex-col items-center justify-start sm:justify-center touch-pan-y">
      <div className="w-full max-w-xl rounded-2xl border border-[#c8a258]/50 bg-[#12131a]/98 p-5 sm:p-6 shadow-2xl">
        <div className="text-center">
          <div
            className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border"
            style={{
              borderColor: outcome.extracted ? '#6ec4a8' : '#e04652',
              backgroundColor: outcome.extracted ? 'rgba(110,196,168,0.16)' : 'rgba(224,70,82,0.16)',
            }}
          >
            {outcome.extracted ? (
              <CheckCircle2 className="h-7 w-7 text-[#6ec4a8]" />
            ) : (
              <Skull className="h-7 w-7 text-[#ff6b78]" />
            )}
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#efe5d2]">
            {outcome.extracted ? '成功撤离 · 回归灰雾之上！' : '行动失利 · 灰雾牵引归来'}
          </h2>
          <p className="mt-1 text-xs text-[#cfc4ad]/85">
            {outcome.extracted
              ? `你从「${outcome.zoneName}」活着带回了全部战利品与非凡材料！`
              : `你在「${outcome.zoneName}」遭遇重创，但灰雾安全箱与已获得的魔药消化度已为你保住。`}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#181a24] p-3 text-center text-xs">
          <div>
            <div className="text-[#cfc4ad]/65">带回金镑</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[#f2c96b]">+£ {outcome.goldEarned}</div>
          </div>
          <div>
            <div className="text-[#cfc4ad]/65">魔药消化度</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[#73b3a5]">
              {outcome.newDigestion}% (+{outcome.digestionGained}%)
            </div>
          </div>
          <div>
            <div className="text-[#cfc4ad]/65">击杀邪祟</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[#efe5d2]">{outcome.kills}</div>
          </div>
        </div>

        {/* Extracted / Kept Items */}
        <div className="mt-4 rounded-xl border border-[#6ec4a8]/30 bg-[#141a1d] p-3.5">
          <div className="mb-2 text-xs font-bold text-[#6ec4a8]">
            已存入灰雾仓库（{outcome.keptItems.length} 件）
          </div>
          {outcome.keptItems.length === 0 ? (
            <div className="text-xs text-[#cfc4ad]/60">本次未带回材料</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {outcome.keptItems.map((it) => {
                const def = getItemDef(it.itemId);
                return (
                  <span
                    key={it.uid}
                    className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                    style={{ borderColor: `${def.color}66`, color: def.color, backgroundColor: `${def.color}16` }}
                  >
                    {def.icon} {def.name}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {outcome.lostItems.length > 0 && (
          <div className="mt-2.5 rounded-xl border border-[#e04652]/30 bg-[#1e1114] p-3">
            <div className="mb-1.5 text-xs font-bold text-[#ff8f99]">
              遗落在迷雾中（未放入安全箱：{outcome.lostItems.length} 件）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {outcome.lostItems.map((it) => {
                const def = getItemDef(it.itemId);
                return (
                  <span key={it.uid} className="rounded bg-black/40 px-2 py-0.5 text-[11px] text-[#cfc4ad]/60 line-through">
                    {def.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onReturnSafehouse}
          className="mt-5 w-full rounded-xl border border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] py-3 font-serif text-base font-bold text-[#efe5d2] shadow-lg hover:brightness-115"
        >
          返回灰雾安全屋 · 调药与交易
        </button>
      </div>
    </div>
  );
};
