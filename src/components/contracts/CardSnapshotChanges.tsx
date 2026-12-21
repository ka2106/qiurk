import { cn } from '../../lib/cn';
import { formatNumber } from '../../lib/format';
import type { DatasetDiff, DiffItem, SnapshotDiffs } from '../../lib/snapshotCompare';

const MAX_ITEMS = 100;

const GROUPS: Array<{ key: keyof SnapshotDiffs; title: string }> = [
  { key: 'contracts', title: 'Договоры' },
  { key: 'ks2', title: 'КС2' },
  { key: 'upd', title: 'УПД' },
  { key: 'oplaty', title: 'Оплаты' },
];

type ChangeKind = 'added' | 'removed' | 'changed';

interface ChangeEntry {
  key: string;
  kind: ChangeKind;
  item: DiffItem;
}

const KIND_LABEL: Record<ChangeKind, string> = {
  added: 'Добавлено',
  removed: 'Удалено',
  changed: 'Изменено',
};

const KIND_BADGE: Record<ChangeKind, string> = {
  added: 'bg-success-soft text-success',
  removed: 'bg-danger-soft text-danger',
  changed: 'bg-warning-soft text-warning',
};

function entriesOf(diff: DatasetDiff): ChangeEntry[] {
  return [
    ...diff.added.map((item) => ({ key: item.key, kind: 'added' as const, item })),
    ...diff.removed.map((item) => ({ key: item.key, kind: 'removed' as const, item })),
    ...diff.changed.map((item) => ({ key: item.key, kind: 'changed' as const, item })),
  ];
}

function DiffCount({ count, tone }: { count: number; tone: 'success' | 'danger' | 'warning' }) {
  if (count === 0) return null;
  const toneClass =
    tone === 'success'
      ? 'bg-success-soft text-success'
      : tone === 'danger'
        ? 'bg-danger-soft text-danger'
        : 'bg-warning-soft text-warning';
  const sign = tone === 'success' ? '+' : tone === 'danger' ? '−' : '~';
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', toneClass)}>
      {sign} {formatNumber(count)}
    </span>
  );
}

function ChangeGroup({
  title,
  diff,
  onOpenContract,
}: {
  title: string;
  diff: DatasetDiff;
  onOpenContract?: (idA: number, idH: number) => void;
}) {
  const entries = entriesOf(diff);
  if (entries.length === 0) return null;
  const visible = entries.slice(0, MAX_ITEMS);

  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-2/25">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <p className="text-[11.5px] font-semibold text-ink">{title}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <DiffCount count={diff.added.length} tone="success" />
          <DiffCount count={diff.removed.length} tone="danger" />
          <DiffCount count={diff.changed.length} tone="warning" />
        </div>
      </div>
      <ul className="max-h-[240px] divide-y divide-line/60 overflow-auto border-t border-line/60">
        {visible.map(({ key, kind, item }) => {
          const content = (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 break-words font-medium text-ink">{item.title}</p>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-medium',
                    KIND_BADGE[kind],
                  )}
                >
                  {KIND_LABEL[kind]}
                </span>
              </div>
              {item.detail ? (
                <p className="mt-0.5 break-words text-[11px] text-muted">{item.detail}</p>
              ) : null}
              {item.before ? (
                <p className="mt-1 break-words text-[11px] text-muted">Было: {item.before}</p>
              ) : null}
              {item.after ? (
                <p className="mt-0.5 break-words text-[11px] text-ink-soft">
                  Стало: {item.after}
                </p>
              ) : null}
            </>
          );
          const clickable = Boolean(
            onOpenContract && item.idA !== null && item.idA !== undefined,
          );
          return (
            <li key={key} className="text-[11.5px]">
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onOpenContract?.(item.idA as number, item.idH ?? 0)}
                  title="Открыть карточку договора"
                  className="block w-full px-3 py-2 text-left transition-colors hover:bg-surface-2/60"
                >
                  {content}
                </button>
              ) : (
                <div className="px-3 py-2">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
      {entries.length > MAX_ITEMS ? (
        <p className="border-t border-line/60 px-3 py-1.5 text-[10.5px] text-muted">
          Показаны первые {MAX_ITEMS} из {formatNumber(entries.length)}
        </p>
      ) : null}
    </div>
  );
}

export function CardSnapshotChanges({
  changes,
  onOpenContract,
}: {
  changes: SnapshotDiffs;
  onOpenContract?: (idA: number, idH: number) => void;
}) {
  const groups = GROUPS.map((group) => ({ ...group, diff: changes[group.key] })).filter(
    (group) =>
      group.diff.added.length + group.diff.removed.length + group.diff.changed.length > 0,
  );
  if (groups.length === 0) return null;

  return (
    <div className="mt-3 border-t border-line/70 pt-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
        Изменения по карточке
      </p>
      <div className="mt-2 space-y-2">
        {groups.map((group) => (
          <ChangeGroup
            key={group.key}
            title={group.title}
            diff={group.diff}
            onOpenContract={onOpenContract}
          />
        ))}
      </div>
    </div>
  );
}
