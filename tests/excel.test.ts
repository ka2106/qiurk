import { describe, expect, it } from 'vitest';
import {
  buildWorkbook,
  defaultExportName,
  sanitizeFileName,
} from '../src/lib/excel';

describe('excel export', () => {
  it('очищает имя файла и добавляет расширение', () => {
    expect(sanitizeFileName(' Отчёт: декабрь/2026 ')).toBe('Отчёт_ декабрь_2026.xlsx');
    expect(sanitizeFileName('report.xlsx')).toBe('report.xlsx');
    expect(sanitizeFileName('   ')).toBe('export.xlsx');
    expect(defaultExportName('Договоры', new Date(2026, 11, 17))).toBe('Договоры_2026-12-17');
  });

  it('создаёт книгу с форматами, гиперссылками и автофильтром', async () => {
    const workbook = await buildWorkbook({
      fileName: 'test.xlsx',
      includeLinks: true,
      sheets: [
        {
          name: 'Лист',
          columns: [
            { header: 'Сумма', format: 'money' },
            { header: 'Документ' },
            { header: 'Дата', format: 'date' },
          ],
          rows: [
            [1234.5, { text: 'КС2 №1', url: 'https://example.com/doc' }, '2026-12-16'],
          ],
        },
      ],
    });

    const worksheet = workbook.getWorksheet('Лист');
    expect(worksheet).toBeDefined();
    expect(worksheet?.getRow(1).getCell(1).value).toBe('Сумма');
    expect(worksheet?.getCell('A2').value).toBe(1234.5);
    expect(worksheet?.getCell('A2').numFmt).toContain('₽');
    expect(worksheet?.getCell('B2').value).toMatchObject({
      text: 'КС2 №1',
      hyperlink: 'https://example.com/doc',
    });
    expect(worksheet?.getCell('C2').value).toBeInstanceOf(Date);
    expect(worksheet?.autoFilter).toBeDefined();
  });
});
