import { toPageRects } from '../pdf-highlights';

const page = { left: 100, top: 50, width: 200, height: 400 };

describe('PDF highlight rectangles', () => {
  it('stores a selection relative to its page and clips what spills over', () => {
    expect(toPageRects([{ left: 120, top: 90, width: 400, height: 20 }], page)).toEqual([[0.1, 0.1, 0.9, 0.05]]);
  });

  it('drops empty boxes, other pages and container boxes', () => {
    const rects = [
      { left: 120, top: 90, width: 0, height: 20 },
      { left: 120, top: 900, width: 20, height: 20 },
      { left: 100, top: 50, width: 200, height: 400 },
    ];

    expect(toPageRects(rects, page)).toEqual([]);
  });
});
