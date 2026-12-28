import React, { useState } from 'react';
import {
  BookOpen,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {
  META_UPGRADES,
  RARITY_CONFIG,
  WEAPONS,
  getUpgradeCost,
} from './content';
import {
  HudSnapshot,
  MetaSave,
  MetaUpgradeDef,
  WeaponId,
} from './types';

interface SanctuaryProps {
  meta: MetaSave;
  selectedWeapon: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onStartRun: () => void;
  onBuyUpgrade: (id: MetaUpgradeDef['id']) => void;
  onOpenCodex: () => void;
}

export const SanctuaryOverlay: React.FC<SanctuaryProps> = ({
  meta,
  selectedWeapon,
  onSelectWeapon,
  onStartRun,
  onBuyUpgrade,
  onOpenCodex,
}) => {
  const [tab, setTab] = useState<'armory' | 'mirror'>('armory');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#0b0c10]/78 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-[#c8a258]/40 bg-[#121319]/95 p-5 sm:p-7 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#c8a258]/25 pb-4">
          <div>
            <div className="text-xs tracking-[0.25em] text-[#c8a258] uppercase">
              LORD OF THE MYSTERIES · 2D ACTION ROGUELIKE
            </div>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold tracking-wider text-[#efe5d2]">
              灰雾深渊 · 诡秘行者
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#cfc4ad]/85">
              类《哈迪斯》动作肉鸽 · 适配平板触控与键鼠操作 · 晋升序列，直面阿蒙分身
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-3 rounded-xl border border-[#c8a258]/30 bg-[#191b23] px-3.5 py-2 text-xs">
              <span className="text-[#73b3a5] font-mono font-bold">◈ 灵性结晶 {meta.shards}</span>
              <span className="text-[#c8a258]/40">|</span>
              <span className="text-[#cfc4ad]">最高第 {meta.bestChamber} 厅</span>
              {meta.runsCompleted > 0 && (
                <>
                  <span className="text-[#c8a258]/40">|</span>
                  <span className="text-[#f2c96b]">通关 {meta.runsCompleted} 次</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenCodex}
              className="flex items-center gap-1.5 rounded-lg border border-[#c8a258]/35 bg-[#1a1c24] px-3 py-1.5 text-xs text-[#e6c882] transition hover:border-[#e6c882] hover:bg-[#232631]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              22条非凡途径星界图鉴
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('armory')}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ${
              tab === 'armory'
                ? 'border-[#e6c882] bg-[#c8a258]/20 text-[#efe5d2]'
                : 'border-[#c8a258]/20 bg-[#181920] text-[#cfc4ad] hover:border-[#c8a258]/45'
            }`}
          >
            <Swords className="h-4 w-4 text-[#e6c882]" />
            选择封印武装
          </button>
          <button
            type="button"
            onClick={() => setTab('mirror')}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ${
              tab === 'mirror'
                ? 'border-[#73b3a5] bg-[#73b3a5]/18 text-[#efe5d2]'
                : 'border-[#c8a258]/20 bg-[#181920] text-[#cfc4ad] hover:border-[#c8a258]/45'
            }`}
          >
            <Sparkles className="h-4 w-4 text-[#73b3a5]" />
            灰雾圣坛 · 永久强化
          </button>
        </div>

        {/* Tab Content */}
        {tab === 'armory' ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {WEAPONS.map((w) => {
              const active = selectedWeapon === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelectWeapon(w.id)}
                  className="flex flex-col justify-between rounded-xl border p-4 text-left transition-all"
                  style={{
                    borderColor: active ? w.accentColor : 'rgba(200,162,88,0.22)',
                    backgroundColor: active ? 'rgba(200,162,88,0.12)' : 'rgba(24,25,33,0.9)',
                    boxShadow: active ? `0 0 24px ${w.accentColor}28` : 'none',
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-lg font-bold text-[#efe5d2]">{w.name}</span>
                      {active && (
                        <span className="rounded bg-[#c8a258]/25 px-2 py-0.5 text-[10px] font-bold text-[#f2c96b]">
                          已装备
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px]" style={{ color: w.accentColor }}>
                      {w.pathwayHint}
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#cfc4ad]/90">{w.description}</p>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-[#c8a258]/20 pt-2.5 text-[11px]">
                    <div>
                      <span className="text-[#cfc4ad]/65">普攻：</span>
                      <span className="text-[#efe5d2]">{w.primaryName}</span>
                    </div>
                    <div>
                      <span className="text-[#cfc4ad]/65">特技：</span>
                      <span className="text-[#f2c96b]">{w.specialName}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {META_UPGRADES.map((u) => {
              const level = meta.upgrades[u.id] ?? 0;
              const maxed = level >= u.maxLevel;
              const cost = getUpgradeCost(u, level);
              const canAfford = !maxed && meta.shards >= cost;
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#c8a258]/25 bg-[#181a22] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif text-sm font-bold text-[#efe5d2]">{u.name}</span>
                      <span className="font-mono text-[11px] text-[#e6c882]">
                        Lv.{level}/{u.maxLevel}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#73b3a5]">{u.subtitle}</div>
                    <div className="mt-1 text-[11px] text-[#cfc4ad]/75">{u.description}</div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyUpgrade(u.id)}
                    className={`shrink-0 rounded-lg border px-3 py-2 font-mono text-xs font-bold transition ${
                      maxed
                        ? 'border-[#c8a258]/20 bg-transparent text-[#c8a258]/50'
                        : canAfford
                          ? 'border-[#73b3a5] bg-[#73b3a5]/20 text-[#efe5d2] hover:bg-[#73b3a5]/35'
                          : 'border-white/10 bg-black/30 text-white/35'
                    }`}
                  >
                    {maxed ? '已满级' : `◈ ${cost}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer Controls Guide & Launch CTA */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#c8a258]/25 pt-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#cfc4ad]/80">
            <span className="flex items-center gap-1">
              <Gamepad2 className="h-3.5 w-3.5 text-[#e6c882]" />
              平板：左手摇杆 + 右手技能 + 智能锁定
            </span>
            <span className="hidden sm:inline text-[#c8a258]/40">·</span>
            <span>键鼠：WASD / 左键 / 右键 / Space 替身 / Q 秘术 / R 灰雾</span>
          </div>

          <button
            type="button"
            onClick={onStartRun}
            className="flex items-center gap-2 rounded-xl border border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] px-7 py-3 font-serif text-base font-bold tracking-widest text-[#efe5d2] shadow-lg transition hover:brightness-115 active:scale-98"
          >
            <Play className="h-4 w-4 fill-current" />
            踏入雾巷 · 开始试炼
          </button>
        </div>
      </div>
    </div>
  );
};

interface BoonModalProps {
  snap: HudSnapshot;
  onSelect: (index: number) => void;
}

export const BoonSelectModal: React.FC<BoonModalProps> = ({ snap, onSelect }) => {
  const first = snap.boonChoices[0];
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#090a0e]/82 p-4 backdrop-blur-md">
      <div className="my-auto w-full max-w-4xl rounded-2xl border border-[#c8a258]/45 bg-[#121319]/96 p-5 sm:p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-xs tracking-[0.28em] text-[#c8a258]">SEFIRAH CASTLE · TAROT CLUB BOON</div>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#efe5d2]">
            {first ? `${first.def.tarotTitle}的回应 · 选择一项赐福` : '塔罗会赐福'}
          </h2>
          {first && (
            <p className="mt-1 text-xs sm:text-sm text-[#cfc4ad]/80">
              {first.def.tarotHolder} · {first.def.pathwayName}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {snap.boonChoices.map((choice, idx) => {
            const rar = RARITY_CONFIG[choice.rarity];
            return (
              <button
                key={choice.def.id}
                type="button"
                onClick={() => onSelect(idx)}
                className="group flex flex-col justify-between rounded-xl border p-4 text-left transition-all hover:-translate-y-1 active:scale-98"
                style={{
                  borderColor: `${rar.color}88`,
                  background: `linear-gradient(180deg, ${rar.bg} 0%, rgba(18,19,26,0.96) 55%)`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold" style={{ color: rar.color }}>
                      {rar.label}
                    </span>
                    <span className="font-mono text-[#cfc4ad]/50">[{idx + 1}]</span>
                  </div>
                  <div className="mt-3 font-serif text-lg font-bold text-[#efe5d2] group-hover:text-[#f2c96b]">
                    {choice.def.name}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#cfc4ad]/90">
                    {choice.def.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                  <span style={{ color: choice.def.accentColor }}>威能系数 {choice.value}</span>
                  <span className="font-bold text-[#f2c96b]">接受赐福 →</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ShopModalProps {
  snap: HudSnapshot;
  onBuy: (id: string) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ snap, onBuy, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#090a0e]/82 p-4 backdrop-blur-md">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-[#e08a3c]/45 bg-[#141318]/96 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#c8a258]/25 pb-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#efe5d2]">廷根黑市 · 非凡补给</h2>
            <p className="text-xs text-[#cfc4ad]/80">“等价交换，概不赊账。”</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-[#f2c96b]/40 bg-[#f2c96b]/12 px-3 py-1.5 font-mono text-sm font-bold text-[#f2c96b]">
            <Coins className="h-4 w-4" /> £ {snap.gold}
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {snap.shopItems.map((item) => {
            const canBuy = !item.purchased && snap.gold >= item.cost;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#c8a258]/25 bg-[#1b1a22] p-3.5"
              >
                <div>
                  <div className="font-serif text-sm font-bold text-[#efe5d2]">{item.name}</div>
                  <div className="mt-0.5 text-xs text-[#cfc4ad]/80">{item.description}</div>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuy(item.id)}
                  className={`shrink-0 rounded-lg border px-4 py-2 font-mono text-xs font-bold transition ${
                    item.purchased
                      ? 'border-white/10 text-white/35'
                      : canBuy
                        ? 'border-[#f2c96b] bg-[#f2c96b]/18 text-[#f2c96b] hover:bg-[#f2c96b]/30'
                        : 'border-white/10 text-[#e0535f]/60'
                  }`}
                >
                  {item.purchased ? '已购入' : `£ ${item.cost}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#e6c882] bg-[#c8a258]/20 px-6 py-2.5 font-serif text-sm font-bold text-[#efe5d2] hover:bg-[#c8a258]/35"
          >
            离开黑市 · 开启雾门
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseOrEndProps {
  snap: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnSanctuary: () => void;
}

export const PauseOrEndModal: React.FC<PauseOrEndProps> = ({
  snap,
  onResume,
  onRestart,
  onReturnSanctuary,
}) => {
  const isVictory = snap.phase === 'victory';
  const isDefeat = snap.phase === 'defeat';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090a0e]/82 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-[#c8a258]/45 bg-[#121319]/96 p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#c8a258]/40 bg-[#c8a258]/15">
          {isVictory ? (
            <Crown className="h-6 w-6 text-[#f2c96b]" />
          ) : isDefeat ? (
            <Flame className="h-6 w-6 text-[#e0535f]" />
          ) : (
            <Zap className="h-6 w-6 text-[#e6c882]" />
          )}
        </div>

        <h2 className="font-serif text-2xl font-bold text-[#efe5d2]">
          {isVictory ? '愚者凯旋 · 斩断时之虫' : isDefeat ? '灵性溃散 · 回归灰雾' : '暂停 · 灰雾凝滞'}
        </h2>
        <p className="mt-1 text-xs text-[#cfc4ad]/80">
          {isVictory
            ? '你在灰雾之上击溃了阿蒙的分身，守住了源堡的权柄！'
            : isDefeat
              ? '带回的灵性结晶可在灰雾圣坛永久强化你的非凡体质。'
              : '调整呼吸，谨防失控。'}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[#c8a258]/20 bg-[#191b23] p-3 text-xs">
          <div>
            <div className="text-[#cfc4ad]/65">抵达深度</div>
            <div className="mt-0.5 font-mono font-bold text-[#efe5d2]">
              第 {snap.chamber} / {snap.totalChambers} 厅
            </div>
          </div>
          <div>
            <div className="text-[#cfc4ad]/65">最终序列</div>
            <div className="mt-0.5 font-serif font-bold text-[#f2c96b]">
              序列{snap.sequenceLevel} · {snap.sequenceName}
            </div>
          </div>
          <div>
            <div className="text-[#cfc4ad]/65">净化邪祟</div>
            <div className="mt-0.5 font-mono font-bold text-[#efe5d2]">{snap.kills}</div>
          </div>
          <div>
            <div className="text-[#cfc4ad]/65">收获灵性结晶</div>
            <div className="mt-0.5 font-mono font-bold text-[#73b3a5]">◈ +{snap.shardsEarned}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          {snap.phase === 'paused' && (
            <button
              type="button"
              onClick={onResume}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#f2c96b] bg-[#b82936] py-2.5 font-serif text-sm font-bold text-[#efe5d2] hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-current" /> 继续战斗
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#c8a258]/50 bg-[#c8a258]/20 py-2.5 font-serif text-sm font-bold text-[#efe5d2] hover:bg-[#c8a258]/30"
          >
            <RotateCcw className="h-4 w-4" /> 立即再开一局
          </button>
          <button
            type="button"
            onClick={onReturnSanctuary}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#191b23] py-2.5 text-xs font-medium text-[#cfc4ad] hover:border-[#c8a258]/40 hover:text-[#efe5d2]"
          >
            <Shield className="h-3.5 w-3.5" /> 返回灰雾圣坛强化
          </button>
        </div>
      </div>
    </div>
  );
};
