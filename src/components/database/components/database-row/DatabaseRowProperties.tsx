import { useCallback, useMemo, useState } from 'react';

import { isAIFieldType, usePrimaryFieldId, usePropertiesSelector, useReadOnly } from '@/application/database-yjs';
import { useReorderColumnDispatch } from '@/application/database-yjs/dispatch';
import { useAIEnabled } from '@/components/app/app.hooks';
import RowNewProperty from '@/components/database/components/database-row/RowNewProperty';
import RowProperty from '@/components/database/components/database-row/RowProperty';
import { DragContext, useDragContextValue } from '@/components/database/components/drag-and-drop/useDragContext';
import { getScrollParent } from '@/components/global-comment/utils';
import { cn } from '@/lib/utils';

export function DatabaseRowProperties({ rowId, templateStyle = false }: { rowId: string; templateStyle?: boolean }) {
  const primaryFieldId = usePrimaryFieldId();
  const [activePropertyId, setActivePropertyId] = useState<string | null>(null);
  const aiEnabled = useAIEnabled();

  // Grove: as in Notion, a page lists every property. A view's hidden columns
  // apply to the view's table or cards, not to the page.
  const { properties } = usePropertiesSelector(false);
  const fields = useMemo(() => {
    return properties.filter((column) => column.id !== primaryFieldId && (aiEnabled || !isAIFieldType(column.type)));
  }, [aiEnabled, properties, primaryFieldId]);
  const readOnly = useReadOnly();

  const dragData = useMemo(() => {
    return fields.map((field) => ({ id: field.id }));
  }, [fields]);

  const [dom, setDom] = useState<HTMLElement | null>(null);
  const recorderColumn = useReorderColumnDispatch();
  const onReorder = useCallback(
    ({
      oldData,
      newData,
      startIndex,
      finishIndex,
    }: {
      oldData: {
        id: string;
      }[];
      newData: {
        id: string;
      }[];
      startIndex: number;
      finishIndex: number;
    }) => {
      const optionId = oldData[startIndex].id;

      if (!optionId) {
        throw new Error('No optionId provided');
      }

      const beforeId = newData[finishIndex - 1]?.id;

      recorderColumn(optionId, beforeId);
    },
    [recorderColumn]
  );

  const container = useMemo(() => {
    return (dom?.closest('.appflowy-scroll-container') as HTMLDivElement) || (getScrollParent(dom) as HTMLDivElement);
  }, [dom]);

  const dragContentValue = useDragContextValue({
    enabled: !readOnly,
    data: dragData,
    reorderAction: onReorder,
    container,
  });

  return (
    <DragContext.Provider value={dragContentValue}>
      <div
        ref={setDom}
        data-read-only={readOnly}
        className={cn(
          'row-properties flex w-full flex-col py-2',
          readOnly
            ? 'px-[var(--row-page-inset,96px)] max-sm:px-6'
            : 'px-[max(8px,calc(var(--row-page-inset,96px)-26px))] max-sm:px-2',
          templateStyle && 'px-0 py-0'
        )}
      >
        {fields.map((field) => {
          return (
            <RowProperty
              key={field.id}
              rowId={rowId}
              fieldId={field.id}
              isActive={activePropertyId === field.id}
              setActivePropertyId={setActivePropertyId}
              templateStyle={templateStyle}
            />
          );
        })}
        {!readOnly && (
          <>
            <RowNewProperty setActivePropertyId={setActivePropertyId} templateStyle={templateStyle} />
          </>
        )}
      </div>
    </DragContext.Provider>
  );
}

export default DatabaseRowProperties;
