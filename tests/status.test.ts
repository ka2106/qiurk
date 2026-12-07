import { describe, expect, it } from 'vitest';
import { parseStatusGroup, statusGroupOf, statusTone } from '../src/lib/status';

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

describe('parseStatusGroup', () => {
  it('принимает известные группы и отбрасывает мусор', () => {
    expect(parseStatusGroup('active')).toBe('active');
    expect(parseStatusGroup('terminated')).toBe('terminated');
    expect(parseStatusGroup(null)).toBe('all');
    expect(parseStatusGroup('unknown')).toBe('all');
  });
});
