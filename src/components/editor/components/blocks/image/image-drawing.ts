import { ImageBlockData } from '@/application/types';

export const MAX_DRAWING_SIDE = 4096;
/** Id of both the locked picture element and its file inside an Excalidraw scene. */
export const BACKGROUND_ID = 'drawing-background';

/** A replaced image leaves a stale drawing behind, which must not be applied to the new one. */
export function currentDrawing(data: ImageBlockData): { source?: string; elements: unknown[] } {
  const { drawing, url } = data;

  return drawing && drawing.result === (url || '')
    ? { source: drawing.source, elements: drawing.elements }
    : { source: url || undefined, elements: [] };
}

export function canvasSize(width: number, height: number) {
  const scale = Math.min(1, MAX_DRAWING_SIDE / Math.max(width, height));

  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const requested = new Set<string>();

/** Opens the editor on a block that has only just been inserted and is not mounted yet. */
export const requestDrawing = (blockId: string) => void requested.add(blockId);
export const takeDrawingRequest = (blockId: string) => requested.delete(blockId);
