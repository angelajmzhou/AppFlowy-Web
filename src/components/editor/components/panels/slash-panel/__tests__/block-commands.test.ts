import { createEditor, Editor, Transforms } from 'slate';
import * as Y from 'yjs';

import { withYHistory } from '@/application/slate-yjs/plugins/withHistory';
import { withYjs } from '@/application/slate-yjs/plugins/withYjs';
import { getBlock, getChildrenArray, getPageId, getTextMap, initializeDocumentStructure } from '@/application/slate-yjs/utils/yjs';
import { BlockType, CollabOrigin, YDoc, YjsEditorKey, YSharedRoot } from '@/application/types';

import { insertColumns, isInsideColumns } from '../block-commands';
import { filterSlashMenuOptions, SlashMenuGroupKey, SlashMenuOptionBase } from '../slash-menu-options';

jest.mock('nanoid');
jest.mock('lodash-es', () => jest.requireActual('lodash'));
jest.mock('lodash-es/isEqual', () => jest.requireActual('lodash/isEqual'));
jest.mock('@/components/editor/components/toolbar/block-controls/duplicateBlockSelection', () => ({}));
jest.mock('@/components/editor/components/toolbar/block-controls/restoreBlockFocus', () => ({}));
jest.mock('@/components/editor/components/toolbar/selection-toolbar/utils', () => ({}));
jest.mock('@/components/_shared/notify', () => ({}));

function setup(body: string) {
  const doc = new Y.Doc({ guid: '11111111-1111-4111-8111-111111111111' }) as YDoc;

  initializeDocumentStructure(doc, true, doc.guid);
  const root = doc.getMap(YjsEditorKey.data_section) as YSharedRoot;

  Array.from(getTextMap(root).values())[0].insert(0, body);
  const editor = withYHistory(withYjs(createEditor(), doc, { readOnly: false, localOrigin: CollabOrigin.Local }));

  editor.connect();
  Transforms.select(editor, Editor.end(editor, []));

  const children = (id: string) =>
    getChildrenArray(getBlock(id, root).get(YjsEditorKey.block_children), root).toArray();
  const types = (ids: string[]) => ids.map((id) => getBlock(id, root).get(YjsEditorKey.block_type));

  return { editor, children, types, pageChildren: () => children(getPageId(root)) };
}

describe('insertColumns', () => {
  it('replaces an empty block with the requested columns and puts the caret in the first', () => {
    const { editor, children, types, pageChildren } = setup('');

    insertColumns(editor, 3);

    expect(types(pageChildren())).toEqual([BlockType.ColumnsBlock]);
    const columns = children(pageChildren()[0]);

    expect(types(columns)).toEqual([BlockType.ColumnBlock, BlockType.ColumnBlock, BlockType.ColumnBlock]);
    columns.forEach((column) => expect(types(children(column))).toEqual([BlockType.Paragraph]));
    expect(isInsideColumns(editor)).toBe(true);
    editor.disconnect();
  });

  it('keeps a block that has text and adds the columns below it', () => {
    const { editor, types, pageChildren } = setup('keep me');

    insertColumns(editor, 2);

    expect(types(pageChildren())).toEqual([BlockType.Paragraph, BlockType.ColumnsBlock]);
    editor.disconnect();
  });
});

describe('search-only commands', () => {
  const red: SlashMenuOptionBase = {
    key: 'color-red',
    label: 'Red',
    keywords: [],
    aliases: ['red', 'color red'],
    searchOnly: true,
    group: SlashMenuGroupKey.Color,
  };
  const matches = (searchText?: string) => filterSlashMenuOptions([red], { searchText }).length === 1;

  it('are listed only for the start of an alias', () => {
    expect([undefined, '', 'r', 'ed', 'numbered'].map(matches)).toEqual([false, false, false, false, false]);
    expect(['re', 'red', 'color', 'Color R'].map(matches)).toEqual([true, true, true, true]);
  });
});
