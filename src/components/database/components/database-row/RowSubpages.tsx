import { useContext, useEffect, useState } from 'react';

import { rowDocumentIdFromRowId } from '@/application/row-document/lifecycle';
import { ViewService } from '@/application/services/domains';
import { View } from '@/application/types';
import PageIcon from '@/components/_shared/view-icon/PageIcon';
import { useCurrentWorkspaceIdOptional } from '@/components/app/app.hooks';
import { AppOperationsContext } from '@/components/app/contexts/AppOperationsContext';
import type { EditorContentPadding } from '@/components/editor/EditorContext';

/** Pages moved into a database entry. The sidebar does not list them, so the entry's page does. */
export function RowSubpages({ rowId, contentPadding }: { rowId: string; contentPadding?: EditorContentPadding }) {
  const workspaceId = useCurrentWorkspaceIdOptional();
  const toView = useContext(AppOperationsContext)?.toView;
  const [pages, setPages] = useState<View[]>([]);

  useEffect(() => {
    let current = true;

    setPages([]);
    if (!workspaceId || !toView) return;
    void ViewService.get(workspaceId, rowDocumentIdFromRowId(rowId))
      .then((view) => current && setPages(view?.children ?? []))
      // Most entries were never registered as pages, so there is nothing to list.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [rowId, workspaceId, toView]);

  if (!pages.length) return null;

  return (
    <div
      className={`flex w-full flex-col ${
        contentPadding === 'template' ? 'px-[60px] max-sm:px-6' : 'px-[var(--row-page-inset,96px)] max-sm:px-6'
      }`}
    >
      {pages.map((page) => (
        <button
          key={page.view_id}
          type='button'
          onClick={() => void toView?.(page.view_id)}
          className='flex min-h-[30px] items-center gap-1.5 rounded-[8px] px-1 text-left text-sm hover:bg-fill-content-hover'
        >
          <PageIcon view={page} className='h-5 w-5 shrink-0 text-text-secondary' />
          <span className='truncate'>{page.name}</span>
        </button>
      ))}
    </div>
  );
}
