// Edge contrast on a small grayscale preview helps choose a steady exposure.
function sharpness(frame: HTMLCanvasElement) {
  const small = document.createElement("canvas");
  small.width = 240;
  small.height = Math.max(1, Math.round((frame.height * 240) / frame.width));
  const ctx = small.getContext("2d")!;
  ctx.drawImage(frame, 0, 0, small.width, small.height);
  const pixels = ctx.getImageData(0, 0, small.width, small.height).data;
  let score = 0;
  for (let i = 4; i < pixels.length; i += 4)
    score += (pixels[i]! - pixels[i - 4]!) ** 2;
  return score;
}
export async function steadyFrame(
  capture: () => HTMLCanvasElement,
  active: () => boolean,
) {
  let best = capture(),
    score = sharpness(best);
  for (let i = 0; i < 2; i++) {
    await new Promise((r) => setTimeout(r, 100));
    if (!active()) break;
    const next = capture(),
      quality = sharpness(next);
    if (quality > score) {
      best = next;
      score = quality;
    }
  }
  return best;
}
export function noteGate() {
  let candidate: string | null = null,
    seen = 0,
    announced: string | null = null,
    missing = 0;
  return (amount: string | null) => {
    if (!amount) {
      candidate = null;
      seen = 0;
      if (++missing >= 2) announced = null;
      return null;
    }
    missing = 0;
    seen = amount === candidate ? seen + 1 : 1;
    candidate = amount;
    if (seen < 2 || announced === amount) return null;
    announced = amount;
    return amount;
  };
}
export function exposureHint(
  frame: HTMLCanvasElement,
): "dark" | "bright" | "blur" | null {
  const small = document.createElement("canvas");
  small.width = 96;
  small.height = 72;
  const ctx = small.getContext("2d")!;
  ctx.drawImage(frame, 0, 0, 96, 72);
  const data = ctx.getImageData(0, 0, 96, 72).data;
  let dark = 0,
    bright = 0;
  for (let i = 0; i < data.length; i += 4) {
    const light = (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
    if (light < 35) dark++;
    if (light > 246) bright++;
  }
  if (dark > 96 * 72 * 0.85) return "dark";
  if (bright > 96 * 72 * 0.96) return "bright";
  if (sharpness(frame) < 240 * 100 * 5) return "blur";
  return null;
}
