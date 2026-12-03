import jsfeat from "jsfeat";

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
}
type Match = { x: number; y: number; u: number; v: number };
export function features(image: HTMLCanvasElement, width: number): Features {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round((image.height * width) / image.width);
  const ctx = c.getContext("2d")!;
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
function support(camera: Features, ref: Reference) {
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
      let votes = 0;
      for (const m of matches) {
        const ex = p.u + a * (m.x - p.x) - b * (m.y - p.y) - m.u,
          ey = p.v + b * (m.x - p.x) + a * (m.y - p.y) - m.v;
        if (ex * ex + ey * ey < 36) votes++;
      }
      strongest = Math.max(strongest, votes);
    }
  return strongest;
}
let references: Promise<Reference[]> | undefined;
export async function matchNote(frame: HTMLCanvasElement) {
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
  const scores = new Map<string, number>();
  for (const width of [500, 720]) {
    const camera = features(frame, width);
    for (const ref of refs)
      scores.set(
        ref.amount,
        Math.max(scores.get(ref.amount) || 0, support(camera, ref)),
      );
  }
  const [best, next] = [...scores].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= 10 && best[1] > (next?.[1] || 0) * 1.6
    ? best[0]
    : null;
}
