import { BlockType } from '@/application/types';
import { DEFAULT_CALLOUT_DATA } from '@/components/editor/components/blocks/callout/callout.utils';

export const TURN_INTO_CHOICES = [
  { key: 'text', type: BlockType.Paragraph, labelKey: 'editor.text', data: {} },
  { key: 'heading-1', type: BlockType.HeadingBlock, labelKey: 'document.slashMenu.name.heading1', data: { level: 1 } },
  { key: 'heading-2', type: BlockType.HeadingBlock, labelKey: 'document.slashMenu.name.heading2', data: { level: 2 } },
  { key: 'heading-3', type: BlockType.HeadingBlock, labelKey: 'document.slashMenu.name.heading3', data: { level: 3 } },
  { key: 'bulleted-list', type: BlockType.BulletedListBlock, labelKey: 'editor.bulletedListShortForm', data: {} },
  { key: 'numbered-list', type: BlockType.NumberedListBlock, labelKey: 'editor.numberedListShortForm', data: {} },
  { key: 'todo', type: BlockType.TodoListBlock, labelKey: 'editor.checkbox', data: { checked: false } },
  {
    key: 'toggle',
    type: BlockType.ToggleListBlock,
    labelKey: 'document.slashMenu.name.toggleList',
    data: { collapsed: false },
  },
  { key: 'quote', type: BlockType.QuoteBlock, labelKey: 'document.slashMenu.name.quote', data: {} },
  {
    key: 'callout',
    type: BlockType.CalloutBlock,
    labelKey: 'document.slashMenu.name.callout',
    data: DEFAULT_CALLOUT_DATA,
  },
  {
    key: 'code',
    type: BlockType.CodeBlock,
    labelKey: 'document.selectionMenu.codeBlock',
    data: { language: 'plaintext' },
  },
] as const;
