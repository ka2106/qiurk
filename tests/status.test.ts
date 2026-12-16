import { describe, expect, it } from 'vitest';
import { parseStatusGroup, statusGroupOf, statusKey, statusTone } from '../src/lib/status';

describe('statusGroupOf', () => {
  it.each([
    ['законтрактован', 'active'],
    [' Переподписан ', 're-signed'],
    ['расторгнут по факту оплат', 'terminated'],
    ['расторгнут - возврат ДС', 'terminated'],
    ['отменен', 'terminated'],
    ['Подряд', 'other'],
    ['', 'other'],
  ] as const)('%s → %s', (input, expected) => {
    expect(statusGroupOf(input)).toBe(expected);
  });
});

describe('statusTone', () => {
  it.each([
    ['Оплачено', 'success'],
    ['Ожидаем КС', 'warning'],
    ['Расторжение', 'danger'],
    ['ФСК', 'accent'],
    ['-', 'neutral'],
    ['', 'neutral'],
  ] as const)('%s → %s', (input, expected) => {
    expect(statusTone(input)).toBe(expected);
  });
});

describe('statusKey', () => {
  it('нормализует регистр, пробелы и пустые значения', () => {
    expect(statusKey(' Оплачено ')).toBe('оплачено');
    expect(statusKey('ОЖИДАЕМ КС')).toBe('ожидаем кс');
    expect(statusKey('')).toBe('без статуса');
    expect(statusKey(null)).toBe('без статуса');
  });
});

describe('parseStatusGroup', () => {
  it('возвращает выбранную группу, по умолчанию — законтрактованные', () => {
    expect(parseStatusGroup('active')).toBe('active');
    expect(parseStatusGroup('all')).toBe('all');
    expect(parseStatusGroup('terminated')).toBe('terminated');
    expect(parseStatusGroup('other')).toBe('other');
    expect(parseStatusGroup('re-signed')).toBe('re-signed');
    expect(parseStatusGroup(null)).toBe('active');
    expect(parseStatusGroup('unknown')).toBe('active');
  });
});
