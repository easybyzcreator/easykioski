import {
  DisplayOrientation,
  DisplayProfile,
  DisplayScreenTarget,
  DisplaySizePreset,
  Settings,
} from '../types';

export interface DisplayPresetMeta {
  id: DisplaySizePreset;
  label: string;
  dimensionsHint: string;
  defaultScale: Record<DisplayScreenTarget, Record<DisplayOrientation, number>>;
  defaultColumns: Record<DisplayScreenTarget, Record<DisplayOrientation, number>>;
}

export const DISPLAY_SIZE_PRESETS: DisplayPresetMeta[] = [
  {
    id: 'ipad_mini',
    label: 'iPad Mini / Tablet 8"',
    dimensionsHint: '768 × 1024',
    defaultScale: {
      totem: { portrait: 82, landscape: 84 },
      cashier: { portrait: 85, landscape: 88 },
      kds: { portrait: 85, landscape: 88 },
    },
    defaultColumns: {
      totem: { portrait: 2, landscape: 3 },
      cashier: { portrait: 2, landscape: 3 },
      kds: { portrait: 1, landscape: 2 },
    },
  },
  {
    id: 'ipad_11',
    label: 'iPad / Tablet 10"–11"',
    dimensionsHint: '834 × 1194',
    defaultScale: {
      totem: { portrait: 90, landscape: 92 },
      cashier: { portrait: 92, landscape: 95 },
      kds: { portrait: 92, landscape: 95 },
    },
    defaultColumns: {
      totem: { portrait: 2, landscape: 3 },
      cashier: { portrait: 2, landscape: 3 },
      kds: { portrait: 2, landscape: 3 },
    },
  },
  {
    id: 'tablet_13',
    label: 'iPad Pro / Tablet 13"',
    dimensionsHint: '1024 × 1366',
    defaultScale: {
      totem: { portrait: 98, landscape: 100 },
      cashier: { portrait: 98, landscape: 100 },
      kds: { portrait: 98, landscape: 100 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 3 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 2, landscape: 3 },
    },
  },
  {
    id: 'monitor_15',
    label: 'Monitor / Notebook 15"',
    dimensionsHint: '1366 × 768 / 1080p',
    defaultScale: {
      totem: { portrait: 100, landscape: 100 },
      cashier: { portrait: 100, landscape: 100 },
      kds: { portrait: 100, landscape: 100 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 3 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 2, landscape: 3 },
    },
  },
  {
    id: 'monitor_21',
    label: 'Monitor 21"–24" (Full HD)',
    dimensionsHint: '1080 × 1920 / 1920 × 1080',
    defaultScale: {
      totem: { portrait: 108, landscape: 105 },
      cashier: { portrait: 105, landscape: 105 },
      kds: { portrait: 108, landscape: 108 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 4 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 2, landscape: 4 },
    },
  },
  {
    id: 'monitor_27',
    label: 'Monitor / Totem 27"',
    dimensionsHint: '1440 × 2560 / 2560 × 1440',
    defaultScale: {
      totem: { portrait: 118, landscape: 112 },
      cashier: { portrait: 112, landscape: 110 },
      kds: { portrait: 115, landscape: 115 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 4 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 3, landscape: 4 },
    },
  },
  {
    id: 'tv_32_plus',
    label: 'Totem / TV 32"–55"+',
    dimensionsHint: 'Tela Grande / Parede',
    defaultScale: {
      totem: { portrait: 128, landscape: 120 },
      cashier: { portrait: 118, landscape: 115 },
      kds: { portrait: 125, landscape: 122 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 4 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 3, landscape: 4 },
    },
  },
  {
    id: 'custom',
    label: 'Personalizado',
    dimensionsHint: 'Ajuste manual de escala e colunas',
    defaultScale: {
      totem: { portrait: 100, landscape: 100 },
      cashier: { portrait: 100, landscape: 100 },
      kds: { portrait: 100, landscape: 100 },
    },
    defaultColumns: {
      totem: { portrait: 3, landscape: 3 },
      cashier: { portrait: 3, landscape: 4 },
      kds: { portrait: 2, landscape: 3 },
    },
  },
];

export function getPresetMeta(preset: DisplaySizePreset): DisplayPresetMeta {
  return DISPLAY_SIZE_PRESETS.find((p) => p.id === preset) || DISPLAY_SIZE_PRESETS[3];
}

export function buildDisplayProfileUrl(origin: string, profile: DisplayProfile): string {
  const basePath =
    profile.target === 'cashier' ? '/cashier' : profile.target === 'kds' ? '/kds' : '/';
  return `${origin}${basePath}?screen=${encodeURIComponent(profile.id)}`;
}

export function getTargetDisplayLabel(target: DisplayScreenTarget): string {
  if (target === 'cashier') return 'Caixa / Balcão';
  if (target === 'kds') return 'Cozinha (KDS)';
  return 'Totem';
}

const STORAGE_PREFIX = 'ek_display_profile_';

/**
 * Resolves the active DisplayProfile for the current device/route.
 * - If URL has ?screen=<id>, remembers it in localStorage for that route.
 * - If URL has ?screen=default or ?screen=reset, clears the saved device profile.
 * - Otherwise falls back to any previously remembered profile for that route.
 */
export function resolveActiveDisplayProfile(
  target: DisplayScreenTarget,
  settings: Settings
): DisplayProfile | null {
  const profiles = settings.displayProfiles || [];
  if (profiles.length === 0) return null;

  let requestedId: string | null = null;
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramScreen = params.get('screen')?.trim();
    const storageKey = `${STORAGE_PREFIX}${target}`;

    if (paramScreen) {
      if (paramScreen === 'default' || paramScreen === 'reset') {
        try {
          window.localStorage.removeItem(storageKey);
        } catch {
          // ignore storage errors
        }
        return null;
      }
      requestedId = paramScreen;
      try {
        window.localStorage.setItem(storageKey, paramScreen);
      } catch {
        // ignore storage errors
      }
    } else {
      try {
        requestedId = window.localStorage.getItem(storageKey);
      } catch {
        requestedId = null;
      }
    }
  }

  if (!requestedId) return null;
  return profiles.find((p) => p.id === requestedId && p.target === target) || null;
}

export function getDisplayZoomStyle(profile: DisplayProfile | null): React.CSSProperties | undefined {
  if (!profile) return undefined;
  const clamped = Math.min(160, Math.max(65, Number(profile.scalePercent) || 100));
  if (clamped === 100) return undefined;
  return {
    zoom: clamped / 100,
  } as React.CSSProperties;
}
