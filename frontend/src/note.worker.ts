import { straightenNote } from "./noteCrop";
import { matchNote } from "./banknotes";
self.onmessage = async (event: MessageEvent<ImageBitmap>) => {
  const bitmap = event.data;
  try {
    const amount = await matchNote(bitmap);
    const crop = amount ? null : straightenNote(bitmap);
    if (crop instanceof OffscreenCanvas) {
      const print = crop.transferToImageBitmap();
      self.postMessage({ print }, { transfer: [print] });
    } else self.postMessage({ amount });
  } catch (error) {
    console.warn("Banknote recognition failed", error);
    self.postMessage({ error: true });
  } finally {
    bitmap.close();
  }
};
