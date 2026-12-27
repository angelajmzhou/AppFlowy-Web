import { canvasSize, currentDrawing, requestDrawing, takeDrawingRequest } from '../image-drawing';

const element = { id: 'line' };

describe('image drawing', () => {
  it('reopens the original and its elements while the exported image is current', () => {
    const drawing = { source: 'original', result: 'flat', elements: [element] };

    expect(currentDrawing({ url: 'flat', drawing })).toEqual({ source: 'original', elements: [element] });
  });

  it('keeps a blank drawing blank', () => {
    expect(currentDrawing({ url: '', drawing: { result: '', elements: [] } })).toEqual({ elements: [] });
  });

  it('ignores a drawing left behind by a replaced image', () => {
    const drawing = { source: 'original', result: 'flat', elements: [element] };

    expect(currentDrawing({ url: 'replacement', drawing })).toEqual({ source: 'replacement', elements: [] });
  });

  it('caps very large canvases without changing their shape', () => {
    expect(canvasSize(8192, 4096)).toEqual({ width: 4096, height: 2048 });
    expect(canvasSize(300, 200)).toEqual({ width: 300, height: 200 });
  });

  it('hands a request to open the editor to one block once', () => {
    requestDrawing('new');
    expect(takeDrawingRequest('other')).toBe(false);
    expect(takeDrawingRequest('new')).toBe(true);
    expect(takeDrawingRequest('new')).toBe(false);
  });
});
