import { Link } from 'react-router';
import { ChartNoAxesCombined, FileText } from 'lucide-react';
import { LogoMark } from '../components/layout/LogoMark';
import { buttonClass } from '../components/ui/buttonStyles';
import { usePageTitle } from '../hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Страница не найдена');

  return (
    <div className="grid min-h-[60vh] place-items-center py-8">
      <div className="w-full max-w-lg rounded-card border border-line bg-surface p-6 text-center shadow-card sm:p-8">
        <div className="mx-auto w-fit">
          <LogoMark />
        </div>
        <p className="mt-4 text-meta font-semibold uppercase tracking-brand text-accent">
          Ошибка 404
        </p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight text-ink">
          Страница не найдена
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
          Такого раздела нет. Вернитесь к реестру договоров или откройте аналитику.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link to="/contracts" className={buttonClass({ variant: 'primary' })}>
            <FileText size={16} />
            К реестру договоров
          </Link>
          <Link to="/analytics" className={buttonClass({ variant: 'secondary' })}>
            <ChartNoAxesCombined size={16} />
            Аналитика
          </Link>
        </div>
      </div>
    </div>
  );
}
