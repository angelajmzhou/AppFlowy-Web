import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PDFHighlight } from '@/application/types';

import { HIGHLIGHT_COLORS } from './pdf-highlights';

export interface PDFHighlighting {
  highlights: PDFHighlight[];
  /** Absent when the document cannot be edited: highlights then only show. */
  onChange?: (highlights: PDFHighlight[]) => void;
}

export function PDFPageHighlights({
  page,
  highlights,
  onChange,
  pending,
  onPendingDone,
}: PDFHighlighting & {
  page: number;
  /** Rectangles of the text selected on this page, waiting for a color. */
  pending?: { rects: PDFHighlight['rects']; text: string };
  onPendingDone: () => void;
}) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string>();
  const open = highlights.find((item) => item.id === openId && item.page === page);
  const update = (id: string, patch: Partial<PDFHighlight>) =>
    onChange?.(highlights.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const panel = (rects: PDFHighlight['rects']) => {
    const [x, y, , height] = rects[rects.length - 1];

    return { left: `${Math.min(x, 0.5) * 100}%`, top: `${(y + height) * 100}%` };
  };

  return (
    <>
      {highlights
        .filter((item) => item.page === page)
        .flatMap((item) =>
          item.rects.map(([x, y, width, height], index) => (
            <button
              key={`${item.id}-${index}`}
              type='button'
              aria-label={item.note || item.text || t('web.pdfHighlight.one')}
              title={item.note}
              className={`absolute z-[4] cursor-pointer mix-blend-multiply ${item.note ? 'border-b-2 border-black/60' : ''}`}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${width * 100}%`,
                height: `${height * 100}%`,
                background: item.color,
                opacity: 0.55,
              }}
              onClick={(event) => {
                event.stopPropagation();
                setOpenId(openId === item.id ? undefined : item.id);
              }}
            />
          ))
        )}
      {(open || pending) && (
        <div
          className='absolute z-[5] flex w-56 flex-col gap-2 rounded-lg border border-border-primary bg-surface-primary p-2 text-sm text-text-primary shadow-lg'
          style={panel(open ? open.rects : pending!.rects)}
          // Keep the selection while choosing a color, and keys and clicks out of the editor.
          onMouseDown={(event) => {
            event.stopPropagation();
            if ((event.target as HTMLElement).tagName !== 'TEXTAREA') event.preventDefault();
          }}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {onChange && (
            <div className='flex items-center gap-2'>
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color}
                  type='button'
                  aria-label={`${t('web.pdfHighlight.one')} ${color}`}
                  className='h-6 w-6 rounded-full border border-border-primary'
                  style={{ background: color }}
                  onClick={() => {
                    if (open) return update(open.id, { color });
                    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

                    onChange([...highlights, { id, page, color, ...pending! }]);
                    setOpenId(id);
                    onPendingDone();
                  }}
                />
              ))}
            </div>
          )}
          {open && (
            <>
              <textarea
                aria-label={t('web.pdfHighlight.note')}
                placeholder={t('web.pdfHighlight.note')}
                className='min-h-16 rounded border border-border-primary bg-transparent p-1'
                readOnly={!onChange}
                defaultValue={open.note}
                key={open.id}
                // Saved as typed: the panel's buttons keep the focus here, so it may never blur.
                onChange={(event) => update(open.id, { note: event.target.value })}
              />
              <div className='flex justify-between'>
                {onChange && (
                  <button
                    type='button'
                    className='text-text-error'
                    onClick={() => {
                      onChange(highlights.filter((item) => item.id !== open.id));
                      setOpenId(undefined);
                    }}
                  >
                    {t('button.delete')}
                  </button>
                )}
                <button type='button' className='ml-auto' onClick={() => setOpenId(undefined)}>
                  {t('button.done')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
