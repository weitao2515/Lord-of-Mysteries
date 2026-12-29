import React, { useEffect, useRef, useState } from 'react';
import { sound } from './audio';
import {
  META_UPGRADES,
  TOTAL_CHAMBERS,
  getUpgradeCost,
  loadMetaSave,
  persistMetaSave,
} from './content';
import { GameEngine } from './engine';
import { HUD } from './HUD';
import {
  BoonSelectModal,
  PauseOrEndModal,
  SanctuaryOverlay,
  ShopModal,
} from './Overlays';
import { AscensionModal, SequenceTreeModal } from './SequenceModal';
import { TouchControls } from './TouchControls';
import {
  ControlMode,
  HudSnapshot,
  MetaSave,
  MetaUpgradeDef,
  PlayablePathwayId,
  WeaponId,
} from './types';

interface GameViewProps {
  onOpenCodex: () => void;
}

const INITIAL_SNAP: HudSnapshot = {
  phase: 'sanctuary',
  hp: 115,
  maxHp: 115,
  spirit: 110,
  maxSpirit: 110,
  madness: 0,
  digestion: 0,
  ultimateCharge: 22,
  dashCharges: 2,
  maxDashCharges: 2,
  dashCooldownRatio: 1,
  specialCooldownRatio: 1,
  castCooldownRatio: 1,
  ammo: 6,
  maxAmmo: 6,
  reloading: false,
  gold: 25,
  shardsEarned: 0,
  chamber: 1,
  totalChambers: TOTAL_CHAMBERS,
  actName: '第一幕 · 廷根雾巷',
  sequenceLevel: 9,
  sequenceName: '占卜家',
  sequenceTierLabel: '低序列',
  actingRule: '以灵视洞悉危险，精准闪避敌方攻势',
  pathwayId: 'fool',
  pathwayName: '占卜家途径',
  pathwayColor: '#c8a258',
  sefirahGroupId: 'sefirah_castle',
  lineage: [],
  ascensionOptions: [],
  canSwitchPathwayNext: false,
  weaponId: 'revolver',
  revivesLeft: 0,
  enemiesRemaining: 0,
  roomCleared: false,
  doors: [],
  autoAttack: false,
  comboCount: 0,
  kills: 0,
  elapsedSec: 0,
  boons: [],
  boonChoices: [],
  shopItems: [],
  boss: null,
  banner: null,
  whisper: null,
  nearbyDoorLabel: null,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export const GameView: React.FC<GameViewProps> = ({ onOpenCodex }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [meta, setMeta] = useState<MetaSave>(() => loadMetaSave());
  const [selectedPathway, setSelectedPathway] = useState<PlayablePathwayId>('fool');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('revolver');
  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_SNAP);
  const [muted, setMuted] = useState(false);
  const [controlMode, setControlMode] = useState<ControlMode>('auto');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [showSequenceTree, setShowSequenceTree] = useState(false);

  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, meta, {
      onSnapshot: (next) => setSnap(next),
      onRunFinished: (res) => {
        setMeta((prev) => {
          const updated: MetaSave = {
            ...prev,
            shards: prev.shards + res.shardsEarned,
            bestChamber: Math.max(prev.bestChamber, res.chamber),
            bestSequence: Math.min(prev.bestSequence, res.sequenceLevel),
            runsCompleted: prev.runsCompleted + (res.victory ? 1 : 0),
            totalKills: prev.totalKills + res.kills,
          };
          persistMetaSave(updated);
          engine.updateMeta(updated);
          return updated;
        });
      },
    });
    engineRef.current = engine;
    engine.startLoop();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.updateMeta(meta);
  }, [meta]);

  useEffect(() => {
    engineRef.current?.setControlMode(controlMode);
  }, [controlMode]);

  // Keyboard shortcuts for Tab (Sequence Tree), 1-4 (Ascension / Boons)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab' && (snap.phase === 'playing' || snap.phase === 'paused')) {
        e.preventDefault();
        setShowSequenceTree((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
        return;
      }

      if (snap.phase === 'boon_select') {
        if (e.key === '1') engineRef.current?.chooseBoon(0);
        if (e.key === '2') engineRef.current?.chooseBoon(1);
        if (e.key === '3') engineRef.current?.chooseBoon(2);
      } else if (snap.phase === 'ascension') {
        if (e.key === '1') engineRef.current?.chooseAscension(0);
        if (e.key === '2') engineRef.current?.chooseAscension(1);
        if (e.key === '3') engineRef.current?.chooseAscension(2);
        if (e.key === '4') engineRef.current?.chooseAscension(3);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.phase]);

  const handleOpenSequenceTree = () => {
    if (snap.phase === 'playing') {
      engineRef.current?.setPaused(true);
      setShowSequenceTree(true);
    }
  };

  const handleCloseSequenceTree = () => {
    setShowSequenceTree(false);
    if (snap.phase === 'paused') {
      engineRef.current?.setPaused(false);
    }
  };

  const handleBuyUpgrade = (id: MetaUpgradeDef['id']) => {
    const def = META_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    setMeta((prev) => {
      const level = prev.upgrades[id] ?? 0;
      if (level >= def.maxLevel) return prev;
      const cost = getUpgradeCost(def, level);
      if (prev.shards < cost) return prev;
      sound.boonChime();
      const updated: MetaSave = {
        ...prev,
        shards: prev.shards - cost,
        upgrades: { ...prev.upgrades, [id]: level + 1 },
      };
      persistMetaSave(updated);
      return updated;
    });
  };

  const handleToggleControlMode = () => {
    setControlMode((prev) => {
      if (prev === 'auto') return isTouchDevice ? 'keyboard' : 'touch';
      if (prev === 'touch') return 'keyboard';
      return 'touch';
    });
  };

  const handleCloseShop = () => {
    engineRef.current?.closeShop();
  };

  const showTouchOverlay =
    snap.phase === 'playing' &&
    !showSequenceTree &&
    (controlMode === 'touch' || (controlMode === 'auto' && isTouchDevice));

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0c0d10] select-none touch-none">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {snap.phase !== 'sanctuary' && (
        <HUD
          snap={snap}
          muted={muted}
          controlMode={controlMode}
          showTouchOverlay={showTouchOverlay}
          onToggleMute={() => setMuted(sound.toggleMute())}
          onToggleControlMode={handleToggleControlMode}
          onToggleAutoAttack={() => engineRef.current?.toggleAutoAttack()}
          onOpenSequenceTree={handleOpenSequenceTree}
          onSelectDoor={(doorId) => engineRef.current?.enterDoorById(doorId)}
          onPause={() => engineRef.current?.setPaused(true)}
        />
      )}

      {showTouchOverlay && (
        <TouchControls
          snap={snap}
          onMove={(x, y) => engineRef.current?.setTouchInput({ moveX: x, moveY: y })}
          onAttackHold={(held) => engineRef.current?.setTouchInput({ attackHeld: held })}
          onAttackTap={() => engineRef.current?.triggerPrimaryTap()}
          onSpecial={() => engineRef.current?.triggerSpecial()}
          onDash={() => engineRef.current?.triggerDash()}
          onCast={() => engineRef.current?.triggerCast()}
          onUltimate={() => engineRef.current?.triggerUltimate()}
          onToggleAutoAttack={() => engineRef.current?.toggleAutoAttack()}
        />
      )}

      {snap.phase === 'sanctuary' && (
        <SanctuaryOverlay
          meta={meta}
          selectedPathway={selectedPathway}
          selectedWeapon={selectedWeapon}
          onSelectPathway={setSelectedPathway}
          onSelectWeapon={setSelectedWeapon}
          onStartRun={() => engineRef.current?.startNewRun(selectedWeapon, selectedPathway)}
          onBuyUpgrade={handleBuyUpgrade}
          onOpenCodex={onOpenCodex}
        />
      )}

      {snap.phase === 'ascension' && (
        <AscensionModal
          snap={snap}
          onChoose={(idx) => engineRef.current?.chooseAscension(idx)}
        />
      )}

      {snap.phase === 'boon_select' && (
        <BoonSelectModal
          snap={snap}
          onSelect={(idx) => engineRef.current?.chooseBoon(idx)}
        />
      )}

      {snap.phase === 'shop' && (
        <ShopModal
          snap={snap}
          onBuy={(id) => engineRef.current?.buyShopItem(id)}
          onClose={handleCloseShop}
        />
      )}

      {showSequenceTree && (
        <SequenceTreeModal snap={snap} onClose={handleCloseSequenceTree} />
      )}

      {(snap.phase === 'paused' || snap.phase === 'victory' || snap.phase === 'defeat') &&
        !showSequenceTree && (
          <PauseOrEndModal
            snap={snap}
            onResume={() => engineRef.current?.setPaused(false)}
            onRestart={() => engineRef.current?.startNewRun(selectedWeapon, selectedPathway)}
            onReturnSanctuary={() => engineRef.current?.returnToSanctuary()}
          />
        )}
    </div>
  );
};
