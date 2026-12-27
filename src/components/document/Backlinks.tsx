import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

type Backlink = { view: string; title: string };

/** Pages that link here. Grove's server answers this; elsewhere nothing is shown. */
export default function Backlinks({ viewId, onOpen }: { viewId: string; onOpen: (viewId: string) => void }) {
  const { t } = useTranslation();
  const [links, setLinks] = useState<Backlink[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    setLinks([]);
    void (async () => {
      const response = await fetch(`/api/backlinks?view=${encodeURIComponent(viewId)}`, { signal: controller.signal });

      if (!response.ok || !response.headers.get('content-type')?.includes('json')) return;
      const found: unknown = await response.json();

      if (Array.isArray(found) && !controller.signal.aborted) setLinks(found as Backlink[]);
    })().catch(() => undefined);
    return () => controller.abort();
  }, [viewId]);

  if (!links.length) return null;
  return (
    <nav aria-label={t('web.backlinks')} className='w-full border-t border-border-primary py-4 text-sm'>
      <div className='mb-1 text-text-tertiary'>{t('web.backlinks')}</div>
      {links.map((link) => (
        <button
          key={link.view}
          type='button'
          className='block w-full truncate rounded px-1 py-1 text-left text-text-secondary hover:bg-fill-content-hover'
          onClick={() => onOpen(link.view)}
        >
          {link.title}
        </button>
      ))}
    </nav>
  );
}
