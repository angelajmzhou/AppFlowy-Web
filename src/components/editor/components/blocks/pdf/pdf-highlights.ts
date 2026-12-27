import { PDFHighlight } from '@/application/types';

export const HIGHLIGHT_COLORS = ['#fdd835', '#81c784', '#64b5f6', '#f48fb1'];

type Box = { left: number; top: number; width: number; height: number };

/** Selection rectangles as fractions of the page, so they survive zoom and resizing. */
export function toPageRects(rects: Iterable<Box>, page: Box): PDFHighlight['rects'] {
  const round = (value: number) => Math.round(value * 10000) / 10000;
  const found: PDFHighlight['rects'] = [];

  for (const rect of rects) {
    const left = Math.max(rect.left, page.left);
    const top = Math.max(rect.top, page.top);
    const width = Math.min(rect.left + rect.width, page.left + page.width) - left;
    const height = Math.min(rect.top + rect.height, page.top + page.height) - top;

    // A selection spanning a whole text container also reports the container itself.
    if (width < 1 || height < 1 || height > page.height / 4) continue;
    found.push([
      round((left - page.left) / page.width),
      round((top - page.top) / page.height),
      round(width / page.width),
      round(height / page.height),
    ]);
  }

  return found;
}
