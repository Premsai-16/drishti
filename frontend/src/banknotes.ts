import { classifyNote, verifyNoteViews } from "./currencyModel";
import { straightenNote } from "./noteCrop";
import jsfeat from "jsfeat";
import { ctx2d } from "./canvas";

interface Point {
  x: number;
  y: number;
  score: number;
  angle: number;
}
interface Features {
  points: number[][];
  bits: number[];
}
interface Reference extends Features {
  amount: string;
  height: number;
  thumbnail: number[];
}
type Match = { x: number; y: number; u: number; v: number };
export function features(
  image: HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  width: number,
) {
  const c =
    typeof document === "undefined"
      ? new OffscreenCanvas(1, 1)
      : document.createElement("canvas");
  c.width = width;
  c.height = Math.round((image.height * width) / image.width);
  const ctx = ctx2d(c);
  ctx.drawImage(image, 0, 0, c.width, c.height);
  const gray = new jsfeat.matrix_t(c.width, c.height, jsfeat.U8C1_t);
  jsfeat.imgproc.grayscale(
    ctx.getImageData(0, 0, c.width, c.height).data,
    c.width,
    c.height,
    gray,
  );
  jsfeat.imgproc.gaussian_blur(gray, gray, 3);
  const candidates: Point[] = Array.from(
    { length: (c.width * c.height) >> 1 },
    () => new jsfeat.keypoint_t(),
  );
  const count = jsfeat.fast_corners.detect(gray, candidates, 18);
  candidates.length = count;
  const points = candidates.sort((a, b) => b.score - a.score).slice(0, 320);
  for (const p of points) {
    let mx = 0,
      my = 0;
    for (let y = -8; y <= 8; y++)
      for (let x = -8; x <= 8; x++) {
        if (x * x + y * y > 64) continue;
        const val = gray.data[(p.y + y) * width + p.x + x];
        mx += val * x;
        my += val * y;
      }
    p.angle = Math.atan2(my, mx);
  }
  const descriptors = new jsfeat.matrix_t(32, points.length, jsfeat.U8C1_t);
  jsfeat.orb.describe(gray, points, points.length, descriptors);
  return {
    gray: gray.data as Uint8Array,
    width,
    height: c.height,
    points: points.map((p) => [p.x, p.y]),
    bits: Array.from(
      new Int32Array(descriptors.data.buffer, 0, 8 * points.length),
    ),
  };
}
function bitCount(n: number) {
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
type CameraFeatures = ReturnType<typeof features>;
function layoutAgreement(
  camera: CameraFeatures,
  ref: Reference,
  p: Match,
  a: number,
  b: number,
) {
  // Sample the whole projected banknote. The portrait and bank name occur on several amounts.
  let count = 0,
    sumX = 0,
    sumY = 0,
    xx = 0,
    yy = 0,
    xy = 0;
  const { gray, width, height } = camera;
  for (let row = 0; row < 14; row++)
    for (let col = 0; col < 28; col++) {
      const dx = ((col + 0.5) * 450) / 28 - p.x,
        dy = ((row + 0.5) * ref.height) / 14 - p.y;
      const u = Math.round(p.u + a * dx - b * dy),
        v = Math.round(p.v + b * dx + a * dy);
      if (u < 2 || u >= width - 2 || v < 2 || v >= height - 2) continue;
      const y =
        (gray[v * width + u]! +
          gray[(v - 2) * width + u]! +
          gray[(v + 2) * width + u]! +
          gray[v * width + u - 2]! +
          gray[v * width + u + 2]!) /
        5;
      const x = ref.thumbnail[row * 28 + col]!;
      count++;
      sumX += x;
      sumY += y;
      xx += x * x;
      yy += y * y;
      xy += x * y;
    }
  if (count < 180) return 0;
  return (
    (count * xy - sumX * sumY) /
    Math.sqrt(
      Math.max(1, (count * xx - sumX * sumX) * (count * yy - sumY * sumY)),
    )
  );
}
function support(camera: CameraFeatures, ref: Reference) {
  const matches: Match[] = [];
  for (let i = 0; i < ref.points.length; i++) {
    let best = 257,
      second = 257,
      winner = 0;
    for (let j = 0; j < camera.points.length; j++) {
      let d = 0;
      for (let k = 0; k < 8; k++)
        d += bitCount(ref.bits[8 * i + k]! ^ camera.bits[8 * j + k]!);
      if (d < best) {
        second = best;
        best = d;
        winner = j;
      } else if (d < second) second = d;
    }
    if (best < 66 && best < second * 0.78)
      matches.push({
        x: ref.points[i]![0]!,
        y: ref.points[i]![1]!,
        u: camera.points[winner]![0]!,
        v: camera.points[winner]![1]!,
      });
  }
  // Verify that matched patches agree on one translation, rotation and scale.
  let strongest = 0;
  for (let i = 0; i < matches.length; i++)
    for (let j = i + 1; j < matches.length; j++) {
      const p = matches[i]!,
        q = matches[j]!,
        dx = q.x - p.x,
        dy = q.y - p.y,
        dist = dx * dx + dy * dy;
      if (dist < 900) continue;
      const du = q.u - p.u,
        dv = q.v - p.v,
        a = (du * dx + dv * dy) / dist,
        b = (dv * dx - du * dy) / dist;
      // Reject collapsed transforms where unrelated reference patches map to one camera corner.
      const scaleSquared = a * a + b * b;
      if (scaleSquared < 0.25 || scaleSquared > 4) continue;
      let votes = 0,
        minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const m of matches) {
        const ex = p.u + a * (m.x - p.x) - b * (m.y - p.y) - m.u,
          ey = p.v + b * (m.x - p.x) + a * (m.y - p.y) - m.v;
        if (ex * ex + ey * ey < 36) {
          votes++;
          minX = Math.min(minX, m.x);
          maxX = Math.max(maxX, m.x);
          minY = Math.min(minY, m.y);
          maxY = Math.max(maxY, m.y);
        }
      }
      if (
        votes >= 6 &&
        votes * 2 > strongest &&
        maxX - minX >= 82 &&
        maxY - minY >= 24
      ) {
        const agreement = layoutAgreement(camera, ref, p, a, b);
        if (agreement > 0.3)
          strongest = Math.max(strongest, votes * agreement * 2);
      }
    }
  return strongest;
}
let references: Promise<Reference[]> | undefined;
export async function matchNote(frame: HTMLCanvasElement | ImageBitmap) {
  references ??= fetch("/vision/banknotes.json")
    .then((r) => {
      if (!r.ok) throw Error("Note references unavailable");
      return r.json();
    })
    .catch((e) => {
      references = undefined;
      throw e;
    });
  const refs = await references!;
  // A confident agreement between the detector and classifier takes priority
  // over partial layout matches shared by several banknote designs.
  let modelsAvailable = true;
  const detected = await classifyNote(frame).catch(() => {
    modelsAvailable = false;
    return null;
  });
  if (detected) return detected;
  const original = matchLayout(frame, refs, [450, 500, 720, 420, 590, 880]);
  if (original) return original;
  // A photo filled edge-to-edge by a note already has the shape of a reference.
  // Segmentation can otherwise cut off the white margins and printed value.
  const aspect = frame.width / frame.height;
  if (aspect >= 1.6 && aspect <= 2.8) {
    const full = compareCrop(frame, refs);
    if (full) return full;
  }
  const crop = straightenNote(frame);
  if (crop) {
    const aligned = matchLayout(crop, refs, [450, 600]);
    if (aligned) return aligned;
    const printed = compareCrop(crop, refs);
    if (printed) return printed;
  }
  if (!modelsAvailable) return null;
  if (crop) {
    const classified = await classifyNote(crop);
    if (classified) return classified;
  }
  // A square centre crop removes peripheral background in wide or portrait camera feeds.
  const side = Math.min(frame.width, frame.height);
  const verified = await verifyNoteViews(frame);
  if (verified || side === Math.max(frame.width, frame.height)) return verified;
  const center =
    typeof OffscreenCanvas === "undefined"
      ? document.createElement("canvas")
      : new OffscreenCanvas(side, side);
  center.width = center.height = side;
  ctx2d(center).drawImage(
      frame,
      (frame.width - side) / 2,
      (frame.height - side) / 2,
      side,
      side,
      0,
      0,
      side,
      side,
    );
  return await classifyNote(center) ?? await verifyNoteViews(center);
}
function matchLayout(
  frame: HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  refs: Reference[],
  widths: number[],
) {
  const scores = new Map<string, number>();
  for (const width of widths) {
    const camera = features(frame, width);
    for (const ref of refs)
      scores.set(
        ref.amount,
        Math.max(scores.get(ref.amount) || 0, support(camera, ref)),
      );
    const ranked = [...scores.values()].sort((a, b) => b - a);
    if (ranked[0]! >= 42 && ranked[0]! > (ranked[1] || 0) * 3) break;
  }
  const [best, next] = [...scores].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 10 && best[1] > (next?.[1] || 0) * 1.6
    ? best[0]
    : null;
}

function compareCrop(
  crop: OffscreenCanvas | HTMLCanvasElement | ImageBitmap,
  refs: Reference[],
) {
  const c =
    typeof OffscreenCanvas === "undefined"
      ? document.createElement("canvas")
      : new OffscreenCanvas(28, 14);
  c.width = 28;
  c.height = 14;
  const ctx = ctx2d(c);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(crop, 0, 0, 28, 14);
  const data = ctx.getImageData(0, 0, 28, 14).data;
  const pixels = Array.from(
    { length: 392 },
    (_, i) =>
      0.299 * data[4 * i]! +
      0.587 * data[4 * i + 1]! +
      0.114 * data[4 * i + 2]!,
  );
  const center = (values: number[]) => {
    const mean = values.reduce((a, b) => a + b) / values.length;
    const norm = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0));
    return values.map((v) => (v - mean) / (norm || 1));
  };
  const input = center(pixels),
    scores = new Map<string, number>();
  for (const ref of refs) {
    const pattern = center(ref.thumbnail);
    let forward = 0,
      reverse = 0;
    for (let i = 0; i < input.length; i++) {
      forward += input[i]! * pattern[i]!;
      reverse += input[i]! * pattern[input.length - 1 - i]!;
    }
    scores.set(
      ref.amount,
      Math.max(scores.get(ref.amount) || 0, forward, reverse),
    );
  }
  const [best, next] = [...scores].sort((a, b) => b[1] - a[1]);
  return best && best[1] > 0.58 && best[1] - (next?.[1] || 0) > 0.12
    ? best[0]
    : null;
}
