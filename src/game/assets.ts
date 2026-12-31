/// <reference types="vite/client" />

export type ArtKey =
  | 'title_london_bg'
  | 'player_gentleman'
  | 'player_gentleman_back'
  | 'player_gentleman_side'
  | 'enemy_cultist'
  | 'enemy_knight'
  | 'enemy_hound'
  | 'enemy_wraith'
  | 'enemy_boss_amon'
  | 'prop_gaslamp'
  | 'prop_chest'
  | 'prop_chest_open'
  | 'prop_altar'
  | 'prop_fountain'
  | 'prop_cauldron'
  | 'prop_armory'
  | 'london_townhouse'
  | 'london_carriage'
  | 'london_clocktower'
  | 'floor_tingen'
  | 'floor_backlund'
  | 'floor_spirit'
  | 'floor_cathedral'
  | 'wall_gothic'
  | 'wall_thin';

const ALL_ART_KEYS: ArtKey[] = [
  'title_london_bg',
  'player_gentleman',
  'player_gentleman_back',
  'player_gentleman_side',
  'enemy_cultist',
  'enemy_knight',
  'enemy_hound',
  'enemy_wraith',
  'enemy_boss_amon',
  'prop_gaslamp',
  'prop_chest',
  'prop_chest_open',
  'prop_altar',
  'prop_fountain',
  'prop_cauldron',
  'prop_armory',
  'london_townhouse',
  'london_carriage',
  'london_clocktower',
  'floor_tingen',
  'floor_backlund',
  'floor_spirit',
  'floor_cathedral',
  'wall_gothic',
  'wall_thin',
];

function getBaseUrl(): string {
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? base : `${base}/`;
}

export function getArtUrl(key: ArtKey): string {
  return `${getBaseUrl()}art/${key}.webp`;
}

class GameAssetsManager {
  private images = new Map<ArtKey, HTMLImageElement>();
  private loaded = new Set<ArtKey>();
  private patternCache = new WeakMap<CanvasRenderingContext2D, Map<ArtKey, CanvasPattern | null>>();
  private started = false;

  public preloadAll(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    for (const key of ALL_ART_KEYS) {
      this.loadKey(key);
    }
  }

  private loadKey(key: ArtKey): void {
    if (this.images.has(key)) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.loaded.add(key);
      }
    };
    img.onerror = () => {
      // Gracefully keep fallback procedural rendering if an asset fails to load
    };
    img.src = getArtUrl(key);
    this.images.set(key, img);
  }

  public getImage(key: ArtKey): HTMLImageElement | null {
    if (!this.started) this.preloadAll();
    if (!this.loaded.has(key)) return null;
    const img = this.images.get(key);
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  public getPattern(ctx: CanvasRenderingContext2D, key: ArtKey): CanvasPattern | null {
    const img = this.getImage(key);
    if (!img) return null;
    let map = this.patternCache.get(ctx);
    if (!map) {
      map = new Map<ArtKey, CanvasPattern | null>();
      this.patternCache.set(ctx, map);
    }
    if (map.has(key)) return map.get(key) ?? null;
    try {
      const pattern = ctx.createPattern(img, 'repeat');
      map.set(key, pattern);
      return pattern;
    } catch {
      map.set(key, null);
      return null;
    }
  }
}

export const gameAssets = new GameAssetsManager();
