import { TFunction } from 'i18next';
import { Editor, Element, Transforms } from 'slate';
import { ReactEditor } from 'slate-react';

import { YjsEditor } from '@/application/slate-yjs';
import { CustomEditor } from '@/application/slate-yjs/command';
import { EditorMarkFormat } from '@/application/slate-yjs/types';
import { findSlateEntryByBlockId, getBlockEntry } from '@/application/slate-yjs/utils/editor';
import {
  createBlock,
  deleteBlock,
  executeOperations,
  getBlock,
  getBlockIndex,
  getParent,
  updateBlockParent,
} from '@/application/slate-yjs/utils/yjs';
import { BlockData, BlockType, YjsEditorKey } from '@/application/types';
import { ReactComponent as TwoColumnsIcon } from '@/assets/icons/2_columns.svg';
import { ReactComponent as ThreeColumnsIcon } from '@/assets/icons/3_columns.svg';
import { ReactComponent as FourColumnsIcon } from '@/assets/icons/4_columns.svg';
import { ReactComponent as MentionIcon } from '@/assets/icons/at.svg';
import { ReactComponent as DeleteIcon } from '@/assets/icons/delete.svg';
import { ReactComponent as DuplicateIcon } from '@/assets/icons/duplicate.svg';
import { ReactComponent as TextColorIcon } from '@/assets/icons/text_color.svg';
import { ReactComponent as CommentIcon } from '@/assets/icons/toolbar_add_comment.svg';
import { ReactComponent as TurnIntoIcon } from '@/assets/icons/turn_into.svg';
import { notify } from '@/components/_shared/notify';
import { PanelType } from '@/components/editor/components/panels/PanelsContext';
import { duplicateBlockSelection } from '@/components/editor/components/toolbar/block-controls/duplicateBlockSelection';
import { restoreBlockFocus } from '@/components/editor/components/toolbar/block-controls/restoreBlockFocus';
import { TURN_INTO_CHOICES } from '@/components/editor/components/toolbar/block-controls/turn-into-choices';
import { getRangeRect } from '@/components/editor/components/toolbar/selection-toolbar/utils';
import { EditorContextState } from '@/components/editor/EditorContext';
import { ColorEnum } from '@/utils/color';
import { getErrorMessage } from '@/utils/errors';

import type { SlashMenuOption } from './SlashPanel';
import { SlashMenuGroupKey } from './slash-menu-options';

interface BlockCommandContext {
  t: TFunction;
  editor: YjsEditor;
  editorContext: EditorContextState;
  openPanel: (panel: PanelType, position: { top: number; left: number }) => void;
  /** Absent where the page takes no comments. */
  startComment?: (editor: YjsEditor, at?: ReturnType<typeof Editor.range>) => boolean;
}

/** Notion's color names, as the closest entries of the text and block background palettes. */
const COLORS = [
  { name: 'gray', label: 'Gray', text: 'text-color-20', background: ColorEnum.Tint10 },
  { name: 'brown', label: 'Brown', text: 'text-color-3', background: ColorEnum.Tint5 },
  { name: 'orange', label: 'Orange', text: 'text-color-2', background: ColorEnum.Tint4 },
  { name: 'yellow', label: 'Yellow', text: 'text-color-5', background: ColorEnum.Tint14 },
  { name: 'green', label: 'Green', text: 'text-color-9', background: ColorEnum.Tint7 },
  { name: 'blue', label: 'Blue', text: 'text-color-12', background: ColorEnum.Tint9 },
  { name: 'purple', label: 'Purple', text: 'text-color-15', background: ColorEnum.Tint11 },
  { name: 'pink', label: 'Pink', text: 'text-color-18', background: ColorEnum.Tint3 },
  { name: 'red', label: 'Red', text: 'text-color-1', background: ColorEnum.Tint13 },
];

const COLUMN_COUNTS = [
  { count: 2, Icon: TwoColumnsIcon },
  { count: 3, Icon: ThreeColumnsIcon },
  { count: 4, Icon: FourColumnsIcon },
  { count: 5, Icon: FourColumnsIcon },
];

export function isInsideColumns(editor: Editor) {
  if (!editor.selection) return false;

  return Boolean(
    Editor.above(editor, { match: (n) => Element.isElement(n) && n.type === BlockType.ColumnsBlock })
  );
}

function currentBlockId(editor: YjsEditor) {
  return getBlockEntry(editor)?.[0].blockId;
}

/** The range of the block's own text row, leaving out nested blocks. */
function blockTextRange(editor: YjsEditor, blockId: string) {
  const entry = findSlateEntryByBlockId(editor, blockId);

  return entry ? Editor.range(editor, entry[1].concat(0)) : undefined;
}

/** Colors the whole block's text, or clears it when no color is given. */
function setTextColor(editor: YjsEditor, blockId: string, token?: string) {
  const range = blockTextRange(editor, blockId);

  if (!range) return;
  const caret = editor.selection;

  Transforms.select(editor, range);
  if (token) {
    CustomEditor.addMark(editor, {
      key: EditorMarkFormat.FontColor,
      value: window.getComputedStyle(document.documentElement).getPropertyValue(`--palette-${token}`),
    });
    CustomEditor.addMark(editor, { key: EditorMarkFormat.FontToken, value: token });
  } else {
    CustomEditor.removeMark(editor, EditorMarkFormat.FontColor);
    CustomEditor.removeMark(editor, EditorMarkFormat.FontToken);
  }

  if (caret) Transforms.select(editor, caret);
}

function setBackground(editor: YjsEditor, blockId: string, color: string | null) {
  CustomEditor.setBlockData(editor, blockId, { bgColor: color } as BlockData);
}

/** Replaces an empty block with columns, or adds them below a block that has content. */
export function insertColumns(editor: YjsEditor, count: number) {
  const entry = getBlockEntry(editor);

  if (!entry) return;
  const blockId = entry[0].blockId as string;
  const sharedRoot = editor.sharedRoot;
  const parent = getParent(blockId, sharedRoot);

  if (!parent) return;
  // A block's first child is its text row; any others are nested blocks.
  const isEmpty = !CustomEditor.getBlockTextContent(entry[0], 2) && entry[0].children.length <= 1;
  let firstParagraphId = '';

  executeOperations(
    sharedRoot,
    [
      () => {
        const columns = createBlock(sharedRoot, { ty: BlockType.ColumnsBlock, data: {} });

        updateBlockParent(sharedRoot, columns, parent, getBlockIndex(blockId, sharedRoot) + 1);
        for (let i = 0; i < count; i++) {
          const column = createBlock(sharedRoot, { ty: BlockType.ColumnBlock, data: {} });

          updateBlockParent(sharedRoot, column, columns, i);
          const paragraph = createBlock(sharedRoot, { ty: BlockType.Paragraph, data: {} });

          updateBlockParent(sharedRoot, paragraph, column, 0);
          if (i === 0) firstParagraphId = paragraph.get(YjsEditorKey.block_id);
        }

        if (isEmpty && getBlock(blockId, sharedRoot)) deleteBlock(sharedRoot, blockId);
      },
    ],
    'insertColumns'
  );

  const created = findSlateEntryByBlockId(editor, firstParagraphId);

  if (!created) return;
  ReactEditor.focus(editor);
  Transforms.select(editor, Editor.start(editor, created[1]));
}

export function getBlockCommandOptions({
  t,
  editor,
  editorContext,
  openPanel,
  startComment,
}: BlockCommandContext): SlashMenuOption[] {
  const withBlock = (run: (blockId: string) => void) => () => {
    const blockId = currentBlockId(editor);

    if (blockId) run(blockId);
  };

  const columns: SlashMenuOption[] = COLUMN_COUNTS.map(({ count, Icon }) => ({
    label: t('document.slashMenu.name.columns', { count, defaultValue: `${count} columns` }),
    key: `columns${count}`,
    icon: <Icon />,
    group: SlashMenuGroupKey.AdvancedBlocks,
    keywords: ['column', 'columns', `${count} columns`, `${count}columns`, `col${count}`],
    exactQuery: `${count} columns`,
    onClick: () => insertColumns(editor, count),
  }));

  const mention: SlashMenuOption = {
    label: t('document.slashMenu.name.mention', { defaultValue: 'Mention a person or page' }),
    key: 'mention',
    icon: <MentionIcon />,
    group: SlashMenuGroupKey.Inline,
    keywords: ['mention', 'person', '@'],
    exactQuery: 'mention',
    onClick: () => {
      const rect = getRangeRect();

      if (rect) openPanel(PanelType.Mention, { top: rect.top, left: rect.left });
    },
  };

  const actions: SlashMenuOption[] = [
    ...(startComment
      ? [
          {
            label: t('inlineComment.addComment'),
            key: 'comment',
            icon: <CommentIcon />,
            group: SlashMenuGroupKey.Actions,
            keywords: ['comment'],
            exactQuery: 'comment',
            onClick: withBlock((blockId) => {
              const range = blockTextRange(editor, blockId);

              if (range) Transforms.select(editor, range);
              if (!range || !startComment(editor, range)) {
                notify.error(
                  t('document.slashMenu.commentNeedsText', { defaultValue: 'Write some text to comment on first' })
                );
              }
            }),
          },
        ]
      : []),
    {
      label: t('button.duplicate'),
      key: 'duplicateBlock',
      icon: <DuplicateIcon />,
      group: SlashMenuGroupKey.Actions,
      keywords: [],
      aliases: ['duplicate'],
      searchOnly: true,
      onClick: withBlock((blockId) => {
        void duplicateBlockSelection(editor, [blockId], editorContext)
          .then(([copy]) => {
            if (copy) restoreBlockFocus(editor, copy.blockId);
          })
          .catch((error) => notify.error(getErrorMessage(error, t('document.plugins.subPage.errors.failedDuplicatePage'))));
      }),
    },
    {
      label: t('button.delete'),
      key: 'deleteBlock',
      icon: <DeleteIcon />,
      group: SlashMenuGroupKey.Actions,
      keywords: [],
      aliases: ['delete'],
      searchOnly: true,
      onClick: withBlock((blockId) => CustomEditor.deleteBlock(editor, blockId)),
    },
  ];

  const turnInto: SlashMenuOption[] = TURN_INTO_CHOICES.map((choice) => {
    const name = choice.key.replace('-', ' ');
    const short: Record<string, string[]> = {
      'heading-1': ['h1'],
      'heading-2': ['h2'],
      'heading-3': ['h3'],
      'bulleted-list': ['bullet'],
      'numbered-list': ['num'],
    };
    const names = [name, ...(short[choice.key] ?? [])];

    return {
      label: `${t('document.plugins.optionAction.turnInto')}: ${t(choice.labelKey)}`,
      key: `turn-${choice.key}`,
      icon: <TurnIntoIcon />,
      group: SlashMenuGroupKey.TurnInto,
      keywords: [],
      aliases: names.flatMap((n) => [`turn${n.replace(' ', '')}`, `turn ${n}`, `turn into ${n}`]),
      searchOnly: true,
      onClick: withBlock((blockId) => {
        const converted = CustomEditor.turnToBlock(editor, blockId, choice.type, choice.data as BlockData);

        if (converted) restoreBlockFocus(editor, converted);
      }),
    };
  });

  const colorOption = (key: string, label: string, aliases: string[], run: (blockId: string) => void) => ({
    label,
    key,
    icon: <TextColorIcon />,
    group: SlashMenuGroupKey.Color,
    keywords: [],
    aliases,
    searchOnly: true,
    onClick: withBlock(run),
  });

  const colors: SlashMenuOption[] = [
    colorOption('color-default', t('colors.default'), ['default', 'color default'], (blockId) => {
      setTextColor(editor, blockId);
      setBackground(editor, blockId, null);
    }),
    ...COLORS.map((color) =>
      colorOption(`color-${color.name}`, color.label, [color.name, `color ${color.name}`, 'color'], (blockId) =>
        setTextColor(editor, blockId, color.text)
      )
    ),
    ...COLORS.map((color) =>
      colorOption(
        `background-${color.name}`,
        `${color.label} background`,
        [`${color.name} background`, `color ${color.name} background`, 'color'],
        (blockId) => setBackground(editor, blockId, color.background)
      )
    ),
  ];

  return [...columns, mention, ...actions, ...turnInto, ...colors];
}
