import type ExcelJSType from 'exceljs';
import {
  columnHasTotal,
  computeColumnTotals,
  exportPlainText,
  exportTitle,
  isNumericFormat,
  parseExportDate,
  resolveExportOrientation,
  sheetHasTotals,
  statusColors,
  type ExportCellValue,
  type ExportColumn,
  type ExportColumnFormat,
  type ExportSheet,
  type ExportStat,
  type ExportWorkbookOptions,
} from './exportShared';

export type {
  ExportCellValue,
  ExportColumn,
  ExportColumnFormat,
  ExportLink,
  ExportMeta,
  ExportOrientation,
  ExportRequestOptions,
  ExportScope,
  ExportSheet,
  ExportWorkbookOptions,
} from './exportShared';

const FONT_NAME = 'Arial Narrow';
const FONT_SIZE = 11;

const INVALID_FILE_CHARS = '<>:"/\\|?*';

export function sanitizeFileName(name: string, extension = 'xlsx'): string {
  const cleaned = [...name.trim()]
    .map((char) => (INVALID_FILE_CHARS.includes(char) || char.charCodeAt(0) < 32 ? '_' : char))
    .join('');
  const base = cleaned
    .replace(/[. ]+$/g, '')
    .slice(0, 120);
  const safe = base || 'export';
  const suffix = `.${extension}`;
  return safe.toLowerCase().endsWith(suffix) ? safe : `${safe}${suffix}`;
}

export function defaultExportName(prefix: string, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${prefix}_${stamp}`;
}

function normalizeCellValue(
  value: ExportCellValue,
  format: ExportColumnFormat | undefined,
  includeLinks: boolean,
): ExcelJSType.CellValue {
  if (value === null || value === undefined) return '';

  if (typeof value === 'object') {
    const url = includeLinks && value.url ? value.url : undefined;
    if (url) return { text: value.text, hyperlink: url };
    return value.text;
  }

  if (format === 'date' && typeof value === 'string') {
    const date = parseExportDate(value);
    return date ?? value;
  }

  return value;
}

function numberFormat(format: ExportColumnFormat | undefined): string | undefined {
  if (format === 'money') return '#,##0.00" ₽"';
  if (format === 'integer') return '#,##0';
  if (format === 'percent') return '0.0"%"';
  if (format === 'date') return 'dd.mm.yyyy';
  return undefined;
}

function uniqueSheetName(name: string, used: Set<string>): string {
  const cleaned = (name || 'Лист').replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Лист';
  let candidate = cleaned;
  let index = 2;
  while (used.has(candidate)) {
    const suffix = ` (${index})`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    index++;
  }
  used.add(candidate);
  return candidate;
}

async function loadExcelJS() {
  const module = await import('exceljs');
  const candidate = (module as unknown as { default?: typeof ExcelJSType }).default;
  return candidate ?? (module as unknown as typeof ExcelJSType);
}

function computeColumnWidth(
  column: ExportColumn,
  rows: readonly (readonly ExportCellValue[])[],
  index: number,
): number {
  if (column.format === 'date') return 12;
  const contentMax = rows.reduce(
    (max, row) => Math.max(max, exportPlainText(row[index]).length),
    0,
  );
  const length = Math.max(column.header.length + 2, contentMax + 3);
  if (column.format === 'money') return Math.min(22, Math.max(17, length));
  if (column.format === 'integer') return Math.min(16, Math.max(12, length));
  if (column.format === 'percent') return 12;
  if (column.format === 'status') return Math.min(28, Math.max(14, length));
  return Math.min(52, Math.max(12, length));
}

function columnLetter(index: number): string {
  let result = '';
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function escapeHeaderFooter(value: string): string {
  return value.replaceAll('&', '&&').replace(/[\r\n]+/g, ' ');
}

function uniqueColumnNames(columns: readonly ExportColumn[]): string[] {
  const used = new Map<string, number>();
  return columns.map((column, index) => {
    const base = column.header.trim() || `Колонка ${index + 1}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
}

function font(overrides: Partial<ExcelJSType.Font> = {}): Partial<ExcelJSType.Font> {
  return { name: FONT_NAME, size: FONT_SIZE, ...overrides };
}

const STATS_FONT_SIZE = 9;
const EXCEL_TILE_ACCENTS = ['FF4F46E5', 'FF027A48', 'FF175CD3', 'FFB54708', 'FFB42318', 'FF475467'];

function buildStatsRichText(stats: readonly ExportStat[] | undefined): ExcelJSType.RichText[] | null {
  const visibleStats = stats?.filter((stat) => stat.label && stat.value) ?? [];
  if (visibleStats.length === 0) return null;

  const runs: ExcelJSType.RichText[] = [];
  const mutedFont = (bold = false) => font({ bold, size: STATS_FONT_SIZE, color: { argb: 'FF000000' } });
  const valueFont = () => font({ bold: true, size: STATS_FONT_SIZE, color: { argb: 'FF000000' } });

  visibleStats.forEach((stat, index) => {
    if (index > 0) runs.push({ text: '   ·   ', font: mutedFont(false) });
    runs.push({ text: `${stat.label}: `, font: mutedFont(true) });
    runs.push({ text: stat.value, font: valueFont() });
  });
  return runs;
}

function sheetStatsForExcel(
  sheet: ExportSheet,
  options: ExportWorkbookOptions,
  sheetIndex: number,
): readonly ExportStat[] | undefined {
  if (sheet.stats?.length) return [...sheet.stats];
  if (sheetIndex === 0 && options.meta?.stats?.length) return [...options.meta.stats];
  if (sheet.countLabel) {
    return [{ label: `${sheet.countLabel}, шт.`, value: String(sheet.rows.length) }];
  }
  return options.meta?.stats;
}

function applyPrintSetup(
  worksheet: ExcelJSType.Worksheet,
  title: string,
  sheetName: string,
  orientation: 'portrait' | 'landscape',
  lastColLetter: string,
  lastRow: number,
  printTitlesRow?: string,
  fitToHeight = 0,
): void {
  worksheet.pageSetup = {
    paperSize: 9,
    orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight,
    ...(printTitlesRow ? { printTitlesRow } : {}),
    printArea: `A1:${lastColLetter}${lastRow}`,
    margins: { left: 0.35, right: 0.35, top: 0.55, bottom: 0.55, header: 0.25, footer: 0.25 },
  };
  worksheet.headerFooter = {
    differentFirst: false,
    differentOddEven: false,
    oddHeader: `&L&"Arial Narrow,Bold"&9${escapeHeaderFooter(title)}&R&"Arial Narrow,Regular"&9${escapeHeaderFooter(sheetName)}`,
    oddFooter: `&L&"Arial Narrow,Regular"&8QIURK · Конфиденциально · для внутреннего использования&R&"Arial Narrow,Regular"&8Стр. &P из &N`,
  };
}

function writeTileSheet(
  worksheet: ExcelJSType.Worksheet,
  tiles: readonly ExportStat[],
): number {
  const tileColumnsPerRow = 4;
  const tileWidth = 28;
  const spacerWidth = 2;
  const maxColumn = tileColumnsPerRow * 2 - 1;
  for (let column = 1; column <= maxColumn; column++) {
    worksheet.getColumn(column).width = column % 2 === 1 ? tileWidth : spacerWidth;
  }
  worksheet.views = [{ showGridLines: false }];

  const sections: Array<{ heading?: string; tiles: ExportStat[] }> = [];
  tiles.forEach((tile) => {
    const group = tile.group ?? '';
    const last = sections[sections.length - 1];
    if (!last || (last.heading ?? '') !== group) {
      sections.push({ heading: group || undefined, tiles: [tile] });
    } else {
      last.tiles.push(tile);
    }
  });

  let row = 1;
  let tileIndex = 0;
  const thinBorder = { style: 'thin' as const, color: { argb: 'FFD0D5DD' } };

  sections.forEach((section, sectionIndex) => {
    if (section.heading) {
      const headingCell = worksheet.getCell(row, 1);
      headingCell.value = section.heading.toUpperCase();
      headingCell.font = font({ bold: true, size: 9, color: { argb: 'FF475467' } });
      headingCell.alignment = { vertical: 'middle', horizontal: 'left' };
      worksheet.mergeCells(row, 1, row, maxColumn);
      worksheet.getRow(row).height = sectionIndex === 0 ? 20 : 24;
      row++;
    }

    for (let offset = 0; offset < section.tiles.length; offset += tileColumnsPerRow) {
      const labelRow = row;
      const valueRow = row + 1;
      const hintRow = row + 2;
      const batch = section.tiles.slice(offset, offset + tileColumnsPerRow);
      batch.forEach((tile, batchIndex) => {
        const column = 1 + batchIndex * 2;
        const accentColor = EXCEL_TILE_ACCENTS[tileIndex % EXCEL_TILE_ACCENTS.length];
        tileIndex++;
        const accentBorder = { style: 'thick' as const, color: { argb: accentColor } };

        const labelCell = worksheet.getCell(labelRow, column);
        labelCell.value = tile.label.toUpperCase();
        labelCell.font = font({ bold: true, size: 8.5, color: { argb: 'FF667085' } });
        labelCell.alignment = { vertical: 'bottom', horizontal: 'left', wrapText: true };
        labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        labelCell.border = { top: thinBorder, left: accentBorder, right: thinBorder };

        const valueCell = worksheet.getCell(valueRow, column);
        valueCell.value = tile.value;
        valueCell.font = font({ bold: true, size: 13, color: { argb: 'FF101828' } });
        valueCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        valueCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        valueCell.border = { left: accentBorder, right: thinBorder };

        const hintCell = worksheet.getCell(hintRow, column);
        hintCell.value = tile.hint ?? '';
        hintCell.font = font({ size: 8.5, color: { argb: 'FF667085' } });
        hintCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        hintCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
        hintCell.border = { bottom: thinBorder, left: accentBorder, right: thinBorder };
      });
      worksheet.getRow(labelRow).height = 20;
      worksheet.getRow(valueRow).height = 28;
      worksheet.getRow(hintRow).height = 16;
      row += 3;
      worksheet.getRow(row).height = 6;
      row++;
    }
  });

  const lastRow = Math.max(1, row - 1);
  return lastRow;
}

export interface BuildWorkbookProgress {
  (value: number): void;
}

export async function buildWorkbook(
  options: ExportWorkbookOptions,
  onProgress?: BuildWorkbookProgress,
): Promise<ExcelJSType.Workbook> {
  onProgress?.(0.02);
  const ExcelJS = await loadExcelJS();
  onProgress?.(0.08);

  const workbook = new ExcelJS.Workbook();
  const generatedAt = new Date();
  const title = exportTitle(options);
  workbook.creator = 'QIURK';
  workbook.lastModifiedBy = 'QIURK';
  workbook.title = title;
  workbook.subject = options.meta?.subtitle || 'Реестр договоров, КС2, УПД и оплат';
  workbook.company = 'QIURK';
  workbook.keywords = 'QIURK, договоры, КС2, УПД, оплаты, реестр';
  workbook.description = [
    title,
    options.meta?.filters?.length ? `Фильтры: ${options.meta.filters.join('; ')}` : null,
    options.meta?.note ?? null,
  ]
    .filter(Boolean)
    .join(' · ');
  workbook.created = generatedAt;
  workbook.modified = generatedAt;

  const usedNames = new Set<string>();
  const includeLinks = options.includeLinks ?? true;
  const includeTotals = options.includeTotals !== false;
  const includeStats = options.includeStats !== false;
  const orientation = resolveExportOrientation(options);
  const totalRowCount = options.sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0) || 1;
  let processedRows = 0;

  options.sheets.forEach((sheet, sheetIndex) => {
    const sheetName = uniqueSheetName(sheet.name, usedNames);
    const worksheet = workbook.addWorksheet(sheetName);

    if (sheet.tiles?.length) {
      const lastRow = writeTileSheet(worksheet, sheet.tiles);
      applyPrintSetup(worksheet, title, sheetName, orientation, columnLetter(7), lastRow, undefined, 1);
      return;
    }

    const columnCount = sheet.columns.length;
    const lastColumn = Math.max(1, columnCount);
    const tableHeaderRow = 1;
    const dataStartRow = 2;
    const hasRows = sheet.rows.length > 0;
    const useTotals = includeTotals && sheetHasTotals(sheet);
    const totals = useTotals ? computeColumnTotals(sheet) : [];
    const dataEndRow = dataStartRow + Math.max(0, sheet.rows.length - 1);
    const totalsRowNumber = dataEndRow + 1;
    const lastContentRow = hasRows
      ? useTotals
        ? totalsRowNumber
        : dataEndRow
      : dataStartRow;

    worksheet.views = [
      {
        state: 'frozen',
        ySplit: tableHeaderRow,
        xSplit: 0,
        showGridLines: false,
      },
    ];

    sheet.columns.forEach((column, index) => {
      worksheet.getColumn(index + 1).width = computeColumnWidth(column, sheet.rows, index);
    });

    const headerNames = uniqueColumnNames(sheet.columns);
    const tableRows = sheet.rows.map((row) =>
      sheet.columns.map((column, index) => normalizeCellValue(row[index], column.format, includeLinks)),
    );

    if (hasRows && columnCount > 0) {
      const tableColumns: ExcelJSType.TableColumnProperties[] = sheet.columns.map(
        (_, index) => ({
          name: headerNames[index],
          filterButton: true,
        }),
      );

      worksheet.addTable({
        name: `QiurkTable${sheetIndex + 1}`,
        ref: `A${tableHeaderRow}`,
        headerRow: true,
        totalsRow: false,
        style: { theme: 'TableStyleLight1', showRowStripes: false },
        columns: tableColumns,
        rows: tableRows as ExcelJSType.CellValue[][],
      });
    } else if (columnCount > 0) {
      headerNames.forEach((name, index) => {
        worksheet.getCell(tableHeaderRow, index + 1).value = name;
      });
    }

    const headerRow = worksheet.getRow(tableHeaderRow);
    headerRow.height = 25;
    for (let columnIndex = 1; columnIndex <= columnCount; columnIndex++) {
      const cell = headerRow.getCell(columnIndex);
      cell.font = font({ bold: true, italic: true, color: { argb: 'FF000000' } });
      cell.fill = { type: 'pattern', pattern: 'none' };
      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: false,
      };
      cell.border = {
        bottom: { style: 'medium', color: { argb: 'FF000000' } },
      };
    }

    let conditionalPriority = 1;

    sheet.rows.forEach((row, rowIndex) => {
      const excelRow = worksheet.getRow(dataStartRow + rowIndex);
      excelRow.height = 25;
      sheet.columns.forEach((column, columnIndex) => {
        const cell = excelRow.getCell(columnIndex + 1);
        cell.font = font({ color: { argb: 'FF1F2937' } });
        const horizontal = isNumericFormat(column.format)
          ? 'right'
          : column.format === 'date'
            ? 'center'
            : 'left';
        cell.alignment = {
          vertical: 'middle',
          horizontal,
          wrapText: false,
        };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE8ECF2' } },
        };
        const fmt = numberFormat(column.format);
        if (fmt) cell.numFmt = fmt;
        if (typeof cell.value === 'object' && cell.value && 'hyperlink' in cell.value) {
          cell.font = font({
            color: { argb: 'FF4F46E5' },
            underline: true,
          });
        }
        if (column.format === 'status' && cell.value) {
          const colors = statusColors(exportPlainText(row[columnIndex]));
          cell.font = font({ bold: true, color: { argb: colors.font } });
        }
      });
      processedRows++;
      if (processedRows % 100 === 0 || processedRows === totalRowCount) {
        onProgress?.(0.1 + (processedRows / totalRowCount) * 0.78);
      }
    });

    if (!hasRows && columnCount > 0) {
      const noteCell = worksheet.getCell(dataStartRow, 1);
      noteCell.value = 'Нет данных';
      noteCell.font = font({ italic: true, color: { argb: 'FF98A2B3' } });
      noteCell.alignment = { vertical: 'middle', horizontal: 'left' };
      worksheet.getRow(dataStartRow).height = 25;
      if (lastColumn > 1) worksheet.mergeCells(dataStartRow, 1, dataStartRow, lastColumn);
    }

    if (useTotals && hasRows) {
      const firstTotalIndex = sheet.columns.findIndex((column) => columnHasTotal(column));
      const labelIndex = firstTotalIndex > 0 ? firstTotalIndex - 1 : 0;
      const totalsRow = worksheet.getRow(totalsRowNumber);
      totalsRow.height = 25;
      for (let columnIndex = 1; columnIndex <= columnCount; columnIndex++) {
        const column = sheet.columns[columnIndex - 1];
        const cell = totalsRow.getCell(columnIndex);
        const zeroBased = columnIndex - 1;
        if (zeroBased === labelIndex) {
          cell.value = 'Итого:';
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
          cell.font = font({ bold: true, color: { argb: 'FF000000' } });
        } else if (columnHasTotal(column)) {
          cell.value = {
            formula: `SUBTOTAL(109,QiurkTable${sheetIndex + 1}[${headerNames[zeroBased]}])`,
            result: totals[zeroBased] ?? 0,
          };
          cell.alignment = {
            vertical: 'middle',
            horizontal: isNumericFormat(column.format) ? 'right' : 'center',
          };
          cell.font = font({ bold: true, color: { argb: 'FF000000' } });
          const fmt = numberFormat(column.format);
          if (fmt) cell.numFmt = fmt;
        } else {
          cell.alignment = {
            vertical: 'middle',
            horizontal: isNumericFormat(column.format)
              ? 'right'
              : column.format === 'date'
                ? 'center'
                : 'left',
          };
          cell.font = font({ bold: true, color: { argb: 'FF000000' } });
        }
        cell.fill = { type: 'pattern', pattern: 'none' };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF000000' } },
        };
      }
    }

    sheet.columns.forEach((column, columnIndex) => {
      if (column.format !== 'status' || !hasRows || columnIndex >= columnCount) return;
      const values = new Set<string>();
      for (const row of sheet.rows) {
        const text = exportPlainText(row[columnIndex]).trim();
        if (text) values.add(text);
      }
      if (values.size === 0) return;
      const ref = `${columnLetter(columnIndex + 1)}${dataStartRow}:${columnLetter(columnIndex + 1)}${dataEndRow}`;
      const rules = [...values].slice(0, 40).map((text) => {
        const colors = statusColors(text);
        return {
          type: 'containsText' as const,
          operator: 'containsText' as const,
          text,
          priority: conditionalPriority++,
          style: {
            fill: { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: colors.fill } },
            font: { bold: true, color: { argb: colors.font } },
          },
        };
      });
      worksheet.addConditionalFormatting({ ref, rules });
    });

    let printLastRow = Math.max(lastContentRow, tableHeaderRow);
    const sheetStats = sheetStatsForExcel(sheet, options, sheetIndex);
    const statsRuns = includeStats ? buildStatsRichText(sheetStats) : null;
    if (statsRuns && columnCount > 0) {
      const statsRowNumber = printLastRow + 2;
      const statsCell = worksheet.getCell(statsRowNumber, 1);
      statsCell.value = { richText: statsRuns };
      statsCell.font = font({ size: STATS_FONT_SIZE, color: { argb: 'FF000000' } });
      statsCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      if (lastColumn > 1) worksheet.mergeCells(statsRowNumber, 1, statsRowNumber, lastColumn);
      const statsText =
        sheetStats
          ?.filter((stat) => stat.label && stat.value)
          .map((stat) => `${stat.label}: ${stat.value}`)
          .join('   ·   ') ?? '';
      const totalWidth = sheet.columns.reduce(
        (sum, column, index) => sum + computeColumnWidth(column, sheet.rows, index),
        0,
      );
      const charsPerLine = Math.max(40, totalWidth * 1.25);
      const lineCount = statsText ? Math.max(1, Math.ceil(statsText.length / charsPerLine)) : 0;
      worksheet.getRow(statsRowNumber).height = Math.max(25, lineCount * 12 + 5);
      printLastRow = statsRowNumber;
    }

    applyPrintSetup(
      worksheet,
      title,
      sheetName,
      orientation,
      columnLetter(lastColumn),
      printLastRow,
      `${tableHeaderRow}:${tableHeaderRow}`,
    );
  });

  onProgress?.(0.92);
  return workbook;
}

export async function buildWorkbookBuffer(
  options: ExportWorkbookOptions,
  onProgress?: BuildWorkbookProgress,
): Promise<ArrayBuffer> {
  const workbook = await buildWorkbook(options, onProgress);
  const buffer = await workbook.xlsx.writeBuffer();
  onProgress?.(1);
  if (buffer instanceof ArrayBuffer) return buffer;
  const view = buffer as unknown as ArrayBufferView;
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadWorkbook(
  options: ExportWorkbookOptions,
  onProgress?: BuildWorkbookProgress,
): Promise<void> {
  const buffer = await buildWorkbookBuffer(options, onProgress);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, sanitizeFileName(options.fileName));
}
