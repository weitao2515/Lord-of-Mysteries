import React, { useRef, useState } from 'react';
import { ConsumableId, RaidSnapshot } from './types';
import { WEAPONS } from './worldData';

interface RaidTouchControlsProps {
  snap: RaidSnapshot;
  onMove: (x: number, y: number) => void;
  onAttackHold: (held: boolean) => void;
  onAttackTap: () => void;
  onSpecial: () => void;
  onDash: () => void;
  onSignature: () => void;
  onToggleVision: () => void;
  onTriggerPendulum: () => void;
  onUseConsumable: (id: ConsumableId) => void;
}

const JOY_MAX_RADIUS = 48;

export const RaidTouchControls: React.FC<RaidTouchControlsProps> = ({
  snap,
  onMove,
  onAttackHold,
  onAttackTap,
  onSpecial,
  onDash,
  onSignature,
  onToggleVision,
  onTriggerPendulum,
  onUseConsumable,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [joyPos, setJoyPos] = useState({ ox: 92, oy: 120, dx: 0, dy: 0 });
  const zoneRef = useRef<HTMLDivElement>(null);

  const weapon = WEAPONS.find((w) => w.id === snap.weaponId) ?? WEAPONS[0];

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = zoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : 92;
    const oy = rect ? e.clientY - rect.top : 120;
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
    const d = Math.hypot(rawX, rawY);
    const clamped = Math.min(d, JOY_MAX_RADIUS);
    const a = Math.atan2(rawY, rawX);
    const dx = Math.cos(a) * clamped;
    const dy = Math.sin(a) * clamped;
    setJoyPos((prev) => ({ ...prev, dx, dy }));
    onMove(d < 6 ? 0 : dx / JOY_MAX_RADIUS, d < 6 ? 0 : dy / JOY_MAX_RADIUS);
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
      {/* Quick Consumables above left joystick */}
      <div className="pointer-events-auto absolute bottom-[224px] left-4 flex items-center gap-1.5">
        <button
          type="button"
          disabled={(snap.consumables.sun_charm ?? 0) <= 0}
          onPointerDown={(e) => {
            e.preventDefault();
            onUseConsumable('sun_charm');
          }}
          className="rounded-full border border-[#f2b84b]/60 bg-[#16151c]/90 px-2.5 py-1 text-[11px] font-bold text-[#f2b84b] disabled:opacity-35"
        >
          阳炎×{snap.consumables.sun_charm ?? 0}
        </button>
        <button
          type="button"
          disabled={(snap.consumables.calm_potion ?? 0) <= 0}
          onPointerDown={(e) => {
            e.preventDefault();
            onUseConsumable('calm_potion');
          }}
          className="rounded-full border border-[#6ec4a8]/60 bg-[#141a1d]/90 px-2.5 py-1 text-[11px] font-bold text-[#6ec4a8] disabled:opacity-35"
        >
          药剂×{snap.consumables.calm_potion ?? 0}
        </button>
      </div>

      {/* Left Virtual Joystick */}
      <div
        ref={zoneRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="pointer-events-auto absolute bottom-3 left-3 h-52 w-56 touch-none"
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
          style={{
            left: joyActive ? joyPos.ox : 94,
            top: joyActive ? joyPos.oy : 126,
            width: 112,
            height: 112,
            borderColor: joyActive ? 'rgba(230,200,130,0.75)' : 'rgba(200,162,88,0.34)',
            background: 'radial-gradient(circle, rgba(20,21,27,0.45) 0%, rgba(12,13,16,0.75) 100%)',
          }}
        >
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

      {/* Right Ergonomic Zero-Overlap 6-Button Radial Arc */}
      <div className="pointer-events-auto absolute bottom-3 right-3 h-56 w-68 sm:bottom-5 sm:right-5 touch-none">
        {/* Pendulum Divination */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onTriggerPendulum();
          }}
          className="absolute right-[184px] bottom-[14px] flex h-[40px] w-[54px] items-center justify-center rounded-full border text-[11px] font-bold active:scale-92"
          style={{
            borderColor: snap.pendulumActive ? '#f2c96b' : 'rgba(200,162,88,0.42)',
            backgroundColor: snap.pendulumActive ? 'rgba(242,201,107,0.28)' : 'rgba(16,17,22,0.85)',
            color: '#f2c96b',
          }}
        >
          灵摆
        </button>

        {/* Spirit Vision Toggle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onToggleVision();
          }}
          className="absolute right-[156px] bottom-[78px] flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
          style={{
            borderColor: snap.spiritVisionOn ? '#73b3a5' : 'rgba(115,179,165,0.38)',
            backgroundColor: snap.spiritVisionOn ? 'rgba(115,179,165,0.3)' : 'rgba(16,22,24,0.86)',
          }}
        >
          <span className="text-xs font-bold text-[#9be0d0]">灵视</span>
          <span className="text-[9px] text-[#efe5d2]/80">{snap.spiritVisionOn ? '开启' : '关闭'}</span>
        </button>

        {/* Pathway Signature Skill */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onSignature();
          }}
          className="absolute right-[85px] bottom-[97px] flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
          style={{
            borderColor: snap.signatureCooldownRatio >= 1 ? snap.pathwayColor : 'rgba(200,162,88,0.3)',
            backgroundColor: 'rgba(18,19,26,0.88)',
          }}
        >
          <span className="text-xs font-bold" style={{ color: snap.pathwayColor }}>秘术</span>
          <span className="text-[9px] text-[#cfc4ad]/80">途径技</span>
        </button>

        {/* Weapon Special */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onSpecial();
          }}
          className="absolute right-[8px] bottom-[106px] flex h-[68px] w-[68px] flex-col items-center justify-center overflow-hidden rounded-full border-2 active:scale-90"
          style={{
            borderColor: snap.specialCooldownRatio >= 1 ? '#e08a3c' : 'rgba(224,138,60,0.35)',
            backgroundColor: 'rgba(24,18,15,0.88)',
          }}
        >
          <span className="text-xs font-bold text-[#f2b84b]">特技</span>
          <span className="text-[9px] text-[#efe5d2]/85">{weapon.specialName}</span>
        </button>

        {/* Dash / Paper Substitution */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onDash();
          }}
          className="absolute right-[104px] bottom-[8px] flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
          style={{
            borderColor: snap.dashCharges > 0 ? '#efe5d2' : 'rgba(239,229,210,0.25)',
            backgroundColor: 'rgba(18,19,25,0.88)',
          }}
        >
          <span className="text-xs font-bold text-[#efe5d2]">替身</span>
          <span className="font-mono text-[10px] text-[#c8a258]">
            {snap.dashCharges}/{snap.maxDashCharges}
          </span>
        </button>

        {/* Primary Attack */}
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
          className="absolute right-[4px] bottom-[4px] flex h-[88px] w-[88px] flex-col items-center justify-center rounded-full border-2 border-[#e6c882] shadow-xl active:scale-92"
          style={{
            background: 'radial-gradient(circle at 35% 30%, #7d222b 0%, #381116 68%, #1a0b0d 100%)',
          }}
        >
          <span className="text-base font-bold text-[#efe5d2]">攻击</span>
          <span className="text-[10px] text-[#e6c882]/90">
            {snap.maxAmmo ? (snap.reloading ? '装填' : `${snap.ammo}/${snap.maxAmmo}`) : weapon.primaryName}
          </span>
        </button>
      </div>
    </div>
  );
};
