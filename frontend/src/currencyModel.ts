import type * as ORT from "onnxruntime-web";

export const modelDirectory = "/vision/inr/";
export const modelFiles = [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
  "yolov8n_currency_best.onnx",
  "mobilenetv3_currency.onnx",
  "mobilenetv3_currency.onnx.data",
];
const values = ["10", "100", "20", "200", "2000", "50", "500"];
async function loadModels() {
  const moduleUrl = modelDirectory + modelFiles[0];
  const ort: typeof ORT = await import(/* @vite-ignore */ moduleUrl);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = new URL(modelDirectory, location.href).href;
  const detector = await ort.InferenceSession.create(
    modelDirectory + modelFiles[3],
    { executionProviders: ["wasm"] },
  );
  try {
    const classifier = await ort.InferenceSession.create(
      modelDirectory + modelFiles[4],
      {
        executionProviders: ["wasm"],
        externalData: [
          {
            path: "mobilenetv3_currency.onnx.data",
            data: modelDirectory + modelFiles[5],
          },
        ],
      },
    );
    return { ort, detector, classifier };
  } catch (error) {
    await detector.release();
    throw error;
  }
}
let models: ReturnType<typeof loadModels> | undefined;

function pixels(
  frame: HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  size: number,
  normalize: boolean,
) {
  const c =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(size, size)
      : document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  if (normalize) ctx.drawImage(frame, 0, 0, size, size);
  else {
    const scale = size / Math.max(frame.width, frame.height);
    const w = Math.round(frame.width * scale),
      h = Math.round(frame.height * scale);
    ctx.fillStyle = "rgb(114,114,114)";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      frame,
      Math.floor((size - w) / 2),
      Math.floor((size - h) / 2),
      w,
      h,
    );
  }
  const bytes = ctx.getImageData(0, 0, size, size).data;
  const area = size * size,
    array = new Float32Array(3 * area);
  for (let channel = 0; channel < 3; channel++) {
    const mean = normalize ? [0.485, 0.456, 0.406][channel]! : 0;
    const std = normalize ? [0.229, 0.224, 0.225][channel]! : 1;
    for (let i = 0; i < area; i++)
      array[channel * area + i] = (bytes[i * 4 + channel]! / 255 - mean) / std;
  }
  return array;
}
export async function classifyNote(
  frame: HTMLCanvasElement | OffscreenCanvas | ImageBitmap,
  verifyRotation = true,
): Promise<string | null> {
  models ??= loadModels().catch((error) => {
    models = undefined;
    throw error;
  });
  const { ort, detector, classifier } = await models;
  async function infer(
    session: ORT.InferenceSession,
    size: number,
    normalize: boolean,
    image = frame,
  ) {
    const tensor = new ort.Tensor("float32", pixels(image, size, normalize), [
      1,
      3,
      size,
      size,
    ]);
    const result = await session.run({ [session.inputNames[0]!]: tensor });
    return result[session.outputNames[0]!]!;
  }
  const output = await infer(detector, 416, false);
  const scores = output.data as Float32Array,
    count = output.dims[2]!;
  const peaks = values.map((_, k) =>
    scores
      .subarray((k + 4) * count, (k + 5) * count)
      .reduce((a, b) => Math.max(a, b), 0),
  );
  const best = Math.max(...peaks),
    index = peaks.indexOf(best);
  if (best < 0.7 || peaks.some((p, k) => k !== index && p > 0.45)) return null;
  async function confidence(image: typeof frame) {
    const classification = await infer(classifier, 224, true, image);
    const logits = classification.data as Float32Array;
    const top = Math.max(...logits);
    const probability = 1 / logits.reduce((sum, v) => sum + Math.exp(v - top), 0);
    return logits.indexOf(top) === index ? probability : 0;
  }
  const sceneConfidence = await confidence(frame);
  if (sceneConfidence > 0.85) return values[index]!;
  // YOLO reports coordinates in its square, letterboxed input. Remove the
  // padding before cropping so the classifier sees the note at its true location.
  const slot = scores.subarray((index + 4) * count, (index + 5) * count).indexOf(best);
  const scale = 416 / Math.max(frame.width, frame.height);
  const padX = Math.floor((416 - Math.round(frame.width * scale)) / 2);
  const padY = Math.floor((416 - Math.round(frame.height * scale)) / 2);
  const cx = (scores[slot]! - padX) / scale;
  const cy = (scores[count + slot]! - padY) / scale;
  const halfWidth = scores[count * 2 + slot]! * 0.52 / scale;
  const halfHeight = scores[count * 3 + slot]! * 0.52 / scale;
  const left = Math.max(0, cx - halfWidth);
  const top = Math.max(0, cy - halfHeight);
  const width = Math.min(frame.width, cx + halfWidth) - left;
  const height = Math.min(frame.height, cy + halfHeight) - top;
  if (width < 16 || height < 16) return null;
  const crop = typeof OffscreenCanvas === "undefined"
    ? document.createElement("canvas")
    : new OffscreenCanvas(224, 224);
  crop.width = crop.height = 224;
  crop.getContext("2d")!.drawImage(frame, left, top, width, height, 0, 0, 224, 224);
  const cropConfidence = await confidence(crop);
  const corroborated = sceneConfidence >= 0.55 && cropConfidence >= 0.55 &&
    Math.max(sceneConfidence, cropConfidence) >= 0.76;
  if (cropConfidence > 0.85 || corroborated) return values[index]!;
  // For a strong box and a weaker matching classifier, verify the same note
  // under a half-turn with both networks before announcing the value.
  if (best < 0.79 || sceneConfidence < 0.37) return null;
  if (!verifyRotation) return values[index]!;
  const flipped = typeof OffscreenCanvas === "undefined"
    ? document.createElement("canvas") : new OffscreenCanvas(1, 1);
  flipped.width = frame.width;
  flipped.height = frame.height;
  const ctx = flipped.getContext("2d")!;
  ctx.setTransform(-1, 0, 0, -1, frame.width, frame.height);
  ctx.drawImage(frame, 0, 0);
  return await classifyNote(flipped, false) === values[index] ? values[index]! : null;
}
