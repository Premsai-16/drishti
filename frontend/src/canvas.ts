// A 2D context for either a DOM canvas or an OffscreenCanvas (used inside the
// note worker). TypeScript's DOM typings cannot resolve getContext("2d") on that
// union, so the cast lives here, in one place, instead of at every call site.
export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
export type Context2D = CanvasRenderingContext2D;

export function ctx2d(canvas: AnyCanvas): Context2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable");
  return ctx as unknown as Context2D;
}
