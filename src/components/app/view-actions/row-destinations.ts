import { rowDocumentIdFromRowId } from '@/application/row-document/lifecycle';
import { listWorkspaceDatabases } from '@/application/services/js-services/http/view-api';
import { APIResponse, executeAPIRequest, getAxios } from '@/application/services/js-services/http/core';
import { View, ViewLayout } from '@/application/types';

const ROW_BATCH = 50;

/** A database entry whose row page can take subpages. */
export interface RowDestination {
  rowId: string;
  documentId: string;
  title: string;
  databaseId: string;
  databaseViewId: string;
}

export function isDatabaseView(view: View) {
  return view.layout !== ViewLayout.Document && view.layout !== ViewLayout.AIChat && !view.extra?.is_database_container;
}

function get<T>(url: string) {
  return executeAPIRequest<T>(() => getAxios()?.get<APIResponse<T>>(url));
}

export async function loadRowDestinations(workspaceId: string, view: View): Promise<RowDestination[]> {
  const databaseId =
    view.extra?.database_id ||
    (await listWorkspaceDatabases(workspaceId)).find((database) =>
      database.views.some(({ view_id }) => view_id === view.view_id)
    )?.database_id;

  if (!databaseId) return [];

  const base = `/api/workspace/${workspaceId}/database/${databaseId}`;
  const [fields, rows] = await Promise.all([
    get<{ name: string; is_primary: boolean }[]>(`${base}/fields`),
    get<{ id: string }[]>(`${base}/row`),
  ]);
  const primary = fields.find((field) => field.is_primary)?.name ?? '';
  const result: RowDestination[] = [];

  for (let start = 0; start < rows.length; start += ROW_BATCH) {
    const ids = rows.slice(start, start + ROW_BATCH).map((row) => row.id);
    const details = await get<{ id: string; cells: Record<string, unknown> }[]>(
      `${base}/row/detail?ids=${ids.join(',')}`
    );

    details.forEach(({ id, cells }) => {
      const title = cells[primary];

      result.push({
        rowId: id,
        documentId: rowDocumentIdFromRowId(id),
        title: typeof title === 'string' ? title.trim() : '',
        databaseId,
        databaseViewId: view.view_id,
      });
    });
  }

  return result;
}
