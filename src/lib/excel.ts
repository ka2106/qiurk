import type ExcelJSType from 'exceljs';

export interface ExportLink {
  text: string;
  url?: string;
}

export type ExportCellValue = string | number | boolean | null | undefined | ExportLink;

export type ExportColumnFormat = 'text' | 'money' | 'integer' | 'percent' | 'date';

export interface ExportColumn {
  header: string;
  format?: ExportColumnFormat;
}

export interface ExportSheet {
  name: string;
  columns: readonly ExportColumn[];
  rows: readonly (readonly ExportCellValue[])[];
}

export interface ExportWorkbookOptions {
  fileName: string;
  sheets: readonly ExportSheet[];
  includeLinks?: boolean;
}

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

function parseDateValue(value: string): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function normalizeCellValue(
  value: ExportCellValue,
  format: ExportColumnFormat | undefined,
  includeLinks: boolean,
): ExcelJSType.CellValue {
  if (value === null || value === undefined) return '';

  if (typeof value === 'object') {
    const url = includeLinks && value.url ? value.url : undefined;
    if (url) return { text: value.text, hyperlink: url, tooltip: url };
    return value.text;
  }

  if (format === 'date' && typeof value === 'string') {
    const date = parseDateValue(value);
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

function isNumericFormat(format: ExportColumnFormat | undefined): boolean {
  return format === 'money' || format === 'integer' || format === 'percent';
}

function cellPlainText(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return value.text;
  if (typeof value === 'number') return String(Math.round(value));
  return String(value);
}

function computeColumnWidth(column: ExportColumn, rows: readonly (readonly ExportCellValue[])[], index: number): number {
  if (column.format === 'date') return 13;
  const contentMax = rows.reduce(
    (max, row) => Math.max(max, cellPlainText(row[index]).length),
    0,
  );
  const length = Math.max(column.header.length + 2, contentMax + 3);
  if (column.format === 'money') return Math.min(22, Math.max(17, length));
  if (column.format === 'integer') return Math.min(16, Math.max(12, length));
  if (column.format === 'percent') return 12;
  return Math.min(52, Math.max(12, length));
}

export async function buildWorkbook(options: ExportWorkbookOptions): Promise<ExcelJSType.Workbook> {
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QIURK';
  workbook.created = new Date();

  const usedNames = new Set<string>();
  const includeLinks = options.includeLinks ?? true;

  for (const sheet of options.sheets) {
    const worksheet = workbook.addWorksheet(uniqueSheetName(sheet.name, usedNames), {
      views: [{ state: 'frozen', ySplit: 1, showGridLines: false }],
      properties: { tabColor: { argb: 'FF4F46E5' } },
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: '1:1',
        margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      },
    });

    worksheet.columns = sheet.columns.map((column, index) => ({
      header: column.header,
      key: String(index),
      width: computeColumnWidth(column, sheet.rows, index),
    }));

    const headerRow = worksheet.getRow(1);
    headerRow.height = 26;
    headerRow.eachCell((cell, columnNumber) => {
      const column = sheet.columns[columnNumber - 1];
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4338CA' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: isNumericFormat(column?.format) ? 'right' : 'left',
        wrapText: false,
      };
      cell.border = {
        bottom: { style: 'medium', color: { argb: 'FF312E81' } },
      };
    });

    sheet.rows.forEach((row, rowIndex) => {
      const excelRow = worksheet.addRow([]);
      excelRow.height = 21;
      const striped = rowIndex % 2 === 1;

      sheet.columns.forEach((column, columnIndex) => {
        const cell = excelRow.getCell(columnIndex + 1);
        cell.value = normalizeCellValue(row[columnIndex], column.format, includeLinks);
        cell.font = { size: 10.5, color: { argb: 'FF1F2937' }, name: 'Calibri' };
        cell.alignment = {
          vertical: 'middle',
          horizontal: isNumericFormat(column.format) ? 'right' : 'left',
          wrapText: false,
        };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        };
        if (striped) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6F7FB' } };
        }
        const fmt = numberFormat(column.format);
        if (fmt) cell.numFmt = fmt;
        if (typeof cell.value === 'object' && cell.value && 'hyperlink' in cell.value) {
          cell.font = {
            ...cell.font,
            color: { argb: 'FF4F46E5' },
            underline: true,
          };
        }
      });
    });

    if (sheet.columns.length > 0) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: sheet.columns.length },
      };
    }
  }

  return workbook;
}

export async function downloadWorkbook(options: ExportWorkbookOptions): Promise<void> {
  const workbook = await buildWorkbook(options);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFileName(options.fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

const moneyFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const integerFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const percentFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

function formatPrintCell(value: ExportCellValue, format: ExportColumnFormat | undefined, includeLinks: boolean): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if (includeLinks && value.url) {
      return `<a href="${escapeHtml(value.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(value.text)}</a>`;
    }
    return escapeHtml(value.text);
  }
  if (typeof value === 'number') {
    if (format === 'money') return `${moneyFormatter.format(value)}&nbsp;₽`;
    if (format === 'integer') return integerFormatter.format(value);
    if (format === 'percent') return `${percentFormatter.format(value)}%`;
    return escapeHtml(String(value));
  }
  if (format === 'date' && typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (match) return `${match[3]}.${match[2]}.${match[1]}`;
  }
  return escapeHtml(String(value));
}

export function printSheets(options: ExportWorkbookOptions): void {
  const includeLinks = options.includeLinks ?? true;
  const sections = options.sheets
    .map((sheet) => {
      const head = sheet.columns
        .map((column) => {
          const numeric = isNumericFormat(column.format);
          const className = numeric ? ' class="num"' : '';
          return `<th${className}>${escapeHtml(column.header)}</th>`;
        })
        .join('');
      const body = sheet.rows
        .map((row) => {
          const cells = sheet.columns
            .map((column, index) => {
              const numeric = isNumericFormat(column.format);
              const raw = formatPrintCell(row[index], column.format, includeLinks);
              const content = raw || '—';
              return `<td${numeric ? ' class="num"' : ''}>${content}</td>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      const kv = sheet.columns.length === 2 && sheet.columns[1].header === 'Значение';
      return `<section class="${kv ? 'kv' : ''}">
  <div class="section-head">
    <h2>${escapeHtml(sheet.name)}</h2>
    <span class="count">${sheet.rows.length} ${sheet.rows.length === 1 ? 'строка' : sheet.rows.length < 5 && sheet.rows.length > 0 ? 'строки' : 'строк'}</span>
  </div>
  <table><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="${sheet.columns.length}" class="empty">Нет данных</td></tr>`}</tbody></table>
</section>`;
    })
    .join('');

  const title = escapeHtml(options.fileName.replace(/\.(xlsx|pdf)$/i, ''));
  const generatedAt = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const html = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>${title}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Inter", "Segoe UI", Arial, sans-serif;
    color: #101828;
    font-size: 10px;
    line-height: 1.35;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .pdf-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
    padding-bottom: 10px;
    margin-bottom: 4px;
    border-bottom: 2px solid #4f46e5;
  }
  .brand {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #4f46e5;
  }
  h1 { margin: 4px 0 0; font-size: 20px; line-height: 1.2; letter-spacing: -0.02em; color: #101828; }
  .meta { text-align: right; font-size: 9px; color: #667085; white-space: nowrap; line-height: 1.5; }
  .meta strong { color: #344054; font-weight: 600; }
  section { margin-top: 16px; break-inside: auto; }
  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 6px;
    padding-bottom: 4px;
    border-bottom: 1px solid #e4e7ec;
  }
  h2 { margin: 0; font-size: 12px; font-weight: 600; color: #1d2939; letter-spacing: -0.01em; }
  .count { font-size: 8.5px; color: #667085; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; table-layout: auto; }
  thead { display: table-header-group; }
  th {
    padding: 6px 8px;
    background: #4338ca;
    color: #ffffff;
    font-size: 8.5px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-align: left;
    text-transform: uppercase;
    white-space: nowrap;
  }
  th.num { text-align: right; }
  td {
    padding: 5px 8px;
    border-bottom: 1px solid #eaecf0;
    vertical-align: top;
    font-size: 9.5px;
    word-break: break-word;
  }
  tbody tr:nth-child(even) td { background: #f8f9fc; }
  tr { break-inside: avoid; }
  td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; font-weight: 500; color: #101828; }
  td.empty { text-align: center; color: #98a2b3; padding: 14px; }
  a { color: #4338ca; text-decoration: none; border-bottom: 1px solid #c7d2fe; }
  section.kv table { width: auto; min-width: min(100%, 560px); }
  section.kv td:first-child { width: 210px; font-weight: 600; color: #344054; }
  .pdf-footer {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 20px;
    padding-top: 8px;
    border-top: 1px solid #eaecf0;
    font-size: 8px;
    color: #98a2b3;
  }
</style></head><body>
<header class="pdf-header">
  <div>
    <div class="brand">QIURK · Реестр договоров</div>
    <h1>${title}</h1>
  </div>
  <div class="meta">
    <div>Сформировано: <strong>${generatedAt}</strong></div>
    <div>Конфиденциально · для внутреннего использования</div>
  </div>
</header>
${sections}
<footer class="pdf-footer">
  <span>QIURK · внутренний реестр договоров, КС2, УПД и оплат</span>
  <span>${options.sheets.length} ${options.sheets.length === 1 ? 'лист' : 'листов'} · A4, альбомная ориентация</span>
</footer>
<script>window.addEventListener('load', function () { window.print(); });</script>
</body></html>`;

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Не удалось открыть окно печати — разрешите всплывающие окна в браузере');
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
}
