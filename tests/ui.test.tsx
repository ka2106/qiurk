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
    expect(screen.getByLabelText(/Статистика \(количество\)/)).toBeChecked();
    expect(screen.getByLabelText(/Строка итогов/)).toBeChecked();
    expect(screen.getByRole('button', { name: /Скачать Excel/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть окно экспорта' }));

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в PDF' }));
    expect(await screen.findByText(/Печатный PDF на pdfmake/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Титульный блок и сводка/)).toBeChecked();
    expect(screen.queryByLabelText(/Водяной знак/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Сформировать PDF/ })).toBeInTheDocument();
  });

  it('ExportActions по умолчанию отмечает колонки, видимые в таблице', async () => {
    renderWithProviders(
      <ExportActions
        defaultFileName="Тест"
        getSheets={() => [
          {
            name: 'Лист',
            columns: [
              { header: 'Видимая' },
              { header: 'Скрытая', defaultSelected: false },
            ],
            rows: [['А', 'Б']],
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в Excel' }));
    fireEvent.click(await screen.findByRole('button', { name: /Колонки/ }));
    const visibleCheckbox = screen.getByRole('checkbox', { name: 'Видимая' });
    const hiddenCheckbox = screen.getByRole('checkbox', { name: 'Скрытая' });
    expect(visibleCheckbox).toBeChecked();
    expect(hiddenCheckbox).not.toBeChecked();

    fireEvent.click(hiddenCheckbox);
    expect(hiddenCheckbox).toBeChecked();
  });

  it('ExportActions позволяет выбирать разделы и скрывает колонки выключенных разделов', async () => {
    const getSheets = vi.fn(() => [
      {
        name: 'Статистика',
        columns: [],
        rows: [],
        tiles: [{ label: 'Договоров, шт.', value: '2' }],
      },
      {
        name: 'Договоры',
        columns: [{ header: 'Объект' }, { header: 'Сумма', format: 'money' as const }],
        rows: [['Омск', 100]],
      },
      {
        name: 'УПД',
        columns: [{ header: 'Номер' }],
        rows: [['1']],
        defaultSelected: false,
      },
    ]);
    renderWithProviders(
      <ExportActions defaultFileName="Карточка" getSheets={getSheets} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в Excel' }));
    expect(await screen.findByText('Разделы')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Статистика' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Договоры' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'УПД' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /Колонки/ }));
    expect(screen.getByRole('checkbox', { name: 'Объект' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Номер' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'УПД' }));
    expect(screen.getByRole('checkbox', { name: 'Номер' })).toBeInTheDocument();
  });

  it('ExportActions передаёт объём выгрузки и позволяет выбирать колонки', async () => {
    const getSheets = vi.fn(() => [
      {
        name: 'Лист',
        columns: [{ header: 'Объект' }, { header: 'Сумма', format: 'money' as const }],
        rows: [['Омск', 100]],
      },
    ]);
    renderWithProviders(
      <ExportActions
        defaultFileName="Тест"
        getSheets={getSheets}
        availableScopes={['filtered', 'all']}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Экспорт в Excel' }));
    expect(await screen.findByText('Объём данных')).toBeInTheDocument();
    expect(getSheets).toHaveBeenCalledWith({
      includeLinks: true,
      scope: 'filtered',
      format: 'xlsx',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Все данные' }));
    expect(getSheets).toHaveBeenCalledWith({
      includeLinks: true,
      scope: 'all',
      format: 'xlsx',
    });

    fireEvent.click(screen.getByRole('button', { name: /Колонки/ }));
    expect(screen.getByRole('checkbox', { name: 'Объект' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Объект' }));
    expect(screen.getByRole('checkbox', { name: 'Объект' })).not.toBeChecked();
  });
});
