import { useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useTranslation } from 'react-i18next';

import { notify } from '@/components/_shared/notify';
import { ThemeModeContext } from '@/components/main/useAppThemeMode';

import DrawingEditor, { DrawingEditorProps } from './DrawingEditor';

type Props = Omit<DrawingEditorProps, 'labels' | 'theme' | 'onError'>;

/**
 * The editor gets a React root of its own: from a portal, its key and pointer events would bubble into
 * the document editor, and stopping them there would also starve Excalidraw's document listeners.
 */
export default function ImageDrawDialog(props: Props) {
  const { t } = useTranslation();
  const isDark = useContext(ThemeModeContext)?.isDark;
  const [root, setRoot] = useState<ReturnType<typeof createRoot>>();
  const latest = useRef(props);

  latest.current = props;

  useEffect(() => {
    const host = document.createElement('div');

    // Above MUI and Radix modals, which also make the body ignore the pointer and reclaim focus.
    host.style.cssText = 'position:fixed;inset:0;z-index:2000;pointer-events:auto';
    host.addEventListener('focusin', (event) => event.stopPropagation());
    document.body.appendChild(host);
    const created = createRoot(host);

    setRoot(created);
    return () => {
      // React forbids unmounting a root while another is rendering.
      queueMicrotask(() => {
        created.unmount();
        host.remove();
      });
    };
  }, []);

  useEffect(() => {
    root?.render(
      <DrawingEditor
        source={latest.current.source}
        elements={latest.current.elements}
        onClose={() => latest.current.onClose()}
        onSave={(elements, file) => latest.current.onSave(elements, file)}
        theme={isDark ? 'dark' : 'light'}
        onError={(message) => notify.error(message)}
        labels={{
          title: t('web.imageBlock.drawing.title'),
          save: t('button.save'),
          cancel: t('button.cancel'),
          discard: t('web.imageBlock.drawing.discard'),
          loadFailed: t('web.imageBlock.drawing.loadFailed'),
          noPictures: t('web.imageBlock.drawing.noPictures'),
          saveFailed: t('web.imageBlock.actionFailed'),
        }}
      />
    );
  }, [root, isDark, t]);

  return null;
}
