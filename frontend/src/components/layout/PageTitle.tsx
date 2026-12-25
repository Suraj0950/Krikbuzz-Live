import { useEffect, type ReactNode } from 'react';

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title === 'Krikbuzz Live' ? title : `${title} · Krikbuzz Live`;
  }, [title]);
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      {children && <p className="mt-2 max-w-prose text-muted">{children}</p>}
    </div>
  );
}
