import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useReadOnly, useSlateStatic } from 'slate-react';

import { YjsEditor } from '@/application/slate-yjs';
import { CustomEditor } from '@/application/slate-yjs/command';
import { findSlateEntryByBlockId } from '@/application/slate-yjs/utils/editor';
import { BlockData, BlockType } from '@/application/types';
import { ReactComponent as ChevronRightIcon } from '@/assets/icons/block-menu-chevron-right.svg';
import { ReactComponent as TurnIntoIcon } from '@/assets/icons/turn_into.svg';
import { notify } from '@/components/_shared/notify';
import { Popover } from '@/components/_shared/popover';
import { useIsTemplateDocument } from '@/components/database/components/template/TemplateParentContext';
import { turnCalloutIntoPage } from '@/components/editor/components/blocks/callout/turn-callout-into-page';
import { BlockNode, HeadingNode } from '@/components/editor/editor.type';
import { useEditorContext } from '@/components/editor/EditorContext';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/errors';

import { restoreBlockFocus } from './restoreBlockFocus';
import { TURN_INTO_CHOICES as choices } from './turn-into-choices';

const convertibleTypes = new Set<BlockType>(choices.map((choice) => choice.type));
const anchorOrigin = { vertical: 'top', horizontal: 'right' } as const;
const transformOrigin = { vertical: 'top', horizontal: 'left' } as const;

/** Shared text-block conversion menu; tables and media retain their specialized actions. */
export function BlockTurnInto({ node, onClose }: { node: BlockNode; onClose: () => void }) {
  const editor = useSlateStatic() as YjsEditor;
  const readOnly = useReadOnly();
  const { t } = useTranslation();
  const context = useEditorContext();
  const isTemplateDocument = useIsTemplateDocument(editor.sharedRoot?.doc);
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  if (readOnly || editor.isElementReadOnly(node) || !convertibleTypes.has(node.type)) return null;

  return (
    <>
      <Button ref={ref} variant='ghost' className='justify-start' onClick={() => setOpen(true)}>
        <TurnIntoIcon className='h-5 w-5' />
        {t('document.plugins.optionAction.turnInto')}
        <ChevronRightIcon className='ml-auto h-5 w-5 shrink-0 text-icon-tertiary [&_path]:stroke-current' />
      </Button>
      <Popover
        PaperProps={{ className: 'block-turn-into-paper' }}
        open={open}
        anchorEl={ref.current}
        disableRestoreFocus={false}
        onClose={() => setOpen(false)}
        anchorOrigin={anchorOrigin}
        transformOrigin={transformOrigin}
      >
        <div className='block-turn-into-menu flex w-[200px] flex-col p-2' data-testid='turn-into-menu'>
          {choices.map((choice) => {
            const current =
              choice.type === node.type &&
              (choice.type !== BlockType.HeadingBlock || (node as HeadingNode).data.level === choice.data.level);

            return (
              <Button
                key={choice.key}
                variant='ghost'
                className='justify-start'
                disabled={current}
                onClick={() => {
                  // Resolve by identity at click time: collaborators may move or remove the block.
                  const currentNode = findSlateEntryByBlockId(editor, node.blockId)?.[0];

                  if (
                    currentNode &&
                    convertibleTypes.has(currentNode.type as BlockType) &&
                    !editor.isElementReadOnly(currentNode)
                  ) {
                    const convertedId = CustomEditor.turnToBlock(editor, node.blockId, choice.type, choice.data as BlockData);

                    if (convertedId) restoreBlockFocus(editor, convertedId);
                  }

                  setOpen(false);
                  onClose();
                }}
              >
                {t(choice.labelKey)}
              </Button>
            );
          })}
          {node.type === BlockType.CalloutBlock && context.addPage && !isTemplateDocument && (
            <Button
              variant='ghost'
              className='justify-start'
              onClick={() => {
                setOpen(false);
                onClose();
                void turnCalloutIntoPage(editor, context, node.blockId).catch((error) => {
                  notify.error(getErrorMessage(error, t('document.plugins.subPage.errors.failedCreatePage')));
                });
              }}
            >
              {t('editor.page')}
            </Button>
          )}
        </div>
      </Popover>
    </>
  );
}
