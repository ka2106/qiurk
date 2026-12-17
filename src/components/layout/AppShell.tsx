import { Suspense } from 'react';
import {
  Banknote,
  Building2,
  ChartNoAxesCombined,
  ClipboardList,
  FileCheck2,
  FileText,
  Globe,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { cn } from '../../lib/cn';
import { CIS_OBJECTS_LABEL } from '../../lib/cis';
import { formatDate, formatNumber } from '../../lib/format';
import { useQiurkData } from '../../hooks/useQiurkData';
import { Skeleton } from '../ui/Feedback';
import { Tooltip } from '../ui/Tooltip';
import { LogoMark } from './LogoMark';
import { ThemeToggle } from './ThemeToggle';

const NAV_ITEMS = [
  { to: '/contracts', label: 'Договоры', icon: FileText },
  { to: '/closings', label: 'Закрытия', icon: FileCheck2 },
  { to: '/entities', label: 'Карточки', icon: Building2 },
  { to: '/unlinked-payments', label: 'Платежи вне реестра договоров', icon: Banknote },
  { to: '/ks2-statuses', label: 'Статусы КС2', icon: ClipboardList },
  { to: '/analytics', label: 'Аналитика', icon: ChartNoAxesCombined },
] as const;

function navLinkClass({ isActive }: { isActive: boolean }) {
  return cn(
    'inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors',
    isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink',
  );
}

function DataStamp() {
  const { meta, summaryState } = useQiurkData();

  if (!meta?.today) return null;

  const dotClass =
    summaryState === 'loading'
      ? 'bg-warning animate-pulse'
      : summaryState === 'error'
        ? 'bg-danger'
        : 'bg-success';

  return (
    <span className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted sm:inline-flex">
      <span aria-hidden className={cn('size-1.5 rounded-full', dotClass)} />
      {summaryState === 'loading' ? 'Загрузка агрегатов…' : `Данные на ${formatDate(meta.today)}`}
    </span>
  );
}

function FooterSummary() {
  const { summary, contractsState, summaryState } = useQiurkData();

  if (contractsState === 'error' || summaryState === 'error') {
    return <span>Данные недоступны</span>;
  }

  if (contractsState === 'loading' || !summary) {
    return <span>Загрузка данных реестра…</span>;
  }

  const counts = summary.counts;

  return (
    <span>
      Договоры: {formatNumber(counts['dogovory.json'])} · КС2:{' '}
      {formatNumber(counts['ks2.json'])} · УПД: {formatNumber(counts['upd.json'])} · Оплаты:{' '}
      {formatNumber(counts['oplaty.json'])}
    </span>
  );
}

export function AppShell() {
  const { meta, excludeCis, toggleExcludeCis } = useQiurkData();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:shadow-card"
      >
        Перейти к содержимому
      </a>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(70%_100%_at_50%_0%,var(--c-canvas-glow),transparent_70%)] opacity-60"
      />

      <header className="sticky top-0 z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1760px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <NavLink to="/contracts" className="flex min-w-0 items-center gap-3">
            <LogoMark />
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-tight tracking-tight text-ink">
                QIURK
              </span>
              <span className="block text-[10px] font-medium uppercase leading-tight tracking-[0.16em] text-muted">
                Реестр договоров
              </span>
            </span>
          </NavLink>

          <nav className="ml-4 hidden min-w-0 items-center gap-1 overflow-x-auto md:flex" aria-label="Основная навигация">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={navLinkClass}>
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Tooltip
              content={
                excludeCis
                  ? `СНГ скрыт: из выборок исключены ${CIS_OBJECTS_LABEL}`
                  : `Исключить из выборок ${CIS_OBJECTS_LABEL}`
              }
            >
              <button
                type="button"
                aria-pressed={excludeCis}
                onClick={toggleExcludeCis}
                aria-label={
                  excludeCis
                    ? `СНГ скрыт: из выборок исключены ${CIS_OBJECTS_LABEL}`
                    : `Исключить из выборок ${CIS_OBJECTS_LABEL}`
                }
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-medium transition-colors',
                  excludeCis
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                <Globe size={14} />
                СНГ
              </button>
            </Tooltip>
            <DataStamp />
            <ThemeToggle />
          </div>
        </div>

        <div className="border-t border-line/70 md:hidden">
          <nav
            className="flex gap-1 overflow-x-auto px-3 py-2"
            aria-label="Основная навигация (мобильная)"
          >
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={navLinkClass}>
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        <Suspense
          fallback={
            <div className="flex flex-col gap-4">
              <Skeleton className="h-8 w-56" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-line/80">
        <div className="mx-auto flex max-w-[1760px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-muted sm:px-6 lg:px-8">
          <FooterSummary />
          <span>
            {meta?.today ? `Выгрузка от ${formatDate(meta.today)}` : 'Источник: локальная выгрузка'}
          </span>
        </div>
      </footer>
    </div>
  );
}
