import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  buildWorkbook,
  buildWorkbookBuffer,
  defaultExportName,
  sanitizeFileName,
} from '../src/lib/excel';
import { computeColumnTotals, sheetHasTotals } from '../src/lib/exportShared';

describe('excel export', () => {
  it('очищает имя файла и добавляет расширение', () => {
    expect(sanitizeFileName(' Отчёт: декабрь/2026 ')).toBe('Отчёт_ декабрь_2026.xlsx');
    expect(sanitizeFileName('report.xlsx')).toBe('report.xlsx');
    expect(sanitizeFileName('   ')).toBe('export.xlsx');
    expect(defaultExportName('Договоры', new Date(2026, 11, 17))).toBe('Договоры_2026-12-17');
  });

  it('считает итоги только для разрешённых колонок', () => {
    const sheet = {
      name: 'Лист',
      columns: [
        { header: 'ID', format: 'integer' as const, total: false },
        { header: 'Сумма', format: 'money' as const },
        { header: 'Доля', format: 'percent' as const },
        { header: 'Кол-во', format: 'integer' as const, total: true },
      ],
      rows: [
        [1, 100, 10, 2],
        [2, 250.5, 20, 3],
      ],
    };
    expect(sheetHasTotals(sheet)).toBe(true);
    expect(computeColumnTotals(sheet)).toEqual([null, 350.5, null, 5]);
    expect(sheetHasTotals({ ...sheet, rows: [] })).toBe(false);
    expect(sheetHasTotals({ ...sheet, totals: false })).toBe(false);
  });

  it('создаёт книгу с таблицей с первой строки, итогами, статистикой, ссылками и статусами', async () => {
    const workbook = await buildWorkbook({
      fileName: 'test.xlsx',
      includeLinks: true,
      meta: {
        title: 'Тестовый отчёт',
        subtitle: 'Текущая выборка',
        sourceDate: '2026-12-16',
        filters: ['Объект: Омск'],
        note: 'Примечание',
        stats: [
          { label: 'Договоров, шт.', value: '2' },
          { label: 'Подрядчиков, шт.', value: '1' },
          { label: 'Объектов, шт.', value: '1' },
        ],
        context: ['Города: Омск', 'Подрядчики: ООО Тест'],
      },
      sheets: [
        {
          name: 'Лист',
          columns: [
            { header: 'ID', format: 'integer', total: false },
            { header: 'Объект' },
            { header: 'Сумма', format: 'money' },
            { header: 'Документ' },
            { header: 'Дата', format: 'date' },
            { header: 'Статус', format: 'status' },
          ],
          rows: [
            [1, 'Омск', 1234.5, { text: 'КС2 №1', url: 'https://example.com/doc' }, '2026-12-16', 'Оплачено'],
            [2, 'Тюмень', 500, 'КС2 №2', '2026-12-17', 'Ожидаем КС'],
          ],
        },
      ],
    });

    expect(workbook.title).toBe('Тестовый отчёт');
    expect(workbook.creator).toBe('QIURK');
    const worksheet = workbook.getWorksheet('Лист');
    expect(worksheet).toBeDefined();
    if (!worksheet) return;

    expect(worksheet.getCell('A1').value).toBe('ID');
    expect(worksheet.getCell('B1').value).toBe('Объект');
    expect(worksheet.getCell('F1').value).toBe('Статус');
    expect(worksheet.getCell('A1').alignment).toMatchObject({
      horizontal: 'center',
      vertical: 'middle',
    });
    expect(worksheet.getCell('B1').alignment?.horizontal).toBe('center');
    expect(worksheet.getCell('A1').font).toMatchObject({
      name: 'Arial Narrow',
      size: 11,
      bold: true,
      italic: true,
      color: { argb: 'FF000000' },
    });
    expect(worksheet.getCell('A1').fill?.pattern).toBe('none');
    expect(worksheet.getCell('A1').border?.bottom?.color?.argb).toBe('FF000000');
    expect(worksheet.getRow(1).height).toBe(25);

    expect(worksheet.getCell('A2').value).toBe(1);
    expect(worksheet.getCell('C2').value).toBe(1234.5);
    expect(worksheet.getCell('C2').numFmt).toContain('₽');
    expect(worksheet.getCell('C2').font).toMatchObject({ name: 'Arial Narrow', size: 11 });
    expect(worksheet.getCell('D2').value).toMatchObject({
      text: 'КС2 №1',
      hyperlink: 'https://example.com/doc',
    });
    expect(worksheet.getCell('D2').value).not.toHaveProperty('tooltip');
    expect(worksheet.getCell('E2').value).toBeInstanceOf(Date);
    expect(worksheet.getCell('E2').alignment?.horizontal).toBe('center');
    expect(worksheet.getCell('A2').alignment?.horizontal).toBe('right');
    expect(worksheet.getRow(2).height).toBe(25);

    const table = worksheet.getTable('QiurkTable1') as unknown as {
      ref?: string;
      totalsRow?: boolean;
      tableRef?: string;
      table?: { style?: { showRowStripes?: boolean } };
    };
    expect(table).toBeDefined();
    expect(table.ref).toBe('A1');
    expect(table.totalsRow).toBe(false);
    expect(table.table?.style?.showRowStripes).toBe(false);

    expect(worksheet.getCell('A4').value).toBeNull();
    expect(worksheet.getCell('B4').value).toBe('Итого:');
    expect(worksheet.getCell('B4').fill?.pattern).toBe('none');
    expect(worksheet.getCell('B4').border?.top?.color?.argb).toBe('FF000000');
    const totalCell = worksheet.getCell('C4').value as { formula?: string; result?: number };
    expect(totalCell.formula).toContain('SUBTOTAL(109');
    expect(totalCell.formula).toContain('QiurkTable1[Сумма]');
    expect(totalCell.result).toBe(1734.5);
    expect(worksheet.getCell('C4').font).toMatchObject({ name: 'Arial Narrow', size: 11, bold: true });
    expect(worksheet.getRow(4).height).toBe(25);

    expect(worksheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1, xSplit: 0 });
    expect(worksheet.properties.tabColor).toBeUndefined();
    expect(worksheet.pageSetup.printTitlesRow).toBe('1:1');
    expect(worksheet.pageSetup.fitToWidth).toBe(1);
    expect(worksheet.pageSetup.orientation).toBe('landscape');
    expect(worksheet.headerFooter.oddFooter).toContain('&P');
    expect(worksheet.headerFooter.oddFooter).toContain('&N');

    const statsCell = worksheet.getCell('A6').value as {
      richText?: Array<{ text: string; font?: { color?: { argb?: string } } }>;
    };
    const statsText = statsCell.richText?.map((run) => run.text).join('') ?? '';
    expect(statsText).not.toContain('Города: Омск');
    expect(statsText).not.toContain('Подрядчики: ООО Тест');
    expect(statsText).toContain('Договоров, шт.: 2');
    expect(statsText).toContain('Подрядчиков, шт.: 1');
    expect(statsText).toContain('Объектов, шт.: 1');
    expect(statsCell.richText?.every((run) => run.font?.color?.argb === 'FF000000')).toBe(true);

    const conditional = (
      worksheet as unknown as {
        conditionalFormattings?: Array<{ ref: string; rules: Array<{ text?: string }> }>;
      }
    ).conditionalFormattings;
    expect(conditional?.length).toBe(1);
    expect(conditional?.[0]?.ref).toBe('F2:F3');
    expect(conditional?.[0]?.rules.map((rule) => rule.text)).toEqual(['Оплачено', 'Ожидаем КС']);
  });

  it('сериализует книгу в валидный xlsx-файл', async () => {
    const buffer = await buildWorkbookBuffer({
      fileName: 'buffer.xlsx',
      meta: {
        title: 'Проверка буфера',
        filters: ['Статус: Активные'],
        stats: [{ label: 'Договоров, шт.', value: '2' }],
        context: ['Города: Омск'],
      },
      sheets: [
        {
          name: 'Лист',
          columns: [
            { header: 'Объект' },
            { header: 'Сумма', format: 'money' },
            { header: 'Статус', format: 'status' },
          ],
          rows: [
            ['Омск', 1000, 'Законтрактован'],
            ['Тюмень', 250, 'Расторгнут'],
          ],
        },
      ],
    });
    expect(buffer.byteLength).toBeGreaterThan(1000);
    const bytes = new Uint8Array(buffer.slice(0, 2));
    expect(String.fromCharCode(...bytes)).toBe('PK');

    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(buffer);
    const sheet = loaded.getWorksheet('Лист');
    expect(sheet?.getCell('A2').value).toBe('Омск');
    expect(sheet?.getCell('B4').value).toMatchObject({ result: 1250 });
    expect(JSON.stringify(sheet?.getCell('A6').value)).toContain('Договоров, шт.');
  });

  it('рисует лист-дашборд с плитками и группами', async () => {
    const workbook = await buildWorkbook({
      fileName: 'dash.xlsx',
      includeStats: false,
      sheets: [
        {
          name: 'Статистика',
          columns: [],
          rows: [],
          tiles: [
            {
              group: 'Основные показатели',
              label: 'Договоров, шт.',
              value: '5',
              hint: 'активные',
            },
            { group: 'Основные показатели', label: 'Сумма', value: '1 000,00 ₽' },
            { group: 'КС2 по статусам', label: 'Оплачено, шт.', value: '2', hint: '500,00 ₽' },
          ],
        },
      ],
    });
    const worksheet = workbook.getWorksheet('Статистика');
    expect(worksheet).toBeDefined();
    if (!worksheet) return;
    expect(worksheet.getCell('A1').value).toBe('ОСНОВНЫЕ ПОКАЗАТЕЛИ');
    expect(worksheet.getCell('A2').value).toBe('ДОГОВОРОВ, ШТ.');
    expect(worksheet.getCell('A3').value).toBe('5');
    expect(worksheet.getCell('A4').value).toBe('активные');
    expect(worksheet.getCell('C2').value).toBe('СУММА');
    expect(worksheet.getCell('C3').value).toBe('1 000,00 ₽');
    expect(worksheet.getCell('A6').value).toBe('КС2 ПО СТАТУСАМ');
    expect(worksheet.getCell('A7').value).toBe('ОПЛАЧЕНО, ШТ.');
    expect(worksheet.getCell('A8').value).toBe('2');
    expect(worksheet.getCell('A9').value).toBe('500,00 ₽');
    expect(worksheet.getCell('A2').font).toMatchObject({ name: 'Arial Narrow' });
    expect(worksheet.pageSetup.orientation).toBe('landscape');
  });

  it('не рисует таблицу для пустого листа и умеет отключать статистику', async () => {
    const workbook = await buildWorkbook({
      fileName: 'empty.xlsx',
      includeStats: false,
      meta: {
        stats: [{ label: 'Договоров, шт.', value: '0' }],
      },
      sheets: [
        {
          name: 'Пусто',
          columns: [{ header: 'Название' }],
          rows: [],
        },
      ],
    });
    const worksheet = workbook.getWorksheet('Пусто');
    expect(worksheet).toBeDefined();
    if (!worksheet) return;
    expect(worksheet.getCell('A1').value).toBe('Название');
    expect(worksheet.getCell('A2').value).toBe('Нет данных');
    expect(worksheet.getTables()).toHaveLength(0);
    expect(worksheet.getCell('A3').value).toBeNull();
  });
});
