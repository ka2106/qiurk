import { describe, expect, it } from 'vitest';
import { buildPdfDefinition } from '../src/lib/pdf';
import { formatExportContext } from '../src/lib/exportShared';

describe('pdf export', () => {
  it('формирует документ с шапкой, KPI-плитками, таблицей, итогами, ссылками и водяным знаком', () => {
    const doc = buildPdfDefinition({
      fileName: 'Договоры_2026-12-17.pdf',
      includeLinks: true,
      orientation: 'auto',
      includeSummary: true,
      includeTotals: true,
      watermark: true,
      meta: {
        title: 'Реестр договоров',
        subtitle: 'Текущая выборка',
        sourceDate: '2026-12-16',
        filters: ['Объект: Омск', 'Период: 01.01.2026 — 31.12.2026'],
        note: 'Города CIS исключены из выгрузки',
        stats: [
          { label: 'Договоров, шт.', value: '2' },
          { label: 'Подрядчиков, шт.', value: '1' },
          { label: 'Объектов, шт.', value: '2' },
        ],
        context: ['Объекты: Омск, Тюмень', 'Подрядчики: ООО Тест'],
      },
      sheets: [
        {
          name: 'Договоры',
          columns: [
            { header: 'Объект' },
            { header: 'Договор' },
            { header: 'Дата', format: 'date' },
            { header: 'Сумма', format: 'money' },
            { header: 'Статус', format: 'status' },
          ],
          rows: [
            [
              'Омск',
              { text: 'КС2 №1', url: 'https://example.com/doc' },
              '2026-12-16',
              1234.5,
              'Оплачено',
            ],
            ['Тюмень', 'КС2 №2', '2026-12-17', 500, 'Ожидаем КС'],
          ],
        },
      ],
    });

    expect(doc.pageOrientation).toBe('landscape');
    expect(doc.info?.title).toBe('Реестр договоров');
    expect(doc.watermark?.text).toBe('КОНФИДЕНЦИАЛЬНО');
    expect(typeof doc.header).toBe('function');
    expect(typeof doc.footer).toBe('function');

    const firstHeader = (doc.header as (page: number, count: number) => unknown)(1, 3);
    expect(firstHeader).toBeNull();
    const header = (doc.header as (page: number, count: number) => unknown)(2, 3);
    const serializedHeader = JSON.stringify(header);
    expect(serializedHeader).toContain('Реестр договоров');
    expect(serializedHeader).not.toContain('QIURK');
    expect(serializedHeader).not.toContain('КС2, УПД и оплат');

    const footer = (doc.footer as (page: number, count: number) => unknown)(2, 3);
    const serializedFooter = JSON.stringify(footer);
    expect(serializedFooter).toContain('Стр. 2 из 3');
    expect(serializedFooter).toContain('Сформировано: ');
    expect(serializedFooter).toMatch(/Сформировано: \d{2}\.\d{2}\.\d{4}/);
    expect(serializedFooter).not.toMatch(/\d{2}:\d{2}/);

    const serialized = JSON.stringify(doc.content);
    expect(serialized).toContain('Реестр договоров');
    expect(serialized).toContain('Объекты: Омск, Тюмень');
    expect(serialized).toContain('Подрядчики: ООО Тест');
    expect(serialized).not.toContain('Фильтры:');
    expect(serialized).not.toContain('Примечание');
    expect(serialized).toContain('Итого:');
    expect(serialized).toContain('1\u00A0234,50\u00A0₽');
    expect(serialized).toContain('https://example.com/doc');
    expect(serialized).toContain('Оплачено');
    expect(serialized).toContain('ДОГОВОРОВ, ШТ.');
    expect(serialized).not.toContain('СТРОК В ВЫБОРКЕ');
    expect(serialized).toContain('"bold":true,"italics":true,"color":"#000000"');
    expect(serialized).toContain('"alignment":"center"');
  });

  it('выбирает книжную ориентацию для узкой таблицы и умеет отключать опции', () => {
    const doc = buildPdfDefinition({
      fileName: 'summary.pdf',
      orientation: 'auto',
      includeSummary: false,
      includeTotals: false,
      includeLinks: false,
      sheets: [
        {
          name: 'Сводка',
          columns: [{ header: 'Показатель' }, { header: 'Значение' }],
          rows: [['Сумма', 100]],
        },
      ],
    });
    expect(doc.pageOrientation).toBe('portrait');
    expect(doc.watermark).toBeUndefined();
    const serialized = JSON.stringify(doc.content);
    expect(serialized).not.toContain('Итого');
    expect(serialized).not.toContain('СТРОК В ВЫБОРКЕ');
  });

  it('рисует лист-дашборд с группами плиток и подсказками', () => {
    const doc = buildPdfDefinition({
      fileName: 'dash.pdf',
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
            { group: 'КС2 по статусам', label: 'Оплачено, шт.', value: '2' },
          ],
        },
      ],
    });
    const serialized = JSON.stringify(doc.content);
    expect(serialized).toContain('ОСНОВНЫЕ ПОКАЗАТЕЛИ');
    expect(serialized).toContain('ДОГОВОРОВ, ШТ.');
    expect(serialized).toContain('активные');
    expect(serialized).toContain('КС2 ПО СТАТУСАМ');
    expect(serialized).toContain('ОПЛАЧЕНО, ШТ.');
    expect(serialized).not.toContain('Нет данных');
    expect(doc.pageOrientation).toBe('landscape');
  });

  it('для листов без готовых показателей показывает количество с подписью', () => {
    const doc = buildPdfDefinition({
      fileName: 'sections.pdf',
      sheets: [
        {
          name: 'Оплаты',
          countLabel: 'Оплат',
          columns: [{ header: 'Сумма', format: 'money' }],
          rows: [[100], [250]],
        },
        {
          name: 'УПД',
          countLabel: 'УПД',
          columns: [{ header: 'Сумма', format: 'money' }],
          rows: [[50]],
        },
      ],
    });
    const serialized = JSON.stringify(doc.content);
    expect(serialized).toContain('ОПЛАТ, ШТ.');
    expect(serialized).toContain('УПД, ШТ.');
    expect(serialized).not.toContain('СТРОК В ВЫБОРКЕ');
  });

  it('показывает заглушку для пустого листа', () => {
    const doc = buildPdfDefinition({
      fileName: 'empty.pdf',
      includeSummary: false,
      sheets: [
        {
          name: 'Пусто',
          columns: [{ header: 'Название' }, { header: 'Сумма', format: 'money' }],
          rows: [],
        },
      ],
    });
    expect(JSON.stringify(doc.content)).toContain('Нет данных');
  });

  it('форматирует контекст объектов/подрядчиков: список до 5, иначе число', () => {
    expect(formatExportContext('Объекты', ['Рязань', 'Пенза', 'Рязань'])).toBe(
      'Объекты: Пенза, Рязань',
    );
    expect(
      formatExportContext('Подрядчики', ['А', 'Б', 'В', 'Г', 'Д']),
    ).toBe('Подрядчики: А, Б, В, Г, Д');
    expect(formatExportContext('Подрядчики', ['А', 'Б', 'В', 'Г', 'Д', 'Е'])).toBe(
      'Подрядчики: 6',
    );
    expect(formatExportContext('Объекты', [])).toBeNull();
  });
});
