import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Settings2,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  exportExcelFile,
  generatePdfFile,
  downloadBlob,
  sanitizeFileName,
} from '../../lib/exportClient';
import type {
  ExportFormat,
  ExportMeta,
  ExportOrientation,
  ExportRequestOptions,
  ExportScope,
  ExportSheet,
} from '../../lib/exportShared';
import {
  loadExportSettings,
  saveExportSettings,
  type ExportSettings,
} from '../../lib/exportSettings';
import { useToast } from './toastContext';
import { Button } from './Button';
import { controlClass } from './Controls';
import { SegmentedControl } from './SegmentedControl';

export interface ExportActionsProps {
  defaultFileName: string;
  getSheets: (options: ExportRequestOptions) => ExportSheet[];
  getMeta?: (options: ExportRequestOptions) => ExportMeta;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  availableScopes?: readonly ExportScope[];
}

type ExportMode = 'xlsx' | 'pdf';

interface ColumnOption {
  key: string;
  sheetKey: string;
  sheetName: string;
  label: string;
  defaultSelected: boolean;
}

interface SectionOption {
  key: string;
  label: string;
  defaultSelected: boolean;
}

const ORIENTATION_OPTIONS: ReadonlyArray<{ value: ExportOrientation; label: string }> = [
  { value: 'auto', label: 'Авто' },
  { value: 'portrait', label: 'Книжная' },
  { value: 'landscape', label: 'Альбомная' },
];

function buildColumnCatalog(sheets: readonly ExportSheet[]): ColumnOption[] {
  const options: ColumnOption[] = [];
  sheets.forEach((sheet, sheetIndex) => {
    sheet.columns.forEach((column, columnIndex) => {
      options.push({
        key: `${sheetIndex}:${columnIndex}`,
        sheetKey: String(sheetIndex),
        sheetName: sheet.name,
        label: column.header,
        defaultSelected: column.defaultSelected !== false,
      });
    });
  });
  return options;
}

function buildSectionCatalog(sheets: readonly ExportSheet[]): SectionOption[] {
  return sheets.map((sheet, sheetIndex) => ({
    key: String(sheetIndex),
    label: sheet.name,
    defaultSelected: sheet.defaultSelected !== false,
  }));
}

function buildExportSheets(
  sheets: readonly ExportSheet[],
  excludedSections: ReadonlySet<string>,
  excludedColumns: ReadonlySet<string>,
): ExportSheet[] {
  const prepared: ExportSheet[] = [];
  sheets.forEach((sheet, sheetIndex) => {
    const sheetKey = String(sheetIndex);
    if (excludedSections.has(sheetKey)) return;

    if (sheet.tiles && sheet.tiles.length > 0) {
      prepared.push(sheet);
      return;
    }

    const keep = sheet.columns
      .map((_, columnIndex) => columnIndex)
      .filter((columnIndex) => !excludedColumns.has(`${sheetIndex}:${columnIndex}`));
    if (keep.length === 0) return;
    if (keep.length === sheet.columns.length) {
      prepared.push(sheet);
      return;
    }
    prepared.push({
      ...sheet,
      columns: keep.map((index) => sheet.columns[index]),
      rows: sheet.rows.map((row) => keep.map((index) => row[index])),
    });
  });
  return prepared;
}

export function ExportActions({
  defaultFileName,
  getSheets,
  getMeta,
  disabled = false,
  className,
  compact = false,
  availableScopes = ['filtered'],
}: ExportActionsProps) {
  const { notify } = useToast();
  const [settings, setSettings] = useState<ExportSettings>(() => loadExportSettings());
  const [mode, setMode] = useState<ExportMode | null>(null);
  const [fileName, setFileName] = useState(defaultFileName);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [columnCatalog, setColumnCatalog] = useState<ColumnOption[]>([]);
  const [excludedColumns, setExcludedColumns] = useState<Set<string>>(() => new Set());
  const [sectionCatalog, setSectionCatalog] = useState<SectionOption[]>([]);
  const [excludedSections, setExcludedSections] = useState<Set<string>>(() => new Set());
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfFileName, setPdfFileName] = useState('');
  const pdfUrlRef = useRef<string | null>(null);

  const supportsAllScope = availableScopes.includes('all');
  const scope: ExportScope = supportsAllScope && settings.scope === 'all' ? 'all' : 'filtered';

  useEffect(() => {
    return () => {
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    };
  }, []);

  const activeColumnCatalog = useMemo(
    () => columnCatalog.filter((option) => !excludedSections.has(option.sheetKey)),
    [columnCatalog, excludedSections],
  );

  const selectedColumnCount = useMemo(
    () => activeColumnCatalog.filter((option) => !excludedColumns.has(option.key)).length,
    [activeColumnCatalog, excludedColumns],
  );

  function patchSettings(patch: Partial<ExportSettings>) {
    setSettings((previous) => {
      const next = { ...previous, ...patch };
      saveExportSettings(next);
      return next;
    });
  }

  function refreshCatalog(
    nextScope: ExportScope,
    format: ExportFormat,
    includeLinks = settings.includeLinks,
  ) {
    try {
      const sheets = getSheets({ includeLinks, scope: nextScope, format });
      const catalog = buildColumnCatalog(sheets);
      const sections = buildSectionCatalog(sheets);
      setColumnCatalog(catalog);
      setSectionCatalog(sections);
      setExcludedColumns(
        new Set(catalog.filter((option) => !option.defaultSelected).map((option) => option.key)),
      );
      setExcludedSections(
        new Set(
          sections.filter((section) => !section.defaultSelected).map((section) => section.key),
        ),
      );
    } catch {
      setColumnCatalog([]);
      setSectionCatalog([]);
      setExcludedColumns(new Set());
      setExcludedSections(new Set());
    }
  }

  function clearPreview() {
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
    setPdfUrl(null);
    setPdfBlob(null);
    setPdfFileName('');
  }

  function openDialog(nextMode: ExportMode) {
    setFileName(defaultFileName);
    setError(null);
    setBusy(false);
    setProgress(null);
    setColumnsOpen(false);
    clearPreview();
    const initialScope: ExportScope = supportsAllScope && settings.scope === 'all' ? 'all' : 'filtered';
    refreshCatalog(initialScope, nextMode);
    setMode(nextMode);
  }

  function closeDialog(nextOpen: boolean) {
    if (!nextOpen && busy) return;
    if (!nextOpen) {
      clearPreview();
      setMode(null);
    }
  }

  function changeScope(nextScope: ExportScope) {
    patchSettings({ scope: nextScope });
    refreshCatalog(nextScope, mode ?? 'xlsx');
  }

  function toggleColumn(key: string) {
    setExcludedColumns((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSection(key: string) {
    setExcludedSections((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function setAllColumns(checked: boolean) {
    if (checked) {
      setExcludedColumns(new Set());
      return;
    }
    setExcludedColumns(new Set(activeColumnCatalog.map((option) => option.key)));
  }

  function prepareSheets(format: ExportFormat): ExportSheet[] {
    const sheets = getSheets({ includeLinks: settings.includeLinks, scope, format });
    const preparedSheets = buildExportSheets(sheets, excludedSections, excludedColumns);
    if (preparedSheets.length === 0) {
      throw new Error('Выберите хотя бы один раздел или колонку для экспорта');
    }
    return preparedSheets;
  }

  function resolveMeta(format: ExportFormat): ExportMeta | undefined {
    return getMeta?.({ includeLinks: settings.includeLinks, scope, format });
  }

  async function exportExcel() {
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const safeName = sanitizeFileName(fileName, 'xlsx');
      const sheets = prepareSheets('xlsx');
      const savedName = await exportExcelFile(
        {
          fileName: safeName,
          sheets,
          includeLinks: settings.includeLinks,
          orientation: settings.orientation,
          includeTotals: settings.includeTotals,
          includeStats: settings.includeStats,
          meta: resolveMeta('xlsx'),
        },
        (value) => setProgress(value),
      );
      setMode(null);
      notify(`Excel сохранён: ${savedName}`, 'success');
    } catch (exportError) {
      const message = exportError instanceof Error ? exportError.message : String(exportError);
      setError(message);
      notify(`Не удалось сохранить Excel: ${message}`, 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  async function generatePdf() {
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const safeName = sanitizeFileName(fileName, 'pdf');
      const sheets = prepareSheets('pdf');
      const { blob, fileName: resolvedName } = await generatePdfFile(
        {
          fileName: safeName,
          sheets,
          includeLinks: settings.includeLinks,
          orientation: settings.orientation,
          includeSummary: settings.includeSummary,
          includeTotals: settings.includeTotals,
          watermark: settings.watermark,
          meta: resolveMeta('pdf'),
        },
        (value) => setProgress(value),
      );
      const url = URL.createObjectURL(blob);
      if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = url;
      setPdfBlob(blob);
      setPdfFileName(resolvedName);
      setPdfUrl(url);
      notify('PDF сформирован — доступен предпросмотр', 'success');
    } catch (pdfError) {
      const message = pdfError instanceof Error ? pdfError.message : String(pdfError);
      setError(message);
      notify(`Не удалось сформировать PDF: ${message}`, 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  function downloadPreviewPdf() {
    if (!pdfBlob) return;
    downloadBlob(pdfBlob, pdfFileName);
    notify(`PDF сохранён: ${pdfFileName}`, 'success');
    clearPreview();
    setMode(null);
  }

  function openPreviewInNewTab() {
    if (!pdfUrl) return;
    window.open(pdfUrl, '_blank', 'noopener,noreferrer');
  }

  const isExcel = mode === 'xlsx';
  const showPreview = mode === 'pdf' && Boolean(pdfUrl && pdfBlob);
  const progressPercent = progress === null ? 0 : Math.max(0, Math.min(100, Math.round(progress * 100)));
  const sheetNamesInCatalog = [...new Set(activeColumnCatalog.map((option) => option.sheetName))];

  return (
    <>
      <div className={cn('flex items-center gap-1.5', className)}>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => openDialog('xlsx')}
          aria-label="Экспорт в Excel"
          title="Экспорт в Excel"
          className={cn('gap-1.5', compact && 'px-2.5')}
        >
          <FileSpreadsheet size={14} className="text-success" />
          <span className={compact ? 'hidden sm:inline' : undefined}>Excel</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => openDialog('pdf')}
          aria-label="Экспорт в PDF"
          title="Экспорт в PDF"
          className={cn('gap-1.5', compact && 'px-2.5')}
        >
          <FileText size={14} className="text-danger" />
          <span className={compact ? 'hidden sm:inline' : undefined}>PDF</span>
        </Button>
      </div>

      <Dialog.Root open={mode !== null} onOpenChange={closeDialog}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] animate-fade-in bg-[#060a12]/50 backdrop-blur-[2px]" />
          <Dialog.Content
            aria-describedby={undefined}
            className={cn(
              'pop-in fixed left-1/2 top-1/2 z-[61] max-h-[94vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-4 shadow-pop outline-none sm:p-5',
              showPreview
                ? 'w-[min(96vw,1000px)] overflow-hidden'
                : 'w-[min(94vw,560px)] overflow-y-auto',
            )}
          >
            {showPreview ? (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Dialog.Title className="text-[15px] font-semibold text-ink">
                      Предпросмотр PDF
                    </Dialog.Title>
                    <p className="mt-0.5 truncate text-[11px] text-muted">{pdfFileName}</p>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Закрыть окно экспорта"
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                    >
                      <X size={15} />
                    </button>
                  </Dialog.Close>
                </div>

                <iframe
                  title="Предпросмотр PDF"
                  src={pdfUrl ?? undefined}
                  className="mt-3 block h-[min(62vh,660px)] w-full rounded-xl border border-line bg-white"
                />

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={openPreviewInNewTab}>
                    <ExternalLink size={14} />
                    Открыть в новой вкладке
                  </Button>
                  <Button size="sm" variant="primary" onClick={downloadPreviewPdf}>
                    <Download size={14} />
                    Скачать PDF
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Dialog.Title className="text-[15px] font-semibold text-ink">
                      {isExcel ? 'Экспорт в Excel' : 'Экспорт в PDF'}
                    </Dialog.Title>
                    <p className="mt-0.5 text-[11px] leading-4 text-muted">
                      {isExcel
                        ? 'Книга .xlsx: таблица с фильтрами, итогами и статистикой; шрифт Arial Narrow 11.'
                        : 'Печатный PDF на pdfmake: колонтитулы, нумерация страниц, повтор шапки таблицы и предпросмотр.'}
                    </p>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Закрыть окно экспорта"
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                    >
                      <X size={15} />
                    </button>
                  </Dialog.Close>
                </div>

                <label className="mt-4 flex flex-col gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Имя файла
                  </span>
                  <div className="relative">
                    <input
                      value={fileName}
                      onChange={(event) => setFileName(event.target.value)}
                      aria-label="Имя файла"
                      className={cn(controlClass, 'h-10 pr-16 text-[13px]')}
                      autoFocus
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-muted">
                      {isExcel ? '.xlsx' : '.pdf'}
                    </span>
                  </div>
                </label>

                {supportsAllScope ? (
                  <div className="mt-3 flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      Объём данных
                    </span>
                    <SegmentedControl<ExportScope>
                      value={scope}
                      onChange={changeScope}
                      ariaLabel="Объём данных"
                      options={[
                        { value: 'filtered', label: 'Текущая выборка' },
                        { value: 'all', label: 'Все данные' },
                      ]}
                    />
                    <span className="text-[10px] leading-4 text-muted">
                      {scope === 'all'
                        ? 'Без учёта фильтров и поиска — будут выгружены все записи раздела.'
                        : 'С учётом текущих фильтров, поиска и сортировки.'}
                    </span>
                  </div>
                ) : null}

                {sectionCatalog.length > 1 ? (
                  <div className="mt-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                      Разделы
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-2/25 p-2 sm:grid-cols-3">
                      {sectionCatalog.map((section) => (
                        <label
                          key={section.key}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] text-ink-soft transition-colors hover:bg-surface-2"
                        >
                          <input
                            type="checkbox"
                            checked={!excludedSections.has(section.key)}
                            onChange={() => toggleSection(section.key)}
                            className="size-3.5 cursor-pointer accent-[var(--c-accent)]"
                          />
                          <span className="min-w-0 truncate">{section.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeColumnCatalog.length > 0 ? (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => setColumnsOpen((value) => !value)}
                      aria-expanded={columnsOpen}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-left text-[12px] text-ink-soft transition-colors hover:bg-surface-2"
                    >
                      <span className="flex items-center gap-2">
                        <Settings2 size={14} className="text-accent" />
                        Колонки
                        <span className="text-muted">
                          {selectedColumnCount} из {activeColumnCatalog.length}
                        </span>
                      </span>
                      <ChevronDown
                        size={14}
                        className={cn('text-muted transition-transform', columnsOpen && 'rotate-180')}
                      />
                    </button>
                    {columnsOpen ? (
                      <div className="mt-2 rounded-xl border border-line bg-surface-2/25 p-2">
                        <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1">
                          <button
                            type="button"
                            onClick={() => setAllColumns(true)}
                            className="rounded-md px-2 py-1 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
                          >
                            Выбрать все
                          </button>
                          <button
                            type="button"
                            onClick={() => setAllColumns(false)}
                            className="rounded-md px-2 py-1 text-[10.5px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                          >
                            Снять все
                          </button>
                        </div>
                        <div className="max-h-44 overflow-y-auto">
                          {sheetNamesInCatalog.map((sheetName) => (
                            <div key={sheetName}>
                              {sheetNamesInCatalog.length > 1 ? (
                                <div className="px-2 py-1 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                                  {sheetName}
                                </div>
                              ) : null}
                              <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                                {activeColumnCatalog
                                  .filter((option) => option.sheetName === sheetName)
                                  .map((option) => (
                                    <label
                                      key={option.key}
                                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[11.5px] text-ink-soft transition-colors hover:bg-surface-2"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={!excludedColumns.has(option.key)}
                                        onChange={() => toggleColumn(option.key)}
                                        className="size-3.5 cursor-pointer accent-[var(--c-accent)]"
                                      />
                                      <span className="min-w-0 truncate">{option.label}</span>
                                    </label>
                                  ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft">
                  <input
                    type="checkbox"
                    checked={settings.includeLinks}
                    onChange={(event) => patchSettings({ includeLinks: event.target.checked })}
                    className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
                  />
                  <span>
                    Кликабельные ссылки
                    <span className="block text-[10.5px] leading-4 text-muted">
                      Договоры и номера документов станут гиперссылками
                    </span>
                  </span>
                </label>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {isExcel ? (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={settings.includeStats}
                        onChange={(event) => patchSettings({ includeStats: event.target.checked })}
                        className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
                      />
                      <span>
                        Статистика (количество)
                        <span className="block text-[10.5px] leading-4 text-muted">
                          Договоры, подрядчики, объекты — шт.
                        </span>
                      </span>
                    </label>
                  ) : (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={settings.includeSummary}
                        onChange={(event) => patchSettings({ includeSummary: event.target.checked })}
                        className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
                      />
                      <span>
                        Титульный блок и сводка
                        <span className="block text-[10.5px] leading-4 text-muted">
                          Название, даты, фильтры и KPI
                        </span>
                      </span>
                    </label>
                  )}
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft">
                    <input
                      type="checkbox"
                      checked={settings.includeTotals}
                      onChange={(event) => patchSettings({ includeTotals: event.target.checked })}
                      className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
                    />
                    <span>
                      Строка итогов
                      <span className="block text-[10.5px] leading-4 text-muted">
                        Суммы по денежным и числовым колонкам
                      </span>
                    </span>
                  </label>
                  {!isExcel ? (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={settings.watermark}
                        onChange={(event) => patchSettings({ watermark: event.target.checked })}
                        className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
                      />
                      <span>
                        Водяной знак «Конфиденциально»
                        <span className="block text-[10.5px] leading-4 text-muted">
                          Полупрозрачная диагональная надпись на каждой странице
                        </span>
                      </span>
                    </label>
                  ) : null}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
                    Ориентация
                  </span>
                  <SegmentedControl<ExportOrientation>
                    value={settings.orientation}
                    onChange={(value) => patchSettings({ orientation: value })}
                    ariaLabel="Ориентация страницы"
                    options={ORIENTATION_OPTIONS}
                  />
                </div>

                {busy ? (
                  <div className="mt-3 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-soft">
                      <span>{isExcel ? 'Формируем книгу Excel…' : 'Формируем PDF…'}</span>
                      <span className="tabular-nums text-muted">{progressPercent}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Прогресс экспорта"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progressPercent}
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
                    >
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-200"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                ) : null}

                {error ? (
                  <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[11px] text-danger">
                    {error}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <Dialog.Close asChild>
                    <Button size="sm" variant="ghost" disabled={busy}>
                      Отмена
                    </Button>
                  </Dialog.Close>
                  {isExcel ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void exportExcel()}
                      disabled={busy}
                    >
                      <FileSpreadsheet size={14} />
                      {busy ? 'Сохраняем…' : 'Скачать Excel'}
                    </Button>
                  ) : (
                    <Button size="sm" variant="primary" onClick={() => void generatePdf()} disabled={busy}>
                      <FileText size={14} />
                      {busy ? 'Готовим…' : 'Сформировать PDF'}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
