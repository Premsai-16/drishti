import { ctx2d } from "./canvas";
// Locate a contiguous coloured sheet, then present its four corners as a flat note.
// Colour only proposes a crop. Recognition still checks the printed design.
export function straightenNote(frame: HTMLCanvasElement | ImageBitmap) {
  const make = (w: number, h: number) => {
    const c =
      typeof OffscreenCanvas === "undefined"
        ? document.createElement("canvas")
        : new OffscreenCanvas(w, h);
    c.width = w;
    c.height = h;
    return c;
  };
  const w = 120,
    h = Math.max(2, Math.round((w * frame.height) / frame.width));
  const c = make(w, h),
    ctx = ctx2d(c);
  ctx.drawImage(frame, 0, 0, w, h);
  const pix = ctx.getImageData(0, 0, w, h).data,
    mask = new Uint8Array(w * h);
  for (let i = 0; i < mask.length; i++) {
    const r = pix[i * 4]!,
      g = pix[i * 4 + 1]!,
      b = pix[i * 4 + 2]!,
      max = Math.max(r, g, b);
    if (max > 55 && max - Math.min(r, g, b) > Math.max(15, max * 0.13))
      mask[i] = 1;
  }
  let largest: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const component = [i];
    mask[i] = 0;
    for (let k = 0; k < component.length; k++) {
      const v = component[k]!;
      for (const n of [v - w, v + w, v - 1, v + 1])
        if (mask[n] && Math.abs((n % w) - (v % w)) <= 1) {
          mask[n] = 0;
          component.push(n);
        }
    }
    if (component.length > largest.length) largest = component;
  }
  if (largest.length < w * h * 0.075) return null;
  const xs = largest.map((v) => v % w),
    ys = largest.map((v) => Math.floor(v / w));
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const cx = mean(xs),
    cy = mean(ys);
  let xx = 0,
    yy = 0,
    xy = 0;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]! - cx,
      y = ys[i]! - cy;
    xx += x * x;
    yy += y * y;
    xy += x * y;
  }
  const angle = Math.atan2(2 * xy, xx - yy) / 2,
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  const extremes = [-Infinity, -Infinity, -Infinity, -Infinity],
    corners = [0, 0, 0, 0];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]! - cx,
      y = ys[i]! - cy,
      u = x * cos + y * sin,
      v = -x * sin + y * cos;
    [-u - v, u - v, u + v, -u + v].forEach((s, k) => {
      if (s > extremes[k]!) {
        extremes[k] = s;
        corners[k] = i;
      }
    });
  }
  const points = corners.map((i) => ({
    x: (xs[i]! * frame.width) / w,
    y: (ys[i]! * frame.height) / h,
  }));
  const [a, b, d, e] = points as [
    (typeof points)[number],
    (typeof points)[number],
    (typeof points)[number],
    (typeof points)[number],
  ];
  const length = (p: typeof a, q: typeof a) => Math.hypot(p.x - q.x, p.y - q.y);
  const ratio = (length(a, b) + length(e, d)) / (length(a, e) + length(b, d));
  if (ratio < 1.35 || ratio > 3.8) return null;
  const src = make(frame.width, frame.height),
    source = ctx2d(src);
  source.drawImage(frame, 0, 0);
  const input = source.getImageData(0, 0, src.width, src.height).data;
  const out = make(600, 260),
    dest = ctx2d(out),
    image = dest.createImageData(600, 260);
  for (let j = 0; j < 260; j++) {
    const t = j / 259;
    for (let i = 0; i < 600; i++) {
      const s = i / 599;
      const x = Math.round(
          (1 - t) * ((1 - s) * a.x + s * b.x) + t * ((1 - s) * e.x + s * d.x),
        ),
        y = Math.round(
          (1 - t) * ((1 - s) * a.y + s * b.y) + t * ((1 - s) * e.y + s * d.y),
        );
      const idx = (y * src.width + x) * 4,
        k = (j * 600 + i) * 4;
      image.data[k] = input[idx]!;
      image.data[k + 1] = input[idx + 1]!;
      image.data[k + 2] = input[idx + 2]!;
      image.data[k + 3] = 255;
    }
  }
  dest.putImageData(image, 0, 0);
  return out;
}
