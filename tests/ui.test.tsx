// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FilterChip } from '../src/components/ui/FilterChip';
import { StatCard } from '../src/components/ui/StatCard';
import { ExportActions } from '../src/components/ui/ExportActions';
import { TooltipProvider } from '../src/components/ui/Tooltip';

function renderWithProviders(node: ReactNode) {
  return render(<TooltipProvider>{node}</TooltipProvider>);
}

describe('ui components', () => {
  it('StatCard показывает подпись, значение и подсказку', () => {
    renderWithProviders(
      <StatCard label="Сумма" value="1,2 млн ₽" hint="12 договоров" />,
    );
    expect(screen.getByText('Сумма')).toBeInTheDocument();
    expect(screen.getByText('1,2 млн ₽')).toBeInTheDocument();
    expect(screen.getByText('12 договоров')).toBeInTheDocument();
  });

  it('FilterChip вызывает удаление фильтра', () => {
    const onRemove = vi.fn();
    renderWithProviders(<FilterChip label="Объект: Омск" onRemove={onRemove} />);
    fireEvent.click(screen.getByRole('button', { name: /Убрать фильтр: Объект: Омск/ }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('ExportActions показывает отдельные кнопки Excel и PDF со своими диалогами', async () => {
    renderWithProviders(
      <ExportActions
        defaultFileName="Договоры_2026-12-17"
        getSheets={() => []}
      />,
    );
    expect(screen.getByRole('button', { name: 'Экспорт в Excel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Экспорт в PDF' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в Excel' }));
    expect(await screen.findByText('Экспорт в Excel')).toBeInTheDocument();
    expect(screen.getByLabelText('Имя файла')).toHaveValue('Договоры_2026-12-17');
    expect(screen.getByLabelText(/Кликабельные ссылки/)).toBeChecked();
    expect(screen.getByRole('button', { name: /Скачать Excel/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть окно экспорта' }));

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в PDF' }));
    expect(await screen.findByText(/Горизонтальная A4-печать/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Открыть PDF/ })).toBeInTheDocument();
  });
});
