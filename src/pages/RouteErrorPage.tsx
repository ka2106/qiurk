import { isRouteErrorResponse, useRouteError } from 'react-router';
import { LogoMark } from '../components/layout/LogoMark';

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
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <p className="text-sm font-semibold text-ink">QIURK · Реестр договоров</p>
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Сбой приложения</p>
          </div>
        </div>
        <h1 className="mt-5 text-lg font-semibold text-ink">Что-то пошло не так</h1>
        <p className="mt-1 break-words text-sm text-muted">{message}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover"
          >
            Перезагрузить
          </button>
          <a
            href={import.meta.env.BASE_URL}
            className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
          >
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}
