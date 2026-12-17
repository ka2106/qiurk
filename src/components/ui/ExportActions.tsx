import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { FileSpreadsheet, FileText, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  downloadWorkbook,
  printSheets,
  sanitizeFileName,
  type ExportSheet,
} from '../../lib/excel';
import { Button } from './Button';
import { controlClass } from './Controls';

export interface ExportActionsProps {
  defaultFileName: string;
  getSheets: (options: { includeLinks: boolean }) => ExportSheet[];
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}

type ExportMode = 'xlsx' | 'pdf';

export function ExportActions({
  defaultFileName,
  getSheets,
  disabled = false,
  className,
  compact = false,
}: ExportActionsProps) {
  const [mode, setMode] = useState<ExportMode | null>(null);
  const [fileName, setFileName] = useState(defaultFileName);
  const [includeLinks, setIncludeLinks] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openDialog(nextMode: ExportMode) {
    setFileName(defaultFileName);
    setIncludeLinks(true);
    setError(null);
    setMode(nextMode);
  }

  function closeDialog(nextOpen: boolean) {
    if (!nextOpen && !busy) setMode(null);
  }

  async function exportExcel() {
    setBusy(true);
    setError(null);
    try {
      await downloadWorkbook({
        fileName: sanitizeFileName(fileName, 'xlsx'),
        sheets: getSheets({ includeLinks }),
        includeLinks,
      });
      setMode(null);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : String(exportError));
    } finally {
      setBusy(false);
    }
  }

  function exportPdf() {
    setBusy(true);
    setError(null);
    try {
      printSheets({
        fileName: sanitizeFileName(fileName, 'pdf'),
        sheets: getSheets({ includeLinks }),
        includeLinks,
      });
      setMode(null);
    } catch (printError) {
      setError(printError instanceof Error ? printError.message : String(printError));
    } finally {
      setBusy(false);
    }
  }

  const isExcel = mode === 'xlsx';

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
            className="pop-in fixed left-1/2 top-1/2 z-[61] w-[min(92vw,440px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-4 shadow-pop outline-none sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Dialog.Title className="text-[15px] font-semibold text-ink">
                  {isExcel ? 'Экспорт в Excel' : 'Экспорт в PDF'}
                </Dialog.Title>
                <p className="mt-0.5 text-[11px] leading-4 text-muted">
                  {isExcel
                    ? 'Форматированная таблица .xlsx с закреплённой шапкой и автофильтром.'
                    : 'Горизонтальная A4-печать — выберите «Сохранить как PDF» в окне печати.'}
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

            <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface-2/40 px-3 py-2.5 text-[12px] text-ink-soft">
              <input
                type="checkbox"
                checked={includeLinks}
                onChange={(event) => setIncludeLinks(event.target.checked)}
                className="mt-0.5 size-4 cursor-pointer accent-[var(--c-accent)]"
              />
              <span>
                Кликабельные ссылки
                <span className="block text-[10.5px] leading-4 text-muted">
                  {isExcel
                    ? 'Договоры и номера документов станут гиперссылками'
                    : 'В PDF ссылки останутся активными'}
                </span>
              </span>
            </label>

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
                <Button size="sm" variant="primary" onClick={exportPdf} disabled={busy}>
                  <FileText size={14} />
                  {busy ? 'Готовим…' : 'Открыть PDF'}
                </Button>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
