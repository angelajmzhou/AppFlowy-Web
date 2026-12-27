import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Types, YDoc, YjsEditorKey } from '@/application/types';
import { useSyncInternalOptional } from '@/components/app/contexts/SyncInternalContext';
import { createMirroredPreviewDoc } from '@/components/database/feed/FeedDocumentPreview';
import { Editor } from '@/components/editor';
import { useEditorContext } from '@/components/editor/EditorContext';

/**
 * Another page's content shown in place. The page is the single source: every block pointing at it
 * follows its edits, which are made on the page itself.
 */
export default function SyncedPage({ pageId }: { pageId: string }) {
  const { t } = useTranslation();
  const context = useEditorContext();
  const { loadView, workspaceId, openPageModal, navigateToView } = context;
  const sync = useSyncInternalOptional();
  const register = sync?.registerSyncContext;
  const release = sync?.scheduleDeferredCleanup;
  const [doc, setDoc] = useState<YDoc | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    let owned: string | undefined;

    setDoc(null);
    setFailed(false);
    if (!loadView) return setFailed(true);
    loadView(pageId)
      .then((source) => {
        if (cancelled || !source) return;
        // This block keeps its own claim on live updates, next to any open editor of the page.
        if (register && release) {
          register({ doc: source, collabType: Types.Document });
          owned = source.guid;
        }

        const mirror = createMirroredPreviewDoc(source);
        const root = mirror.doc.getMap(YjsEditorKey.data_section);
        const update = () => setDoc(root.get(YjsEditorKey.document) ? mirror.doc : null);

        root.observe(update);
        update();
        dispose = () => {
          root.unobserve(update);
          mirror.dispose();
        };
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      dispose?.();
      if (owned) release?.(owned);
    };
  }, [loadView, pageId, register, release]);

  const open = openPageModal ?? navigateToView;

  return (
    <div
      contentEditable={false}
      className='synced-page w-full rounded-lg border border-dashed border-border-primary px-3 py-2'
    >
      <div className='flex items-center justify-between text-xs text-text-tertiary'>
        <span>{t('web.syncedBlock.label')}</span>
        {open && (
          <button
            type='button'
            className='rounded px-2 py-0.5 hover:bg-fill-content-hover'
            onClick={(event) => {
              event.stopPropagation();
              void open(pageId);
            }}
          >
            {t(context.readOnly ? 'web.syncedBlock.open' : 'web.syncedBlock.edit')}
          </button>
        )}
      </div>
      {failed && <div role='alert'>{t('web.syncedBlock.unavailable')}</div>}
      {doc && workspaceId && (
        <div className='pointer-events-none select-none [&_[role=textbox]]:!px-0 [&_[role=textbox]]:!pb-0'>
          <Editor
            key={doc.clientID}
            {...context}
            canComment={false}
            canWrite={false}
            doc={doc}
            fullWidth
            preview
            readOnly
            viewId={pageId}
            workspaceId={workspaceId}
          />
        </div>
      )}
    </div>
  );
}
