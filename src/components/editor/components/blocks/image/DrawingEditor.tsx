import { convertToExcalidrawElements, Excalidraw, exportToBlob, getSceneVersion } from '@excalidraw/excalidraw';
import { ComponentProps, useEffect, useRef, useState } from 'react';

import { fetchImageBlob } from '@/utils/image';

import { BACKGROUND_ID, canvasSize, MAX_DRAWING_SIDE } from './image-drawing';

// eslint-disable-next-line import/no-unresolved -- a package export the lint resolver cannot follow
import '@excalidraw/excalidraw/index.css';

// Serve fonts from this app instead of Excalidraw's public CDN; vite.config.ts copies them.
(window as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = '/excalidraw/';

type ExcalidrawProps = ComponentProps<typeof Excalidraw>;
type Api = Parameters<NonNullable<ExcalidrawProps['excalidrawAPI']>>[0];
type Scene = Extract<ExcalidrawProps['initialData'], { elements?: unknown }>;
type Elements = ReturnType<Api['getSceneElements']>;

export interface DrawingEditorProps {
  /** The picture to draw over; absent for a blank drawing. */
  source?: string;
  elements: unknown[];
  theme: 'light' | 'dark';
  labels: Record<'title' | 'save' | 'cancel' | 'discard' | 'loadFailed' | 'noPictures' | 'saveFailed', string>;
  onClose: () => void;
  onError: (message: string) => void;
  /** `file` is absent when nothing is drawn. */
  onSave: (elements: unknown[], file?: File) => Promise<void>;
}

const readDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function loadScene(source: string | undefined, saved: Elements): Promise<{ scene: Scene; type?: string }> {
  const appState = { viewBackgroundColor: '#ffffff', currentItemRoughness: 0 };

  if (!source) return { scene: { elements: saved, appState, scrollToContent: true } };
  const blob = await fetchImageBlob(source);

  if (!blob) throw new Error('Image unavailable');
  const dataURL = await readDataUrl(blob);
  const image = new Image();

  image.src = dataURL;
  await image.decode();
  const elements = saved.length
    ? saved
    : convertToExcalidrawElements(
        [
          {
            type: 'image',
            id: BACKGROUND_ID,
            fileId: BACKGROUND_ID as never,
            x: 0,
            y: 0,
            locked: true,
            status: 'saved',
            ...canvasSize(image.naturalWidth || 1024, image.naturalHeight || 768),
          },
        ],
        { regenerateIds: false }
      );

  return {
    type: blob.type,
    scene: {
      elements,
      files: { [BACKGROUND_ID]: { id: BACKGROUND_ID, dataURL, mimeType: blob.type, created: Date.now() } } as never,
      appState: { ...appState, activeTool: { type: 'freedraw' } } as never,
      scrollToContent: true,
    },
  };
}

export default function DrawingEditor({
  source,
  elements: saved,
  theme,
  labels,
  onClose,
  onError,
  onSave,
}: DrawingEditorProps) {
  const [loaded, setLoaded] = useState<Awaited<ReturnType<typeof loadScene>>>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const api = useRef<Api>();
  const initialVersion = useRef<number>();

  useEffect(() => {
    let cancelled = false;

    loadScene(source, saved as Elements)
      .then((value) => !cancelled && setLoaded(value))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [source, saved]);

  const changed = () =>
    initialVersion.current !== undefined &&
    !!api.current &&
    getSceneVersion(api.current.getSceneElements()) !== initialVersion.current;

  const cancel = () => {
    if (!saving && (!changed() || window.confirm(labels.discard))) onClose();
  };

  const save = async () => {
    const current = api.current;

    if (!current || saving) return;
    if (!changed()) return onClose();
    const elements = current.getSceneElements();

    // Only the elements are stored in the document, so pasted pictures would be lost on reopening.
    if (elements.some((element) => element.type === 'image' && element.fileId !== BACKGROUND_ID))
      return onError(labels.noPictures);
    setSaving(true);
    try {
      let file: File | undefined;

      if (elements.some((element) => element.id !== BACKGROUND_ID)) {
        const type = loaded?.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        const blob = await exportToBlob({
          elements,
          files: current.getFiles(),
          mimeType: type,
          quality: 0.92,
          maxWidthOrHeight: MAX_DRAWING_SIDE,
          exportPadding: source ? 0 : 24,
          appState: { exportBackground: true, viewBackgroundColor: current.getAppState().viewBackgroundColor },
        });

        file = new File([blob], type === 'image/jpeg' ? 'drawing.jpg' : 'drawing.png', { type });
      }

      // A plain copy drops anything that cannot be stored in the document.
      await onSave(JSON.parse(JSON.stringify(elements)), file);
      onClose();
    } catch {
      onError(labels.saveFailed);
      setSaving(false);
    }
  };

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label={labels.title}
      className='flex h-full w-full flex-col bg-background-primary text-text-primary'
    >
      <div className='flex items-center gap-2 border-b border-border-primary px-3 py-2'>
        <span className='flex-1 font-bold'>{labels.title}</span>
        <button type='button' className='rounded-md px-3 py-1 hover:bg-fill-content-hover' onClick={cancel}>
          {labels.cancel}
        </button>
        <button
          type='button'
          className='rounded-md bg-fill-theme-thick px-3 py-1 text-text-on-fill disabled:opacity-50'
          disabled={!loaded || saving}
          onClick={() => void save()}
        >
          {labels.save}
        </button>
      </div>
      <div className='relative min-h-0 flex-1'>
        {failed && (
          <div role='alert' className='p-4'>
            {labels.loadFailed}
          </div>
        )}
        {loaded && (
          <Excalidraw
            theme={theme}
            autoFocus
            initialData={loaded.scene}
            UIOptions={{ tools: { image: false } }}
            excalidrawAPI={(value) => (api.current = value)}
            onChange={(elements, appState) => {
              // The first change after loading is the restored scene itself.
              if (initialVersion.current !== undefined || appState.isLoading) return;
              const visible = elements.filter((element) => !element.isDeleted);

              initialVersion.current = getSceneVersion(visible);
              // Zoom out far enough to show a large picture whole.
              setTimeout(() => api.current?.scrollToContent(visible, { fitToContent: true }));
            }}
          />
        )}
      </div>
    </div>
  );
}
