import { expect } from '@jest/globals';
import { createEditor, Editor, Element, Transforms } from 'slate';
import { ReactEditor, withReact } from 'slate-react';

import { withYjs } from '@/application/slate-yjs/plugins/withYjs';
import { CollabOrigin } from '@/application/types';
import { withMarkdown } from '@/components/editor/plugins/withMarkdown';

import { insertBlock, withTestingYDoc } from '../../../../application/slate-yjs/__tests__/withTestingYjsEditor';

jest.mock('nanoid');
jest.mock('lodash-es', () => jest.requireActual('lodash'));
jest.mock('lodash-es/isEqual', () => jest.requireActual('lodash/isEqual'));

function type(keys: string) {
  const doc = withTestingYDoc('page-id');
  const block = insertBlock({
    doc,
    blockObject: { id: 'block', ty: 'paragraph', relation_id: 'block', text_id: 'text', data: '{}' },
  });

  block.applyDelta([{ insert: 'Title' }]);
  const editor = withMarkdown(
    withReact(withYjs(createEditor(), doc, { localOrigin: CollabOrigin.Local, readOnly: false })) as ReactEditor
  );

  editor.connect();
  Transforms.select(editor, Editor.start(editor, [0]));
  Array.from(keys).forEach((key) => editor.insertText(key));
  const [node] = Editor.nodes(editor, { at: [0], match: (n) => Element.isElement(n) && !!n.blockId });

  return { node: node[0] as Element, text: Editor.string(editor, [0]) };
}

describe('toggle heading shortcuts', () => {
  it.each([
    ['### > ', 3],
    ['> ### ', 3],
    ['# > ', 1],
  ])('turns "%s" into a toggle heading', (keys, level) => {
    const { node, text } = type(keys);

    expect(node.type).toBe('toggle_list');
    expect(node.data).toMatchObject({ level });
    expect(text).toBe('Title');
  });
});
