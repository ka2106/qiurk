import { isRouteErrorResponse, useRouteError } from 'react-router';
import { LogoMark } from '../components/layout/LogoMark';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import { buttonClass } from '../components/ui/buttonStyles';

export function RouteErrorPage() {
  const error = useRouteError();

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Неизвестная ошибка';

  return (
    <div className="grid min-h-screen place-items-center bg-canvas p-6">
      <div className="w-full max-w-lg rounded-card border border-line bg-surface p-6 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoMark />
            <div>
              <p className="text-sm font-semibold text-ink">QIURK · Реестр договоров</p>
              <p className="text-meta uppercase tracking-brand text-muted">Сбой приложения</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
        <h1 className="mt-5 text-lg font-semibold text-ink">Что-то пошло не так</h1>
        <p className="mt-3 break-words rounded-xl border border-danger/25 bg-danger-soft px-3 py-2 text-xs leading-5 text-danger">
          {message}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={buttonClass({ variant: 'primary' })}
          >
            Перезагрузить
          </button>
          <a href={import.meta.env.BASE_URL} className={buttonClass({ variant: 'secondary' })}>
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}
