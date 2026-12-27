import { forwardRef, lazy, memo, Suspense, useMemo } from 'react';
import { useReadOnly } from 'slate-react';

import MentionPage from '@/components/editor/components/leaf/mention/MentionPage';
import { EditorElementProps, SubpageNode } from '@/components/editor/editor.type';
import { useEditorPreviewId } from '@/components/editor/EditorPreviewContext';

// Lazy: it renders a whole editor, which in turn renders this block.
const SyncedPage = lazy(() => import('./SyncedPage'));

export const SubPage = memo(
  forwardRef<HTMLDivElement, EditorElementProps<SubpageNode>>(({ node, children, ...attributes }, ref) => {
    const className = useMemo(() => {
      const classList = [
        'subpage',
        attributes.className ?? '',
        'relative',
        'w-full',
        'h-[32px]',
        'overflow-hidden',
        'hover:bg-fill-content-hover',
        'rounded-[4px] px-[10px] cursor-pointer justify-center',
      ];

      return classList.join(' ');
    }, [attributes.className]);

    const pageId = node.data?.view_id;
    const readOnly = useReadOnly();
    // A synced block inside a synced block stays a link, so pages cannot embed each other forever.
    const nested = !!useEditorPreviewId();

    if (typeof pageId !== 'string' || !pageId) {
      // Keep Slate's children mounted even when an incomplete reference has
      // no page to display.
      return (
        <div {...attributes} ref={ref} className='hidden' contentEditable={false}>
          {children}
        </div>
      );
    }

    if (node.data.synced && !nested) {
      return (
        <div {...attributes} contentEditable={readOnly ? false : undefined} className='subpage relative w-full'>
          <div ref={ref} className='absolute left-0 top-0 h-full w-full select-none caret-transparent'>
            {children}
          </div>
          <Suspense fallback={null}>
            <SyncedPage pageId={pageId} />
          </Suspense>
        </div>
      );
    }

    return (
      <div {...attributes} contentEditable={readOnly ? false : undefined} className={className}>
        <div ref={ref} className={'absolute left-0 top-0 h-full w-full select-none caret-transparent'}>
          {children}
        </div>
        <MentionPage text={node} pageId={pageId} />
      </div>
    );
  })
);

export default SubPage;
