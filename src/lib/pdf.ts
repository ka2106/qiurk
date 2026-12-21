import robotoCondensedBoldUrl from '../assets/fonts/RobotoCondensed-Bold.woff?url';
import robotoCondensedBoldItalicUrl from '../assets/fonts/RobotoCondensed-BoldItalic.woff?url';
import robotoCondensedItalicUrl from '../assets/fonts/RobotoCondensed-Italic.woff?url';
import robotoCondensedRegularUrl from '../assets/fonts/RobotoCondensed-Regular.woff?url';
import {
  columnHasTotal,
  computeColumnTotals,
  exportPlainText,
  exportTitle,
  formatExportDate,
  formatExportInteger,
  formatExportText,
  isNumericFormat,
  resolveExportOrientation,
  sheetHasTotals,
  statusTextColor,
  type ExportCellValue,
  type ExportColumn,
  type ExportPdfOptions,
  type ExportSheet,
  type ExportStat,
} from './exportShared';

export interface PdfDocDefinition {
  info?: Record<string, string>;
  pageSize?: string;
  pageOrientation?: 'portrait' | 'landscape';
  pageMargins?: [number, number, number, number];
  defaultStyle?: Record<string, unknown>;
  styles?: Record<string, Record<string, unknown>>;
  watermark?: Record<string, unknown>;
  header?: unknown;
  footer?: unknown;
  content: unknown[];
  [key: string]: unknown;
}

type PdfCell = string | Record<string, unknown>;

const FONT_FAMILY = 'RobotoCondensed';
const PAGE_MARGINS: [number, number, number, number] = [28, 52, 28, 42];
const PAGE_WIDTH_PORTRAIT = 595.28;
const PAGE_WIDTH_LANDSCAPE = 841.89;
const CONTENT_WIDTH_PORTRAIT = PAGE_WIDTH_PORTRAIT - PAGE_MARGINS[0] - PAGE_MARGINS[2];
const CONTENT_WIDTH_LANDSCAPE = PAGE_WIDTH_LANDSCAPE - PAGE_MARGINS[0] - PAGE_MARGINS[2];

const HEADER_BORDER_COLOR = '#000000';
const ROW_BORDER_COLOR = '#E8ECF2';
const TEXT_COLOR = '#1F2937';
const MUTED_COLOR = '#667085';

// Печатная палитра повторяет семантику UI-токенов с контрастными оттенками для бумаги.
const TILE_TONES = [
  { accent: '#4F46E5', soft: '#EEF0FF' },
  { accent: '#047857', soft: '#E7F8F1' },
  { accent: '#0E7490', soft: '#E6F6FA' },
  { accent: '#92400E', soft: '#FDF5E6' },
  { accent: '#B42318', soft: '#FDEEEE' },
  { accent: '#475467', soft: '#F2F4F7' },
];

type TileIcon =
  | 'contracts'
  | 'contractors'
  | 'objects'
  | 'rows'
  | 'money'
  | 'paid'
  | 'closed'
  | 'toClose'
  | 'default';

const TILE_ICON_PATHS: Record<TileIcon, string> = {
  contracts:
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  contractors:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  objects:
    '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  rows:
    '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
  money:
    '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/>',
  paid: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  closed:
    '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  toClose: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  default: '<path d="M3 3v18h18"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-3"/>',
};

function resolveTileIcon(label: string): TileIcon {
  const lower = label.toLowerCase();
  if (lower.includes('подрядчик')) return 'contractors';
  if (lower.includes('объект')) return 'objects';
  if (lower.includes('договор')) return 'contracts';
  if (
    lower.includes('строк') ||
    lower.includes('документ') ||
    lower.includes('кс2') ||
    lower.includes('упд') ||
    lower.includes('платеж')
  ) {
    return 'rows';
  }
  if (lower.includes('оплач')) return 'paid';
  if (lower.includes('к закрыт')) return 'toClose';
  if (lower.includes('закрыт')) return 'closed';
  if (lower.includes('стоимост') || lower.includes('сумм')) return 'money';
  return 'default';
}

function buildTileIconSvg(icon: TileIcon, accent: string, soft: string): string {
  const paths = TILE_ICON_PATHS[icon];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<rect x="0" y="0" width="24" height="24" rx="6" fill="${soft}"/>` +
    `<g transform="translate(4 4) scale(0.6667)" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g>` +
    `</svg>`
  );
}

function contentWidthFor(orientation: 'portrait' | 'landscape'): number {
  return orientation === 'landscape' ? CONTENT_WIDTH_LANDSCAPE : CONTENT_WIDTH_PORTRAIT;
}

const CHAR_WIDTH_FACTOR = 0.52;
const CELL_HORIZONTAL_PADDING = 10;

function estimateTextWidth(text: string, fontSize: number): number {
  return text.length * fontSize * CHAR_WIDTH_FACTOR;
}

interface ColumnWidthMetric {
  min: number;
  desired: number;
  flexible: boolean;
}

function buildColumnMetrics(sheet: ExportSheet, fontSize: number): ColumnWidthMetric[] {
  return sheet.columns.map((column, index) => {
    const headerWidth = estimateTextWidth(column.header, fontSize) + 2;
    let maxLength = 0;
    let maxWordLength = 0;
    for (const row of sheet.rows) {
      const text = formatExportText(row[index], column.format);
      if (!text) continue;
      if (text.length > maxLength) maxLength = text.length;
      for (const word of text.split(/\s+/)) {
        if (word.length > maxWordLength) maxWordLength = word.length;
      }
    }
    if (columnHasTotal(column)) {
      const total = sheet.rows.reduce((sum, row) => {
        const value = row[index];
        return typeof value === 'number' && Number.isFinite(value) ? sum + value : sum;
      }, 0);
      const totalText = formatExportText(total, column.format);
      if (totalText.length > maxLength) maxLength = totalText.length;
    }

    if (
      isNumericFormat(column.format) ||
      column.format === 'date' ||
      column.format === 'status' ||
      column.noWrap
    ) {
      const width = Math.max(
        headerWidth,
        estimateTextWidth('x'.repeat(Math.min(maxLength, 60)), fontSize) + 2,
      );
      return { min: width, desired: width, flexible: false };
    }

    const minTextWidth = Math.max(
      headerWidth,
      estimateTextWidth('x'.repeat(Math.min(maxWordLength, 28)), fontSize) + 2,
      20,
    );
    const desiredTextWidth = Math.max(
      minTextWidth,
      estimateTextWidth('x'.repeat(Math.min(maxLength, 38)), fontSize) + 2,
    );
    return { min: minTextWidth, desired: desiredTextWidth, flexible: true };
  });
}

function fitWidths(metrics: ColumnWidthMetric[], available: number): number[] {
  const totalMin = metrics.reduce((sum, metric) => sum + metric.min, 0);
  const totalDesired = metrics.reduce((sum, metric) => sum + metric.desired, 0);

  if (totalDesired <= available) {
    const extra = available - totalDesired;
    const flexibleDesired = metrics.reduce(
      (sum, metric) => sum + (metric.flexible ? metric.desired : 0),
      0,
    );
    if (flexibleDesired > 0) {
      return metrics.map(
        (metric) =>
          metric.desired + (metric.flexible ? (extra * metric.desired) / flexibleDesired : 0),
      );
    }
    return metrics.map((metric) => metric.desired + extra / metrics.length);
  }

  if (totalMin <= available) {
    const fixedTotal = metrics.reduce(
      (sum, metric) => sum + (metric.flexible ? 0 : metric.desired),
      0,
    );
    const flexMinTotal = metrics.reduce(
      (sum, metric) => sum + (metric.flexible ? metric.min : 0),
      0,
    );
    const flexDesiredTotal = metrics.reduce(
      (sum, metric) => sum + (metric.flexible ? metric.desired : 0),
      0,
    );
    const availableForFlex = available - fixedTotal;
    const flexExtraDesired = flexDesiredTotal - flexMinTotal;
    const flexExtraAvailable = availableForFlex - flexMinTotal;
    const flexibleCount = metrics.filter((metric) => metric.flexible).length || 1;
    return metrics.map((metric) => {
      if (!metric.flexible) return metric.desired;
      if (flexExtraDesired <= 0) return metric.min + flexExtraAvailable / flexibleCount;
      return metric.min + (flexExtraAvailable * (metric.desired - metric.min)) / flexExtraDesired;
    });
  }

  const scale = available / totalMin;
  return metrics.map((metric) => metric.min * scale);
}

function chooseFontSize(columnCount: number): number {
  if (columnCount >= 10) return 9;
  if (columnCount >= 7) return 9.8;
  return 10.8;
}

function buildColumnLayout(
  sheet: ExportSheet,
  orientation: 'portrait' | 'landscape',
): { widths: number[] | string; fontSize: number } {
  if (sheet.columns.length === 0) return { widths: '*', fontSize: 9 };
  const available = contentWidthFor(orientation);
  const contentBudget = Math.max(
    60,
    available - CELL_HORIZONTAL_PADDING * sheet.columns.length,
  );
  let fontSize = chooseFontSize(sheet.columns.length);
  let metrics = buildColumnMetrics(sheet, fontSize);
  let totalMin = metrics.reduce((sum, metric) => sum + metric.min, 0);

  while (totalMin > contentBudget && fontSize > 6.2) {
    fontSize = Math.max(6.2, fontSize - 0.4);
    metrics = buildColumnMetrics(sheet, fontSize);
    totalMin = metrics.reduce((sum, metric) => sum + metric.min, 0);
  }

  return { widths: fitWidths(metrics, contentBudget), fontSize };
}

function normalizePdfCell(
  value: ExportCellValue,
  column: ExportColumn,
  includeLinks: boolean,
): Record<string, unknown> {
  if (value === null || value === undefined || value === '') {
    return { text: '—', color: '#98A2B3' };
  }
  if (typeof value === 'object') {
    const text = value.text || '—';
    if (includeLinks && value.url) {
      return {
        text,
        link: value.url,
        color: '#4338CA',
        decoration: 'underline',
      };
    }
    return { text };
  }
  if (column.format === 'status') {
    const text = String(value);
    return { text, color: statusTextColor(text), bold: true };
  }
  if (typeof value === 'boolean') {
    return { text: value ? 'Да' : 'Нет' };
  }
  return { text: formatExportText(value, column.format) };
}

interface PdfTile extends ExportStat {
  breakBefore?: boolean;
}

function buildSheetTiles(
  sheet: ExportSheet,
  options: ExportPdfOptions,
  includeTotals: boolean,
  isFirstSheet: boolean,
): PdfTile[] {
  if (sheet.tiles?.length) {
    return sheet.tiles.map((tile) => ({ ...tile }));
  }
  if (options.includeSummary === false) return [];
  if (sheet.stats?.length) {
    return sheet.stats.map((stat) => ({ ...stat })).slice(0, 12);
  }
  if (isFirstSheet && options.meta?.metrics?.length) {
    return options.meta.metrics.slice(0, 12).map((metric) => ({ ...metric }));
  }
  const tiles: PdfTile[] = [];
  if (isFirstSheet && options.meta?.stats?.length) {
    tiles.push(...options.meta.stats.map((stat) => ({ ...stat })));
  } else {
    const label = sheet.countLabel ? `${sheet.countLabel}, шт.` : `${sheet.name}, шт.`;
    tiles.push({ label, value: formatExportInteger(sheet.rows.length) });
  }
  if (includeTotals && sheetHasTotals(sheet)) {
    const totals = computeColumnTotals(sheet);
    let firstTotal = true;
    sheet.columns.forEach((column, index) => {
      if (columnHasTotal(column) && totals[index] !== null) {
        tiles.push({
          label: column.header,
          value: formatExportText(totals[index], column.format),
          breakBefore: firstTotal && tiles.length > 1,
        });
        firstTotal = false;
      }
    });
  }
  return tiles.slice(0, 12);
}

function buildTileCell(metric: PdfTile, index: number): Record<string, unknown> {
  const tone = TILE_TONES[index % TILE_TONES.length];
  const valueLength = metric.value.length;
  const valueFontSize = valueLength > 24 ? 8 : valueLength > 18 ? 9 : valueLength > 13 ? 10 : 11.2;
  const iconSvg = buildTileIconSvg(resolveTileIcon(metric.label), tone.accent, tone.soft);
  const contentStack: unknown[] = [
    {
      text: metric.label.toUpperCase(),
      fontSize: 5.8,
      bold: true,
      color: '#475467',
      characterSpacing: 0.3,
    },
    {
      text: metric.value,
      fontSize: valueFontSize,
      bold: true,
      color: '#101828',
      margin: [0, 2, 0, 0],
      lineHeight: 1,
    },
    {
      text: metric.hint ?? '\u00A0',
      fontSize: 6,
      color: '#667085',
      margin: [0, 2, 0, 0],
      lineHeight: 1,
    },
  ];
  return {
    table: {
      widths: ['*'],
      body: [
        [
          {
            table: {
              widths: [24, '*'],
              body: [
                [
                  { svg: iconSvg, width: 22, height: 22 },
                  {
                    stack: contentStack,
                    margin: [5, 0, 0, 0],
                  },
                ],
              ],
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 0,
              paddingRight: () => 0,
              paddingTop: () => 0,
              paddingBottom: () => 0,
            },
            fillColor: '#FFFFFF',
            margin: [5, 3, 5, 3],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  };
}

function buildTilesContent(
  tiles: readonly PdfTile[],
  orientation: 'portrait' | 'landscape',
): unknown[] {
  if (tiles.length === 0) return [];
  const perRow = orientation === 'landscape' ? (tiles.length > 25 ? 6 : 5) : 3;
  const gap = orientation === 'landscape' && perRow === 6 ? 4 : 5;
  const columnWidths: Array<string | number> = [];
  for (let index = 0; index < perRow; index++) {
    if (index > 0) columnWidths.push(gap);
    columnWidths.push('*');
  }

  const sections: Array<{ heading?: string; tiles: PdfTile[] }> = [];
  tiles.forEach((tile) => {
    const group = tile.group ?? '';
    const last = sections[sections.length - 1];
    if (!last || (last.heading ?? '') !== group) {
      sections.push({ heading: group || undefined, tiles: [tile] });
    } else {
      last.tiles.push(tile);
    }
  });

  const nodes: unknown[] = [];
  let tileIndex = 0;
  sections.forEach((section, sectionIndex) => {
    if (section.heading) {
      nodes.push({
        text: section.heading.toUpperCase(),
        fontSize: 6.8,
        bold: true,
        color: '#475467',
        characterSpacing: 0.4,
        margin: [2, sectionIndex === 0 ? 0 : 5, 0, 2],
      });
    }

    const groups: PdfTile[][] = [];
    let current: PdfTile[] = [];
    section.tiles.forEach((tile) => {
      if (tile.breakBefore && current.length > 0) {
        groups.push(current);
        current = [];
      }
      current.push(tile);
      if (current.length === perRow) {
        groups.push(current);
        current = [];
      }
    });
    if (current.length > 0) groups.push(current);

    const body: unknown[][] = groups.map((group) => {
      const row: unknown[] = [];
      for (let column = 0; column < perRow; column++) {
        if (column > 0) row.push({ text: '' });
        const tile = group[column];
        row.push(
          tile
            ? { stack: [buildTileCell(tile, tileIndex++)], margin: [0, 1, 0, 1] }
            : { text: '' },
        );
      }
      return row;
    });

    nodes.push({
      table: {
        widths: columnWidths,
        body,
      },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 0,
        paddingRight: () => 0,
        paddingTop: () => 0,
        paddingBottom: () => 0,
        fillColor: () => null,
      },
      margin: [0, 0, 0, sectionIndex < sections.length - 1 ? 2 : 0],
    });
  });

  return nodes;
}

function buildSheetTable(
  sheet: ExportSheet,
  options: ExportPdfOptions,
  orientation: 'portrait' | 'landscape',
): unknown | null {
  if (sheet.columns.length === 0) return null;
  const includeLinks = options.includeLinks ?? true;
  const includeTotals = options.includeTotals !== false;
  const useTotals = includeTotals && sheetHasTotals(sheet);
  const totals = useTotals ? computeColumnTotals(sheet) : [];
  const columnCount = sheet.columns.length;
  const layout = buildColumnLayout(sheet, orientation);
  const bodyFontSize = layout.fontSize;
  const headerFontSize = bodyFontSize;
  const widths = layout.widths;

  const headerCells = sheet.columns.map((column) => ({
    text: column.header,
    bold: true,
    italics: true,
    color: HEADER_BORDER_COLOR,
    fontSize: headerFontSize,
    alignment: 'center',
    noWrap: true,
  }));

  const body: PdfCell[][] = [headerCells];

  if (sheet.rows.length === 0) {
    const emptyRow: PdfCell[] = [
      {
        text: 'Нет данных',
        colSpan: columnCount,
        alignment: 'center',
        color: '#98A2B3',
        fontSize: bodyFontSize,
        margin: [0, 6, 0, 6],
      },
      ...Array.from({ length: columnCount - 1 }, () => ({ text: '' })),
    ];
    body.push(emptyRow);
  } else {
    sheet.rows.forEach((row) => {
      const cells: PdfCell[] = sheet.columns.map((column, index) => {
        const content = normalizePdfCell(row[index], column, includeLinks);
        const numeric = isNumericFormat(column.format);
        return {
          ...content,
          fontSize: bodyFontSize,
          color:
            (content.color as string | undefined) ??
            (column.format === 'status' ? content.color : TEXT_COLOR),
          alignment: numeric ? 'right' : column.format === 'date' ? 'center' : 'left',
          noWrap:
            numeric || column.format === 'date' || column.format === 'status' || column.noWrap === true,
        };
      });
      body.push(cells);
    });
  }

  if (useTotals && sheet.rows.length > 0) {
    const firstTotalIndex = sheet.columns.findIndex((column) => columnHasTotal(column));
    const labelIndex = firstTotalIndex > 0 ? firstTotalIndex - 1 : 0;
    const totalsCells: PdfCell[] = sheet.columns.map((column, index) => {
      if (index === labelIndex) {
        return {
          text: 'Итого:',
          bold: true,
          fontSize: bodyFontSize,
          alignment: 'left',
          color: HEADER_BORDER_COLOR,
          noWrap: true,
        };
      }
      const total = totals[index];
      if (total === null || total === undefined) {
        return { text: '', fontSize: bodyFontSize };
      }
      return {
        text: formatExportText(total, column.format),
        bold: true,
        fontSize: bodyFontSize,
        alignment: 'right',
        color: HEADER_BORDER_COLOR,
        noWrap: true,
      };
    });
    body.push(totalsCells);
  }

  const totalsRowIndex = useTotals && sheet.rows.length > 0 ? body.length - 1 : -1;

  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths,
      body,
    },
    layout: {
      hLineWidth: (lineIndex: number, node: { table: { body: unknown[] } }) => {
        if (lineIndex === 1) return 1;
        if (totalsRowIndex >= 0 && lineIndex === totalsRowIndex) return 1;
        if (lineIndex === 0 || lineIndex === node.table.body.length) return 0;
        return 0.45;
      },
      vLineWidth: () => 0,
      hLineColor: (lineIndex: number) => {
        if (lineIndex === 1) return HEADER_BORDER_COLOR;
        if (totalsRowIndex >= 0 && lineIndex === totalsRowIndex) return HEADER_BORDER_COLOR;
        return ROW_BORDER_COLOR;
      },
      paddingLeft: () => 5,
      paddingRight: () => 5,
      paddingTop: () => 4.2,
      paddingBottom: () => 4.2,
      fillColor: () => null,
    },
  };
}

function buildDocHeaderBlock(
  options: ExportPdfOptions,
  title: string,
  innerWidth: number,
): unknown[] {
  const nodes: unknown[] = [
    {
      text: title,
      fontSize: 20,
      bold: true,
      color: HEADER_BORDER_COLOR,
      lineHeight: 1.05,
    },
  ];

  const context = options.meta?.context?.filter(Boolean) ?? [];
  if (context.length > 0) {
    const maxLength = Math.max(...context.map((line) => line.length), 1);
    const contextFontSize = Math.max(
      5,
      Math.min(7, (innerWidth - 4) / (maxLength * 0.55)),
    );
    nodes.push({
      stack: context.map((line) => ({
        text: line,
        fontSize: contextFontSize,
        color: TEXT_COLOR,
        margin: [0, 0, 0, 1],
      })),
      margin: [0, 4, 0, 0],
    });
  }

  nodes.push({
    canvas: [
      {
        type: 'line',
        x1: 0,
        y1: 0,
        x2: innerWidth,
        y2: 0,
        lineWidth: 1,
        lineColor: HEADER_BORDER_COLOR,
      },
    ],
    margin: [0, 6, 0, 5],
  });

  return nodes;
}

export function buildPdfDefinition(options: ExportPdfOptions): PdfDocDefinition {
  const orientation = resolveExportOrientation(options);
  const title = exportTitle(options);
  const innerWidth = contentWidthFor(orientation);
  const generatedAt = new Date();

  const content: unknown[] = [];

  options.sheets.forEach((sheet, index) => {
    const isFirst = index === 0;
    if (!isFirst) {
      content.push({ text: '', pageBreak: 'before' });
    }

    if (isFirst && options.includeSummary !== false) {
      content.push(...buildDocHeaderBlock(options, title, innerWidth));
    } else if (isFirst) {
      content.push({
        text: title,
        fontSize: 16,
        bold: true,
        color: HEADER_BORDER_COLOR,
        margin: [0, 0, 0, 6],
      });
    }

    if (!isFirst) {
      content.push({
        stack: [
          {
            text: sheet.name,
            fontSize: 13,
            bold: true,
            color: HEADER_BORDER_COLOR,
            margin: [0, 0, 0, 2],
          },
          ...(sheet.description
            ? [{ text: sheet.description, fontSize: 8.2, color: MUTED_COLOR, margin: [0, 0, 0, 4] }]
            : []),
          {
            canvas: [
              {
                type: 'line',
                x1: 0,
                y1: 0,
                x2: innerWidth,
                y2: 0,
                lineWidth: 1,
                lineColor: HEADER_BORDER_COLOR,
              },
            ],
            margin: [0, 2, 0, 8],
          },
        ],
      });
    }

    const tiles = buildSheetTiles(
      sheet,
      options,
      options.includeTotals !== false,
      isFirst,
    );
    content.push(...buildTilesContent(tiles, orientation));

    const table = buildSheetTable(sheet, options, orientation);
    if (table) {
      content.push(table);
    } else if (!sheet.tiles?.length) {
      content.push({ text: 'Нет данных', fontSize: 9, color: '#98A2B3' });
    }

    if (index < options.sheets.length - 1) {
      content.push({ text: '', margin: [0, 8, 0, 0] });
    }
  });

  const doc: PdfDocDefinition = {
    info: {
      title,
      author: 'QIURK',
      subject: options.meta?.subtitle || 'Реестр договоров, КС2, УПД и оплат',
      keywords: 'QIURK, договоры, КС2, УПД, оплаты, реестр',
      creator: 'QIURK',
      producer: 'QIURK',
    },
    pageSize: 'A4',
    pageOrientation: orientation,
    pageMargins: PAGE_MARGINS,
    defaultStyle: {
      font: FONT_FAMILY,
      fontSize: 8,
      color: '#101828',
      lineHeight: 1.15,
    },
    styles: {
      pageSmall: { fontSize: 7, color: '#98A2B3' },
    },
    header: (currentPage: number) =>
      currentPage === 1
        ? null
        : {
            margin: [PAGE_MARGINS[0], 16, PAGE_MARGINS[2], 0],
            columns: [
              {
                text: title,
                fontSize: 8.2,
                bold: true,
                color: HEADER_BORDER_COLOR,
              },
            ],
          },
    footer: (currentPage: number, pageCount: number) => ({
      margin: [PAGE_MARGINS[0], 8, PAGE_MARGINS[2], 0],
      columns: [
        {
          text: `Сформировано: ${formatExportDate(generatedAt)}`,
          fontSize: 6.8,
          color: MUTED_COLOR,
        },
        {
          text: `Стр. ${currentPage} из ${pageCount}`,
          fontSize: 6.8,
          color: MUTED_COLOR,
          alignment: 'right',
        },
      ],
      columnGap: 12,
    }),
    content,
  };

  if (options.watermark) {
    doc.watermark = {
      text: 'КОНФИДЕНЦИАЛЬНО',
      color: '#4338CA',
      opacity: 0.08,
      bold: true,
      fontSize: 58,
    };
  }

  return doc;
}

let pdfMakePromise: Promise<import('pdfmake/build/pdfmake').PdfMakeInstance> | null = null;

async function fetchFontBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Не удалось загрузить шрифт для PDF (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = (async () => {
      const [module, regular, bold, italic, boldItalic] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        fetchFontBase64(robotoCondensedRegularUrl),
        fetchFontBase64(robotoCondensedBoldUrl),
        fetchFontBase64(robotoCondensedItalicUrl),
        fetchFontBase64(robotoCondensedBoldItalicUrl),
      ]);
      const instance =
        (module as unknown as { default?: import('pdfmake/build/pdfmake').PdfMakeInstance }).default ??
        (module as unknown as import('pdfmake/build/pdfmake').PdfMakeInstance);
      instance.addVirtualFileSystem({
        'RobotoCondensed-Regular.woff': regular,
        'RobotoCondensed-Bold.woff': bold,
        'RobotoCondensed-Italic.woff': italic,
        'RobotoCondensed-BoldItalic.woff': boldItalic,
      });
      instance.addFonts({
        [FONT_FAMILY]: {
          normal: 'RobotoCondensed-Regular.woff',
          bold: 'RobotoCondensed-Bold.woff',
          italics: 'RobotoCondensed-Italic.woff',
          bolditalics: 'RobotoCondensed-BoldItalic.woff',
        },
      });
      return instance;
    })();
  }
  return pdfMakePromise;
}

export async function createPdfBlob(
  options: ExportPdfOptions,
  onProgress?: (value: number) => void,
): Promise<Blob> {
  onProgress?.(0.05);
  const docDefinition = buildPdfDefinition(options);
  onProgress?.(0.15);
  const pdfMake = await loadPdfMake();
  onProgress?.(0.3);
  const pdf = pdfMake.createPdf(docDefinition);
  onProgress?.(0.45);
  if (typeof pdf.getBlob === 'function') {
    const blob = await pdf.getBlob();
    onProgress?.(1);
    return blob;
  }
  const buffer = await pdf.getBuffer();
  const bytes = new Uint8Array(buffer);
  const safeBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  onProgress?.(1);
  return new Blob([safeBuffer], { type: 'application/pdf' });
}

export function buildPdfCellText(value: ExportCellValue): string {
  return exportPlainText(value);
}
