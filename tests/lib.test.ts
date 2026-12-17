import { describe, expect, it } from 'vitest';
import { excludeCisObjects, isCisObject } from '../src/lib/cis';
import { extractLinks, splitLinks, stripLinks } from '../src/lib/links';
import { sortByState } from '../src/lib/sort';

describe('links', () => {
  it('разделяет текст и ссылки, отделяя хвостовую пунктуацию', () => {
    const segments = splitLinks('Ссылка: https://example.com/a, и ещё https://example.com/b.');
    expect(segments.filter((segment) => segment.type === 'link').map((segment) => segment.value)).toEqual([
      'https://example.com/a',
      'https://example.com/b',
    ]);
    expect(extractLinks('см. https://example.com/doc')).toEqual(['https://example.com/doc']);
    expect(stripLinks('Договор https://example.com/a')).toBe('Договор');
  });
});

describe('cis', () => {
  it('распознаёт города СНГ без учёта регистра и пробелов', () => {
    expect(isCisObject(' Минск ')).toBe(true);
    expect(isCisObject('Алматы')).toBe(true);
    expect(isCisObject('Москва')).toBe(false);
    expect(excludeCisObjects([{ object: 'Минск' }, { object: 'Омск' }])).toEqual([{ object: 'Омск' }]);
  });
});

describe('sortByState', () => {
  const rows = [
    { name: 'Б', value: 2 },
    { name: 'А', value: 10 },
    { name: 'В', value: null },
  ];

  it('сортирует числа и строки в обе стороны', () => {
    expect(
      sortByState(rows, { key: 'value', desc: true }, (row) => row.value).map((row) => row.name),
    ).toEqual(['А', 'Б', 'В']);
    expect(
      sortByState(rows, { key: 'name', desc: false }, (row) => row.name).map((row) => row.name),
    ).toEqual(['А', 'Б', 'В']);
  });
});
