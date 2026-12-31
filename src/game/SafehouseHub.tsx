import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Compass,
  FlaskConical,
  Home,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import { ArtKey, gameAssets } from './assets';
import { sound } from './audio';
import { getPathwayDef, getSefirahGroup, getSequenceNode } from './pathways';
import { PlayerProfile } from './types';
import { getPotionRecipe } from './worldData';

export type HubStationId = 'cauldron' | 'loadout' | 'tarot' | 'codex' | 'deploy';

interface HubStation {
  id: HubStationId;
  x: number;
  y: number;
  interactRadius: number;
  title: string;
  subtitle: string;
  accent: string;
  artKey?: ArtKey;
  spriteH?: number;
}

const HALL_W = 1120;
const HALL_H = 760;
const WALL_PAD = 74;

const HUB_STATIONS: HubStation[] = [
  {
    id: 'cauldron',
    x: 560,
    y: 175,
    interactRadius: 118,
    title: '炼金坩埚 · 晋升祭坛',
    subtitle: '调配魔药 / 转换途径 / 晋升仪式',
    accent: '#6ec4a8',
    artKey: 'prop_cauldron',
    spriteH: 132,
  },
  {
    id: 'loadout',
    x: 215,
    y: 390,
    interactRadius: 112,
    title: '维多利亚军械柜',
    subtitle: '切换武器 / 佩戴封印物',
    accent: '#e08a3c',
    artKey: 'prop_armory',
    spriteH: 136,
  },
  {
    id: 'tarot',
    x: 905,
    y: 390,
    interactRadius: 112,
    title: '塔罗会暗市商摊',
    subtitle: '购买非凡材料 / 符咒 / 变卖遗物',
    accent: '#f2c96b',
    artKey: 'prop_chest',
    spriteH: 76,
  },
  {
    id: 'codex',
    x: 230,
    y: 185,
    interactRadius: 102,
    title: '灰雾星界书台',
    subtitle: '查看 22 条途径 3D 图鉴',
    accent: '#9be0d0',
    artKey: 'prop_altar',
    spriteH: 94,
  },
  {
    id: 'deploy',
    x: 560,
    y: 635,
    interactRadius: 116,
    title: '伦敦迷雾出征大门',
    subtitle: '选择伦敦街区 · 踏入雾夜搜猎',
    accent: '#e04652',
  },
];

const HUB_LAMPS = [
  { x: 350, y: 155 },
  { x: 770, y: 155 },
  { x: 140, y: 545 },
  { x: 980, y: 545 },
  { x: 425, y: 630 },
  { x: 695, y: 630 },
];

interface SafehouseHubProps {
  profile: PlayerProfile;
  vp: { w: number; h: number };
  paused: boolean;
  onOpenStation: (station: HubStationId) => void;
  onBackToTitle: () => void;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function pickGentlemanDirectionalSprite(angle: number): { key: ArtKey; flipX: boolean } {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  if (s < -0.58) {
    return { key: 'player_gentleman_back', flipX: c < 0 };
  }
  if (s > 0.58) {
    return { key: 'player_gentleman', flipX: c < 0 };
  }
  return { key: 'player_gentleman_side', flipX: c < 0 };
}

export const SafehouseHub: React.FC<SafehouseHubProps> = ({
  profile,
  vp,
  paused,
  onOpenStation,
  onBackToTitle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onOpenStationRef = useRef(onOpenStation);
  onOpenStationRef.current = onOpenStation;

  const [nearbyStation, setNearbyStation] = useState<HubStation | null>(null);
  const nearbyRef = useRef<HubStation | null>(null);

  // Virtual joystick state for mobile/tablet walking in the Hades-style hall
  const isNarrow = vp.w < 540;
  const joyMaxRadius = isNarrow ? 36 : 44;
  const joyRingSize = isNarrow ? 88 : 104;
  const joyKnobSize = isNarrow ? 36 : 42;
  const defaultOx = isNarrow ? 64 : 82;
  const defaultOy = isNarrow ? 74 : 90;
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const joyZoneRef = useRef<HTMLDivElement | null>(null);
  const [joyActive, setJoyActive] = useState(false);
  const [joyPos, setJoyPos] = useState({ ox: defaultOx, oy: defaultOy, dx: 0, dy: 0 });
  const touchMoveRef = useRef({ x: 0, y: 0 });

  // Walkable hero runtime state
  const stateRef = useRef({
    x: 560,
    y: 415,
    vx: 0,
    vy: 0,
    facing: Math.PI / 2,
    stepPhase: 0,
    camX: 560,
    camY: 415,
    camZoom: 0.9,
    time: 0,
    walkTarget: null as { x: number; y: number; autoOpen?: HubStationId } | null,
    ripple: null as { x: number; y: number; life: number } | null,
    keys: new Set<string>(),
  });

  // Check if potion ritual is currently ready to highlight the Alchemy Cauldron!
  const curPw = getPathwayDef(profile.pathwayId);
  const curSeq = getSequenceNode(profile.pathwayId, profile.sequenceLevel);
  const curGroup = getSefirahGroup(curPw.sefirahGroup);
  const nextSeqLevel = Math.max(0, profile.sequenceLevel - 1);
  const recipe = getPotionRecipe(profile.pathwayId, nextSeqLevel);
  const targetSeqNode = getSequenceNode(profile.pathwayId, nextSeqLevel);
  const bossReqOk =
    !targetSeqNode.requiredBossId ||
    profile.clearedBosses.includes(targetSeqNode.requiredBossId) ||
    profile.clearedBosses.includes('boss_amon') ||
    profile.clearedBosses.includes('boss_true_creator');
  const readyToAscend =
    profile.sequenceLevel > 0 &&
    profile.digestion >= 100 &&
    (profile.stash[recipe.mainItemId] ?? 0) >= recipe.mainCount &&
    (profile.stash[recipe.suppItemId] ?? 0) >= recipe.suppCount &&
    bossReqOk;
  const readyRef = useRef(readyToAscend);
  readyRef.current = readyToAscend;
  const pwColorRef = useRef(curPw.accentColor);
  pwColorRef.current = curPw.accentColor;

  const walkToStation = (stationId: HubStationId) => {
    const st = HUB_STATIONS.find((s) => s.id === stationId);
    if (!st) return;
    const tx = st.x;
    const ty = st.id === 'deploy' ? st.y - 42 : st.y + 52;
    stateRef.current.walkTarget = { x: tx, y: ty, autoOpen: stationId };
    stateRef.current.ripple = { x: st.x, y: st.y, life: 0.7 };
  };

  useEffect(() => {
    gameAssets.preloadAll();

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      stateRef.current.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') {
        if (nearbyRef.current) {
          e.preventDefault();
          sound.boonChime();
          onOpenStationRef.current(nearbyRef.current.id);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId: number | null = null;
    let lastTime = performance.now();

    const drawGrounded = (
      ctx: CanvasRenderingContext2D,
      img: HTMLImageElement,
      x: number,
      footY: number,
      targetHeight: number,
      flipX = false,
      tiltRad = 0
    ) => {
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const drawH = targetHeight;
      const drawW = drawH * aspect;
      ctx.save();
      ctx.translate(x, footY);
      if (tiltRad !== 0) ctx.rotate(tiltRad);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(Math.max(0, (now - lastTime) / 1000), 0.05);
      lastTime = now;

      const s = stateRef.current;
      s.time += dt;

      if (!pausedRef.current) {
        // Gather movement from keyboard + virtual joystick + tap-to-walk target
        let mx = 0;
        let my = 0;
        if (s.keys.has('KeyW') || s.keys.has('ArrowUp')) my -= 1;
        if (s.keys.has('KeyS') || s.keys.has('ArrowDown')) my += 1;
        if (s.keys.has('KeyA') || s.keys.has('ArrowLeft')) mx -= 1;
        if (s.keys.has('KeyD') || s.keys.has('ArrowRight')) mx += 1;

        const tx = touchMoveRef.current.x;
        const ty = touchMoveRef.current.y;
        if (Math.hypot(tx, ty) > 0.08) {
          mx = tx;
          my = ty;
        }

        if (Math.hypot(mx, my) > 0.08) {
          // Manual input cancels click-to-walk
          s.walkTarget = null;
          const len = Math.hypot(mx, my);
          if (len > 1) {
            mx /= len;
            my /= len;
          }
        } else if (s.walkTarget) {
          const dx = s.walkTarget.x - s.x;
          const dy = s.walkTarget.y - s.y;
          const d = Math.hypot(dx, dy);
          if (d < 16) {
            const auto = s.walkTarget.autoOpen;
            s.walkTarget = null;
            if (auto) {
              sound.boonChime();
              onOpenStationRef.current(auto);
            }
          } else {
            mx = dx / d;
            my = dy / d;
          }
        }

        const moveSpeed = 250;
        s.vx += (mx * moveSpeed - s.vx) * Math.min(1, dt * 14);
        s.vy += (my * moveSpeed - s.vy) * Math.min(1, dt * 14);
        s.x = clamp(s.x + s.vx * dt, WALL_PAD + 34, HALL_W - WALL_PAD - 34);
        s.y = clamp(s.y + s.vy * dt, WALL_PAD + 56, HALL_H - WALL_PAD - 24);

        const spd = Math.hypot(s.vx, s.vy);
        if (spd > 12) {
          s.facing = Math.atan2(s.vy, s.vx);
          s.stepPhase += dt * 11;
        }

        if (s.ripple) {
          s.ripple.life -= dt;
          if (s.ripple.life <= 0) s.ripple = null;
        }

        // Detect closest interactive station
        let best: HubStation | null = null;
        let bestDist = Infinity;
        for (const st of HUB_STATIONS) {
          const d = Math.hypot(s.x - st.x, s.y - st.y);
          if (d <= st.interactRadius && d < bestDist) {
            bestDist = d;
            best = st;
          }
        }
        if (best?.id !== nearbyRef.current?.id) {
          nearbyRef.current = best;
          setNearbyStation(best);
        }
      }

      // Render Hades-style Victorian Safe House Hall!
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(1, canvas.clientWidth || window.innerWidth || 390);
      const cssH = Math.max(1, canvas.clientHeight || window.innerHeight || 720);
      const targetW = Math.max(1, Math.floor(cssW * dpr));
      const targetH = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Responsive camera zoom: full cozy hall view on desktop, smooth hero-following on phone!
      if (cssW < 560) {
        s.camZoom = clamp(cssW / 540, 0.66, 0.88);
      } else if (cssH < 480) {
        s.camZoom = clamp(cssH / 490, 0.66, 0.92);
      } else {
        s.camZoom = clamp(Math.min(cssW / (HALL_W * 0.96), cssH / (HALL_H * 0.96)), 0.82, 1.15);
      }

      const halfVisW = cssW / (2 * s.camZoom);
      const halfVisH = cssH / (2 * s.camZoom);
      const targetCamX =
        halfVisW * 2 >= HALL_W ? HALL_W / 2 : clamp(s.x, halfVisW - 24, HALL_W - halfVisW + 24);
      const targetCamY =
        halfVisH * 2 >= HALL_H ? HALL_H / 2 : clamp(s.y, halfVisH - 24, HALL_H - halfVisH + 24);
      s.camX += (targetCamX - s.camX) * Math.min(1, dt * 8);
      s.camY += (targetCamY - s.camY) * Math.min(1, dt * 8);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0c0d13';
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.save();
      ctx.translate(cssW / 2, cssH / 2);
      ctx.scale(s.camZoom, s.camZoom);
      ctx.translate(-s.camX, -s.camY);

      // 1. Cathedral Floor Pattern
      const floorPat = gameAssets.getPattern(ctx, 'floor_backlund');
      ctx.fillStyle = floorPat || '#1d1920';
      ctx.fillRect(WALL_PAD, WALL_PAD, HALL_W - WALL_PAD * 2, HALL_H - WALL_PAD * 2);

      // 2. Crimson & Antique-Gold Victorian Hall Carpet Runner (Cross connecting all stations!)
      ctx.save();
      // Vertical main carpet (Cauldron -> Center -> London Exit Gate)
      ctx.fillStyle = 'rgba(104, 22, 32, 0.72)';
      ctx.fillRect(508, 175, 104, 470);
      ctx.strokeStyle = 'rgba(230, 200, 130, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(514, 181, 92, 458);
      // Horizontal wing carpet (Armory <-> Center <-> Tarot Market)
      ctx.fillStyle = 'rgba(104, 22, 32, 0.68)';
      ctx.fillRect(215, 355, 690, 82);
      ctx.strokeStyle = 'rgba(230, 200, 130, 0.62)';
      ctx.strokeRect(221, 361, 678, 70);

      // Grand Gray Fog Octagonal Medallion in Hall Center
      ctx.beginPath();
      ctx.arc(560, 396, 86, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20, 18, 26, 0.78)';
      ctx.fill();
      ctx.strokeStyle = '#c8a258';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(560, 396, 68, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 200, 130, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Surrounding Gothic Stone Hall Walls
      const wallPat = gameAssets.getPattern(ctx, 'wall_gothic');
      ctx.fillStyle = wallPat || '#222028';
      ctx.fillRect(0, 0, HALL_W, WALL_PAD);
      ctx.fillRect(0, HALL_H - WALL_PAD, HALL_W, WALL_PAD);
      ctx.fillRect(0, WALL_PAD, WALL_PAD, HALL_H - WALL_PAD * 2);
      ctx.fillRect(HALL_W - WALL_PAD, WALL_PAD, WALL_PAD, HALL_H - WALL_PAD * 2);
      // Open Southern London Mist Archway cutout!
      const archGrad = ctx.createRadialGradient(560, HALL_H - 30, 12, 560, HALL_H - 30, 140);
      archGrad.addColorStop(0, 'rgba(130, 186, 198, 0.45)');
      archGrad.addColorStop(0.55, 'rgba(42, 66, 78, 0.45)');
      archGrad.addColorStop(1, 'rgba(12, 14, 22, 0.92)');
      ctx.fillStyle = archGrad;
      ctx.fillRect(468, HALL_H - WALL_PAD, 184, WALL_PAD);
      ctx.strokeStyle = '#c8a258';
      ctx.lineWidth = 3;
      ctx.strokeRect(WALL_PAD, WALL_PAD, HALL_W - WALL_PAD * 2, HALL_H - WALL_PAD * 2);

      // 4. Warm Gaslamp Pools across the Hall
      for (const lp of HUB_LAMPS) {
        const fl = 0.92 + Math.sin(s.time * 5 + lp.x) * 0.08;
        const g = ctx.createRadialGradient(lp.x, lp.y, 10, lp.x, lp.y, 210 * fl);
        g.addColorStop(0, 'rgba(245, 178, 86, 0.28)');
        g.addColorStop(1, 'rgba(245, 178, 86, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 210 * fl, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Interactive Station Ground Floor Sigil Rings
      for (const st of HUB_STATIONS) {
        const isNear = nearbyRef.current?.id === st.id;
        const pulse = 0.65 + Math.sin(s.time * 4 + st.x) * 0.35;
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.strokeStyle = isNear ? '#fff1c1' : st.accent;
        ctx.globalAlpha = isNear ? 0.95 : 0.45 * pulse;
        ctx.lineWidth = isNear ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(0, 14, isNear ? 68 : 58, isNear ? 28 : 24, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (st.id === 'cauldron' && readyRef.current) {
          ctx.strokeStyle = '#6ec4a8';
          ctx.globalAlpha = 0.55 + Math.sin(s.time * 6) * 0.35;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 14, 78, 33, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Click-to-walk destination golden ripple
      if (s.ripple) {
        const r = 1 - s.ripple.life / 0.7;
        ctx.save();
        ctx.strokeStyle = `rgba(242, 201, 107, ${(1 - r) * 0.85})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(s.ripple.x, s.ripple.y, 12 + r * 30, 6 + r * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Y-Sorted 2.5D Props, NPCs, Archway & Gentleman
      type HubDraw = { sortY: number; draw: () => void };
      const queue: HubDraw[] = [];

      // Gaslamps
      for (const lp of HUB_LAMPS) {
        queue.push({
          sortY: lp.y,
          draw: () => {
            const img = gameAssets.getImage('prop_gaslamp');
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(lp.x, lp.y + 4, 15, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            if (img) drawGrounded(ctx, img, lp.x, lp.y + 6, 108);
          },
        });
      }

      // Stations
      for (const st of HUB_STATIONS) {
        queue.push({
          sortY: st.y + 8,
          draw: () => {
            ctx.save();
            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.46)';
            ctx.beginPath();
            ctx.ellipse(st.x, st.y + 12, 56, 22, 0, 0, Math.PI * 2);
            ctx.fill();

            if (st.id === 'deploy') {
              // Grand Victorian London Iron Departure Gate + London Carriage & Clocktower glimpse!
              const carriage = gameAssets.getImage('london_carriage');
              const clock = gameAssets.getImage('london_clocktower');
              if (clock) {
                ctx.globalAlpha = 0.82;
                drawGrounded(ctx, clock, st.x - 95, st.y + 46, 156);
                ctx.globalAlpha = 1;
              }
              if (carriage) {
                drawGrounded(ctx, carriage, st.x + 110, st.y + 36, 102);
              }
              // Ornate wrought-iron arch pillars
              ctx.fillStyle = '#24232c';
              ctx.strokeStyle = '#e6c882';
              ctx.lineWidth = 2.5;
              ctx.fillRect(st.x - 78, st.y - 76, 16, 86);
              ctx.strokeRect(st.x - 78, st.y - 76, 16, 86);
              ctx.fillRect(st.x + 62, st.y - 76, 16, 86);
              ctx.strokeRect(st.x + 62, st.y - 76, 16, 86);
              ctx.beginPath();
              ctx.moveTo(st.x - 80, st.y - 74);
              ctx.quadraticCurveTo(st.x, st.y - 134, st.x + 80, st.y - 74);
              ctx.strokeStyle = '#f2c96b';
              ctx.lineWidth = 5;
              ctx.stroke();
            } else if (st.id === 'tarot') {
              // Hooded Tarot Club Broker NPC behind chest & candlelit stall
              const broker = gameAssets.getImage('enemy_cultist');
              const chest = gameAssets.getImage('prop_chest');
              if (broker) drawGrounded(ctx, broker, st.x + 26, st.y + 6, 88, true);
              if (chest) drawGrounded(ctx, chest, st.x - 24, st.y + 22, 68);
            } else if (st.artKey) {
              const img = gameAssets.getImage(st.artKey);
              if (img) drawGrounded(ctx, img, st.x, st.y + 26, st.spriteH ?? 120);
            }

            // Floating Victorian Signpost Plaque above each station
            const isNear = nearbyRef.current?.id === st.id;
            const labelY = st.id === 'deploy' ? st.y - 118 : st.y - (st.spriteH ?? 110) - 6;
            ctx.font = 'bold 13px "Noto Serif SC", serif';
            ctx.textAlign = 'center';
            const titleText =
              st.id === 'cauldron' && readyRef.current ? `✨ ${st.title}（可晋升！）` : st.title;
            const tw = ctx.measureText(titleText).width + 20;
            ctx.fillStyle = isNear ? 'rgba(26, 22, 16, 0.94)' : 'rgba(13, 14, 20, 0.84)';
            ctx.strokeStyle = isNear ? '#f2c96b' : `${st.accent}99`;
            ctx.lineWidth = isNear ? 2 : 1.2;
            ctx.fillRect(st.x - tw / 2, labelY - 17, tw, 24);
            ctx.strokeRect(st.x - tw / 2, labelY - 17, tw, 24);
            ctx.fillStyle = isNear ? '#fff3cf' : st.accent;
            ctx.fillText(titleText, st.x, labelY - 1);
            ctx.restore();
          },
        });
      }

      // Protagonist: 4-Directional European Victorian Gentleman!
      queue.push({
        sortY: s.y + 14,
        draw: () => {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
          ctx.beginPath();
          ctx.ellipse(0, 14, 22, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `${pwColorRef.current}99`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 14, 26, 11, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Movement direction golden chevron
          ctx.save();
          ctx.translate(Math.cos(s.facing) * 30, 10 + Math.sin(s.facing) * 14);
          ctx.rotate(s.facing);
          ctx.fillStyle = '#f2c96b';
          ctx.beginPath();
          ctx.moveTo(7, 0);
          ctx.lineTo(-3, -4);
          ctx.lineTo(-3, 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          const moving = Math.hypot(s.vx, s.vy) > 12;
          const bob = moving ? Math.abs(Math.sin(s.stepPhase)) * 5 : Math.sin(s.time * 2.5) * 1.4;
          const tilt = moving ? Math.sin(s.stepPhase) * 0.045 : 0;
          const { key, flipX } = pickGentlemanDirectionalSprite(s.facing);
          const img = gameAssets.getImage(key) || gameAssets.getImage('player_gentleman');
          if (img) {
            drawGrounded(ctx, img, 0, 18 - bob, 96, flipX, tilt);
          }
          ctx.restore();
        },
      });

      queue.sort((a, b) => a.sortY - b.sortY);
      for (const item of queue) item.draw();

      // Subtle Floating Gray Fog Gold Dust Motes
      ctx.fillStyle = 'rgba(242, 209, 132, 0.35)';
      for (let i = 0; i < 18; i++) {
        const px = ((i * 197 + s.time * (12 + (i % 4) * 4)) % (HALL_W - 140)) + 70;
        const py = ((i * 131 + Math.sin(s.time + i) * 18) % (HALL_H - 140)) + 70;
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Soft warm hall vignette
      const vig = ctx.createRadialGradient(
        cssW / 2,
        cssH / 2,
        Math.min(cssW, cssH) * 0.38,
        cssW / 2,
        cssH / 2,
        Math.max(cssW, cssH) * 0.78
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(6,7,11,0.46)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const s = stateRef.current;
    const wx = s.camX + (sx - rect.width / 2) / s.camZoom;
    const wy = s.camY + (sy - rect.height / 2) / s.camZoom;

    // Check if user tapped directly on a station!
    for (const st of HUB_STATIONS) {
      if (Math.hypot(wx - st.x, wy - st.y) < 88) {
        if (Math.hypot(s.x - st.x, s.y - st.y) <= st.interactRadius) {
          sound.boonChime();
          onOpenStation(st.id);
        } else {
          walkToStation(st.id);
        }
        return;
      }
    }

    // Otherwise walk smoothly to the clicked floor spot
    const tx = clamp(wx, WALL_PAD + 34, HALL_W - WALL_PAD - 34);
    const ty = clamp(wy, WALL_PAD + 56, HALL_H - WALL_PAD - 24);
    s.walkTarget = { x: tx, y: ty };
    s.ripple = { x: tx, y: ty, life: 0.7 };
  };

  // Virtual Joystick handlers
  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const rect = joyZoneRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : defaultOx;
    const oy = rect ? e.clientY - rect.top : defaultOy;
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: e.clientX, y: e.clientY };
    setJoyActive(true);
    setJoyPos({ ox, oy, dx: 0, dy: 0 });
    touchMoveRef.current = { x: 0, y: 0 };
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
    touchMoveRef.current = d < 5 ? { x: 0, y: 0 } : { x: dx / joyMaxRadius, y: dy / joyMaxRadius };
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setJoyPos({ ox: defaultOx, oy: defaultOy, dx: 0, dy: 0 });
    touchMoveRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      className="relative overflow-hidden bg-[#0c0d13] select-none touch-none"
      style={{ position: 'relative', width: `${vp.w}px`, height: `${vp.h}px`, overflow: 'hidden' }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block cursor-pointer touch-none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${vp.w}px`,
          height: `${vp.h}px`,
          display: 'block',
        }}
      />

      {/* Top Safe House HUD & Quick-Walk Shortcuts */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-4">
        {/* Left Character Status */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#c8a258]/40 bg-[#101118]/92 px-2.5 py-1.5 shadow-xl">
          <button
            type="button"
            onClick={onBackToTitle}
            title="返回启动封面"
            className="rounded-lg border border-[#c8a258]/30 bg-[#1a1c26] p-1.5 text-[#c8a258] hover:border-[#f2c96b]"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                style={{ backgroundColor: `${curPw.accentColor}26`, color: curPw.accentColor }}
              >
                {profile.sequenceLevel === 0 ? '真神0' : `S${profile.sequenceLevel}`}
              </span>
              <span className="truncate font-serif text-xs sm:text-sm font-bold text-[#efe5d2]">
                {curSeq.name}
              </span>
              <span className="hidden sm:inline font-mono text-[10px] text-[#c8a258]/80">v1.0.7</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#cfc4ad]/85">
              <span>消化 {profile.digestion}%</span>
              <span className="flex items-center gap-0.5 font-mono font-bold text-[#f2c96b]">
                <Coins className="h-3 w-3" /> £{profile.gold}
              </span>
            </div>
          </div>
        </div>

        {/* Right Quick-Walk Station Chips (clicking walks Klein right over!) */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => walkToStation('cauldron')}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold shadow ${
              readyToAscend
                ? 'border-[#6ec4a8] bg-[#16312d]/95 text-[#9be0d0]'
                : 'border-[#c8a258]/35 bg-[#11131b]/92 text-[#efe5d2]'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 text-[#6ec4a8]" />
            <span>坩埚{readyToAscend ? '!' : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => walkToStation('loadout')}
            className="flex items-center gap-1 rounded-lg border border-[#c8a258]/35 bg-[#11131b]/92 px-2 py-1.5 text-[11px] font-bold text-[#efe5d2] shadow"
          >
            <Swords className="h-3.5 w-3.5 text-[#e08a3c]" />
            <span>军械</span>
          </button>
          <button
            type="button"
            onClick={() => walkToStation('tarot')}
            className="flex items-center gap-1 rounded-lg border border-[#c8a258]/35 bg-[#11131b]/92 px-2 py-1.5 text-[11px] font-bold text-[#efe5d2] shadow"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#f2c96b]" />
            <span>塔罗商</span>
          </button>
          <button
            type="button"
            onClick={() => walkToStation('deploy')}
            className="flex items-center gap-1 rounded-lg border border-[#e04652]/70 bg-[#2b1016]/95 px-2.5 py-1.5 text-[11px] font-bold text-[#ffd6da] shadow"
          >
            <Compass className="h-3.5 w-3.5 text-[#ff6b78]" />
            <span>出征大门</span>
          </button>
        </div>
      </div>

      {/* Subtle Guidance Pill at Top Center */}
      {!paused && !nearbyStation && (
        <div className="pointer-events-none absolute inset-x-0 top-[96px] sm:top-16 z-10 flex justify-center px-3">
          <div className="flex items-center gap-1.5 rounded-full border border-[#c8a258]/30 bg-[#101118]/88 px-3 py-1 text-[10px] sm:text-[11px] text-[#e6c882] shadow">
            <Sparkles className="h-3 w-3 shrink-0 text-[#f2c96b]" />
            <span className="truncate">摇杆 / 点击地面漫步至设施互动（南侧大门出征伦敦）</span>
          </div>
        </div>
      )}

      {/* Bottom Controls: Left Virtual Joystick + Right Context Interact Button */}
      {!paused && (
        <>
          <div
            ref={joyZoneRef}
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="pointer-events-auto absolute bottom-2 left-2 z-20 touch-none"
            style={{ width: isNarrow ? 132 : 180, height: isNarrow ? 138 : 170 }}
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
              <div className="absolute bottom-1 left-6 text-[10px] tracking-widest text-[#cfc4ad]/60">
                拖动漫步
              </div>
            )}
          </div>

          {/* Interactive Station Prompt / Action Button (Bottom Right) */}
          <div className="pointer-events-auto absolute bottom-4 right-2.5 sm:bottom-6 sm:right-6 z-20 flex flex-col items-end gap-2">
            {nearbyStation ? (
              <button
                type="button"
                onClick={() => {
                  sound.boonChime();
                  onOpenStation(nearbyStation.id);
                }}
                className="flex max-w-[218px] sm:max-w-sm items-center gap-2 sm:gap-2.5 rounded-2xl border-2 px-3 py-2.5 sm:px-5 sm:py-3.5 text-left shadow-2xl transition active:scale-95"
                style={{
                  borderColor: nearbyStation.accent,
                  background: 'linear-gradient(135deg, rgba(24,20,16,0.96) 0%, rgba(16,17,24,0.96) 100%)',
                }}
              >
                <div
                  className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    borderColor: `${nearbyStation.accent}88`,
                    backgroundColor: `${nearbyStation.accent}22`,
                    color: nearbyStation.accent,
                  }}
                >
                  {nearbyStation.id === 'cauldron' && <FlaskConical className="h-4 w-4 sm:h-5 sm:w-5" />}
                  {nearbyStation.id === 'loadout' && <Swords className="h-4 w-4 sm:h-5 sm:w-5" />}
                  {nearbyStation.id === 'tarot' && <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />}
                  {nearbyStation.id === 'codex' && <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />}
                  {nearbyStation.id === 'deploy' && <Compass className="h-4 w-4 sm:h-5 sm:w-5" />}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-serif text-xs sm:text-base font-bold text-[#fff4d8]">
                    互动 · {nearbyStation.title}
                  </div>
                  <div className="truncate text-[10px] sm:text-[11px]" style={{ color: nearbyStation.accent }}>
                    点击或按 E · {nearbyStation.subtitle}
                  </div>
                </div>
              </button>
            ) : (
              <div className="max-w-[200px] sm:max-w-none rounded-xl border border-[#c8a258]/25 bg-[#11131b]/82 px-2.5 py-1.5 sm:px-3 sm:py-2 text-right text-[10px] text-[#cfc4ad]/75">
                <div>灰雾之上 · 贝克兰德据点大厅</div>
                <div className="text-[#c8a258]">走近或直接点击设施互动</div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
