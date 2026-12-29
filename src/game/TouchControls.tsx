import React, { useRef, useState } from 'react';
import { WEAPONS } from './content';
import { HudSnapshot } from './types';

interface TouchControlsProps {
  snap: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onAttackHold: (held: boolean) => void;
  onAttackTap: () => void;
  onSpecial: () => void;
  onDash: () => void;
  onCast: () => void;
  onUltimate: () => void;
  onToggleAutoAttack: () => void;
}

const JOY_MAX_RADIUS = 48;

export const TouchControls: React.FC<TouchControlsProps> = ({
  snap,
  onMove,
  onAttackHold,
  onAttackTap,
  onSpecial,
  onDash,
  onCast,
  onUltimate,
  onToggleAutoAttack,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [joyPos, setJoyPos] = useState({ ox: 92, oy: 92, dx: 0, dy: 0 });
  const zoneRef = useRef<HTMLDivElement>(null);

  const weapon = WEAPONS.find((w) => w.id === snap.weaponId) ?? WEAPONS[0];
  const ultReady = snap.ultimateCharge >= 100;
  const spiritReady = snap.spirit >= 18;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = zoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 92;
    const oy = rect ? e.clientY - rect.top : 92;
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: e.clientX, y: e.clientY };
    setJoyActive(true);
    setJoyPos({ ox, oy, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    const rawX = e.clientX - joyOrigin.current.x;
    const rawY = e.clientY - joyOrigin.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clamped = Math.min(dist, JOY_MAX_RADIUS);
    const angle = Math.atan2(rawY, rawX);
    const dx = Math.cos(angle) * clamped;
    const dy = Math.sin(angle) * clamped;
    setJoyPos((prev) => ({ ...prev, dx, dy }));
    if (dist < 6) {
      onMove(0, 0);
    } else {
      onMove(dx / JOY_MAX_RADIUS, dy / JOY_MAX_RADIUS);
    }
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setJoyPos((prev) => ({ ...prev, dx: 0, dy: 0 }));
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none touch-none">
      {/* Left Half: Floating Virtual Joystick Zone */}
      <div
        ref={zoneRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="pointer-events-auto absolute bottom-3 left-3 h-52 w-56 sm:bottom-5 sm:left-5 sm:h-60 sm:w-64 touch-none"
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-opacity"
          style={{
            left: joyActive ? joyPos.ox : 96,
            top: joyActive ? joyPos.oy : 132,
            width: 112,
            height: 112,
            borderColor: joyActive ? 'rgba(230,200,130,0.75)' : 'rgba(200,162,88,0.34)',
            background: 'radial-gradient(circle, rgba(20,21,27,0.45) 0%, rgba(12,13,16,0.72) 100%)',
          }}
        >
          <div className="absolute inset-2 rounded-full border border-dashed border-[#c8a258]/25" />
          <div
            className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#e6c882] shadow-lg"
            style={{
              transform: `translate(calc(-50% + ${joyPos.dx}px), calc(-50% + ${joyPos.dy}px))`,
              background: 'radial-gradient(circle at 35% 35%, #e6c882 0%, #8d6e35 70%, #3d2e14 100%)',
            }}
          />
        </div>
        {!joyActive && (
          <div className="absolute bottom-2 left-12 text-[11px] tracking-widest text-[#cfc4ad]/55">
            拖动移动
          </div>
        )}
      </div>

      {/* Right Half: Ergonomic Curved Action Cluster (zero-overlap radial arc) */}
      <div className="pointer-events-auto absolute bottom-3 right-3 h-56 w-68 sm:bottom-5 sm:right-5 touch-none">
        {/* Auto-Attack Quick Toggle Pill (non-overlapping outer bottom-left) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onToggleAutoAttack();
          }}
          className="absolute right-[184px] bottom-[14px] flex h-[40px] w-[54px] items-center justify-center rounded-full border text-[11px] font-bold transition active:scale-92"
          style={{
            borderColor: snap.autoAttack ? '#f2c96b' : 'rgba(200,162,88,0.38)',
            backgroundColor: snap.autoAttack ? 'rgba(200,162,88,0.28)' : 'rgba(16,17,22,0.82)',
            color: snap.autoAttack ? '#f2c96b' : '#cfc4ad',
          }}
        >
          {snap.autoAttack ? '自动·开' : '自动'}
        </button>

        {/* Ultimate (Outer-Left of arc) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onUltimate();
          }}
          className="absolute right-[156px] bottom-[78px] flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-90"
          style={{
            borderColor: ultReady ? '#f2c96b' : 'rgba(200,162,88,0.38)',
            background: ultReady
              ? 'radial-gradient(circle, rgba(230,200,130,0.4) 0%, rgba(30,24,14,0.94) 100%)'
              : 'rgba(16,17,22,0.82)',
            boxShadow: ultReady ? '0 0 22px rgba(242,201,107,0.5)' : 'none',
          }}
        >
          <span className="text-xs font-bold text-[#f2c96b]">
            {snap.sequenceLevel === 0 ? '神国' : '灰雾'}
          </span>
          <span className="font-mono text-[10px] text-[#efe5d2]/85">{snap.ultimateCharge}%</span>
        </button>

        {/* Spirit Cast (Upper-Middle of arc) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onCast();
          }}
          className="absolute right-[85px] bottom-[97px] flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-90"
          style={{
            borderColor: spiritReady ? '#73b3a5' : 'rgba(115,179,165,0.28)',
            background: 'rgba(16,22,24,0.86)',
          }}
        >
          <span className="text-xs font-bold text-[#9be0d0]">秘术</span>
          <span className="text-[10px] text-[#cfc4ad]/80">空气弹</span>
        </button>

        {/* Special (Top-Right of arc) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onSpecial();
          }}
          className="absolute right-[8px] bottom-[106px] flex h-[68px] w-[68px] flex-col items-center justify-center overflow-hidden rounded-full border-2 transition-transform active:scale-90"
          style={{
            borderColor: snap.specialCooldownRatio >= 1 ? '#e08a3c' : 'rgba(224,138,60,0.35)',
            background: 'rgba(24,18,15,0.88)',
          }}
        >
          {snap.specialCooldownRatio < 1 && (
            <div
              className="absolute inset-x-0 bottom-0 bg-[#e08a3c]/25"
              style={{ height: `${Math.round(snap.specialCooldownRatio * 100)}%` }}
            />
          )}
          <span className="relative z-10 text-xs font-bold text-[#f2b84b]">特技</span>
          <span className="relative z-10 text-[9px] text-[#efe5d2]/85">{weapon.specialName}</span>
        </button>

        {/* Dash / Paper Substitution (Lower-Left of arc) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          className="absolute right-[104px] bottom-[8px] flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 transition-transform active:scale-90"
          style={{
            borderColor: snap.dashCharges > 0 ? '#efe5d2' : 'rgba(239,229,210,0.25)',
            background: 'rgba(18,19,25,0.88)',
          }}
        >
          <span className="text-xs font-bold text-[#efe5d2]">替身</span>
          <span className="font-mono text-[10px] text-[#c8a258]">
            {snap.dashCharges}/{snap.maxDashCharges}
          </span>
        </button>

        {/* Primary Attack (Large Bottom-Right Anchor) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            onAttackTap();
            onAttackHold(true);
          }}
          onPointerUp={() => onAttackHold(false)}
          onPointerCancel={() => onAttackHold(false)}
          className="absolute right-[4px] bottom-[4px] flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full border-2 border-[#e6c882] shadow-xl transition-transform active:scale-92"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #7d222b 0%, #381116 68%, #1a0b0d 100%)',
          }}
        >
          <span className="text-base font-bold tracking-wider text-[#efe5d2]">攻击</span>
          <span className="text-[10px] text-[#e6c882]/90">
            {snap.maxAmmo ? (snap.reloading ? '装填中' : `${snap.ammo}/${snap.maxAmmo}`) : weapon.primaryName}
          </span>
        </button>
      </div>
    </div>
  );
};
