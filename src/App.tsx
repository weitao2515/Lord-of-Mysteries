import React, { Component, ErrorInfo, ReactNode, Suspense, lazy, useState } from 'react';
import { GameView } from './game/GameView';
import { clearProfile } from './game/worldData';

const Codex3D = lazy(() => import('./Codex3D'));

interface ErrorBoundaryState {
  error: Error | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare readonly props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = { error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('AppErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}

function ErrorFallback({ error }: { error: Error }) {
  return (
    <div
      className="flex min-h-screen min-h-dvh w-full flex-col items-center justify-center bg-[#0b0c10] p-5 text-[#efe5d2]"
      style={{ minHeight: '100vh' }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#e04652]/55 bg-[#15131a] p-5 text-center shadow-2xl">
        <div className="text-xs tracking-widest text-[#e04652]">GRAY FOG RECOVERY · 运行异常捕获</div>
        <h2 className="mt-2 font-serif text-xl font-bold text-[#efe5d2]">灵界投影遭遇异常</h2>
        <p className="mt-2 break-all rounded-lg border border-white/10 bg-black/40 p-2.5 text-left font-mono text-[11px] text-[#f2b84b]">
          {error.name}: {error.message}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-[#e6c882]/70 bg-[#2c2416] px-4 py-2 text-xs font-bold text-[#efe5d2]"
          >
            重新加载页面
          </button>
          <button
            type="button"
            onClick={() => {
              clearProfile();
              window.location.reload();
            }}
            className="rounded-lg border border-[#e04652]/60 bg-[#321218] px-4 py-2 text-xs font-bold text-[#ffd3d7]"
          >
            重置本地存档并重载
          </button>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const [view, setView] = useState<'game' | 'codex'>('game');
  const [globalError, setGlobalError] = useState<Error | null>(null);

  React.useEffect(() => {
    const onErr = (event: ErrorEvent) => {
      const err = event.error instanceof Error ? event.error : new Error(event.message || 'Unknown runtime error');
      setGlobalError((prev) => prev ?? err);
    };
    const onRej = (event: PromiseRejectionEvent) => {
      const err = event.reason instanceof Error ? event.reason : new Error(String(event.reason ?? 'Unhandled rejection'));
      setGlobalError((prev) => prev ?? err);
    };
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    return () => {
      window.removeEventListener('error', onErr);
      window.removeEventListener('unhandledrejection', onRej);
    };
  }, []);

  if (globalError) {
    return <ErrorFallback error={globalError} />;
  }

  if (view === 'codex') {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen h-dvh w-screen items-center justify-center bg-[#0b0c10] font-serif text-sm tracking-widest text-[#e6c882]">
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

export default function App() {
  return (
    <AppErrorBoundary>
      <AppContent />
    </AppErrorBoundary>
  );
}
