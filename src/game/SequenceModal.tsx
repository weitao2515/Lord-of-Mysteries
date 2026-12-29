import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crown,
  GitBranch,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { getPathwayDef, getSefirahGroup } from './pathways';
import { AscensionOption, HudSnapshot, LineageEntry, SequenceNodeDef } from './types';

interface AscensionModalProps {
  snap: HudSnapshot;
  onChoose: (index: number) => void;
}

export const AscensionModal: React.FC<AscensionModalProps> = ({ snap, onChoose }) => {
  const [showForbidden, setShowForbidden] = useState(false);

  const safeOptions = snap.ascensionOptions
    .map((opt, idx) => ({ opt, idx }))
    .filter((item) => item.opt.switchType !== 'forbidden');
  const forbiddenItem = snap.ascensionOptions
    .map((opt, idx) => ({ opt, idx }))
    .find((item) => item.opt.switchType === 'forbidden');

  const nextLevel = snap.ascensionOptions[0]?.sequence.level ?? Math.max(0, snap.sequenceLevel - 1);
  const group = getSefirahGroup(snap.sefirahGroupId);
  const canSwitch = nextLevel <= group.switchFromSeq;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#08090d]/86 p-3 sm:p-5 backdrop-blur-md">
      <div className="my-auto w-full max-w-5xl rounded-2xl border border-[#c8a258]/50 bg-[#121319]/98 p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#c8a258]/25 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-[11px] tracking-[0.24em] text-[#c8a258] uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {nextLevel === 0 ? 'APOTHEOSIS RITUAL · 成神仪式' : 'POTION DIGESTED · 魔药晋升仪式'}
            </div>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#efe5d2]">
              {nextLevel === 0
                ? '登临神座 · 晋升序列 0 真神'
                : `魔药完全消化 · 晋升序列 ${nextLevel}`}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#cfc4ad]/85">
              当前：{snap.pathwayName} · 序列{snap.sequenceLevel}「{snap.sequenceName}」
              {canSwitch ? (
                <span className="ml-2 font-medium text-[#73b3a5]">
                  · 已达半神门槛，可在【{group.name}】邻近途径间安全转途并保留全部低序列能力！
                </span>
              ) : (
                <span className="ml-2 text-[#cfc4ad]/65">
                  · 抵达序列 4（半神）时解锁【{group.name}】邻近途径安全转换
                </span>
              )}
            </p>
          </div>

          <div className="rounded-xl border border-[#c8a258]/30 bg-[#181a22] px-3 py-2 text-right text-xs">
            <div className="text-[#cfc4ad]/65">当前源质组</div>
            <div className="font-serif font-bold" style={{ color: group.accentColor }}>
              {group.name}
            </div>
          </div>
        </div>

        {/* 9 -> 0 Visual Ascension Stepper */}
        <div className="mt-3.5 flex items-center gap-1 overflow-x-auto pb-1">
          {[9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((lvl) => {
            const done = snap.lineage.find((l) => l.level === lvl);
            const isTarget = lvl === nextLevel;
            return (
              <div key={lvl} className="flex flex-1 min-w-[60px] flex-col items-center">
                <div
                  className="flex h-7 w-full items-center justify-center rounded-md border font-mono text-[11px] font-bold transition"
                  style={{
                    borderColor: isTarget
                      ? '#f2c96b'
                      : done
                        ? `${done.accentColor}aa`
                        : 'rgba(255,255,255,0.1)',
                    backgroundColor: isTarget
                      ? 'rgba(242,201,107,0.22)'
                      : done
                        ? `${done.accentColor}22`
                        : 'rgba(15,16,22,0.7)',
                    color: isTarget ? '#f2c96b' : done ? '#efe5d2' : 'rgba(255,255,255,0.32)',
                  }}
                >
                  {lvl === 0 ? '👑0' : `S${lvl}`}
                  {done?.switched && <span className="ml-0.5 text-[9px] text-[#73b3a5]">⇄</span>}
                </div>
                <span className="mt-1 truncate max-w-[66px] text-[10px] text-[#cfc4ad]/75">
                  {done ? done.sequenceName : isTarget ? '晋升中' : lvl === 4 ? '可转途' : lvl === 0 ? '真神' : `序列${lvl}`}
                </span>
              </div>
            );
          })}
        </div>

        {/* Main Safe Ascension Options (Orthodox + Neighboring Pathways at Seq 4..0) */}
        <div
          className={`mt-4 grid grid-cols-1 gap-3.5 ${
            safeOptions.length === 1 ? 'max-w-xl mx-auto' : 'sm:grid-cols-3'
          }`}
        >
          {safeOptions.map(({ opt, idx }, visualIdx) => (
            <AscensionCard
              key={`${opt.pathwayId}_${opt.sequence.level}`}
              option={opt}
              shortcut={visualIdx + 1}
              onClick={() => onChoose(idx)}
            />
          ))}
        </div>

        {/* Optional Forbidden Cross-Group Switch (only unlocked at Seq 4..0) */}
        {forbiddenItem && (
          <div className="mt-4 border-t border-[#e04652]/25 pt-3">
            {!showForbidden ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#e0535f]/85">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    罗塞尔日记警示：非邻近途径强行服食魔药将伴随极高失控风险（+38 失控值），但可跨源质融合异途径能力。
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForbidden(true)}
                  className="rounded-lg border border-[#e04652]/45 bg-[#2a1116] px-3 py-1.5 text-xs font-medium text-[#ff8f99] transition hover:border-[#ff5c6a] hover:bg-[#3a151c]"
                >
                  查看禁忌跨组转途
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[#e04652]/55 bg-[#210d11]/90 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#ff6b78]">
                    <AlertTriangle className="h-4 w-4" />
                    禁忌 · 非邻近途径强行转途（失控值 +{forbiddenItem.opt.madnessCost}）
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowForbidden(false)}
                    className="text-xs text-[#cfc4ad]/70 hover:text-[#efe5d2]"
                  >
                    收起
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-serif text-base font-bold text-[#efe5d2]">
                      {forbiddenItem.opt.pathwayName} · 序列{forbiddenItem.opt.sequence.level}「
                      {forbiddenItem.opt.sequence.name}」
                    </div>
                    <div className="mt-0.5 text-xs text-[#ff9ea8]">
                      【{forbiddenItem.opt.sequence.abilityName}】{forbiddenItem.opt.sequence.abilityDesc}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChoose(forbiddenItem.idx)}
                    className="shrink-0 rounded-lg border border-[#ff5c6a] bg-[#8c1623] px-4 py-2 font-serif text-xs font-bold text-[#efe5d2] transition hover:brightness-115"
                  >
                    甘冒失控风险 · 强行服食 [{safeOptions.length + 1}]
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const AscensionCard: React.FC<{
  option: AscensionOption;
  shortcut: number;
  onClick: () => void;
}> = ({ option, shortcut, onClick }) => {
  const isNeighbor = option.switchType === 'neighbor';
  const seq = option.sequence;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col justify-between rounded-xl border p-4 text-left transition-all hover:-translate-y-1 active:scale-98"
      style={{
        borderColor: `${option.accentColor}99`,
        background: `linear-gradient(180deg, ${option.accentColor}1f 0%, rgba(18,19,26,0.97) 58%)`,
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span
            className="flex items-center gap-1 rounded px-2 py-0.5 font-semibold"
            style={{
              backgroundColor: isNeighbor ? 'rgba(115,179,165,0.2)' : `${option.accentColor}26`,
              color: isNeighbor ? '#9be0d0' : option.accentColor,
            }}
          >
            {isNeighbor ? (
              <>
                <GitBranch className="h-3 w-3" /> 邻近转途 (+10 失控)
              </>
            ) : (
              <>
                <Crown className="h-3 w-3" /> 本途径正统晋升
              </>
            )}
          </span>
          <span className="font-mono text-[#cfc4ad]/55">[{shortcut}]</span>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <div className="font-serif text-xl font-bold text-[#efe5d2] group-hover:text-[#f2c96b]">
            序列{seq.level} · {seq.name}
          </div>
          <span className="text-base" style={{ color: option.accentColor }}>
            {option.emblem}
          </span>
        </div>

        <div className="mt-0.5 text-xs" style={{ color: option.accentColor }}>
          {option.pathwayName} · {seq.tierLabel}
        </div>

        {/* Ability Box */}
        <div className="mt-3 rounded-lg border border-white/10 bg-black/35 p-2.5">
          <div className="text-xs font-bold text-[#f2c96b]">【{seq.abilityName}】</div>
          <p className="mt-1 text-xs leading-relaxed text-[#efe5d2]/90">{seq.abilityDesc}</p>
        </div>

        {/* Acting Rule */}
        <div className="mt-2.5 text-[11px] italic text-[#cfc4ad]/75">
          扮演守则：“{seq.actingRule}”
        </div>
      </div>

      {/* Stat Gains + CTA */}
      <div className="mt-4 border-t border-white/10 pt-3">
        <div className="mb-2 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="text-[#6ec4a8]">+{seq.hpBonus} 生命</span>
          <span className="text-[#f2c96b]">+{seq.damagePct}% 伤害</span>
          <span className="text-[#73b3a5]">+{seq.spiritBonus} 灵性</span>
        </div>
        <div className="flex items-center justify-between text-xs font-bold text-[#f2c96b]">
          <span>{seq.level === 0 ? '完成成神仪式' : isNeighbor ? '转途并服食魔药' : '服食魔药晋升'}</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </button>
  );
};

interface SequenceTreeModalProps {
  snap: HudSnapshot;
  onClose: () => void;
}

export const SequenceTreeModal: React.FC<SequenceTreeModalProps> = ({ snap, onClose }) => {
  const group = getSefirahGroup(snap.sefirahGroupId);
  const groupPathways = group.pathways.map((id) => getPathwayDef(id));
  const [inspected, setInspected] = useState<{ pathwayName: string; color: string; seq: SequenceNodeDef }>(() => {
    const pw = getPathwayDef(snap.pathwayId);
    const seq = pw.sequences.find((s) => s.level === snap.sequenceLevel) ?? pw.sequences[0];
    return { pathwayName: pw.name, color: pw.accentColor, seq };
  });

  const lineageMap = new Map<number, LineageEntry>(
    snap.lineage.map((entry) => [entry.level, entry])
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#08090d]/84 p-3 sm:p-5 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-5xl rounded-2xl border border-[#c8a258]/45 bg-[#121319]/98 p-4 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#c8a258]/25 pb-3">
          <div>
            <div className="text-[11px] tracking-[0.22em] text-[#c8a258] uppercase">
              SEQUENCE ASCENSION CHART · 序列晋升星图
            </div>
            <h2 className="mt-0.5 font-serif text-xl sm:text-2xl font-bold text-[#efe5d2]">
              {group.name} · 邻近途径转途规划（序列 9 → 序列 0）
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#c8a258]/35 bg-[#1a1c24] p-2 text-[#efe5d2] transition hover:border-[#f2c96b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Left 3-Column Pathway Matrix, Right Inspector & Lineage */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Matrix (8 cols) */}
          <div className="lg:col-span-8">
            <div className="mb-2 grid grid-cols-3 gap-2 text-center">
              {groupPathways.map((pw) => (
                <div
                  key={pw.id}
                  className="rounded-lg border py-1.5 text-xs font-bold"
                  style={{
                    borderColor: pw.id === snap.pathwayId ? pw.accentColor : 'rgba(255,255,255,0.1)',
                    backgroundColor: pw.id === snap.pathwayId ? `${pw.accentColor}20` : 'rgba(22,23,30,0.8)',
                    color: pw.accentColor,
                  }}
                >
                  {pw.emblem} {pw.name}（{pw.deityName}）
                </div>
              ))}
            </div>

            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                <div key={lvl}>
                  {lvl === 5 && (
                    <div className="my-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-wider text-[#73b3a5]">
                      <div className="h-px flex-1 bg-[#73b3a5]/35" />
                      <GitBranch className="h-3 w-3" />
                      ▲ 序列 4 半神及以上：同源质 3 条邻近途径可自由安全转换 ▲
                      <div className="h-px flex-1 bg-[#73b3a5]/35" />
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    {groupPathways.map((pw) => {
                      const seq = pw.sequences.find((s) => s.level === lvl)!;
                      const entry = lineageMap.get(lvl);
                      const acquiredHere = entry && entry.pathwayId === pw.id;
                      const isCurrent = lvl === snap.sequenceLevel && pw.id === snap.pathwayId;
                      const isSelected =
                        inspected.seq.level === lvl && inspected.pathwayName === pw.name;

                      return (
                        <button
                          key={`${pw.id}_${lvl}`}
                          type="button"
                          onClick={() =>
                            setInspected({ pathwayName: pw.name, color: pw.accentColor, seq })
                          }
                          className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition"
                          style={{
                            borderColor: isSelected
                              ? '#f2c96b'
                              : acquiredHere
                                ? pw.accentColor
                                : 'rgba(255,255,255,0.08)',
                            backgroundColor: isCurrent
                              ? `${pw.accentColor}30`
                              : acquiredHere
                                ? `${pw.accentColor}16`
                                : 'rgba(20,21,28,0.85)',
                          }}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[10px] text-[#cfc4ad]/65">S{lvl}</span>
                            <span
                              className={`truncate font-serif ${
                                acquiredHere ? 'font-bold text-[#efe5d2]' : 'text-[#cfc4ad]/80'
                              }`}
                            >
                              {seq.name}
                            </span>
                          </div>
                          {acquiredHere && <Check className="h-3.5 w-3.5 shrink-0 text-[#f2c96b]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Inspector + Active Lineage & Boons (4 cols) */}
          <div className="flex flex-col gap-3 lg:col-span-4">
            <div
              className="rounded-xl border p-3.5"
              style={{
                borderColor: `${inspected.color}77`,
                backgroundColor: `${inspected.color}12`,
              }}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: inspected.color }}>{inspected.pathwayName}</span>
                <span className="text-[#cfc4ad]/70">{inspected.seq.tierLabel}</span>
              </div>
              <div className="mt-1 font-serif text-lg font-bold text-[#efe5d2]">
                序列{inspected.seq.level} · {inspected.seq.name}
              </div>
              <div className="mt-2 rounded-lg bg-black/35 p-2.5">
                <div className="text-xs font-bold text-[#f2c96b]">【{inspected.seq.abilityName}】</div>
                <p className="mt-1 text-xs leading-relaxed text-[#efe5d2]/90">
                  {inspected.seq.abilityDesc}
                </p>
              </div>
              <div className="mt-2 text-[11px] italic text-[#cfc4ad]/80">
                扮演守则：“{inspected.seq.actingRule}”
              </div>
              <div className="mt-2 flex gap-2 font-mono text-[11px]">
                <span className="text-[#6ec4a8]">+{inspected.seq.hpBonus} 生命</span>
                <span className="text-[#f2c96b]">+{inspected.seq.damagePct}% 伤害</span>
                <span className="text-[#73b3a5]">+{inspected.seq.spiritBonus} 灵性</span>
              </div>
            </div>

            {/* Active Lineage Summary */}
            <div className="flex-1 rounded-xl border border-[#c8a258]/25 bg-[#181a22] p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#e6c882]">
                <span className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" /> 本局已掌握序列履历（{snap.lineage.length}/10）
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {snap.lineage.map((entry) => (
                  <span
                    key={`${entry.level}_${entry.pathwayId}`}
                    className="rounded-md border px-2 py-0.5 text-[11px]"
                    style={{
                      borderColor: `${entry.accentColor}66`,
                      backgroundColor: `${entry.accentColor}16`,
                      color: '#efe5d2',
                    }}
                  >
                    S{entry.level} {entry.sequenceName}
                    {entry.switched ? ' ⇄' : ''}
                  </span>
                ))}
              </div>

              {snap.boons.length > 0 && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <div className="mb-1.5 text-[11px] font-bold text-[#cfc4ad]">塔罗会赐福</div>
                  <div className="flex flex-wrap gap-1.5">
                    {snap.boons.map((b) => (
                      <span
                        key={b.def.id}
                        className="rounded border px-2 py-0.5 text-[11px]"
                        style={{ borderColor: `${b.def.accentColor}55`, color: b.def.accentColor }}
                      >
                        {b.def.name}
                        {b.level > 1 ? ` ×${b.level}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
