import React, { Suspense, lazy, useState } from 'react';
import { GameView } from './game/GameView';

const Codex3D = lazy(() => import('./Codex3D'));

export default function App() {
  const [view, setView] = useState<'game' | 'codex'>('game');

  if (view === 'codex') {
    return (
      <Suspense
        fallback={
          <div className="flex h-dvh w-screen items-center justify-center bg-[#0b0c10] font-serif text-sm tracking-widest text-[#e6c882]">
            正在穿行灰雾，展开 22 条非凡途径星界图鉴……
          </div>
        }
      >
        <Codex3D onBack={() => setView('game')} />
      </Suspense>
    );
  }

  return <GameView onOpenCodex={() => setView('codex')} />;
}
