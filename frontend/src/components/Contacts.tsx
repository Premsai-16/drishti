import { useState } from "react";
import { phrase, type Lang } from "../vision";

import wasm from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url";
import simd from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url";
import threaded from "@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-threaded-simd.wasm?url";

const storageKey = "drishti.contacts.v1";
type Contact = { name: string; descriptor: number[] };
let models:
  | Promise<typeof import("@vladmandic/face-api/dist/face-api.esm-nobundle.js")>
  | undefined;
async function load() {
  models ??= (async () => {
    const api = await import("@vladmandic/face-api/dist/face-api.esm-nobundle.js");
    const { setWasmPaths } = await import("@tensorflow/tfjs-backend-wasm/dist/index.js");
    setWasmPaths({
      "tfjs-backend-wasm.wasm": wasm,
      "tfjs-backend-wasm-simd.wasm": simd,
      "tfjs-backend-wasm-threaded-simd.wasm": threaded,
    });
    const tf = await import("@tensorflow/tfjs");
    await tf.ready();
    await Promise.all(
      [
        api.nets.tinyFaceDetector,
        api.nets.faceLandmark68TinyNet,
        api.nets.faceRecognitionNet,
      ].map((net) => net.loadFromUri("/vision/faces")),
    );
    return api;
  })().catch((error) => {
    models = undefined;
    throw error;
  });
  return models;
}
function saved(): Contact[] {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return entries.filter(
      (c: Contact) =>
        typeof c.name === "string" &&
        c.descriptor?.length === 128 &&
        c.descriptor.every(Number.isFinite),
    );
  } catch {
    return [];
  }
}
export function Contacts({
  lang,
  capture,
  speak,
}: {
  lang: Lang;
  capture: () => HTMLCanvasElement | null;
  speak: (s: string) => void;
}) {
  const t = (en: string, hi: string, kn: string) => phrase(lang, en, hi, kn);
  const [people, setPeople] = useState(saved),
    [name, setName] = useState(""),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  function say(s: string) {
    setMessage(s);
    speak(s);
  }
  function save(list: Contact[]) {
    localStorage.setItem(storageKey, JSON.stringify(list));
    setPeople(list);
  }
  async function scan(enroll: boolean) {
    const frame = capture();
    if (!frame) {
      say(
        t("Start the camera first.", "पहले कैमरा चालू करें।", "ಮೊದಲು ಕ್ಯಾಮೆರಾ ಆರಂಭಿಸಿ."),
      );
      return;
    }
    setBusy(true);
    try {
      const api = await load(),
        faces = await api
          .detectAllFaces(
            frame,
            new api.TinyFaceDetectorOptions({ inputSize: 416 }),
          )
          .withFaceLandmarks(true)
          .withFaceDescriptors();
      if (faces.length !== 1) {
        say(
          t(
            "Show one face clearly and try again.",
            "एक चेहरा साफ़ दिखाकर फिर प्रयास करें।",
            "ಒಂದು ಮುಖವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ತೋರಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
          ),
        );
        return;
      }
      const descriptor = Array.from(faces[0]!.descriptor);
      if (enroll) {
        if (!consent || !name.trim()) return;
        save([...people, { name: name.trim(), descriptor }]);
        setConsent(false);
        setName("");
        say(t("Contact saved.", "संपर्क सहेजा गया।", "ಸಂಪರ್ಕ ಉಳಿಸಲಾಗಿದೆ."));
        return;
      }
      const [first, second] = people
        .map((c) => ({
          name: c.name,
          d: api.euclideanDistance(c.descriptor, descriptor),
        }))
        .sort((a, b) => a.d - b.d);
      say(
        first && first.d < 0.48 && (!second || first.d + 0.06 < second.d)
          ? t("Possible match: ", "संभावित पहचान: ", "ಸಂಭವನೀಯ ಹೊಂದಾಣಿಕೆ: ") +
              first.name
          : t(
              "No confident contact match.",
              "कोई विश्वसनीय पहचान नहीं मिली।",
              "ಖಚಿತ ಹೊಂದಾಣಿಕೆ ಸಿಗಲಿಲ್ಲ.",
            ),
      );
    } catch {
      say(
        t(
          "Contact recognition or storage unavailable. Try again.",
          "पहचान या संग्रह उपलब्ध नहीं है। फिर प्रयास करें।",
          "ಗುರುತಿಸುವಿಕೆ ಅಥವಾ ಸಂಗ್ರಹ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="panel extra">
      <summary>{t("Saved contacts", "सहेजे गए संपर्क", "ಉಳಿಸಿದ ಸಂಪರ್ಕಗಳು")}</summary>
      <div className="contact-form">
        <label>
          {t("Contact name", "संपर्क का नाम", "ಸಂಪರ್ಕದ ಹೆಸರು")}
          <input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          {t(
            "This person agrees to save their face on this device.",
            "इस व्यक्ति ने अपना चेहरा इस डिवाइस पर सहेजने की सहमति दी है।",
            "ಈ ವ್ಯಕ್ತಿ ತಮ್ಮ ಮುಖದ ವಿವರವನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲು ಒಪ್ಪಿದ್ದಾರೆ.",
          )}
        </label>
        <div className="controls">
          <button
            disabled={busy || !consent || !name.trim()}
            onClick={() => void scan(true)}
          >
            {t("Save face", "चेहरा सहेजें", "ಮುಖ ಉಳಿಸಿ")}
          </button>
          <button
            disabled={busy || !people.length}
            onClick={() => void scan(false)}
          >
            {t("Recognize contact", "संपर्क पहचानें", "ಸಂಪರ್ಕ ಗುರುತಿಸಿ")}
          </button>
        </div>
        <p role="status">
          {busy
            ? t("Checking face…", "चेहरे की जाँच…", "ಮುಖ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…")
            : message}
        </p>
        {people.map((c, i) => (
          <button
            disabled={busy}
            key={i}
            onClick={() => {
              try {
                save(people.filter((_, j) => i !== j));
              } catch {
                say(
                  t(
                    "Could not remove contact.",
                    "संपर्क हटा नहीं सके।",
                    "ಸಂಪರ್ಕ ತೆಗೆಯಲಾಗಲಿಲ್ಲ.",
                  ),
                );
              }
            }}
          >
            {t("Remove", "हटाएँ", "ತೆಗೆದುಹಾಕಿ")} {c.name}
          </button>
        ))}
      </div>
    </details>
  );
}
