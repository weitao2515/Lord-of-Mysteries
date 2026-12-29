import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Crown, RotateCcw, Shield, Sparkles } from 'lucide-react';
import { sound } from './audio';
import { PlayablePathwayId, SequenceNodeDef } from './types';
import { getPathwayDef } from './pathways';

interface AnchorOrb {
  id: number;
  x: number; // 12..88 %
  y: number; // 14..86 %
  ttl: number;
  maxTtl: number;
  kind: 'anchor' | 'whisper';
  label: string;
}

interface RitualModalProps {
  targetPathwayId: PlayablePathwayId;
  targetSequence: SequenceNodeDef;
  switchType: 'same' | 'neighbor' | 'forbidden';
  onSuccess: () => void;
  onCancel: () => void;
}

const WHISPER_WORDS = ['霍纳奇斯…', '直视神灵…', '单片眼镜…', '失控低语…'];
const ANCHOR_WORDS = ['理性之锚', '扮演守则', '灰雾庇护', '赞美愚者'];

export const RitualModal: React.FC<RitualModalProps> = ({
  targetPathwayId,
  targetSequence,
  switchType,
  onSuccess,
  onCancel,
}) => {
  const pw = getPathwayDef(targetPathwayId);
  const [stage, setStage] = useState<'ready' | 'running' | 'success' | 'failed'>('ready');
  const [progress, setProgress] = useState(0); // 0..100
  const [stability, setStability] = useState(100); // 0..100
  const [orbs, setOrbs] = useState<AnchorOrb[]>([]);
  const nextOrbId = useRef(1);

  const ritualDuration = targetSequence.level === 0 ? 11 : targetSequence.level <= 4 ? 9.5 : 8;
  const drainPerSec =
    switchType === 'forbidden' ? 17 : switchType === 'neighbor' ? 12.5 : targetSequence.level <= 4 ? 11.5 : 9;

  useEffect(() => {
    if (stage !== 'running') return;
    let spawnAccum = 0.25;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      setProgress((prev) => {
        const next = Math.min(100, prev + (100 / ritualDuration) * dt);
        if (next >= 100) {
          sound.ultimate();
          setStage('success');
        }
        return next;
      });

      setStability((prev) => {
        const next = Math.max(0, prev - drainPerSec * dt);
        if (next <= 0) {
          sound.playerHurt();
          setStage('failed');
        }
        return next;
      });

      spawnAccum -= dt;
      if (spawnAccum <= 0) {
        spawnAccum = switchType === 'forbidden' ? 0.65 : 0.78;
        const isWhisper = Math.random() < 0.28;
        const newOrb: AnchorOrb = {
          id: nextOrbId.current++,
          x: 15 + Math.random() * 70,
          y: 16 + Math.random() * 68,
          ttl: isWhisper ? 2.1 : 2.5,
          maxTtl: isWhisper ? 2.1 : 2.5,
          kind: isWhisper ? 'whisper' : 'anchor',
          label: isWhisper
            ? WHISPER_WORDS[Math.floor(Math.random() * WHISPER_WORDS.length)]
            : ANCHOR_WORDS[Math.floor(Math.random() * ANCHOR_WORDS.length)],
        };
        setOrbs((prev) => [...prev.slice(-6), newOrb]);
      }

      setOrbs((prev) =>
        prev
          .map((o) => ({ ...o, ttl: o.ttl - dt }))
          .filter((o) => o.ttl > 0)
      );

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [stage, ritualDuration, drainPerSec, switchType]);

  const handleTapOrb = (orb: AnchorOrb) => {
    if (stage !== 'running') return;
    setOrbs((prev) => prev.filter((o) => o.id !== orb.id));
    if (orb.kind === 'anchor') {
      sound.boonChime();
      setStability((prev) => Math.min(100, prev + 16));
      setProgress((prev) => Math.min(100, prev + 7));
    } else {
      sound.playerHurt();
      setStability((prev) => Math.max(0, prev - 14));
    }
  };

  const startRitual = () => {
    setProgress(0);
    setStability(100);
    setOrbs([]);
    sound.spiritCast();
    setStage('running');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-[#07080c]/90 p-3 sm:p-4 backdrop-blur-md touch-pan-y">
      <div className="my-auto w-full max-w-xl rounded-2xl border border-[#c8a258]/55 bg-[#12131a]/98 p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="text-center">
          <div className="text-[11px] tracking-[0.25em] text-[#c8a258] uppercase">
            ADVANCEMENT RITUAL · 魔药服食与锚定仪式
          </div>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#efe5d2]">
            晋升序列 {targetSequence.level} · 「{targetSequence.name}」
          </h2>
          <p className="mt-1 text-xs text-[#cfc4ad]/85">
            {pw.name} · {targetSequence.tierLabel}
            {switchType === 'neighbor' && ' · 同源质邻近安全转途'}
            {switchType === 'forbidden' && ' · 禁忌跨组强行转途（极高失控冲击！）'}
          </p>
        </div>

        {/* Ready Stage */}
        {stage === 'ready' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#c8a258]/30 bg-[#181a24] p-4 text-xs leading-relaxed text-[#cfc4ad]">
              <div className="mb-1.5 font-bold text-[#f2c96b]">仪式说明（平板点击 / 鼠标点击）：</div>
              <p>
                饮下魔药后，非凡特性将在灵体中剧烈冲撞。仪式持续约 <strong>{ritualDuration} 秒</strong>：
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  快速点击金色 <strong className="text-[#f2c96b]">「理性之锚」符文</strong> 稳固理智并加速融合；
                </li>
                <li>
                  切勿误触猩红 <strong className="text-[#ff6b78]">「失控呓语」</strong>，否则理智稳固度会骤降！
                </li>
                <li>坚持至融合进度达到 100% 即晋升成功（若仪式中断，主材料不会永久销毁，可稳心重来）。</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl border border-white/15 bg-[#1a1c24] px-4 py-2.5 text-xs text-[#cfc4ad] hover:text-[#efe5d2]"
              >
                暂缓服食
              </button>
              <button
                type="button"
                onClick={startRitual}
                className="flex items-center gap-2 rounded-xl border border-[#f2c96b] bg-gradient-to-r from-[#8c1d28] via-[#b82936] to-[#8c1d28] px-6 py-2.5 font-serif text-sm font-bold text-[#efe5d2] shadow-lg hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                一饮而尽 · 启动晋升仪式
              </button>
            </div>
          </div>
        )}

        {/* Running Interactive Ritual Arena */}
        {stage === 'running' && (
          <div className="mt-4">
            {/* Bars */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="text-[#f2c96b]">魔药融合度</span>
                  <span className="font-mono text-[#efe5d2]">{Math.round(progress)}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-black/70">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{ width: `${progress}%`, backgroundColor: pw.accentColor }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className={stability < 35 ? 'font-bold text-[#ff5c6a]' : 'text-[#6ec4a8]'}>
                    理性锚定稳固度
                  </span>
                  <span className="font-mono text-[#efe5d2]">{Math.round(stability)}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-black/70">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{
                      width: `${stability}%`,
                      backgroundColor: stability < 35 ? '#e04652' : '#6ec4a8',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Circular Ritual Field */}
            <div className="relative mt-4 h-72 w-full overflow-hidden rounded-2xl border border-[#c8a258]/40 bg-[radial-gradient(circle_at_center,rgba(200,162,88,0.12)_0%,rgba(12,13,18,0.96)_72%)] select-none touch-none">
              {/* Rotating decorative sigil */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#c8a258]/30" />
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c8a258]/40 flex items-center justify-center font-serif text-xl font-bold text-[#f2c96b]/60">
                {pw.emblem}
              </div>

              {orbs.map((orb) => (
                <button
                  key={orb.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleTapOrb(orb);
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-3 py-2 text-xs font-bold shadow-lg transition-transform active:scale-90"
                  style={{
                    left: `${orb.x}%`,
                    top: `${orb.y}%`,
                    borderColor: orb.kind === 'anchor' ? '#f2c96b' : '#ff5c6a',
                    backgroundColor:
                      orb.kind === 'anchor' ? 'rgba(200,162,88,0.28)' : 'rgba(184,41,54,0.34)',
                    color: orb.kind === 'anchor' ? '#fff4d2' : '#ff9ea8',
                  }}
                >
                  {orb.kind === 'anchor' ? `✦ ${orb.label}` : `✕ ${orb.label}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Success Celebration */}
        {stage === 'success' && (
          <div className="mt-5 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#f2c96b] bg-[#f2c96b]/18">
              <Crown className="h-7 w-7 text-[#f2c96b]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#f2c96b]">
              仪式圆满 · 晋升序列 {targetSequence.level}「{targetSequence.name}」！
            </h3>
            <div className="mt-3 rounded-xl border border-[#c8a258]/30 bg-[#181a24] p-3.5 text-left text-xs">
              <div className="font-bold text-[#e6c882]">习得能力：【{targetSequence.abilityName}】</div>
              <p className="mt-1 text-[#efe5d2]/90">{targetSequence.abilityDesc}</p>
              <div className="mt-2 text-[#73b3a5]">
                下阶段扮演守则：{targetSequence.actingTaskLabel}（“{targetSequence.actingRule}”）
              </div>
              <div className="mt-2 flex gap-3 font-mono text-[11px]">
                <span className="text-[#6ec4a8]">+{targetSequence.hpBonus} 生命</span>
                <span className="text-[#f2c96b]">+{targetSequence.damagePct}% 伤害</span>
                <span className="text-[#73b3a5]">+{targetSequence.spiritBonus} 灵性</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onSuccess}
              className="mt-5 w-full rounded-xl border border-[#f2c96b] bg-[#c8a258]/25 py-3 font-serif text-sm font-bold text-[#efe5d2] hover:bg-[#c8a258]/40"
            >
              收束灵性 · 回归灰雾圣坛
            </button>
          </div>
        )}

        {/* Failed Retry */}
        {stage === 'failed' && (
          <div className="mt-5 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-[#e04652] bg-[#e04652]/18">
              <AlertTriangle className="h-7 w-7 text-[#ff6b78]" />
            </div>
            <h3 className="font-serif text-xl font-bold text-[#ff6b78]">灵性失衡 · 险些失控！</h3>
            <p className="mt-1 text-xs text-[#cfc4ad]/85">
              你在灰雾庇护下强行压住了失控冲动，材料已妥善收回。调整心神后可再次尝试服食。
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#1a1c24] px-5 py-2.5 text-xs text-[#cfc4ad]"
              >
                <Shield className="h-3.5 w-3.5" /> 返回安全屋
              </button>
              <button
                type="button"
                onClick={startRitual}
                className="flex items-center gap-1.5 rounded-xl border border-[#f2c96b] bg-[#b82936] px-5 py-2.5 font-serif text-xs font-bold text-[#efe5d2]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 重新启动仪式
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
