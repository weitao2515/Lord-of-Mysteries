import React, { useEffect, useRef, useState } from 'react';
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
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? Math.round(window.visualViewport?.width || window.innerWidth) : 1024,
    h: typeof window !== 'undefined' ? Math.round(window.visualViewport?.height || window.innerHeight) : 768,
  }));

  useEffect(() => {
    const onResize = () =>
      setVp({
        w: Math.round(window.visualViewport?.width || window.innerWidth),
        h: Math.round(window.visualViewport?.height || window.innerHeight),
      });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const isPhonePortrait = vp.w < 540;
  const isPhoneLandscape = !isPhonePortrait && vp.h < 480;
  const joyMaxRadius = isPhonePortrait ? 38 : isPhoneLandscape ? 40 : 48;
  const joyRingSize = isPhonePortrait ? 92 : isPhoneLandscape ? 96 : 112;
  const joyKnobSize = isPhonePortrait ? 38 : isPhoneLandscape ? 40 : 44;
  const defaultOx = isPhonePortrait ? 68 : 88;
  const defaultOy = isPhonePortrait ? 86 : isPhoneLandscape ? 88 : 122;

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [joyPos, setJoyPos] = useState({ ox: defaultOx, oy: defaultOy, dx: 0, dy: 0 });
  const zoneRef = useRef<HTMLDivElement>(null);

  const weapon = WEAPONS.find((w) => w.id === snap.weaponId) ?? WEAPONS[0];

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported pointer capture on older mobile WebViews
    }
    const rect = zoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : defaultOx;
    const oy = rect ? e.clientY - rect.top : defaultOy;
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
    const clamped = Math.min(d, joyMaxRadius);
    const a = Math.atan2(rawY, rawX);
    const dx = Math.cos(a) * clamped;
    const dy = Math.sin(a) * clamped;
    setJoyPos((prev) => ({ ...prev, dx, dy }));
    onMove(d < 5 ? 0 : dx / joyMaxRadius, d < 5 ? 0 : dy / joyMaxRadius);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setJoyPos({ ox: defaultOx, oy: defaultOy, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none touch-none">
      {/* Left Quick Utility & Consumables Strip */}
      <div
        className="pointer-events-auto absolute left-2.5 sm:left-4 flex flex-wrap items-center gap-1.5"
        style={{
          bottom: isPhonePortrait ? 168 : isPhoneLandscape ? 164 : 222,
          maxWidth: isPhonePortrait ? 164 : 260,
        }}
      >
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

        {/* On Narrow Phone Portrait: place Spirit Vision & Pendulum cleanly on the left strip so right cluster stays spacious with ZERO overlap! */}
        {isPhonePortrait && (
          <>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onToggleVision();
              }}
              className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
              style={{
                borderColor: snap.spiritVisionOn ? '#73b3a5' : 'rgba(115,179,165,0.45)',
                backgroundColor: snap.spiritVisionOn ? 'rgba(115,179,165,0.32)' : 'rgba(16,22,24,0.9)',
                color: '#9be0d0',
              }}
            >
              灵视{snap.spiritVisionOn ? '·开' : ''}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerPendulum();
              }}
              className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
              style={{
                borderColor: snap.pendulumActive ? '#f2c96b' : 'rgba(200,162,88,0.45)',
                backgroundColor: snap.pendulumActive ? 'rgba(242,201,107,0.28)' : 'rgba(16,17,22,0.9)',
                color: '#f2c96b',
              }}
            >
              灵摆
            </button>
          </>
        )}
      </div>

      {/* Left Virtual Joystick */}
      <div
        ref={zoneRef}
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        className="pointer-events-auto absolute bottom-2 left-2 sm:bottom-3 sm:left-3 touch-none"
        style={{
          width: isPhonePortrait ? 148 : isPhoneLandscape ? 180 : 220,
          height: isPhonePortrait ? 156 : isPhoneLandscape ? 154 : 206,
        }}
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
          style={{
            left: joyActive ? joyPos.ox : defaultOx,
            top: joyActive ? joyPos.oy : defaultOy,
            width: joyRingSize,
            height: joyRingSize,
            borderColor: joyActive ? 'rgba(230,200,130,0.75)' : 'rgba(200,162,88,0.36)',
            background: 'radial-gradient(circle, rgba(20,21,27,0.45) 0%, rgba(12,13,16,0.75) 100%)',
          }}
        >
          <div
            className="absolute left-1/2 top-1/2 rounded-full border-2 border-[#e6c882] shadow-lg"
            style={{
              width: joyKnobSize,
              height: joyKnobSize,
              transform: `translate(calc(-50% + ${joyPos.dx}px), calc(-50% + ${joyPos.dy}px))`,
              background: 'radial-gradient(circle at 35% 35%, #e6c882 0%, #8d6e35 70%, #3d2e14 100%)',
            }}
          />
        </div>
        {!joyActive && (
          <div className="absolute bottom-1 left-7 text-[10px] tracking-widest text-[#cfc4ad]/55">
            拖动移动
          </div>
        )}
      </div>

      {/* Right Ergonomic Action Cluster */}
      {isPhonePortrait ? (
        /* Phone Portrait (<540px wide): Spacious 4-button right thumb arc (occupies only 150px wide -> 90px+ gap from joystick!) */
        <div className="pointer-events-auto absolute bottom-3 right-2.5 h-[160px] w-[154px] touch-none">
          {/* Pathway Signature Skill */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSignature();
            }}
            className="absolute right-[78px] bottom-[84px] flex h-[54px] w-[54px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              borderColor: snap.signatureCooldownRatio >= 1 ? snap.pathwayColor : 'rgba(200,162,88,0.3)',
              backgroundColor: 'rgba(18,19,26,0.9)',
            }}
          >
            <span className="text-[11px] font-bold" style={{ color: snap.pathwayColor }}>秘术</span>
            <span className="text-[8px] text-[#cfc4ad]/80">途径技</span>
          </button>

          {/* Weapon Special */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSpecial();
            }}
            className="absolute right-[4px] bottom-[92px] flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              borderColor: snap.specialCooldownRatio >= 1 ? '#e08a3c' : 'rgba(224,138,60,0.35)',
              backgroundColor: 'rgba(24,18,15,0.9)',
            }}
          >
            <span className="text-[11px] font-bold text-[#f2b84b]">特技</span>
            <span className="text-[8px] text-[#efe5d2]/85">{weapon.specialName}</span>
          </button>

          {/* Dash / Paper Substitution */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDash();
            }}
            className="absolute right-[88px] bottom-[6px] flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              borderColor: snap.dashCharges > 0 ? '#efe5d2' : 'rgba(239,229,210,0.25)',
              backgroundColor: 'rgba(18,19,25,0.9)',
            }}
          >
            <span className="text-[11px] font-bold text-[#efe5d2]">替身</span>
            <span className="font-mono text-[9px] text-[#c8a258]">
              {snap.dashCharges}/{snap.maxDashCharges}
            </span>
          </button>

          {/* Primary Attack */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore unsupported pointer capture on older mobile WebViews
              }
              onAttackTap();
              onAttackHold(true);
            }}
            onPointerUp={() => onAttackHold(false)}
            onPointerCancel={() => onAttackHold(false)}
            className="absolute right-[2px] bottom-[2px] flex h-[76px] w-[76px] flex-col items-center justify-center rounded-full border-2 border-[#e6c882] shadow-xl active:scale-92"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #7d222b 0%, #381116 68%, #1a0b0d 100%)',
            }}
          >
            <span className="text-sm font-bold text-[#efe5d2]">攻击</span>
            <span className="text-[9px] text-[#e6c882]/90">
              {snap.maxAmmo ? (snap.reloading ? '装填' : `${snap.ammo}/${snap.maxAmmo}`) : weapon.primaryName}
            </span>
          </button>
        </div>
      ) : (
        /* Phone Landscape & Tablet: Full 6-Button Zero-Overlap Radial Arc (compact height on short landscape screens!) */
        <div
          className="pointer-events-auto absolute bottom-2.5 right-3 sm:bottom-5 sm:right-5 touch-none"
          style={{
            width: isPhoneLandscape ? 236 : 272,
            height: isPhoneLandscape ? 168 : 224,
          }}
        >
          {/* Pendulum Divination */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onTriggerPendulum();
            }}
            className="absolute flex items-center justify-center rounded-full border text-[11px] font-bold active:scale-92"
            style={{
              right: isPhoneLandscape ? 162 : 184,
              bottom: isPhoneLandscape ? 10 : 14,
              width: isPhoneLandscape ? 50 : 54,
              height: isPhoneLandscape ? 36 : 40,
              borderColor: snap.pendulumActive ? '#f2c96b' : 'rgba(200,162,88,0.42)',
              backgroundColor: snap.pendulumActive ? 'rgba(242,201,107,0.28)' : 'rgba(16,17,22,0.85)',
              color: '#f2c96b',
            }}
          >
            灵摆
          </button>

          {/* Spirit Vision */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onToggleVision();
            }}
            className="absolute flex flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              right: isPhoneLandscape ? 142 : 156,
              bottom: isPhoneLandscape ? 62 : 78,
              width: isPhoneLandscape ? 52 : 60,
              height: isPhoneLandscape ? 52 : 60,
              borderColor: snap.spiritVisionOn ? '#73b3a5' : 'rgba(115,179,165,0.38)',
              backgroundColor: snap.spiritVisionOn ? 'rgba(115,179,165,0.3)' : 'rgba(16,22,24,0.86)',
            }}
          >
            <span className="text-[11px] font-bold text-[#9be0d0]">灵视</span>
            <span className="text-[8px] text-[#efe5d2]/80">{snap.spiritVisionOn ? '开启' : '关闭'}</span>
          </button>

          {/* Pathway Signature Skill */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSignature();
            }}
            className="absolute flex flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              right: isPhoneLandscape ? 76 : 85,
              bottom: isPhoneLandscape ? 82 : 97,
              width: isPhoneLandscape ? 54 : 62,
              height: isPhoneLandscape ? 54 : 62,
              borderColor: snap.signatureCooldownRatio >= 1 ? snap.pathwayColor : 'rgba(200,162,88,0.3)',
              backgroundColor: 'rgba(18,19,26,0.88)',
            }}
          >
            <span className="text-[11px] font-bold" style={{ color: snap.pathwayColor }}>秘术</span>
            <span className="text-[8px] text-[#cfc4ad]/80">途径技</span>
          </button>

          {/* Weapon Special */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSpecial();
            }}
            className="absolute flex flex-col items-center justify-center overflow-hidden rounded-full border-2 active:scale-90"
            style={{
              right: isPhoneLandscape ? 6 : 8,
              bottom: isPhoneLandscape ? 92 : 106,
              width: isPhoneLandscape ? 58 : 68,
              height: isPhoneLandscape ? 58 : 68,
              borderColor: snap.specialCooldownRatio >= 1 ? '#e08a3c' : 'rgba(224,138,60,0.35)',
              backgroundColor: 'rgba(24,18,15,0.88)',
            }}
          >
            <span className="text-[11px] font-bold text-[#f2b84b]">特技</span>
            <span className="text-[8px] text-[#efe5d2]/85">{weapon.specialName}</span>
          </button>

          {/* Dash */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDash();
            }}
            className="absolute flex flex-col items-center justify-center rounded-full border-2 active:scale-90"
            style={{
              right: isPhoneLandscape ? 90 : 104,
              bottom: isPhoneLandscape ? 6 : 8,
              width: isPhoneLandscape ? 58 : 68,
              height: isPhoneLandscape ? 58 : 68,
              borderColor: snap.dashCharges > 0 ? '#efe5d2' : 'rgba(239,229,210,0.25)',
              backgroundColor: 'rgba(18,19,25,0.88)',
            }}
          >
            <span className="text-[11px] font-bold text-[#efe5d2]">替身</span>
            <span className="font-mono text-[9px] text-[#c8a258]">
              {snap.dashCharges}/{snap.maxDashCharges}
            </span>
          </button>

          {/* Primary Attack */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore unsupported pointer capture on older mobile WebViews
              }
              onAttackTap();
              onAttackHold(true);
            }}
            onPointerUp={() => onAttackHold(false)}
            onPointerCancel={() => onAttackHold(false)}
            className="absolute flex flex-col items-center justify-center rounded-full border-2 border-[#e6c882] shadow-xl active:scale-92"
            style={{
              right: 2,
              bottom: 2,
              width: isPhoneLandscape ? 76 : 88,
              height: isPhoneLandscape ? 76 : 88,
              background: 'radial-gradient(circle at 35% 30%, #7d222b 0%, #381116 68%, #1a0b0d 100%)',
            }}
          >
            <span className="text-sm sm:text-base font-bold text-[#efe5d2]">攻击</span>
            <span className="text-[9px] sm:text-[10px] text-[#e6c882]/90">
              {snap.maxAmmo ? (snap.reloading ? '装填' : `${snap.ammo}/${snap.maxAmmo}`) : weapon.primaryName}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
