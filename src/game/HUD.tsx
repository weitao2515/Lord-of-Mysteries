import React from 'react';
import {
  Crosshair,
  DoorOpen,
  Flame,
  Gamepad2,
  GitBranch,
  Keyboard,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WEAPONS } from './content';
import { ControlMode, HudSnapshot } from './types';

interface HUDProps {
  snap: HudSnapshot;
  muted: boolean;
  controlMode: ControlMode;
  showTouchOverlay: boolean;
  onToggleMute: () => void;
  onToggleControlMode: () => void;
  onToggleAutoAttack: () => void;
  onOpenSequenceTree: () => void;
  onSelectDoor: (doorId: string) => void;
  onPause: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  snap,
  muted,
  controlMode,
  showTouchOverlay,
  onToggleMute,
  onToggleControlMode,
  onToggleAutoAttack,
  onOpenSequenceTree,
  onSelectDoor,
  onPause,
}) => {
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const spPct = Math.max(0, Math.min(100, (snap.spirit / Math.max(1, snap.maxSpirit)) * 100));
  const madPct = Math.max(0, Math.min(100, snap.madness));
  const digPct = Math.max(0, Math.min(100, snap.digestion));
  const weapon = WEAPONS.find((w) => w.id === snap.weaponId) ?? WEAPONS[0];
  const madBonus = Math.round((snap.madness / 100) * 32);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Beyonder Vital & Sequence Plaque */}
        <div className="pointer-events-auto w-64 sm:w-76 rounded-xl border border-[#c8a258]/35 bg-[#101116]/90 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
          {/* Clickable Sequence Header -> Opens 9->0 Sequence Tree */}
          <button
            type="button"
            onClick={onOpenSequenceTree}
            title="查看序列 9→0 晋升星图与邻近转途路线 (Tab)"
            className="mb-1.5 flex w-full items-center justify-between gap-2 rounded-lg border border-white/8 bg-white/4 px-2 py-1 text-left transition hover:border-[#e6c882]/60 hover:bg-white/8"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold"
                style={{
                  backgroundColor: `${snap.pathwayColor}28`,
                  color: snap.pathwayColor,
                }}
              >
                {snap.sequenceLevel === 0 ? '真神0' : `序列${snap.sequenceLevel}`}
              </span>
              <span className="truncate font-serif text-sm font-bold text-[#efe5d2]">
                {snap.sequenceName}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {snap.revivesLeft > 0 && (
                <span className="flex items-center gap-0.5 text-[11px] text-[#f2c96b]" title="复活次数">
                  <Shield className="h-3 w-3" />×{snap.revivesLeft}
                </span>
              )}
              <span className="flex items-center gap-0.5 rounded bg-[#c8a258]/18 px-1.5 py-0.5 text-[10px] text-[#e6c882]">
                <GitBranch className="h-2.5 w-2.5" />
                星图
              </span>
            </div>
          </button>

          {/* Potion Digestion Progress (Seq 9 -> 0) */}
          {snap.sequenceLevel > 0 && (
            <div className="mb-1.5">
              <div className="mb-0.5 flex items-center justify-between text-[10px]">
                <span className="truncate text-[#e6c882]/90">
                  魔药消化 {snap.canSwitchPathwayNext ? '· 下阶可转途' : ''}
                </span>
                <span className="font-mono tabular-nums text-[#f2c96b]">{digPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${digPct}%`,
                    background: `linear-gradient(90deg, ${snap.pathwayColor} 0%, #f2c96b 100%)`,
                  }}
                />
              </div>
            </div>
          )}

          {/* HP Bar */}
          <div className="mb-1.5">
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span className="text-[#cfc4ad]">生命</span>
              <span className="font-mono tabular-nums text-[#efe5d2]">
                {snap.hp} / {snap.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/60">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${hpPct}%`,
                  background: 'linear-gradient(90deg, #8e1e29 0%, #d9414e 100%)',
                }}
              />
            </div>
          </div>

          {/* Spirituality Bar */}
          <div className="mb-1.5">
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span className="text-[#9be0d0]">灵性</span>
              <span className="font-mono tabular-nums text-[#cfc4ad]">
                {snap.spirit} / {snap.maxSpirit}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/60">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${spPct}%`,
                  background: 'linear-gradient(90deg, #2d6e66 0%, #73b3a5 100%)',
                }}
              />
            </div>
          </div>

          {/* Madness / Risk-Reward Gauge */}
          <div className="mb-2">
            <div className="mb-0.5 flex justify-between text-[11px]">
              <span className={madPct >= 65 ? 'font-bold text-[#ff6b78]' : 'text-[#c8a258]'}>
                失控值 {madBonus > 0 ? `(+${madBonus}% 伤)` : ''}
              </span>
              <span className="font-mono tabular-nums text-[#cfc4ad]">{snap.madness}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${madPct}%`,
                  background:
                    madPct >= 75
                      ? 'linear-gradient(90deg, #b82936 0%, #ff5c6a 100%)'
                      : 'linear-gradient(90deg, #6b4b1e 0%, #e08a3c 100%)',
                }}
              />
            </div>
          </div>

          {/* Dash Pips + Revolver Ammo */}
          <div className="flex items-center justify-between gap-2 border-t border-[#c8a258]/20 pt-1.5 text-[11px]">
            <div className="flex items-center gap-1">
              <span className="mr-1 text-[#cfc4ad]/80">纸人</span>
              {Array.from({ length: snap.maxDashCharges }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-2.5 w-3.5 rounded-sm border border-[#e6c882]/50"
                  style={{
                    backgroundColor: idx < snap.dashCharges ? '#efe5d2' : 'rgba(239,229,210,0.12)',
                  }}
                />
              ))}
            </div>
            {snap.maxAmmo ? (
              <div className="flex items-center gap-1">
                <span className="text-[#e08a3c]">弹巢</span>
                {Array.from({ length: snap.maxAmmo }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        idx < (snap.ammo ?? 0)
                          ? idx === 0
                            ? '#f2c96b'
                            : '#e08a3c'
                          : 'rgba(255,255,255,0.15)',
                    }}
                  />
                ))}
              </div>
            ) : (
              <span className="text-[#e6c882]/90">{weapon.name}</span>
            )}
          </div>
        </div>

        {/* Top-Center: Boss Bar + Combo */}
        <div className="hidden flex-1 flex-col items-center md:flex">
          {snap.boss && (
            <div className="w-full max-w-md rounded-xl border border-[#e04652]/60 bg-[#140c0f]/92 px-4 py-2.5 shadow-2xl backdrop-blur-md">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-serif text-sm font-bold tracking-wider text-[#efe5d2]">
                  {snap.boss.name}
                </span>
                <span className="text-xs text-[#e0535f]">{snap.boss.title}</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-black/70">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${(snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100}%`,
                    background: 'linear-gradient(90deg, #8c1623 0%, #e04652 60%, #f2b84b 100%)',
                  }}
                />
              </div>
              <div className="mt-1 text-right font-mono text-[11px] text-[#cfc4ad]">
                {snap.boss.hp} / {snap.boss.maxHp}
              </div>
            </div>
          )}

          {snap.comboCount >= 4 && (
            <div className="mt-2 rounded-full border border-[#e6c882]/40 bg-[#101116]/82 px-3 py-0.5 font-serif text-xs font-bold tracking-wider text-[#f2c96b]">
              连击 ×{snap.comboCount}
            </div>
          )}
        </div>

        {/* Top-Right: Chamber Progress, Currencies & Quick Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#c8a258]/35 bg-[#101116]/90 px-3 py-2 shadow-xl backdrop-blur-md">
            <div className="text-right">
              <div className="font-serif text-xs font-bold text-[#efe5d2]">
                第 {snap.chamber}/{snap.totalChambers} 厅
              </div>
              <div className="text-[11px] text-[#c8a258]">{snap.actName}</div>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/25" />
            <div className="flex flex-col text-right font-mono text-xs tabular-nums">
              <span className="text-[#f2c96b]">£ {snap.gold}</span>
              <span className="text-[#73b3a5]">◈ {snap.shardsEarned}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAutoAttack}
              title="开启/关闭自动锁定与自动攻击"
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                snap.autoAttack
                  ? 'border-[#f2c96b] bg-[#c8a258]/25 font-semibold text-[#f2c96b]'
                  : 'border-[#c8a258]/35 bg-[#101116]/88 text-[#cfc4ad] hover:border-[#e6c882]'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{snap.autoAttack ? '自动攻击·开' : '自动攻击'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleControlMode}
              title={showTouchOverlay ? '切换为键鼠模式' : '开启平板触控模式'}
              className="flex items-center gap-1 rounded-lg border border-[#c8a258]/35 bg-[#101116]/88 px-2.5 py-1.5 text-xs text-[#efe5d2] transition hover:border-[#e6c882] hover:bg-[#1d1f28]"
            >
              {showTouchOverlay ? (
                <Gamepad2 className="h-3.5 w-3.5 text-[#e6c882]" />
              ) : (
                <Keyboard className="h-3.5 w-3.5 text-[#c8a258]" />
              )}
              <span className="hidden sm:inline">
                {controlMode === 'touch' ? '触控' : controlMode === 'keyboard' ? '键鼠' : showTouchOverlay ? '自动·触控' : '自动·键鼠'}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? '开启音效' : '静音'}
              className="rounded-lg border border-[#c8a258]/35 bg-[#101116]/88 p-1.5 text-[#efe5d2] transition hover:border-[#e6c882]"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#e0535f]" /> : <Volume2 className="h-4 w-4 text-[#e6c882]" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="暂停 (Esc)"
              className="rounded-lg border border-[#c8a258]/35 bg-[#101116]/88 p-1.5 text-[#efe5d2] transition hover:border-[#e6c882]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {showTouchOverlay && (
            <div className="pointer-events-none flex items-center gap-1.5 rounded-lg border border-[#c8a258]/30 bg-[#101116]/85 px-2.5 py-1 text-[11px] text-[#cfc4ad]">
              <Flame className="h-3 w-3 text-[#e08a3c]" />
              {snap.roomCleared
                ? snap.nearbyDoorLabel
                  ? `进入：${snap.nearbyDoorLabel}`
                  : '已肃清 · 点选或走入雾门'
                : `剩余邪祟：${snap.enemiesRemaining}`}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Boss Bar */}
      {snap.boss && (
        <div className="mx-auto mt-1 w-full max-w-sm rounded-lg border border-[#e04652]/60 bg-[#140c0f]/90 px-3 py-1.5 md:hidden">
          <div className="mb-1 flex justify-between text-xs font-bold text-[#efe5d2]">
            <span>{snap.boss.name}</span>
            <span className="font-mono text-[#e0535f]">{snap.boss.hp}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-black/70">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100}%`,
                background: 'linear-gradient(90deg, #8c1623 0%, #e04652 100%)',
              }}
            />
          </div>
        </div>
      )}

      {/* Center Story Banner & Quick Door Selector (when room cleared!) */}
      <div className="flex flex-col items-center justify-center gap-2.5">
        {snap.banner && (
          <div
            className="pointer-events-none rounded-xl border bg-[#101116]/88 px-6 py-3 text-center shadow-2xl backdrop-blur-md"
            style={{ borderColor: `${snap.banner.color}88` }}
          >
            <div
              className="font-serif text-lg sm:text-xl font-bold tracking-widest"
              style={{ color: snap.banner.color }}
            >
              {snap.banner.title}
            </div>
            <div className="mt-0.5 text-xs sm:text-sm text-[#efe5d2]/85">{snap.banner.subtitle}</div>
          </div>
        )}
        {snap.whisper && !snap.banner && (
          <div className="pointer-events-none rounded-full bg-[#1a0b0e]/75 px-4 py-1 font-serif text-xs sm:text-sm italic tracking-wider text-[#ff8f99]">
            {snap.whisper}
          </div>
        )}

        {/* Quick 1-Tap Door Selector Bar (great for tablets & fast runs!) */}
        {snap.roomCleared && snap.doors.length > 0 && snap.phase === 'playing' && (
          <div className="pointer-events-auto mt-1 flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-[#c8a258]/45 bg-[#101116]/92 px-4 py-2.5 shadow-2xl backdrop-blur-md">
            <span className="flex items-center gap-1 text-xs font-medium text-[#cfc4ad]">
              <DoorOpen className="h-3.5 w-3.5 text-[#f2c96b]" />
              直接选择下一厅（或走入上方雾门）：
            </span>
            {snap.doors.map((door) => (
              <button
                key={door.id}
                type="button"
                onClick={() => onSelectDoor(door.id)}
                className="flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-left transition hover:-translate-y-0.5 active:scale-96"
                style={{
                  borderColor: `${door.accentColor}aa`,
                  backgroundColor: `${door.accentColor}1c`,
                }}
              >
                <div>
                  <div className="font-serif text-xs font-bold text-[#efe5d2]">{door.label}</div>
                  <div className="text-[10px]" style={{ color: door.accentColor }}>
                    {door.sublabel}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Row: Desktop Skill Dock */}
      <div className="flex items-end justify-between gap-3">
        {!showTouchOverlay && (
          <div className="flex max-w-md flex-wrap gap-1.5">
            {snap.boons.slice(0, 5).map((b) => (
              <div
                key={b.def.id}
                className="flex items-center gap-1.5 rounded-lg border bg-[#101116]/85 px-2.5 py-1 text-xs backdrop-blur-sm"
                style={{ borderColor: `${b.def.accentColor}66` }}
              >
                <span style={{ color: b.def.accentColor }}>{b.def.tarotTitle}</span>
                <span className="text-[#efe5d2]">{b.def.name}</span>
                {b.level > 1 && <span className="font-mono text-[10px] text-[#f2c96b]">Lv.{b.level}</span>}
              </div>
            ))}
          </div>
        )}

        {!showTouchOverlay && (
          <div className="mx-auto flex items-center gap-2 rounded-xl border border-[#c8a258]/35 bg-[#101116]/88 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
            <div className="flex flex-col items-center px-2">
              <span className="font-mono text-[10px] text-[#c8a258]">左键 / J</span>
              <span className="font-medium text-[#efe5d2]">{weapon.primaryName}</span>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/20" />
            <div className="flex flex-col items-center px-2">
              <span className="font-mono text-[10px] text-[#e08a3c]">右键 / K</span>
              <span className={snap.specialCooldownRatio >= 1 ? 'font-medium text-[#f2b84b]' : 'text-[#cfc4ad]/45'}>
                {weapon.specialName}
              </span>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/20" />
            <div className="flex flex-col items-center px-2">
              <span className="font-mono text-[10px] text-[#efe5d2]/75">Space</span>
              <span className="font-medium text-[#efe5d2]">纸人替身</span>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/20" />
            <div className="flex flex-col items-center px-2">
              <span className="font-mono text-[10px] text-[#73b3a5]">Q / E</span>
              <span className={snap.spirit >= 18 ? 'font-medium text-[#9be0d0]' : 'text-[#cfc4ad]/45'}>
                空气弹
              </span>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/20" />
            <div className="flex flex-col items-center px-2">
              <span className="font-mono text-[10px] text-[#c8a258]">Tab</span>
              <span className="font-medium text-[#efe5d2]">序列星图</span>
            </div>
            <div className="h-6 w-px bg-[#c8a258]/20" />
            <div
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1"
              style={{
                borderColor: snap.ultimateCharge >= 100 ? '#f2c96b' : 'rgba(200,162,88,0.2)',
                backgroundColor: snap.ultimateCharge >= 100 ? 'rgba(242,201,107,0.18)' : 'transparent',
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#f2c96b]" />
              <div className="flex flex-col">
                <span className="font-mono text-[10px] text-[#f2c96b]">
                  R · {snap.sequenceLevel === 0 ? '真神权柄' : '灰雾降临'}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#efe5d2]">{snap.ultimateCharge}%</span>
              </div>
            </div>
          </div>
        )}

        {!showTouchOverlay && (
          <div className="flex items-center gap-1.5 rounded-lg border border-[#c8a258]/30 bg-[#101116]/85 px-3 py-1.5 text-xs text-[#cfc4ad]">
            <Flame className="h-3.5 w-3.5 text-[#e08a3c]" />
            {snap.roomCleared
              ? snap.nearbyDoorLabel
                ? `正在进入：${snap.nearbyDoorLabel}`
                : '本厅已肃清 · 选择下一厅'
              : `剩余邪祟：${snap.enemiesRemaining}`}
          </div>
        )}
      </div>
    </div>
  );
};
