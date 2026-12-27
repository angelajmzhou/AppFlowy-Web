import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ensureRowDocumentView, syncRowDocumentViewName } from '@/application/row-document/lifecycle';
import { View } from '@/application/types';
import { isSpaceView } from '@/application/view-utils';
import { ReactComponent as PrivateIcon } from '@/assets/icons/lock.svg';
import { ReactComponent as SelectedIcon } from '@/assets/icons/tick.svg';
import OutlineIcon from '@/components/_shared/outline/OutlineIcon';
import PageIcon from '@/components/_shared/view-icon/PageIcon';
import SpaceIcon from '@/components/_shared/view-icon/SpaceIcon';
import {
  useAppOperations,
  useAppOutline,
  useCurrentWorkspaceIdOptional,
  useLoadViewChildren,
} from '@/components/app/app.hooks';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SearchInput } from '@/components/ui/search-input';
import { Separator } from '@/components/ui/separator';
import { getErrorMessage } from '@/utils/errors';

import { getMoveDestinations, getMoveSourceIds } from './move-page-destinations';
import { isDatabaseView, loadRowDestinations, RowDestination } from './row-destinations';

interface MovePageProps {
  viewId: string;
  onMoved?: () => void;
}

function MovePagePicker({ viewId, onMoved }: MovePageProps) {
  const outline = useAppOutline();
  const { movePage } = useAppOperations();
  const loadViewChildren = useLoadViewChildren();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const query = search.trim().toLowerCase();
  const untitled = t('menuAppHeader.defaultNewPageName');
  const excluded = useMemo(() => getMoveSourceIds(outline ?? [], viewId), [outline, viewId]);
  const rows = useMemo(
    () => getMoveDestinations(outline ?? [], excluded, expanded, query, untitled),
    [outline, excluded, expanded, query, untitled]
  );
  const workspaceId = useCurrentWorkspaceIdOptional();
  const [entries, setEntries] = useState<Record<string, RowDestination[]>>({});
  const requested = useRef(new Set<string>());

  const loadEntries = useCallback(
    (view: View) => {
      if (!workspaceId || requested.current.has(view.view_id)) return;
      requested.current.add(view.view_id);
      void loadRowDestinations(workspaceId, view)
        .then((loaded) => setEntries((previous) => ({ ...previous, [view.view_id]: loaded })))
        .catch((error) => {
          requested.current.delete(view.view_id);
          toast.error(getErrorMessage(error));
        });
    },
    [workspaceId]
  );

  // A search has to see the entries of databases that were never expanded.
  useEffect(() => {
    if (!query) return;
    const visit = (views: View[]) => {
      for (const view of views) {
        if (excluded.has(view.view_id)) continue;
        if (isDatabaseView(view)) loadEntries(view);
        if (view.children?.length) visit(view.children);
      }
    };

    visit(outline ?? []);
  }, [query, outline, excluded, loadEntries]);

  // Linked views of one database share entries, so a search lists each once.
  const foundEntries = useMemo(() => {
    if (!query) return [];
    const byId = new Map<string, RowDestination>();

    Object.values(entries)
      .flat()
      .filter((entry) => entry.title.toLowerCase().includes(query))
      .forEach((entry) => byId.set(entry.rowId, entry));
    return [...byId.values()];
  }, [entries, query]);

  const pageDestination = rows.find(
    ({ key, view }) => key === selectedKey && !view.extra?.is_hidden_space && !isDatabaseView(view)
  );
  const entryDestination = Object.values(entries)
    .flat()
    .find((entry) => `entry:${entry.rowId}` === selectedKey);
  const destination = pageDestination?.view.view_id ?? entryDestination?.documentId;

  const renderEntry = (entry: RowDestination, depth: number) => {
    const key = `entry:${entry.rowId}`;

    return (
      <button
        key={key}
        type='button'
        data-testid={`entry-${entry.rowId}`}
        aria-pressed={selectedKey === key}
        onClick={() => setSelectedKey(key)}
        style={{ marginLeft: depth * 16 + 24 }}
        className='flex min-h-[30px] min-w-0 items-center gap-1.5 rounded-[8px] px-1 py-0.5 text-left text-sm hover:bg-fill-content-hover focus-visible:bg-fill-content-hover'
      >
        <span className='min-w-0 flex-1 truncate'>{entry.title || untitled}</span>
        {selectedKey === key && <SelectedIcon className='mx-2 shrink-0 text-text-action' />}
      </button>
    );
  };

  async function handleMove() {
    if (!destination || !movePage || moving) return;
    setMoving(true);
    try {
      if (entryDestination && workspaceId) {
        const { documentId, databaseId, databaseViewId, rowId, title } = entryDestination;
        const ready = await ensureRowDocumentView(workspaceId, documentId, {
          database_id: databaseId,
          database_view_id: databaseViewId,
          row_id: rowId,
        });

        if (!ready) throw new Error('Could not open that entry for subpages');
        if (title) await syncRowDocumentViewName(workspaceId, documentId, title);
      }

      await movePage(viewId, destination);
      setSelectedKey(null);
      onMoved?.();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setMoving(false);
    }
  }

  return (
    <fieldset disabled={moving} className='folder-views flex w-full min-w-0 flex-1 flex-col gap-2 p-2'>
      <SearchInput
        value={search}
        onChange={(event) => {
          setSelectedKey(null);
          setSearch(event.target.value);
        }}
        autoFocus
        placeholder={t('disclosureAction.movePageTo')}
      />
      <div className='appflowy-custom-scroller max-h-[400px] flex-1 overflow-y-auto overflow-x-hidden'>
        {rows.map(({ key, view, name, depth, parentPath, canExpand }) => {
          const id = view.view_id;
          const space = isSpaceView(view);
          const isExpanded = expanded.has(key);
          const database = isDatabaseView(view);
          const toggle = (open: boolean) => {
            if (open && database) loadEntries(view);
            if (!open && (selectedKey?.startsWith(`${key}/`) || (database && selectedKey?.startsWith('entry:')))) {
              setSelectedKey(null);
            }

            setExpanded((previous) => {
              const next = new Set(previous);

              if (open) next.add(key);
              else next.delete(key);
              return next;
            });
            if (open && !view.children?.length && view.has_children) {
              void loadViewChildren?.(id).catch((error) => toast.error(getErrorMessage(error)));
            }
          };

          return (
            <Fragment key={key}>
              <div className='flex items-center gap-1' style={{ paddingLeft: query ? 0 : depth * 16 }}>
                {!query && (
                  <div className='flex w-5 shrink-0 justify-center'>
                    {canExpand && <OutlineIcon level={0} label={name} isExpanded={isExpanded} setIsExpanded={toggle} />}
                  </div>
                )}
                <button
                  type='button'
                  data-testid={`${space ? 'space' : 'page'}-${id}`}
                  aria-pressed={selectedKey === key}
                  onClick={() => {
                    if (!query && canExpand) toggle(!isExpanded);
                    if (!database) setSelectedKey(view.extra?.is_hidden_space ? null : key);
                  }}
                  className='flex min-h-[30px] min-w-0 flex-1 items-center gap-1.5 rounded-[8px] px-1 py-0.5 text-left text-sm hover:bg-fill-content-hover focus-visible:bg-fill-content-hover'
                >
                  {space ? (
                    <SpaceIcon
                      value={view.extra?.space_icon || ''}
                      bgColor={view.extra?.space_icon_color}
                      char={name.slice(0, 1)}
                    />
                  ) : (
                    <PageIcon view={view} className='h-5 w-5 shrink-0 text-text-secondary' />
                  )}
                  <span className='flex min-w-0 flex-1 flex-col'>
                    <span data-testid={space ? 'space-name' : 'page-name'} className='truncate'>
                      {name}
                    </span>
                    {query && parentPath && <span className='truncate text-xs text-text-secondary'>{parentPath}</span>}
                  </span>
                  {space && view.is_private && <PrivateIcon className='h-5 w-5 text-text-secondary' />}
                  {selectedKey === key && <SelectedIcon className='mx-2 shrink-0 text-text-action' />}
                </button>
              </div>
              {!query && database && isExpanded && (
                <div className='flex flex-col'>{entries[id]?.map((entry) => renderEntry(entry, depth + 1))}</div>
              )}
            </Fragment>
          );
        })}
        {foundEntries.length > 0 && <div className='flex flex-col'>{foundEntries.map((e) => renderEntry(e, 0))}</div>}
        {query && rows.length === 0 && foundEntries.length === 0 && (
          <div className='px-2 py-1 text-sm text-text-secondary'>{t('noSearchResults')}</div>
        )}
      </div>
      <Separator className='mb-1' />
      <div className='flex items-center justify-end'>
        <Button disabled={!movePage || !destination} loading={moving} onClick={handleMove}>
          {t('disclosureAction.move')}
        </Button>
      </div>
    </fieldset>
  );
}

function MovePagePopover({
  viewId,
  onMoved,
  children,
  popoverContentProps,
  ...props
}: React.ComponentProps<typeof Popover> &
  MovePageProps & {
    children: React.ReactNode;
    popoverContentProps?: React.ComponentProps<typeof PopoverContent>;
  }) {
  return (
    <Popover modal {...props}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent onCloseAutoFocus={(e) => e.preventDefault()} {...popoverContentProps}>
        <MovePagePicker key={viewId} viewId={viewId} onMoved={onMoved} />
      </PopoverContent>
    </Popover>
  );
}

export default MovePagePopover;
