import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  action,
  before,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  before?: ReactNode;
}) {
  return (
    <header className="mb-6 border-b border-line pb-4">
      {before && <div className="mb-1">{before}</div>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 break-words text-subtle">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}
