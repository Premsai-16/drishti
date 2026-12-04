import wasm from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url";
import simd from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url";
import threaded from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url";

let initialization: Promise<void> | undefined;

async function initialize() {
  const [tf, backend] = await Promise.all([
    import("@tensorflow/tfjs"),
    import("@tensorflow/tfjs-backend-wasm/dist/index.js"),
  ]);
  backend.setWasmPaths({
    "tfjs-backend-wasm.wasm": wasm,
    "tfjs-backend-wasm-simd.wasm": simd,
    "tfjs-backend-wasm-threaded-simd.wasm": threaded,
  });
  // Avoid compiling GPU shaders on the first live frame.
  if (!(await tf.setBackend("wasm"))) await tf.ready();
}

export function prepareVisionRuntime() {
  initialization ??= initialize().catch(error => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}
