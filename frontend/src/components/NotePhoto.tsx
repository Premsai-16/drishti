import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { phrase, readFrame, type Lang } from "../vision";

async function decodePhoto(file: File) {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Some camera JPEGs can only be decoded by the browser's image element.
    }
  }
  const reader = new FileReader();
  const data = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = data;
  await image.decode();
  return image;
}

export function NotePhoto({ lang, onlineNotes, onResult }: { lang: Lang; onlineNotes: boolean; onResult: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState("");
  const t = (en: string, hi: string, kn: string) => phrase(lang, en, hi, kn);
  async function identify(file: File) {
    setReading(true);
    setResult("");
    function finish(text: string) {
      setResult(text);
      onResult(text);
    }
    let image: ImageBitmap | HTMLImageElement | undefined;
    try {
      image = await decodePhoto(file);
      const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      finish(await readFrame(canvas, "currency", lang, onlineNotes));
    } catch {
      finish(t("Could not read this photo. Try a clear JPEG or PNG.", "फ़ोटो पढ़ नहीं पाए। स्पष्ट JPEG या PNG चुनें।", "ಫೋಟೋ ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸ್ಪಷ್ಟ JPEG ಅಥವಾ PNG ಆಯ್ಕೆ ಮಾಡಿ."));
    } finally {
      if (image && "close" in image) image.close();
      setReading(false);
    }
  }
  return <div className="note-photo">
    <input hidden ref={input} type="file" accept="image/*" onChange={e => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) void identify(file);
    }} />
    <button disabled={reading} aria-busy={reading} onClick={() => input.current?.click()}>
      <ImagePlus size={19}/>{reading ? t("Reading photo…", "फ़ोटो पढ़ रहे हैं…", "ಫೋಟೋ ಓದುತ್ತಿದೆ…") : t("Scan a note photo", "नोट की फ़ोटो पहचानें", "ನೋಟಿನ ಫೋಟೋ ಗುರುತಿಸಿ")}
    </button>
    {result && <p className="photo-result">{result}</p>}
  </div>;
}
