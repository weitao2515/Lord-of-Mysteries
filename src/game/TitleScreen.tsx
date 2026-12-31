import React, { useEffect } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  FlaskConical,
  Footprints,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { gameAssets, getArtUrl } from './assets';
import { sound } from './audio';
import { getPathwayDef, getSequenceNode } from './pathways';
import { PlayerProfile } from './types';

interface TitleScreenProps {
  profile: PlayerProfile | null;
  onContinue: () => void;
  onNewJourney: () => void;
  onOpenCodex: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  onContinue,
  onNewJourney,
  onOpenCodex,
}) => {
  useEffect(() => {
    gameAssets.preloadAll();
  }, []);

  const curPw = profile ? getPathwayDef(profile.pathwayId) : null;
  const curSeq = profile ? getSequenceNode(profile.pathwayId, profile.sequenceLevel) : null;

  return (
    <div className="relative min-h-screen min-h-dvh w-full overflow-x-hidden bg-[#090a0f] text-[#efe5d2] flex flex-col justify-between touch-pan-y">
      {/* Full-bleed 19th-Century Victorian London Midnight Background */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${getArtUrl('title_london_bg')})`,
          backgroundPosition: '68% 35%',
        }}
      />
      {/* Cinematic Dark-Gold Vignette & Fog Gradients for Crisp Readability */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(8,9,14,0.92) 0%, rgba(10,12,18,0.74) 48%, rgba(10,12,18,0.34) 100%), linear-gradient(180deg, rgba(8,9,14,0.62) 0%, rgba(8,9,14,0.12) 38%, rgba(8,9,14,0.88) 100%)',
        }}
      />

      {/* Top Subtle Status & Version Bar */}
      <header className="relative z-10 flex items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center gap-2 rounded-full border border-[#c8a258]/40 bg-[#11131b]/80 px-3 py-1 text-[11px] tracking-[0.2em] text-[#e6c882] shadow-lg">
          <Sparkles className="h-3.5 w-3.5 text-[#f2c96b]" />
          <span>LORD OF THE MYSTERIES</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#c8a258]/35 bg-[#11131b]/80 px-2.5 py-1 font-mono text-[11px] text-[#c8a258]">
            v1.0.7 · 伦敦雾夜版
          </span>
        </div>
      </header>

      {/* Main Hero Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-6 sm:px-8 sm:py-10">
        <div className="max-w-xl">
          {/* Ornate Victorian Occult Crest Icon */}
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f2c96b]/60 bg-gradient-to-br from-[#2a2115]/95 to-[#12131c]/95 shadow-[0_0_28px_rgba(242,201,107,0.22)]">
              <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
                <circle cx="32" cy="32" r="24" fill="none" stroke="#c8a258" strokeWidth="2.2" strokeDasharray="5 3" />
                <circle cx="32" cy="32" r="15" fill="none" stroke="#f2c96b" strokeWidth="1.6" />
                <path d="M32 6 L36 26 L56 32 L36 38 L32 58 L28 38 L8 32 L28 26 Z" fill="#f2c96b" fillOpacity="0.88" />
                <circle cx="32" cy="32" r="4.5" fill="#12131c" stroke="#f2c96b" strokeWidth="1.8" />
              </svg>
            </div>
            <div>
              <div className="text-[11px] font-semibold tracking-[0.26em] text-[#f2c96b] uppercase">
                VICTORIAN LONDON · 1349
              </div>
              <div className="mt-0.5 text-xs text-[#cfc4ad]/90">
                贝克兰德与廷根的雾夜 · 序列 9 至 序列 0 成神之路
              </div>
            </div>
          </div>

          {/* Game Title */}
          <h1 className="font-serif text-4xl font-extrabold leading-tight tracking-wide text-[#faf2e1] drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)] sm:text-6xl">
            灰雾深渊
            <span className="mt-1 block bg-gradient-to-r from-[#f5d586] via-[#d9ab54] to-[#e06a5f] bg-clip-text text-2xl font-bold text-transparent sm:text-3xl">
              诡秘之主 · 伦敦搜猎与晋升
            </span>
          </h1>

          <p className="mt-3 max-w-lg text-xs leading-relaxed text-[#dfd5c1]/90 sm:text-sm">
            化身 19 世纪欧洲维多利亚绅士，在煤气灯摇曳的近代伦敦雾巷中潜行搜刮非凡主材、对抗邪教徒与阿蒙投影；回到可自由漫步的灰雾安全屋大厅，亲手走到坩埚、军械柜与塔罗会暗市前调配魔药、举办晋升仪式。
          </p>

          {/* Feature Icon Badges */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="flex items-center gap-2 rounded-xl border border-[#c8a258]/30 bg-[#12141d]/82 px-2.5 py-2 shadow">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#c8a258]/18 text-[#f2c96b]">
                <Compass className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-[#efe5d2]">近代伦敦街区</div>
                <div className="truncate text-[9px] text-[#cfc4ad]/75">洋房马车与钟楼</div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#73b3a5]/30 bg-[#11181c]/82 px-2.5 py-2 shadow">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#73b3a5]/18 text-[#9be0d0]">
                <Footprints className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-[#efe5d2]">哈迪斯式据点</div>
                <div className="truncate text-[9px] text-[#cfc4ad]/75">走动交互大厅</div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#e08a3c]/30 bg-[#191412]/82 px-2.5 py-2 shadow">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#e08a3c]/18 text-[#f2b84b]">
                <FlaskConical className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-[#efe5d2]">魔药调配仪式</div>
                <div className="truncate text-[9px] text-[#cfc4ad]/75">序列 9→0 晋升</div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#e04652]/30 bg-[#1b1115]/82 px-2.5 py-2 shadow">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#e04652]/18 text-[#ff8a94]">
                <Swords className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-bold text-[#efe5d2]">即时动作搜打撤</div>
                <div className="truncate text-[9px] text-[#cfc4ad]/75">灵视·灵摆·秘偶</div>
              </div>
            </div>
          </div>

          {/* Existing Save Preview Card (if player already has a save) */}
          {profile && curPw && curSeq && (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#c8a258]/45 bg-[#12141e]/88 p-3 shadow-xl">
              <div className="h-14 w-11 shrink-0 overflow-hidden rounded-xl border border-[#c8a258]/50 bg-[#1b1815] p-0.5">
                <img
                  src={getArtUrl('player_gentleman')}
                  alt="当前绅士档案"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    style={{ backgroundColor: `${curPw.accentColor}26`, color: curPw.accentColor }}
                  >
                    {profile.sequenceLevel === 0 ? '真神 · 序列0' : `序列 ${profile.sequenceLevel}`}
                  </span>
                  <span className="font-serif text-sm font-bold text-[#efe5d2]">
                    {curSeq.name} · {curPw.name}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#cfc4ad]/80">
                  <span>消化度 {profile.digestion}%</span>
                  <span>·</span>
                  <span className="font-mono text-[#f2c96b]">£ {profile.gold}</span>
                  <span>·</span>
                  <span>撤离 {profile.stats.extractions}/{profile.stats.raids}</span>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            {profile ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    sound.boonChime();
                    onContinue();
                  }}
                  className="group flex items-center justify-center gap-2.5 rounded-xl border-2 border-[#f2c96b] bg-gradient-to-r from-[#7d1924] via-[#b52734] to-[#8a1d28] px-7 py-3.5 font-serif text-base font-bold tracking-wider text-[#fff6e5] shadow-[0_6px_28px_rgba(181,39,52,0.45)] transition hover:brightness-115 active:scale-[0.98]"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>进入灰雾据点 · 继续旅程</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.boonChime();
                    onNewJourney();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#c8a258]/50 bg-[#141620]/90 px-5 py-3.5 text-sm font-bold text-[#efe5d2] shadow-lg transition hover:border-[#f2c96b] hover:bg-[#1c1f2c] active:scale-[0.98]"
                >
                  <RotateCcw className="h-4 w-4 text-[#c8a258]" />
                  <span>重选初始途径</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.boonChime();
                  onNewJourney();
                }}
                className="group flex items-center justify-center gap-2.5 rounded-xl border-2 border-[#f2c96b] bg-gradient-to-r from-[#7d1924] via-[#b52734] to-[#8a1d28] px-8 py-4 font-serif text-lg font-bold tracking-wider text-[#fff6e5] shadow-[0_6px_30px_rgba(181,39,52,0.48)] transition hover:brightness-115 active:scale-[0.98]"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>踏入伦敦迷雾 · 开始游戏</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCodex}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#73b3a5]/45 bg-[#10181d]/88 px-5 py-3.5 text-sm font-bold text-[#9be0d0] shadow-lg transition hover:border-[#9be0d0] hover:bg-[#16232a] active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4" />
              <span>22 条非凡途径星界图鉴</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Atmospheric Quote Footer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#c8a258]/20 bg-[#090a0f]/75 px-4 py-3 text-[11px] text-[#cfc4ad]/75 sm:px-8">
        <div className="flex items-center gap-2">
          <Crown className="h-3.5 w-3.5 text-[#c8a258]" />
          <span className="font-serif italic">“赞美愚者！在伦敦的煤气雾夜里，守住你的锚，小心单片眼镜。”</span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-[#cfc4ad]/65">
          <Shield className="h-3 w-3 text-[#73b3a5]" />
          <span>支持手机触控摇杆 · 点击地面行走 · 键鼠 WASD</span>
        </div>
      </footer>
    </div>
  );
};
