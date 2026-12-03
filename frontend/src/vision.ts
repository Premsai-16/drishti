import type { ObjectDetection } from "@tensorflow-models/coco-ssd";
import type { Worker } from "tesseract.js";

export type Lang = "en" | "hi" | "kn";
export type Mode =
  | "scene"
  | "read"
  | "currency"
  | "guardian"
  | "document"
  | "medicine"
  | "nutrition"
  | "shopping";
export const phrase = (lang: Lang, en: string, hi: string, kn: string) =>
  ({ en, hi, kn })[lang];

let detector: Promise<ObjectDetection> | undefined;
export async function detect(frame: HTMLCanvasElement) {
  detector ??= (async () => {
    const tf = await import("@tensorflow/tfjs");
    await tf.ready();
    const coco = await import("@tensorflow-models/coco-ssd");
    return coco.load({ modelUrl: "/vision/objects/model.json" });
  })().catch((error) => {
    detector = undefined;
    throw error;
  });
  return (await detector).detect(frame, 12, 0.55);
}

let reader: Worker | undefined;
let readerLang = "";
let ocrQueue = Promise.resolve();
function recognize(frame: HTMLCanvasElement, lang: Lang) {
  const result = ocrQueue.then(() => recognizeFrame(frame, lang));
  ocrQueue = result.then(
    () => {},
    () => {},
  );
  return result;
}
async function recognizeFrame(frame: HTMLCanvasElement, lang: Lang) {
  const langs = { en: "eng", hi: "hin+eng", kn: "kan+eng" }[lang];
  if (!reader || readerLang !== langs) {
    await reader?.terminate();
    reader = undefined;
    const { createWorker } = await import("tesseract.js");
    reader = await createWorker(langs, 1, {
      workerPath: "/vision/ocr/worker.min.js",
      corePath: "/vision/ocr/tesseract-core-lstm.wasm.js",
      langPath: "/vision/ocr",
      gzip: false,
      cachePath: "drishti-best-v2",
    });
    readerLang = langs;
  }
  return (await reader.recognize(frame, { rotateAuto: true })).data;
}

export function denomination(input: string) {
  const text = input
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/[೦-೯]/g, (c) => String(c.charCodeAt(0) - 3302));
  const amounts = new Set(
    text.match(/(?<!\d)(?:2000|1000|500|200|100|50|20|10|5|2|1)(?!\d)/g),
  );
  if (
    !/(?:₹|rupees?|reserve bank|भारतीय रिज़?र्व|रुपये|ರೂಪಾಯಿ)/i.test(text) ||
    amounts.size !== 1
  )
    return null;
  return [...amounts][0] ?? null;
}

export async function readBankPrint(bitmap: ImageBitmap, lang: Lang) {
  const c = document.createElement("canvas");
  c.width = bitmap.width * 2;
  c.height = bitmap.height * 2;
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const text = (await recognize(c, lang)).text;
  if (!/reserve\s+bank|bank\s+of\s+india|भारतीय रिज़?र्व/i.test(text))
    return null;
  return denomination(text);
}

export async function readFrame(
  frame: HTMLCanvasElement,
  mode: Mode,
  lang: Lang,
) {
  if (mode === "currency") {
    const { matchNote } = await import("./banknotes");
    const amount = await matchNote(frame);
    if (amount)
      return phrase(
        lang,
        "The note appears to be " +
          amount +
          (amount === "1" ? " rupee." : " rupees."),
        "यह " + amount + " रुपये का नोट लगता है।",
        "ಇದು " + amount + " ರೂಪಾಯಿಯ ನೋಟು ಎಂದು ಕಾಣುತ್ತದೆ.",
      );
  }
  const { text, confidence } = await recognize(frame, lang);
  if (mode === "currency") {
    const bankName =
      /reserve bank|government of india|भारतीय रिज़?र्व|भारत सरकार|ರಿಸರ್ವ್ ಬ್ಯಾಂಕ್/i.test(
        text,
      );
    const amount = bankName && confidence >= 50 && denomination(text);
    return amount
      ? phrase(
          lang,
          "The visible denomination is " + amount + " rupees.",
          "दिखाई देने वाला मूल्य " + amount + " रुपये है।",
          "ಕಾಣುವ ಮುಖಬೆಲೆ " + amount + " ರೂಪಾಯಿ.",
        )
      : phrase(
          lang,
          "I could not confirm a denomination. Flatten the note and include the bank name and amount.",
          "मूल्य स्पष्ट नहीं है। नोट सीधा करके बैंक का नाम और मूल्य दिखाएँ।",
          "ಮುಖಬೆಲೆ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ನೋಟನ್ನು ಚಪ್ಪಟೆಯಾಗಿ ಹಿಡಿದು ಬ್ಯಾಂಕಿನ ಹೆಸರು ಮತ್ತು ಮೊತ್ತ ತೋರಿಸಿ.",
        );
  }
  return (
    (confidence >= 40 && text.trim()) ||
    phrase(
      lang,
      "No clear text found. Move closer and hold steady.",
      "लिखावट स्पष्ट नहीं है। थोड़ा पास लाकर स्थिर रखें।",
      "ಅಕ್ಷರಗಳು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಹತ್ತಿರದಿಂದ ಸ್ಥಿರವಾಗಿ ಹಿಡಿಯಿರಿ.",
    )
  );
}

const names: Record<string, [string, string]> = {
  bicycle: ["साइकिल", "ಸೈಕಲ್"],
  dog: ["कुत्ता", "ನಾಯಿ"],
  bus: ["बस", "ಬಸ್"],
  motorcycle: ["मोटरसाइकिल", "ಮೋಟಾರ್ ಸೈಕಲ್"],
  person: ["व्यक्ति", "ವ್ಯಕ್ತಿ"],
  chair: ["कुर्सी", "ಕುರ್ಚಿ"],
  bottle: ["बोतल", "ಬಾಟಲಿ"],
  car: ["कार", "ಕಾರು"],
  cup: ["कप", "ಕಪ್"],
  book: ["किताब", "ಪುಸ್ತಕ"],
  laptop: ["लैपटॉप", "ಲ್ಯಾಪ್‌ಟಾಪ್"],
  couch: ["सोफ़ा", "ಸೋಫಾ"],
  "dining table": ["मेज़", "ಮೇಜು"],
};
export async function describe(
  frame: HTMLCanvasElement,
  lang: Lang,
  guardian: boolean,
  target?: string,
  onObjects?: (objects: Awaited<ReturnType<typeof detect>>) => void,
) {
  const objects = (await detect(frame)).sort(
    (a, b) => b.bbox[2] * b.bbox[3] - a.bbox[2] * a.bbox[3],
  );
  onObjects?.(objects);
  return objects
    .filter((p) =>
      target
        ? p.class === target
        : !guardian ||
          (p.bbox[2] * p.bbox[3]) / (frame.width * frame.height) > 0.1,
    )
    .slice(0, guardian ? 1 : 4)
    .map((p) => {
      const x = (p.bbox[0] + p.bbox[2] / 2) / frame.width;
      const direction =
        x < 0.35
          ? phrase(lang, "left", "बाईं ओर", "ಎಡಕ್ಕೆ")
          : x > 0.65
            ? phrase(lang, "right", "दाईं ओर", "ಬಲಕ್ಕೆ")
            : phrase(lang, "ahead", "सामने", "ಮುಂದೆ");
      const name =
        lang === "en"
          ? p.class
          : names[p.class]?.[lang === "hi" ? 0 : 1] || p.class;
      return name + " — " + direction;
    })
    .join(". ");
}
