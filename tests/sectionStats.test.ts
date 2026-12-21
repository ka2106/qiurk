import { describe, expect, it } from 'vitest';
import { buildClosingTiles } from '../src/lib/sectionStats';

describe('closing tiles', () => {
  it('ставит в первый ряд итог, сумму, оплачено шт. и оплачено сумму', () => {
    const tiles = buildClosingTiles(
      [
        { status: 'Оплачено', amount: 100 },
        { status: 'Оплачено', amount: 150 },
        { status: 'Ожидаем КС', amount: 0 },
        { status: 'Ожидаем КС', amount: 0 },
        { status: 'Ожидаем КС', amount: 0 },
        { status: 'В работе', amount: 50 },
      ],
      'КС2',
    );
    expect(tiles.slice(0, 4).map((tile) => tile.label)).toEqual([
      'КС2, шт.',
      'Сумма КС2',
      'Оплачено, шт.',
      'Оплачено, сумма',
    ]);
    expect(tiles[2].value).toBe('2');
    expect(tiles[3].value.replace(/\u00A0/g, ' ')).toBe('250 ₽');
    const waiting = tiles.find((tile) => tile.label === 'Ожидаем КС, шт.');
    expect(waiting?.value).toBe('3');
    expect(waiting?.hint).toBeUndefined();
    const work = tiles.find((tile) => tile.label === 'В работе, шт.');
    expect(work?.hint).toBeDefined();
  });
});
