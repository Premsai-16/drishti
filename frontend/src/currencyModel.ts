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
) {
  models ??= loadModels().catch((error) => {
    models = undefined;
    throw error;
  });
  const { ort, detector, classifier } = await models;
  async function infer(
    session: ORT.InferenceSession,
    size: number,
    normalize: boolean,
  ) {
    const tensor = new ort.Tensor("float32", pixels(frame, size, normalize), [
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
  const classification = await infer(classifier, 224, true);
  const logits = classification.data as Float32Array,
    top = Math.max(...logits);
  const probability =
    1 / logits.reduce((sum, value) => sum + Math.exp(value - top), 0);
  return logits.indexOf(top) === index && probability > 0.85
    ? values[index]!
    : null;
}
