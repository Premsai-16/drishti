import { containsBanknote } from "./currencyModel";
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
    const { prepareVisionRuntime } = await import("./visionRuntime");
    const [coco] = await Promise.all([import("@tensorflow-models/coco-ssd"), prepareVisionRuntime()]);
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
function recognize(frame: HTMLCanvasElement, lang: Lang, singleLine = false) {
  const result = ocrQueue.then(() => recognizeFrame(frame, lang, singleLine));
  ocrQueue = result.then(
    () => {},
    () => {},
  );
  return result;
}
async function recognizeFrame(frame: HTMLCanvasElement, lang: Lang, singleLine: boolean) {
  const langs = { en: "eng", hi: "hin+eng", kn: "kan+eng" }[lang];
  if (!reader || readerLang !== langs) {
    await reader?.terminate();
    reader = undefined;
    const { createWorker } = await import("tesseract.js");
    reader = await createWorker(langs, 1, {
      workerPath: "/vision/ocr/worker.min.js",
      workerBlobURL: false,
      corePath: "/vision/ocr/tesseract-core-lstm.wasm.js",
      langPath: "/vision/ocr",
      gzip: false,
      cachePath: "drishti-best-v2",
    });
    readerLang = langs;
  }
  if (!singleLine) return (await reader.recognize(frame, { rotateAuto: true })).data;
  const { PSM } = await import("tesseract.js");
  const options = { rotateAuto: false, tessedit_pageseg_mode: PSM.SINGLE_LINE };
  return (await reader.recognize(frame, options)).data;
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

const issuer = /reserve\s+bank|bank\s+of\s+india|government\s+of\s+india|भारतीय रिज़?र्व|भारत सरकार|ರಿಸರ್ವ್ ಬ್ಯಾಂಕ್/i;
const faceValues: Record<string, string> = {
  one: "1", two: "2", five: "5", ten: "10", twenty: "20", fifty: "50",
  "one hundred": "100", "two hundred": "200", "five hundred": "500",
  "one thousand": "1000", "two thousand": "2000",
};
export function printedNoteValue(text: string, confidence: number) {
  const hasIssuer = issuer.test(text);
  const normalized = text.toLowerCase().replace(/[-\s]+/g, " ");
  const words = /\b((?:one|two) thousand|(?:one|two|five) hundred|one|two|five|ten|twenty|fifty) rupees?\b/g;
  const spelled = new Set(Array.from(normalized.matchAll(words), match => faceValues[match[1]!]!));
  const numeric = denomination(text);
  if (spelled.size === 1 && confidence >= 35) {
    const value = [...spelled][0]!;
    if (!hasIssuer && numeric !== value) return null;
    return numeric && numeric !== value ? null : value;
  }
  return hasIssuer && spelled.size === 0 && confidence >= 50 ? numeric : null;
}

export async function readBankPrint(bitmap: ImageBitmap, lang: Lang, scene: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = bitmap.width * 2;
  c.height = bitmap.height * 2;
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const { text, confidence } = await recognize(c, lang);
  const whole = printedNoteValue(text, confidence);
  if (whole) return whole;
  // On illustrated reverses the value in words and the numeral can occupy
  // opposite edges. Read each as a line instead of treating the art as text.
  for (const flipped of [false, true]) {
    const strip = (left: number, top: number, width: number, height: number) => {
      const out = document.createElement("canvas");
      out.width = Math.round(c.width * width);
      out.height = Math.round(c.height * height);
      const ctx = out.getContext("2d")!;
      if (flipped) {
        ctx.translate(out.width, out.height);
        ctx.rotate(Math.PI);
        left = 1 - left - width;
        top = 1 - top - height;
      }
      ctx.drawImage(c, left * c.width, top * c.height, width * c.width, height * c.height,
        0, 0, out.width, out.height);
      return out;
    };
    const legend = await recognize(strip(0.53, 0.76, 0.45, 0.18), "en", true);
    const words = legend.text.toLowerCase().replace(/[^a-z ]/g, " ").replace(/ +/g, " ").trim();
    const amount = faceValues[words.replace(/ rupees?$/, "")];
    if (!amount || !/ rupees?$/.test(words) || legend.confidence < 45) continue;
    const corner = await recognize(strip(0.72, 0, 0.26, 0.24), "en", true);
    const digits = corner.text.match(/\d+/g);
    if (digits?.length) {
      if (digits.length === 1 && digits[0] === amount) return amount;
      continue;
    }
    let corroborated = legend.confidence >= 90;
    if (!corroborated) {
      const tighter = await recognize(strip(0.55, 0.79, 0.42, 0.14), "en", true);
      corroborated = tighter.confidence >= 50 && tighter.text.trim().toLowerCase() === words;
    }
    if (corroborated) {
      if (await containsBanknote(scene).catch(() => false)) return amount;
    }
  }
  return null;
}

async function cloudNote(frame: HTMLCanvasElement, lang: Lang) {
  try {
    const response = await fetch((import.meta.env.VITE_API_BASE_URL || "") + "/api/vision", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "currency", image: frame.toDataURL("image/jpeg", 0.85), language: lang }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const details = data.details;
    if (data.confidence !== "high" || data.needsRetry ||
        !Array.isArray(details?.notes) || details.notes.length !== 1) return null;
    const total = String(details.total);
    const values = String(details.notes[0]).match(/\d+/g);
    return values?.length === 1 && values[0] === total &&
      /^(?:1|2|5|10|20|50|100|200|500|1000|2000)$/.test(total) ? total : null;
  } catch {
    return null;
  }
}

export async function readFrame(
  frame: HTMLCanvasElement,
  mode: Mode,
  lang: Lang,
  cloudNoteEnabled = false,
) {
  if (mode === "currency") {
    const { matchNote } = await import("./banknotes");
    const amount = await matchNote(frame).catch(() => null);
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
  let input = frame;
  if (mode === "currency" && frame.width < 1100) {
    input = document.createElement("canvas");
    const scale = Math.min(3, 1100 / frame.width);
    input.width = Math.round(frame.width * scale);
    input.height = Math.round(frame.height * scale);
    input.getContext("2d")!.drawImage(frame, 0, 0, input.width, input.height);
  }
  // Lift dim paper toward white while preserving dark strokes for the OCR engine.
  const preview = document.createElement("canvas");
  preview.width = preview.height = 32;
  const probe = preview.getContext("2d")!;
  probe.drawImage(input, 0, 0, 32, 32);
  const pixels = probe.getImageData(0, 0, 32, 32).data;
  const luminance = [];
  for (let i = 0; i < pixels.length; i += 4)
    luminance.push(0.299 * pixels[i]! + 0.587 * pixels[i + 1]! + 0.114 * pixels[i + 2]!);
  luminance.sort((a, b) => a - b);
  const paper = luminance[Math.floor(luminance.length * 0.95)]!;
  if (paper >= 45 && paper < 185) {
    const bright = document.createElement("canvas");
    bright.width = input.width;
    bright.height = input.height;
    const ctx = bright.getContext("2d")!;
    ctx.filter = "brightness(" + (245 / paper) + ")";
    ctx.drawImage(input, 0, 0);
    input = bright;
  }
  const { text, confidence } = await recognize(input, lang);
  if (mode === "currency") {
    let amount = printedNoteValue(text, confidence);
    if (!amount && typeof createImageBitmap === "function") {
      const { straightenNote } = await import("./noteCrop");
      const crop = straightenNote(frame);
      if (crop) amount = await readBankPrint(await createImageBitmap(crop), lang, frame);
    }
    if (!amount && cloudNoteEnabled) amount = await cloudNote(frame, lang);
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
