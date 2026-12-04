import { modelDirectory, modelFiles } from "./currencyModel";
import type { Lang } from "./vision";

export const visionCache = "drishti-vision-v2";
export async function offlineTools(language: Lang, prepare: boolean) {
  const paths = {
    notes: [
      "/vision/banknotes.json",
      ...modelFiles.map((file) => modelDirectory + file),
    ],
    objects: [
      "/vision/objects/model.json",
      ...Array.from(
        { length: 5 },
        (_, i) => "/vision/objects/group1-shard" + (i + 1) + "of5",
      ),
    ],
    text: [
      "/vision/ocr/worker.min.js",
      "/vision/ocr/tesseract-core-lstm.wasm.js",
      "/vision/ocr/eng.traineddata",
    ],
  };
  if (language !== "en")
    paths.text.push(
      "/vision/ocr/" + (language === "hi" ? "hin" : "kan") + ".traineddata",
    );
  const cache = await caches.open(visionCache);
  if (prepare) {
    const missing = await Promise.all(Object.values(paths).flat().map(async file =>
      (await cache.match(file)) ? null : file,
    ));
    const downloads = missing.filter(file => file !== null);
    if (downloads.length) await cache.addAll(downloads);
  }
  const ready = async (files: string[]) => {
    const cached = await Promise.all(files.map((file) => cache.match(file)));
    return !!navigator.serviceWorker?.controller && cached.every(Boolean);
  };
  return {
    notes: await ready(paths.notes),
    objects: await ready(paths.objects),
    text: await ready(paths.text),
  };
}
