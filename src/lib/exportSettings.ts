import type { ExportOrientation, ExportScope } from './exportShared';

export interface ExportSettings {
  includeLinks: boolean;
  orientation: ExportOrientation;
  includeSummary: boolean;
  includeTotals: boolean;
  includeStats: boolean;
  watermark: boolean;
  scope: ExportScope;
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  includeLinks: true,
  orientation: 'auto',
  includeSummary: true,
  includeTotals: true,
  includeStats: true,
  watermark: true,
  scope: 'filtered',
};

const STORAGE_KEY = 'qiurk.export.settings';

function isOrientation(value: unknown): value is ExportOrientation {
  return value === 'auto' || value === 'portrait' || value === 'landscape';
}

export function loadExportSettings(): ExportSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_EXPORT_SETTINGS;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EXPORT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Record<keyof ExportSettings, unknown>>;
    return {
      includeLinks:
        typeof parsed.includeLinks === 'boolean'
          ? parsed.includeLinks
          : DEFAULT_EXPORT_SETTINGS.includeLinks,
      orientation: isOrientation(parsed.orientation)
        ? parsed.orientation
        : DEFAULT_EXPORT_SETTINGS.orientation,
      includeSummary:
        typeof parsed.includeSummary === 'boolean'
          ? parsed.includeSummary
          : DEFAULT_EXPORT_SETTINGS.includeSummary,
      includeTotals:
        typeof parsed.includeTotals === 'boolean'
          ? parsed.includeTotals
          : DEFAULT_EXPORT_SETTINGS.includeTotals,
      includeStats:
        typeof parsed.includeStats === 'boolean'
          ? parsed.includeStats
          : DEFAULT_EXPORT_SETTINGS.includeStats,
      watermark:
        typeof parsed.watermark === 'boolean'
          ? parsed.watermark
          : DEFAULT_EXPORT_SETTINGS.watermark,
      scope:
        parsed.scope === 'all' || parsed.scope === 'filtered'
          ? parsed.scope
          : DEFAULT_EXPORT_SETTINGS.scope,
    };
  } catch {
    return DEFAULT_EXPORT_SETTINGS;
  }
}

export function saveExportSettings(settings: ExportSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Настройки экспорта не критичны — игнорируем недоступность хранилища.
  }
}
