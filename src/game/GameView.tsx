import React, { useEffect, useRef, useState } from 'react';
import { sound } from './audio';
import { getPathwayDef, getSequenceNode } from './pathways';
import { RaidEngine } from './raidEngine';
import { RaidHUD, RaidSummaryModal } from './RaidHUD';
import { RaidTouchControls } from './RaidTouchControls';
import { RitualModal } from './RitualModal';
import { HubStationId, SafehouseHub } from './SafehouseHub';
import { NewGameScreen, SafehouseView } from './SafehouseView';
import { TitleScreen } from './TitleScreen';
import {
  AppScreen,
  ConsumableId,
  ControlMode,
  PlayablePathwayId,
  PlayerProfile,
  RaidOutcome,
  RaidSnapshot,
  SealedArtifactId,
  WeaponId,
  ZoneId,
} from './types';
import {
  CONSUMABLES,
  SEALED_ARTIFACTS,
  clearProfile,
  createFreshProfile,
  getItemDef,
  getPotionRecipe,
  loadProfile,
  saveProfile,
} from './worldData';

interface GameViewProps {
  onOpenCodex: () => void;
}

function detectTouchOrMobile(): boolean {
  if (typeof window === 'undefined') return false;
  let coarse = false;
  try {
    coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  } catch {
    coarse = false;
  }
  return (
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    coarse ||
    window.innerWidth < 900
  );
}

export const GameView: React.FC<GameViewProps> = ({ onOpenCodex }) => {
  const [profile, setProfile] = useState<PlayerProfile | null>(() => loadProfile());
  const [screen, setScreen] = useState<AppScreen>('title');
  const [hubStationModal, setHubStationModal] = useState<'deploy' | 'cauldron' | 'loadout' | 'tarot' | null>(null);
  const [activeZoneId, setActiveZoneId] = useState<ZoneId>('tingen_alleys');
  const [raidOutcome, setRaidOutcome] = useState<RaidOutcome | null>(null);
  const [raidError, setRaidError] = useState<string | null>(null);
  const [activeRitual, setActiveRitual] = useState<{
    targetPathwayId: PlayablePathwayId;
    switchType: 'same' | 'neighbor' | 'forbidden';
  } | null>(null);

  // Raid runtime state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RaidEngine | null>(null);
  const [snap, setSnap] = useState<RaidSnapshot | null>(null);
  const [showBagModal, setShowBagModal] = useState(false);
  const [muted, setMuted] = useState(false);
  const [controlMode, setControlMode] = useState<ControlMode>('auto');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchOrMobile());
  const [vp, setVp] = useState<{ w: number; h: number }>(() => {
    if (typeof window === 'undefined') return { w: 390, h: 740 };
    const vv = window.visualViewport;
    return {
      w: Math.max(320, Math.round(vv?.width || window.innerWidth || 390)),
      h: Math.max(320, Math.round(vv?.height || window.innerHeight || 740)),
    };
  });

  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    const syncViewport = () => {
      const vv = window.visualViewport;
      const w = Math.max(320, Math.round(vv?.width || window.innerWidth || 390));
      const h = Math.max(320, Math.round(vv?.height || window.innerHeight || 740));
      setVp((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      if (w < 900) setIsTouchDevice(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.removeEventListener('touchstart', onFirstTouch);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, []);

  useEffect(() => {
    try {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const rootEl = document.getElementById('root');
      if (rootEl) rootEl.scrollTop = 0;
    } catch {
      // ignore
    }

    const shouldLockCanvasViewport =
      screen === 'raid' || (screen === 'safehouse' && !hubStationModal && !activeRitual);
    if (!shouldLockCanvasViewport) return;

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyHeight = document.body.style.height;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.height = '100%';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.height = prevBodyHeight;
    };
  }, [screen, hubStationModal, activeRitual]);

  const updateProfile = (updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveProfile(next);
      return next;
    });
  };

  // Mount/unmount RaidEngine when entering/leaving Raid screen
  useEffect(() => {
    if (screen !== 'raid' || !profile || !canvasRef.current) return;
    setRaidError(null);

    let engine: RaidEngine | null = null;
    try {
      engine = new RaidEngine(canvasRef.current, profile, activeZoneId, {
        onSnapshot: (next) => setSnap(next),
        onError: (msg) => setRaidError((prev) => prev ?? msg),
        onRaidFinished: (outcome) => {
          setShowBagModal(false);
          setRaidOutcome(outcome);
          setScreen('raid_summary');

          // Merge extracted items, gold, digestion, boss kills into persistent Profile!
          setProfile((prev) => {
            if (!prev) return prev;
            const nextStash = { ...prev.stash };
            for (const it of outcome.keptItems) {
              nextStash[it.itemId] = (nextStash[it.itemId] ?? 0) + it.qty;
            }
            const clearedBosses = outcome.bossDefeatedId && !prev.clearedBosses.includes(outcome.bossDefeatedId)
              ? [...prev.clearedBosses, outcome.bossDefeatedId]
              : prev.clearedBosses;

            const updated: PlayerProfile = {
              ...prev,
              gold: prev.gold + outcome.goldEarned,
              digestion: outcome.newDigestion,
              actingCount: outcome.actingCount,
              stash: nextStash,
              clearedBosses,
              stats: {
                ...prev.stats,
                raids: prev.stats.raids + 1,
                extractions: prev.stats.extractions + (outcome.extracted ? 1 : 0),
                kills: prev.stats.kills + outcome.kills,
              },
            };
            saveProfile(updated);
            return updated;
          });
        },
      });
      engine.setControlMode(controlMode);
      engineRef.current = engine;
      engine.startLoop();
    } catch (err) {
      console.error('RaidEngine startup failed:', err);
      setRaidError(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    }

    return () => {
      try {
        engine?.destroy();
      } catch {
        // ignore cleanup error
      }
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, activeZoneId]);

  useEffect(() => {
    engineRef.current?.setControlMode(controlMode);
  }, [controlMode]);

  // Tab opens Backpack & Gray Fog Secure Case during raid
  useEffect(() => {
    if (screen !== 'raid') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        setShowBagModal((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const handleToggleBag = () => {
    setShowBagModal((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  };

  const handleToggleControlMode = () => {
    setControlMode((prev) => {
      if (prev === 'auto') return isTouchDevice ? 'keyboard' : 'touch';
      if (prev === 'touch') return 'keyboard';
      return 'touch';
    });
  };

  // Safe House Economy & Ritual Handlers
  const handleChooseStartingPathway = (pwId: PlayablePathwayId) => {
    const fresh = createFreshProfile(pwId);
    saveProfile(fresh);
    setProfile(fresh);
    setScreen('safehouse');
  };

  const handleCompleteRitual = () => {
    if (!profile || !activeRitual) return;
    const targetSeqLevel = Math.max(0, profile.sequenceLevel - 1);
    const pw = getPathwayDef(activeRitual.targetPathwayId);
    const seqNode = getSequenceNode(activeRitual.targetPathwayId, targetSeqLevel);
    const recipe = getPotionRecipe(activeRitual.targetPathwayId, targetSeqLevel);

    updateProfile((prev) => {
      const nextStash = { ...prev.stash };
      nextStash[recipe.mainItemId] = Math.max(0, (nextStash[recipe.mainItemId] ?? 0) - recipe.mainCount);
      nextStash[recipe.suppItemId] = Math.max(0, (nextStash[recipe.suppItemId] ?? 0) - recipe.suppCount);

      return {
        ...prev,
        pathwayId: activeRitual.targetPathwayId,
        sequenceLevel: targetSeqLevel,
        digestion: 0,
        actingCount: 0,
        stash: nextStash,
        lineage: [
          ...prev.lineage,
          {
            level: targetSeqLevel,
            pathwayId: pw.id,
            pathwayName: pw.name,
            sequenceName: seqNode.name,
            abilityName: seqNode.abilityName,
            switched: pw.id !== prev.pathwayId,
            switchType: activeRitual.switchType,
            accentColor: pw.accentColor,
          },
        ],
        stats: {
          ...prev.stats,
          ritualsCompleted: prev.stats.ritualsCompleted + 1,
        },
      };
    });
    setActiveRitual(null);
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        profile={profile}
        onContinue={() => {
          setHubStationModal(null);
          setScreen(profile ? 'safehouse' : 'new_game');
        }}
        onNewJourney={() => {
          setHubStationModal(null);
          setScreen('new_game');
        }}
        onOpenCodex={onOpenCodex}
      />
    );
  }

  if (screen === 'new_game' || !profile) {
    return (
      <NewGameScreen
        onChoosePathway={(pwId) => {
          setHubStationModal(null);
          handleChooseStartingPathway(pwId);
        }}
        onOpenCodex={onOpenCodex}
      />
    );
  }

  if (screen === 'raid_summary' && raidOutcome) {
    return (
      <RaidSummaryModal
        outcome={raidOutcome}
        onReturnSafehouse={() => {
          setRaidOutcome(null);
          setHubStationModal(null);
          setScreen('safehouse');
        }}
      />
    );
  }

  if (screen === 'safehouse') {
    const nextSeq = Math.max(0, profile.sequenceLevel - 1);
    const handleOpenHubStation = (station: HubStationId) => {
      if (station === 'codex') {
        onOpenCodex();
        return;
      }
      setHubStationModal(station);
    };

    return (
      <>
        <SafehouseHub
          profile={profile}
          vp={vp}
          paused={Boolean(hubStationModal || activeRitual)}
          onOpenStation={handleOpenHubStation}
          onBackToTitle={() => {
            setHubStationModal(null);
            setScreen('title');
          }}
        />

        {hubStationModal && (
          <div className="fixed inset-0 z-40 overflow-y-auto bg-[#090a0f]/94 touch-pan-y">
            <SafehouseView
              profile={profile}
              initialTab={hubStationModal}
              onCloseModal={() => setHubStationModal(null)}
              onStartRaid={(zoneId) => {
                try {
                  window.scrollTo(0, 0);
                  document.documentElement.scrollTop = 0;
                  document.body.scrollTop = 0;
                } catch {
                  // ignore
                }
                setHubStationModal(null);
                setActiveZoneId(zoneId);
                setShowBagModal(false);
                setSnap(null);
                setScreen('raid');
              }}
              onSelectWeapon={(weaponId: WeaponId) =>
                updateProfile((p) => ({ ...p, weaponId }))
              }
              onEquipArtifact={(equippedArtifactId: SealedArtifactId | null) =>
                updateProfile((p) => ({ ...p, equippedArtifactId }))
              }
              onBuyConsumable={(id: ConsumableId) => {
                const def = CONSUMABLES.find((c) => c.id === id);
                if (!def || profile.gold < def.price) return;
                sound.boonChime();
                updateProfile((p) => ({
                  ...p,
                  gold: p.gold - def.price,
                  consumables: { ...p.consumables, [id]: (p.consumables[id] ?? 0) + 1 },
                }));
              }}
              onBuyItem={(itemId: string) => {
                const def = getItemDef(itemId);
                if (!def.buyPrice || profile.gold < def.buyPrice) return;
                sound.boonChime();
                updateProfile((p) => ({
                  ...p,
                  gold: p.gold - (def.buyPrice ?? 0),
                  stash: { ...p.stash, [itemId]: (p.stash[itemId] ?? 0) + 1 },
                }));
              }}
              onBuyArtifact={(id: SealedArtifactId) => {
                const def = SEALED_ARTIFACTS.find((a) => a.id === id);
                if (!def || profile.gold < def.price || profile.ownedArtifacts.includes(id)) return;
                sound.boonChime();
                updateProfile((p) => ({
                  ...p,
                  gold: p.gold - def.price,
                  ownedArtifacts: [...p.ownedArtifacts, id],
                  equippedArtifactId: p.equippedArtifactId ?? id,
                }));
              }}
              onSellItem={(itemId: string) => {
                const def = getItemDef(itemId);
                if ((profile.stash[itemId] ?? 0) <= 0) return;
                sound.boonChime();
                updateProfile((p) => ({
                  ...p,
                  gold: p.gold + def.sellPrice,
                  stash: { ...p.stash, [itemId]: Math.max(0, (p.stash[itemId] ?? 0) - 1) },
                }));
              }}
              onSellAllRelics={() => {
                let earned = 0;
                const nextStash: Record<string, number> = { ...profile.stash };
                for (const [id, qty] of Object.entries(nextStash) as [string, number][]) {
                  const def = getItemDef(id);
                  if (def.category === 'relic' && qty > 0) {
                    earned += def.sellPrice * qty;
                    nextStash[id] = 0;
                  }
                }
                if (earned <= 0) return;
                sound.boonChime();
                updateProfile((p) => ({ ...p, gold: p.gold + earned, stash: nextStash }));
              }}
              onStartRitual={(targetPathwayId, switchType) => {
                setHubStationModal(null);
                setActiveRitual({ targetPathwayId, switchType });
              }}
              onOpenCodex={onOpenCodex}
              onResetProfile={() => {
                clearProfile();
                setProfile(null);
                setHubStationModal(null);
                setScreen('new_game');
              }}
            />
          </div>
        )}

        {activeRitual && (
          <RitualModal
            targetPathwayId={activeRitual.targetPathwayId}
            targetSequence={getSequenceNode(activeRitual.targetPathwayId, nextSeq)}
            switchType={activeRitual.switchType}
            onSuccess={handleCompleteRitual}
            onCancel={() => setActiveRitual(null)}
          />
        )}
      </>
    );
  }

  // Active 2D Extraction Raid Screen
  const showTouchOverlay =
    Boolean(snap) &&
    !snap?.paused &&
    !showBagModal &&
    (controlMode === 'touch' || (controlMode === 'auto' && isTouchDevice));

  return (
    <div
      className="relative overflow-hidden bg-[#12141b] select-none touch-none"
      style={{
        position: 'relative',
        width: `${vp.w}px`,
        height: `${vp.h}px`,
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        className="block cursor-crosshair touch-none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${vp.w}px`,
          height: `${vp.h}px`,
          display: 'block',
        }}
      />

      {raidError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/88 p-5 text-[#efe5d2]">
          <div className="w-full max-w-md rounded-2xl border border-[#e04652]/55 bg-[#15131a] p-5 text-center shadow-2xl">
            <div className="text-xs tracking-widest text-[#e04652]">RAID ENGINE ERROR · 行动启动异常</div>
            <h3 className="mt-2 font-serif text-lg font-bold">进入街区失败</h3>
            <p className="mt-2 break-all rounded-lg border border-white/10 bg-black/40 p-2.5 text-left font-mono text-[11px] text-[#f2b84b]">
              {raidError}
            </p>
            <button
              type="button"
              onClick={() => {
                setRaidError(null);
                setScreen('safehouse');
              }}
              className="mt-4 rounded-lg border border-[#e6c882]/70 bg-[#2c2416] px-4 py-2 text-xs font-bold text-[#efe5d2]"
            >
              返回灰雾安全屋
            </button>
          </div>
        </div>
      )}

      {snap && (
        <RaidHUD
          snap={snap}
          muted={muted}
          controlMode={controlMode}
          showTouchOverlay={showTouchOverlay}
          showBagModal={showBagModal}
          onToggleBag={handleToggleBag}
          onToggleMute={() => setMuted(sound.toggleMute())}
          onToggleControlMode={handleToggleControlMode}
          onToggleAutoAttack={() => engineRef.current?.toggleAutoAttack()}
          onToggleSpiritVision={() => engineRef.current?.toggleSpiritVision()}
          onTriggerPendulum={() => engineRef.current?.triggerPendulum()}
          onTriggerContext={() => engineRef.current?.triggerContextAction()}
          onUseConsumable={(id) => engineRef.current?.useConsumable(id)}
          onMoveToSecure={(uid) => engineRef.current?.moveItemToSecure(uid)}
          onMoveFromSecure={(uid) => engineRef.current?.moveItemFromSecure(uid)}
          onDropItem={(uid) => engineRef.current?.dropBagItem(uid)}
          onPause={() => engineRef.current?.setPaused(true)}
          onResume={() => engineRef.current?.setPaused(false)}
          onAbort={() => engineRef.current?.abortToSafehouse()}
        />
      )}

      {showTouchOverlay && snap && (
        <RaidTouchControls
          snap={snap}
          onMove={(x, y) => engineRef.current?.setTouchInput({ moveX: x, moveY: y })}
          onAttackHold={(held) => engineRef.current?.setTouchInput({ attackHeld: held })}
          onAttackTap={() => engineRef.current?.triggerPrimaryTap()}
          onSpecial={() => engineRef.current?.triggerSpecial()}
          onDash={() => engineRef.current?.triggerDash()}
          onSignature={() => engineRef.current?.triggerSignatureSkill()}
          onToggleVision={() => engineRef.current?.toggleSpiritVision()}
          onTriggerPendulum={() => engineRef.current?.triggerPendulum()}
          onUseConsumable={(id) => engineRef.current?.useConsumable(id)}
        />
      )}
    </div>
  );
};
