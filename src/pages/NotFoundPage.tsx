import { Link } from 'react-router';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Страница не найдена');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="404"
        title="Страница не найдена"
        description="Такого раздела нет. Вернитесь к реестру договоров или откройте аналитику."
      />
      <Card className="flex flex-wrap items-center gap-3 p-5">
        <Link
          to="/contracts"
          className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover"
        >
          К реестру договоров
        </Link>
        <Link
          to="/analytics"
          className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
        >
          Аналитика
        </Link>
      </Card>
    </div>
  );
}
