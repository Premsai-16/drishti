import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  Camera,
  ScanEye,
  ScanText,
  Banknote,
  Radar,
  Mic,
  Volume2,
  VolumeX,
  Radio,
  Aperture,
  AudioLines,
  Languages,
  CircleStop,
  ChevronRight,
} from "lucide-react";
import {
  readBankPrint,
  describe,
  readFrame,
  phrase,
  type Lang,
  type Mode,
} from "./vision";
import { useSpeechRecognition } from "./hooks/useSpeechRecognition";

import { NotePhoto } from "./components/NotePhoto";
import { Contacts } from "./components/Contacts";
import { obstacleTracker, type Track } from "./tracking";

import { offlineTools } from "./offline";
import { speechLines, labelField, type LabelField } from "./reading";
import { noteGate, steadyFrame, exposureHint } from "./capture";
const modes = [
  {
    id: "scene",
    icon: ScanEye,
    name: ["Describe scene", "दृश्य बताएँ", "ದೃಶ್ಯ ವಿವರಿಸಿ"],
    detail: [
      "Identify objects and their positions",
      "वस्तुएँ और उनकी दिशा जानें",
      "ವಸ್ತು ಮತ್ತು ದಿಕ್ಕು ಗುರುತಿಸಿ",
    ],
  },
  {
    id: "read",
    icon: ScanText,
    name: ["Read text", "लिखावट पढ़ें", "ಪಠ್ಯ ಓದಿ"],
    detail: [
      "Listen to signs, labels and pages",
      "संकेत, लेबल और पन्ने सुनें",
      "ಫಲಕ, ಲೇಬಲ್ ಮತ್ತು ಪುಟಗಳನ್ನು ಕೇಳಿ",
    ],
  },
  {
    id: "currency",
    icon: Banknote,
    name: ["Identify note", "नोट पहचानें", "ನೋಟು ಗುರುತಿಸಿ"],
    detail: [
      "Read an Indian rupee denomination",
      "भारतीय नोट का मूल्य पढ़ें",
      "ಭಾರತೀಯ ನೋಟಿನ ಮುಖಬೆಲೆ ಓದಿ",
    ],
  },
  {
    id: "guardian",
    icon: Radar,
    name: ["Obstacle alerts", "बाधा चेतावनी", "ಅಡಚಣೆ ಎಚ್ಚರಿಕೆ"],
    detail: [
      "Listen for objects in your path",
      "रास्ते की वस्तुओं की सूचना सुनें",
      "ಮುಂದಿರುವ ವಸ್ತುಗಳ ಸೂಚನೆ ಕೇಳಿ",
    ],
  },
] as const;
const readers = [
  { id: "document", name: ["Read document", "दस्तावेज़ पढ़ें", "ದಾಖಲೆ ಓದಿ"] },
  { id: "shopping", name: ["Read price label", "मूल्य लेबल पढ़ें", "ಬೆಲೆ ಲೇಬಲ್ ಓದಿ"] },
  { id: "nutrition", name: ["Read food label", "खाद्य लेबल पढ़ें", "ಆಹಾರ ಲೇಬಲ್ ಓದಿ"] },
  {
    id: "medicine",
    name: ["Read medicine label", "दवा का लेबल पढ़ें", "ಔಷಧದ ಲೇಬಲ್ ಓದಿ"],
  },
] as const;
function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const l = localStorage.getItem("drishti.language");
    return l === "hi" || l === "kn" ? l : "en";
  });
  const tr = (en: string, hi: string, kn: string) => phrase(lang, en, hi, kn);
  const idx = ({ en: 0, hi: 1, kn: 2 } as const)[lang];
  const [reloadNeeded, setReloadNeeded] = useState(false);
  useEffect(() => {
    const onLoadFailure = () => setReloadNeeded(true);
    window.addEventListener("vite:preloadError", onLoadFailure);
    return () => window.removeEventListener("vite:preloadError", onLoadFailure);
  }, []);
  const [guide, setGuide] = useState(0);
  const [live, setLive] = useState(false),
    [busy, setBusy] = useState(false),
    [guardian, setGuardian] = useState(false);
  const [mode, setMode] = useState<Mode>("scene"),
    [message, setMessage] = useState(""),
    [sound, setSound] = useState(true);
  const [history, setHistory] = useState<
    { title: string; text: string; time: string }[]
  >([]);
  const [largeText, setLargeText] = useState(() => localStorage.getItem("drishti.largeText") === "true");
  const [onlineNotes, setOnlineNotes] = useState(false);
  const [cloud, setCloud] = useState(false);
  const [compact, setCompact] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    epoch = useRef(0),
    locked = useRef(0),
    audio = useRef(true);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeDevice, setActiveDevice] = useState("");
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 });
  const selectedDevice = useRef("");
  const recognition = useSpeechRecognition(lang);
  const [assistant, setAssistant] = useState(false);
  const [counting, setCounting] = useState(false);
  const ledger = useRef<number[]>([]);
  const [countedNotes, setCountedNotes] = useState<number[]>([]);
  const target = useRef(""),
    lastWords = useRef(""),
    line = useRef(0);
  const rate = useRef(Number(localStorage.getItem("drishti.rate")) || 1);
  const vibrate = useRef(localStorage.getItem("drishti.vibration") === "true");
  const brief = useRef(localStorage.getItem("drishti.brief") === "true");
  const lastUtterance = useRef("");
  const savedReading = useRef(""),
    savedPrice = useRef("");
  const banknotePresence = useRef(noteGate());
  const pendingAction = useRef<{ mode: Mode; field?: LabelField } | null>(null);
  const runLatest = useRef<(mode: Mode, field?: LabelField) => Promise<void>>(
    async () => {},
  );

  const speech = (text: string) => {
    if (audio.current && window.speechSynthesis) {
      speechSynthesis.cancel();
      speechSynthesis.resume();
      lastUtterance.current = text;
      const parts = speechLines(text);
      for (const [i, part] of parts.entries()) {
        const u = new SpeechSynthesisUtterance(part.trim());
        u.onstart = () => {
          if (text === lastWords.current) line.current = i;
        };
        u.rate = rate.current;
        u.lang = lang + "-IN";
        speechSynthesis.speak(u);
      }
    }
  };
  const report = (text: string) => {
    lastWords.current = text;
    line.current = 0;
    setMessage(text);
    speech(text);
  };
  function stop() {
    pendingAction.current = null;
    banknotePresence.current = noteGate();
    epoch.current++;
    setAssistant(false);
    setCounting(false);
    target.current = "";
    recognition.stopListening();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setLive(false);
    setTracks([]);
    setGuardian(false);
    setBusy(false);
    setMessage("");
    window.speechSynthesis?.cancel();
  }
  const { stopListening } = recognition;
  useEffect(
    () => () => {
      epoch.current++;
      stream.current?.getTracks().forEach((t) => t.stop());
      window.speechSynthesis?.cancel();
      stopListening();
    },
    [stopListening],
  );
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("drishti.language", lang);
  }, [lang]);
  async function start(token: number) {
    if (
      stream.current &&
      video.current?.readyState &&
      video.current.readyState >= 2
    )
      return;
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        tr(
          "Open Drishti on HTTPS or localhost to use the camera.",
          "कैमरा चलाने के लिए HTTPS या localhost खोलें।",
          "ಕ್ಯಾಮೆರಾಗಾಗಿ HTTPS ಅಥವಾ localhost ಬಳಸಿ.",
        ),
      );
    const feed = await navigator.mediaDevices.getUserMedia({
      video: {
        ...(selectedDevice.current
          ? { deviceId: { exact: selectedDevice.current } }
          : { facingMode: { ideal: "environment" } }),
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    if (token !== epoch.current) {
      feed.getTracks().forEach((t) => t.stop());
      return;
    }
    stream.current = feed;
    const v = video.current!;
    v.srcObject = feed;
    await v.play();
    if (token !== epoch.current) return;
    if (!v.videoWidth || v.readyState < 2)
      throw Error(
        tr(
          "Camera frame unavailable. Try again.",
          "कैमरा फ़्रेम नहीं मिला। फिर प्रयास करें।",
          "ಕ್ಯಾಮೆರಾ ಚಿತ್ರ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
        ),
      );
    feed.getVideoTracks()[0]!.onended = () => {
      if (token === epoch.current || stream.current === feed) {
        stop();
        report(
          tr("Camera disconnected.", "कैमरा बंद हुआ।", "ಕ್ಯಾಮೆರಾ ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ."),
        );
      }
    };
    setLive(true);
    selectedDevice.current =
      feed.getVideoTracks()[0]?.getSettings().deviceId || "";
    setActiveDevice(selectedDevice.current);
    navigator.mediaDevices
      .enumerateDevices?.()
      .then((devices) => {
        if (stream.current === feed)
          setCameras(devices.filter((device) => device.kind === "videoinput"));
      })
      .catch(() => setCameras([]));
  }
  function frame() {
    const v = video.current!,
      c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    return c;
  }
  async function run(action: Mode | "camera", field?: LabelField) {
    if (locked.current) {
      if (action !== "camera") pendingAction.current = { mode: action, field };
      return;
    }
    if (action === "guardian" && guardian) {
      epoch.current++;
      setTracks([]);
      setGuardian(false);
      setMessage("");
      return;
    }
    const token = ++epoch.current;
    locked.current = token;
    setTracks([]);
    setGuardian(false);
    setBusy(true);
    if (action !== "camera") setMode(action);
    try {
      setMessage(tr("Opening camera…", "कैमरा खुल रहा है…", "ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತಿದೆ…"));
      await start(token);
      if (token !== epoch.current) return;
      if (action === "camera") {
        report(
          tr(
            "Camera ready. Show a note or say read this.",
            "कैमरा तैयार है। नोट दिखाएँ या पढ़ें कहें।",
            "ಕ್ಯಾಮೆರಾ ಸಿದ್ಧ. ನೋಟು ತೋರಿಸಿ ಅಥವಾ ಓದಿ ಎಂದು ಹೇಳಿ.",
          ),
        );
        return;
      }
      if (action === "guardian") {
        setGuardian(true);
        report(
          target.current
            ? tr("Finding ", "खोज रहे हैं ", "ಹುಡುಕಲಾಗುತ್ತಿದೆ ") + target.current
            : tr("Obstacle alerts on.", "बाधा चेतावनी चालू।", "ಅಡಚಣೆ ಎಚ್ಚರಿಕೆ ಆನ್."),
        );
      }
      const track = obstacleTracker();
      let previous = "",
        last = 0;
      do {
        if (token !== epoch.current) break;
        if (action !== "guardian" || !last)
          setMessage(
            action === "guardian"
              ? tr(
                  "Monitoring the camera…",
                  "कैमरा निगरानी चालू…",
                  "ಕ್ಯಾಮೆರಾ ಗಮನಿಸುತ್ತಿದೆ…",
                )
              : tr("Analyzing frame…", "चित्र की जाँच…", "ಚಿತ್ರ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"),
          );
        const c =
          action === "guardian" || action === "scene"
            ? frame()
            : await steadyFrame(frame, () => token === epoch.current);
        if (token !== epoch.current) break;
        let growingAhead = false;
        let result =
          action === "scene" || action === "guardian"
            ? await describe(
                c,
                lang,
                action === "guardian",
                action === "guardian" ? target.current : undefined,
                (objects) => {
                  if (action === "guardian" && token === epoch.current) {
                    const seen = track(objects, c.width, c.height);
                    setTracks(seen);
                    growingAhead = seen.some(
                      (t) =>
                        t.approaching &&
                        t.w * t.h > 0.1 &&
                        t.x + t.w > 0.4 &&
                        t.x < 0.6,
                    );
                  }
                },
              )
            : await readFrame(c, action, lang, onlineNotes);
        if (token !== epoch.current) break;
        if (growingAhead && !target.current && !brief.current)
          result += tr(
            ". An object ahead is taking up more of the view.",
            ". सामने की वस्तु बड़ी दिख रही है।",
            ". ಮುಂದಿನ ವಸ್ತು ಚಿತ್ರದಲ್ಲಿ ದೊಡ್ಡದಾಗಿ ಕಾಣುತ್ತಿದೆ.",
          );
        if (
          cloud &&
          (action === "scene" || readers.some((r) => r.id === action))
        ) {
          try {
            const response = await fetch(
              (import.meta.env.VITE_API_BASE_URL || "") + "/api/vision",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mode: action,
                  image: c.toDataURL("image/jpeg", 0.8),
                  language: lang,
                }),
                signal: AbortSignal.timeout(25000),
              },
            );
            if (!response.ok) throw Error();
            const data = await response.json();
            if (!data.spokenSummary) throw Error();
            result = data.spokenSummary;
          } catch {
            result =
              tr("Cloud unavailable. ", "क्लाउड उपलब्ध नहीं है। ", "ಕ್ಲೌಡ್ ಲಭ್ಯವಿಲ್ಲ. ") +
              (result ||
                tr(
                  "No objects recognized.",
                  "वस्तु नहीं पहचानी गई।",
                  "ವಸ್ತು ಗುರುತಿಸಲಾಗಲಿಲ್ಲ.",
                ));
          }
          if (token !== epoch.current) break;
        }
        if (
          action !== "guardian" &&
          action !== "scene" &&
          action !== "currency"
        ) {
          const price = labelField(result, "price");
          if (price) savedPrice.current = price;
          savedReading.current = result;
          if (field)
            result =
              labelField(result, field) ||
              tr(
                "I could not read that field. Bring the label closer.",
                "यह जानकारी स्पष्ट नहीं है। लेबल पास लाएँ।",
                "ಆ ವಿವರ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಲೇಬಲ್ ಹತ್ತಿರ ತೋರಿಸಿ.",
              );
        }
        const text =
          result ||
          (action === "scene"
            ? tr(
                "No objects recognized. Try another angle.",
                "वस्तु नहीं पहचानी गई। कोण बदलें।",
                "ವಸ್ತು ಗುರುತಿಸಲಾಗಲಿಲ್ಲ. ಕೋನ ಬದಲಿಸಿ.",
              )
            : "");
        if (
          text &&
          ((text !== previous && Date.now() - last > 1800) ||
            Date.now() - last > 9000)
        ) {
          const output =
            action === "guardian" && !target.current
              ? tr("Possible obstacle. ", "संभावित बाधा। ", "ಅಡಚಣೆ ಇರಬಹುದು. ") +
                text
              : text;
          if (action === "guardian" && vibrate.current)
            navigator.vibrate?.(100);
          report(output);
          setHistory((h) =>
            [
              {
                title: [...modes, ...readers].find((m) => m.id === action)!
                  .name[idx],
                text: output,
                time: new Date().toLocaleTimeString(lang, {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
              ...h,
            ].slice(0, 8),
          );
          last = Date.now();
          previous = text;
        }
        if (!text) previous = "";
        if (action === "guardian") {
          if (pendingAction.current) break;
          if (locked.current === token) locked.current = 0;
          setBusy(false);
          await new Promise((r) => setTimeout(r, 180));
        }
      } while (action === "guardian" && token === epoch.current);
    } catch (err) {
      if (token === epoch.current) {
        if (!video.current?.videoWidth) stop();
        setTracks([]);
        setGuardian(false);
        report(
          err instanceof DOMException && err.name === "NotAllowedError"
            ? tr(
                "Camera access was denied. Allow camera access in your browser settings and try again.",
                "ब्राउज़र की सेटिंग में कैमरा अनुमति देकर फिर प्रयास करें।",
                "ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ನಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
              )
            : tr(
                "Could not complete the action. ",
                "कार्य पूरा नहीं हुआ। ",
                "ಕಾರ್ಯ ಪೂರ್ಣವಾಗಲಿಲ್ಲ. ",
              ) + (err instanceof Error ? err.message : typeof err === "string" ? err : ""),
        );
      }
    } finally {
      if (locked.current === token) locked.current = 0;
      if (token === epoch.current) setBusy(false);
      const next = pendingAction.current;
      if (next && !locked.current) {
        pendingAction.current = null;
        void runLatest.current(next.mode, next.field);
      }
    }
  }
  useEffect(() => {
    runLatest.current = run;
  });
  async function offlineReport(prepare = false) {
    try {
      if (prepare)
        setMessage(
          tr(
            "Downloading camera tools…",
            "कैमरा उपकरण डाउनलोड हो रहे हैं…",
            "ಕ್ಯಾಮೆರಾ ಸಾಧನಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…",
          ),
        );
      const ready = await offlineTools(lang, prepare);
      const status = (ok: boolean) =>
        ok ? tr("ready", "तैयार", "ಸಿದ್ಧ") : tr("unavailable", "अनुपलब्ध", "ಲಭ್ಯವಿಲ್ಲ");
      report(
        [
          tr("Banknotes", "नोट", "ನೋಟು") + " " + status(ready.notes),
          tr("Objects", "वस्तुएँ", "ವಸ್ತುಗಳು") + " " + status(ready.objects),
          tr("Text", "पाठ", "ಪಠ್ಯ") + " " + status(ready.text),
          tr(
            "Offline voice commands depend on your browser.",
            "ऑफ़लाइन आवाज़ आपके ब्राउज़र पर निर्भर है।",
            "ಆಫ್‌ಲೈನ್ ಧ್ವನಿ ಆದೇಶಗಳು ಬ್ರೌಸರ್ ಮೇಲೆ ಅವಲಂಬಿತ.",
          ),
        ].join(". "),
      );
    } catch {
      report(
        tr(
          "Offline download unavailable. Check storage and connection.",
          "डाउनलोड नहीं हुआ। संग्रह और इंटरनेट जाँचें।",
          "ಡೌನ್‌ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಸಂಗ್ರಹ ಮತ್ತು ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.",
        ),
      );
    }
  }
  const reportScan = useEffectEvent(report);
  useEffect(() => {
    if (!live || busy || guardian) return;
    let cancelled = false,
      timer: ReturnType<typeof setTimeout>;
    const accept = banknotePresence.current;
    let poorFrames = 0,
      previousHint = "";
    let failedScans = 0;
    let worker: Worker | null = null;
    if (typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap === "function") {
      try {
        worker = new Worker(new URL("./note.worker.ts", import.meta.url), {
          type: "module",
        });
      } catch {
        // Embedded browsers can disable workers while allowing local inference.
      }
    }
    async function detectNote() {
      const c = await steadyFrame(frame, () => !cancelled && !locked.current);
      if (cancelled || locked.current) return null;
      async function localScan() {
        const { matchNote } = await import("./banknotes");
        const value = await matchNote(c);
        if (value || cancelled || typeof createImageBitmap !== "function") return value;
        const { straightenNote } = await import("./noteCrop");
        const crop = straightenNote(c);
        return crop ? readBankPrint(await createImageBitmap(crop), lang, c) : null;
      }
      if (!worker) return localScan();
      const image = await createImageBitmap(c);
      if (cancelled) {
        image.close();
        return null;
      }
      return new Promise<string | null>((resolve, reject) => {
        const activeWorker = worker!;
        const retryLocally = () => {
          activeWorker.terminate();
          worker = null;
          if (cancelled) resolve(null);
          else localScan().then(resolve, reject);
        };
        activeWorker.onmessage = ({ data }) => {
          if (data.error) retryLocally();
          else if (data.print) readBankPrint(data.print, lang, c).then(resolve, reject);
          else resolve(data.amount);
        };
        activeWorker.onerror = retryLocally;
        activeWorker.onmessageerror = retryLocally;
        activeWorker.postMessage(image, [image]);
      });
    }
    async function scan() {
      try {
        const preview = video.current;
        if (cancelled || locked.current || !preview || preview.readyState < 2 ||
            !preview.videoWidth || !preview.videoHeight) return;
        const amount = await detectNote();
        failedScans = 0;
        if (cancelled || locked.current) return;
        if (!amount) {
          const hint = exposureHint(frame());
          poorFrames = hint && hint === previousHint ? poorFrames + 1 : 0;
          previousHint = hint || "";
          if (poorFrames === 4 && !window.speechSynthesis?.speaking)
            reportScan(
              hint === "dark"
                ? phrase(lang,
                    "More light needed.",
                    "ज़्यादा रोशनी चाहिए।",
                    "ಹೆಚ್ಚಿನ ಬೆಳಕು ಬೇಕು.",
                  )
                : hint === "bright"
                  ? phrase(lang,
                      "Tilt the camera away from the light.",
                      "कैमरा रोशनी से दूर घुमाएँ।",
                      "ಕ್ಯಾಮೆರಾವನ್ನು ಬೆಳಕಿನಿಂದ ದೂರ ತಿರುಗಿಸಿ.",
                    )
                  : phrase(lang,
                      "Hold the camera steady.",
                      "कैमरा स्थिर रखें।",
                      "ಕ್ಯಾಮೆರಾವನ್ನು ಸ್ಥಿರವಾಗಿ ಹಿಡಿಯಿರಿ.",
                    ),
            );
        } else {
          poorFrames = 0;
          previousHint = "";
        }
        const value = accept(amount);
        if (value) {
          if (counting) {
            ledger.current.push(Number(value));
            setCountedNotes([...ledger.current]);
          }
          const summary =
            value +
            phrase(lang, " rupees", " रुपये", " ರೂಪಾಯಿ") +
            (counting
              ? phrase(lang, ". Total ", ". कुल ", ". ಒಟ್ಟು ") +
                ledger.current.reduce((a, b) => a + b, 0)
              : "");
          reportScan(summary);
          setHistory((h) =>
            [
              {
                title: modes[2]!.name[idx],
                text: summary,
                time: new Date().toLocaleTimeString(lang),
              },
              ...h,
            ].slice(0, 8),
          );
        }
      } catch (error) {
        if (cancelled) return;
        failedScans++;
        if (failedScans === 3) {
          const message = phrase(lang,
            "Automatic note scanning is unavailable. You can still use the other vision tools.",
            "स्वचालित नोट स्कैन उपलब्ध नहीं है। दूसरे उपकरण इस्तेमाल कर सकते हैं।",
            "ಸ್ವಯಂಚಾಲಿತ ನೋಟು ಸ್ಕ್ಯಾನ್ ಲಭ್ಯವಿಲ್ಲ. ಇತರ ಸಾಧನಗಳನ್ನು ಬಳಸಬಹುದು.",
          );
          reportScan(message);
          const detail = error instanceof Error ? error.message : typeof error === "string" ? error : "";
          if (detail) setMessage(message + " (" + detail + ")");
        }
      } finally {
        if (!cancelled) timer = setTimeout(scan, Math.min(10000, 700 * 2 ** Math.min(failedScans, 4)));
      }
    }
    timer = setTimeout(scan, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      worker?.terminate();
    };
  }, [live, busy, guardian, counting, lang, idx]);
  function startCounting() {
    if (counting) return;
    banknotePresence.current = noteGate();
    ledger.current = [];
    setCountedNotes([...ledger.current]);
    setCounting(true);
    if (guardian) void run("guardian");
    else if (!live) void run("camera");
    report(tr("Show one note at a time.", "एक समय में एक नोट दिखाएँ।", "ಒಂದೊಂದೇ ನೋಟು ತೋರಿಸಿ."));
  }
  function cashTotal() {
    return ledger.current.reduce((sum, value) => sum + value, 0);
  }
  function undoNote() {
    ledger.current.pop();
    setCountedNotes([...ledger.current]);
    report(tr("Total ", "कुल ", "ಒಟ್ಟು ") + cashTotal());
  }
  function voice() {
    if (assistant) {
      recognition.stopListening();
      setAssistant(false);
      return;
    }
    setAssistant(true);
    recognition.startListening(lang, true, (error) => {
      setAssistant(false);
      report(error);
    });
    if (!live) void run("camera");
  }
  useEffect(() => {
    recognition._setOnResult((raw) => {
      const text = raw.toLowerCase().trim();
      if (
        window.speechSynthesis?.speaking &&
        lastUtterance.current.toLowerCase().includes(text)
      )
        return;
      if (/stop talking|stop speaking|quiet|चुप|ಮೌನ/.test(text)) {
        window.speechSynthesis?.cancel();
        return;
      }
      if (/online notes on|online notes off|ऑनलाइन नोट (चालू|बंद)|ಆನ್‌ಲೈನ್ ನೋಟು (ಆನ್|ಆಫ್)/.test(text)) {
        const enabled = !/off|बंद|ಆಫ್/.test(text);
        setOnlineNotes(enabled);
        report(enabled ? tr("Online second opinion on for requested scans.", "ऑनलाइन जाँच चालू।", "ಆನ್‌ಲೈನ್ ಪರಿಶೀಲನೆ ಆನ್.") :
          tr("Online second opinion off.", "ऑनलाइन जाँच बंद।", "ಆನ್‌ಲೈನ್ ಪರಿಶೀಲನೆ ಆಫ್."));
        return;
      }
      if (/stop camera|end session|कैमरा बंद|ಕ್ಯಾಮೆರಾ ನಿಲ್ಲಿಸು/.test(text)) {
        stop();
        return;
      }
      if (/stop|बंद|ನಿಲ್ಲಿಸು/.test(text) && !/vibration|कंपन|ಕಂಪನ/.test(text)) {
        pendingAction.current = null;
        target.current = "";
        epoch.current++;
        setGuardian(false);
        setTracks([]);
        setBusy(false);
        setCounting(false);
        report(
          tr(
            "Automatic note scanning.",
            "नोट पहचान चालू।",
            "ನೋಟು ಗುರುತಿಸುವಿಕೆ ಆನ್.",
          ),
        );
        return;
      }
      if (/pause|विराम|ವಿರಾಮ/.test(text)) {
        window.speechSynthesis?.pause();
        return;
      }
      if (/continue|resume|जारी|ಮುಂದುವರಿ/.test(text)) {
        window.speechSynthesis?.resume();
        return;
      }
      if (/repeat.*line|next line|अगली पंक्ति|ಮುಂದಿನ ಸಾಲು/.test(text)) {
        const lines = speechLines(lastWords.current);
        if (!/repeat/.test(text))
          line.current = Math.min(line.current + 1, lines.length - 1);
        speech(lines[line.current] || lastWords.current);
        return;
      }
      if (/last price|last sign|पिछला मूल्य|ಹಿಂದಿನ ಬೆಲೆ/.test(text)) {
        speech(
          (/price|मूल्य|ಬೆಲೆ/.test(text)
            ? savedPrice.current
            : savedReading.current) ||
            tr("No recent reading.", "कोई हालिया पठन नहीं।", "ಇತ್ತೀಚಿನ ಓದು ಇಲ್ಲ."),
        );
        return;
      }
      if (/repeat|दोहरा|ಮತ್ತೆ/.test(text)) {
        speech(lastWords.current);
        return;
      }
      if (/count cash|गिनो|ಎಣಿಸು/.test(text)) {
        startCounting();
        return;
      }
      if (/undo|वापस|ರದ್ದು/.test(text)) {
        undoNote();
        return;
      }
      if (/cash total|how much cash|कुल रकम|ಒಟ್ಟು ಹಣ/.test(text)) {
        report(tr("Total ", "कुल ", "ಒಟ್ಟು ") + cashTotal());
        return;
      }
      if (/faster|slower|तेज़|धीरे|ವೇಗ|ನಿಧಾನ/.test(text)) {
        rate.current = /slower|धीरे|ನಿಧಾನ/.test(text) ? 0.8 : 1.25;
        localStorage.setItem("drishti.rate", String(rate.current));
        report(tr("Speed updated.", "गति बदली।", "ವೇಗ ಬದಲಾಯಿತು."));
        return;
      }
      if (/find|खोज|ಹುಡುಕ/.test(text)) {
        const label = /chair|कुर्सी|ಕುರ್ಚಿ/.test(text)
          ? "chair"
          : /bottle|बोतल|ಬಾಟಲಿ/.test(text)
            ? "bottle"
            : /person|व्यक्ति|ವ್ಯಕ್ತಿ/.test(text)
              ? "person"
              : /book|किताब|ಪುಸ್ತಕ/.test(text)
                ? "book"
                : null;
        if (label) {
          target.current = label;
          if (!guardian) void run("guardian");
          else report(tr("Finding ", "खोज रहे हैं ", "ಹುಡುಕಲಾಗುತ್ತಿದೆ ") + label);
        } else
          report(
            tr(
              "Try find my chair, bottle, book or a person.",
              "कुर्सी, बोतल या किताब खोजें।",
              "ಕುರ್ಚಿ, ಬಾಟಲಿ ಅಥವಾ ಪುಸ್ತಕ ಹುಡುಕಿ.",
            ),
          );
        return;
      }
      if (/what mode|current mode|कौन सा मोड|ಸ್ಥಿತಿ/.test(text)) {
        speech(
          guardian
            ? tr("Obstacle detection", "बाधा पहचान", "ಅಡಚಣೆ ಗುರುತಿಸುವಿಕೆ")
            : counting
              ? tr("Cash counting", "नोट गिनना", "ನೋಟು ಎಣಿಕೆ")
              : tr("Automatic note scanning", "नोट पहचान", "ನೋಟು ಗುರುತಿಸುವಿಕೆ"),
        );
        return;
      }
      if (/save (this|result)|सहेजें|ಉಳಿಸಿ/.test(text)) {
        if (lastWords.current) {
          localStorage.setItem("drishti.saved", lastWords.current);
          speech(tr("Result saved.", "परिणाम सहेजा गया।", "ಫಲಿತಾಂಶ ಉಳಿಸಲಾಗಿದೆ."));
        }
        return;
      }
      if (/saved result|सहेजा परिणाम|ಉಳಿಸಿದ ಫಲಿತಾಂಶ/.test(text)) {
        speech(
          localStorage.getItem("drishti.saved") ||
            tr("No saved result.", "कोई सहेजा परिणाम नहीं।", "ಉಳಿಸಿದ ಫಲಿತಾಂಶ ಇಲ್ಲ."),
        );
        return;
      }
      if (
        /language|भाषा|ಭಾಷೆ/.test(text) ||
        /switch to (english|hindi|kannada)/.test(text)
      ) {
        const language = /kannada|कन्नड़|ಕನ್ನಡ/.test(text)
          ? "kn"
          : /hindi|हिन्दी|हिंदी|ಹಿಂದಿ/.test(text)
            ? "hi"
            : "en";
        setLang(language);
        recognition.stopListening();
        recognition.startListening(language, true);
        return;
      }
      if (/vibration|कंपन|ಕಂಪನ/.test(text)) {
        vibrate.current = !/off|बंद|ಬೇಡ/.test(text);
        localStorage.setItem("drishti.vibration", String(vibrate.current));
        speech(
          vibrate.current
            ? tr("Vibration on", "कंपन चालू", "ಕಂಪನ ಆನ್")
            : tr("Vibration off", "कंपन बंद", "ಕಂಪನ ಆಫ್"),
        );
        return;
      }
      if (/brief|detailed alerts|संक्षिप्त|ಸಂಕ್ಷಿಪ್ತ/.test(text)) {
        brief.current = !/detailed/.test(text);
        localStorage.setItem("drishti.brief", String(brief.current));
        speech(
          brief.current
            ? tr("Brief alerts", "संक्षिप्त चेतावनी", "ಸಂಕ್ಷಿಪ್ತ ಎಚ್ಚರಿಕೆ")
            : tr("Detailed alerts", "विस्तृत चेतावनी", "ವಿವರವಾದ ಎಚ್ಚರಿಕೆ"),
        );
        return;
      }
      if (/offline|ऑफलाइन|ಆಫ್‌ಲೈನ್/.test(text)) {
        void offlineReport(/prepare|download|तैयार|ಸಿದ್ಧ/.test(text));
        return;
      }
      if (/help|what can i say|सहायता|ಸಹಾಯ/.test(text)) {
        speech(
          tr(
            "Say read this, open live detection, find my chair, count cash, or repeat.",
            "पढ़ें, बाधा पहचान, कुर्सी खोजें या दोहराएँ कहें।",
            "ಓದಿ, ಅಡಚಣೆ ಗುರುತಿಸಿ, ಕುರ್ಚಿ ಹುಡುಕಿ ಅಥವಾ ಮತ್ತೆ ಹೇಳಿ.",
          ),
        );
        return;
      }
      const field = /expiry|expiration|समाप्ति|ಮುಕ್ತಾಯ/.test(text)
        ? "expiry"
        : /printed price|what.*price|कीमत|ಬೆಲೆ/.test(text)
          ? "price"
          : null;
      const labelMode = field
        ? "shopping"
        : /medicine|दवा|ಔಷಧ/i.test(text)
          ? "medicine"
          : /nutrition|food label|खाद्य|ಆಹಾರ/i.test(text)
            ? "nutrition"
            : /shopping|price|मूल्य|ಬೆಲೆ/i.test(text)
              ? "shopping"
              : /document|दस्तावेज़|ದಾಖಲೆ/i.test(text)
                ? "document"
                : null;
      const action =
        labelMode ??
        (/note|currency|rupee|नोट|रुपय|ನೋಟು|ರೂಪಾಯಿ/i.test(text)
          ? "currency"
          : /read|text|पढ़|पढ़|ಓದ/i.test(text)
            ? "read"
            : /live detection|obstacle|alert|guardian|बाधा|ಅಡಚಣೆ/i.test(text)
              ? "guardian"
              : /scene|describe|around|see|दृश्य|आसपास|ದೃಶ್ಯ|ಸುತ್ತ/i.test(text)
                ? "scene"
                : null);
      if (action === "guardian") target.current = "";
      if (action === "guardian" && guardian) {
        report(tr("Obstacle alerts on.", "बाधा चेतावनी चालू।", "ಅಡಚಣೆ ಎಚ್ಚರಿಕೆ ಆನ್."));
        return;
      }
      if (action) void run(action, field ?? undefined);
      else
        report(
          tr(
            "Try “describe scene” or “read text”.",
            "“दृश्य बताएँ” या “पढ़ें” बोलें।",
            "“ದೃಶ್ಯ ವಿವರಿಸಿ” ಅಥವಾ “ಓದಿ” ಎಂದು ಹೇಳಿ.",
          ),
        );
    });
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        recognition.stopListening();
        setAssistant(false);
        window.speechSynthesis?.cancel();
      }
      if (e.code === "Space" && e.target === document.body && !busy) {
        e.preventDefault();
        voice();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const cameraTitle = tr("Camera view", "कैमरा दृश्य", "ಕ್ಯಾಮೆರಾ ನೋಟ");
  const guides = [
    { label: tr("Read", "पढ़ें", "ಓದಿ"), quote: tr("A printed page can have a voice.", "एक पन्ना भी बोल सकता है।", "ಮುದ್ರಿತ ಪುಟಕ್ಕೂ ಧ್ವನಿ ಇದೆ."), tip: tr("Hold a printed page in view and say “read this”.", "पन्ना कैमरे के सामने रखकर “पढ़ें” कहें।", "ಪುಟವನ್ನು ಕ್ಯಾಮೆರಾ ಮುಂದೆ ಹಿಡಿದು “ಓದಿ” ಎಂದು ಹೇಳಿ.") },
    { label: tr("Count", "गिनें", "ಎಣಿಸಿ"), quote: tr("One note at a time. One total you can hear.", "एक बार में एक नोट। कुल रकम सुनें।", "ಒಂದೊಂದೇ ನೋಟು. ಒಟ್ಟು ಮೊತ್ತವನ್ನು ಆಲಿಸಿ."), tip: tr("Show one banknote, wait for its value, then move it out of view before the next.", "एक नोट दिखाएँ, रकम सुनें और अगला नोट दिखाने से पहले इसे हटाएँ।", "ಒಂದು ನೋಟು ತೋರಿಸಿ, ಮೌಲ್ಯ ಕೇಳಿ, ಮುಂದಿನ ನೋಟು ತೋರಿಸುವ ಮೊದಲು ಅದನ್ನು ತೆಗೆಯಿರಿ.") },
    { label: tr("Explore", "पहचानें", "ಗುರುತಿಸಿ"), quote: tr("An ordinary room has a story to tell.", "हर कमरे की अपनी कहानी है।", "ಪ್ರತಿ ಕೋಣೆಗೂ ಒಂದು ಕಥೆ ಇದೆ."), tip: tr("Point the camera at a familiar object to hear what Drishti recognizes.", "पहचानी हुई वस्तु पर कैमरा रखें और उसका विवरण सुनें।", "ಪರಿಚಿತ ವಸ್ತುವಿನ ಕಡೆಗೆ ಕ್ಯಾಮೆರಾ ಹಿಡಿದು ವಿವರಣೆ ಕೇಳಿ.") },
  ];
  const example = guides[guide]!;
  return (
    <>
      <a className="skip-link" href="#workspace">{tr("Skip to camera", "कैमरे पर जाएँ", "ಕ್ಯಾಮೆರಾಗೆ ಹೋಗಿ")}</a>
      <header>
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          <strong>Drishti</strong>
        </div>
        <nav className="section-links" aria-label={tr("Workspace navigation", "कार्यक्षेत्र नेविगेशन", "ಕಾರ್ಯಕ್ಷೇತ್ರ ನ್ಯಾವಿಗೇಷನ್")}>
          <a href="#workspace">{cameraTitle}</a>
          <a href="#guide">{tr("Quick guide", "त्वरित गाइड", "ತ್ವರಿತ ಮಾರ್ಗದರ್ಶಿ")}</a>
          <a href="#results">{tr("Results", "परिणाम", "ಫಲಿತಾಂಶಗಳು")}</a>
        </nav>
        <div className="preferences">
          <label>
            <Languages size={19} />
            <select
              aria-label={tr("Language", "भाषा", "ಭಾಷೆ")}
              value={lang}
              disabled={busy}
              onChange={(e) => {
                if (guardian) {
                  epoch.current++;
                  setTracks([]);
                  setGuardian(false);
                }
                recognition.stopListening();
                setMessage("");
                setLang(e.target.value as Lang);
                if (assistant) recognition.startListening(e.target.value, true);
              }}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="kn">ಕನ್ನಡ</option>
            </select>
          </label>
          <button
            aria-label={tr("Spoken output", "आवाज़", "ಧ್ವನಿ")}
            aria-pressed={sound}
            onClick={() => {
              audio.current = !sound;
              setSound(!sound);
              if (sound) window.speechSynthesis?.cancel();
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
            <span>
              {sound
                ? tr("Audio on", "ऑडियो चालू", "ಧ್ವನಿ ಆನ್")
                : tr("Audio off", "ऑडियो बंद", "ಧ್ವನಿ ಆಫ್")}
            </span>
          </button>
        </div>
      </header>
      <main className={[compact && "compact", largeText && "large-text"].filter(Boolean).join(" ")}>
        {reloadNeeded && <div role="alert" className="panel panelhead">
          <span>{tr("A tool could not load. If you are counting cash, finish recording your total before reloading.", "उपकरण लोड नहीं हुआ। रीलोड करने से पहले कुल रकम लिख लें।", "ಸಾಧನ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಮರುಲೋಡ್ ಮಾಡುವ ಮೊದಲು ಒಟ್ಟು ಮೊತ್ತ ದಾಖಲಿಸಿ.")}</span>
          <button onClick={() => window.location.reload()}>{tr("Reload workspace", "रीलोड करें", "ಮರುಲೋಡ್ ಮಾಡಿ")}</button>
        </div>}
        <div className="opening"><div>
          <h1>{tr("Vision workspace", "दृष्टि कार्यक्षेत्र", "ದೃಷ್ಟಿ ಕಾರ್ಯಕ್ಷೇತ್ರ")}</h1>
        <p className="intro">
          {tr(
            "Start the assistant, then show a note or say “read this”.",
            "आसपास की वस्तुएँ पहचानें, लिखावट पढ़ें और नोट का मूल्य सुनें।",
            "ಸುತ್ತಲಿನ ವಸ್ತುಗಳನ್ನು ಗುರುತಿಸಿ, ಅಕ್ಷರಗಳನ್ನು ಓದಿ ಮತ್ತು ನೋಟಿನ ಮುಖಬೆಲೆ ಕೇಳಿ.",
          )}
        </p>
        </div><a className="guide-link" href="#guide">{tr("Explore the quick guide", "त्वरित गाइड देखें", "ತ್ವರಿತ ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ")} <ChevronRight size={17}/></a></div>
        <div className="workspace" id="workspace" tabIndex={-1}>
          <section className="panel">
            <div className="panelhead">
              <h2>
                <Camera />
                {cameraTitle}
              </h2>
              <span className={"status " + (live ? "live" : "")}>
                {live ? tr("Live", "चालू", "ಲೈವ್") : tr("Standby", "तैयार", "ಸಿದ್ಧ")}
              </span>
            </div>
            <div className={"view " + (live ? "active" : "")}>
              <video
                ref={video}
                onResize={({ currentTarget }) => setVideoSize({ width: currentTarget.videoWidth, height: currentTarget.videoHeight })}
                muted
                autoPlay
                playsInline
                aria-label={cameraTitle}
              />
              {guardian && videoSize.width > 0 && (
                <svg
                  aria-hidden="true"
                  className="tracks"
                  viewBox={`0 0 ${videoSize.width} ${videoSize.height}`}
                >
                  {tracks.map((obj) => {
                    const { width, height } = videoSize;
                    return (
                      <g key={obj.id}>
                        <rect
                          x={obj.x * width}
                          y={obj.y * height}
                          width={obj.w * width}
                          height={obj.h * height}
                        />
                        <text
                          x={obj.x * width + 4}
                          y={Math.max(24, obj.y * height + 24)}
                        >
                          {obj.name} #{obj.id}
                          {obj.approaching ? " ↑" : ""}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
              {!live && (
                <div className="idle">
                  <div className="lens">
                    <Aperture size={50} />
                  </div>
                  <h3>{tr("Camera is off", "कैमरा बंद है", "ಕ್ಯಾಮೆರಾ ಆಫ್ ಆಗಿದೆ")}</h3>
                  <p>
                    {tr(
                      "Start your camera to see a live view.",
                      "लाइव दृश्य के लिए कैमरा चालू करें।",
                      "ಲೈವ್ ನೋಟಕ್ಕಾಗಿ ಕ್ಯಾಮೆರಾ ಆರಂಭಿಸಿ.",
                    )}
                  </p>
                </div>
              )}
            </div>
            {live && cameras.length > 1 && (
              <label className="device">
                {tr("Camera", "कैमरा", "ಕ್ಯಾಮೆರಾ")}
                <select
                  value={activeDevice}
                  disabled={busy}
                  onChange={(e) => {
                    selectedDevice.current = e.target.value;
                    stop();
                    void run("camera");
                  }}
                >
                  {cameras.map((device, i) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || String(i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="controls">
              <button
                className="primary"
                disabled={!live && busy}
                onClick={() => (live ? stop() : voice())}
              >
                {live ? <CircleStop /> : <Camera />}
                {live
                  ? tr("Stop camera", "कैमरा रोकें", "ಕ್ಯಾಮೆರಾ ನಿಲ್ಲಿಸಿ")
                  : tr(
                      "Start hands-free assistant",
                      "कैमरा चालू करें",
                      "ಕ್ಯಾಮೆರಾ ಆರಂಭಿಸಿ",
                    )}
              </button>
              <button aria-pressed={assistant} onClick={voice}>
                <Mic />
                {assistant
                  ? recognition.listening
                    ? tr("Listening", "सुन रहा है", "ಕೇಳುತ್ತಿದೆ")
                    : tr(
                        "Reconnecting microphone",
                        "माइक्रोफ़ोन फिर जुड़ रहा है",
                        "ಮೈಕ್ರೊಫೋನ್ ಮರುಸಂಪರ್ಕ",
                      )
                  : tr("Voice command", "आवाज़ से चलाएँ", "ಧ್ವನಿ ಆದೇಶ")}
              </button>
            </div>
            <p className="hint">
              {tr(
                "Hold one note in view. Drishti scans automatically and speaks its value.",
                "“दृश्य बताएँ” या “पढ़ें” बोलें।",
                "“ದೃಶ್ಯ ವಿವರಿಸಿ” ಅಥವಾ “ಓದಿ” ಎಂದು ಹೇಳಿ.",
              )}
            </p>
          </section>
          <section className="panel tools">
            <div className="panelhead">
              <h2>
                <ScanEye />
                {tr("Vision tools", "दृष्टि उपकरण", "ದೃಷ್ಟಿ ಸಾಧನಗಳು")}
              </h2>
            </div>
            <div className="toolset">
              {modes.map(({ id, icon: Icon, name, detail }) => (
                <button
                  key={id}
                  disabled={busy}
                  className={"tool " + id + (mode === id ? " selected" : "")}
                  onClick={() => void run(id)}
                >
                  <i>
                    <Icon />
                  </i>
                  <span>
                    <b>
                      {id === "guardian" && guardian
                        ? tr("Stop alerts", "चेतावनी रोकें", "ಎಚ್ಚರಿಕೆ ನಿಲ್ಲಿಸಿ")
                        : name[idx]}
                    </b>
                    <small>{detail[idx]}</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
            <NotePhoto lang={lang} onlineNotes={onlineNotes} onResult={text => {
              report(text);
              setHistory(items => [{ title: modes[2]!.name[idx], text, time: new Date().toLocaleTimeString(lang) }, ...items].slice(0, 8));
            }} />
            <label className="cloud"><input type="checkbox" checked={onlineNotes} onChange={e => setOnlineNotes(e.target.checked)} />
              {tr("Send an unclear note image for an online second opinion when I use Identify note or Scan a note photo.", "नोट पहचानते समय अस्पष्ट तस्वीर की ऑनलाइन जाँच करें।", "ನೋಟು ಗುರುತಿಸುವಾಗ ಅಸ್ಪಷ್ಟ ಚಿತ್ರದ ಆನ್‌ಲೈನ್ ಪರಿಶೀಲನೆ ಮಾಡಿ.")}
            </label>
          </section>
        </div>
        <section className="field-guide" id="guide">
          <div className="guide-heading"><h2>{tr("Quick guide", "त्वरित गाइड", "ತ್ವರಿತ ಮಾರ್ಗದರ್ಶಿ")}</h2>
            <div className="guide-options">{guides.map((item, i) => <button key={i} aria-pressed={guide === i} onClick={() => setGuide(i)}>{item.label}</button>)}</div>
          </div>
          <div key={guide} className="guide-page" aria-live="polite">
            <blockquote>“{example.quote}”</blockquote><p>{example.tip}</p>
          </div>
          <button className="guide-start" disabled={busy || (guide === 1 && counting)} onClick={() => guide === 1 ? startCounting() : void run(guide === 0 ? "read" : "scene")}>{[tr("Read a page", "पन्ना पढ़ें", "ಪುಟ ಓದಿ"), tr("Start counting", "गिनती शुरू करें", "ಎಣಿಕೆ ಆರಂಭಿಸಿ"), tr("Describe the scene", "दृश्य का वर्णन करें", "ದೃಶ್ಯ ವಿವರಿಸಿ")][guide]} <ChevronRight size={18}/></button>
        </section>
        <section className="cash-strip panel">
          <div><Banknote aria-hidden="true"/><h2>{tr("Cash counter", "नोट गिनें", "ನೋಟು ಎಣಿಕೆ")}</h2></div>
          {counting ? <>
            <strong>{new Intl.NumberFormat(lang + "-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(countedNotes.reduce((sum, value) => sum + value, 0))}</strong>
            <button disabled={countedNotes.length === 0} onClick={undoNote}>{tr("Undo last note", "पिछला नोट हटाएँ", "ಕೊನೆಯ ನೋಟು ರದ್ದು")}</button>
            <button onClick={() => { setCounting(false); report(tr("Final total ", "कुल रकम ", "ಒಟ್ಟು ಹಣ ") + cashTotal()); }}>{tr("Finish count", "गिनती पूरी करें", "ಎಣಿಕೆ ಮುಗಿಸಿ")}</button>
          </> : <button disabled={busy} onClick={startCounting}>{tr("Count cash", "गिनती शुरू करें", "ಎಣಿಕೆ ಆರಂಭಿಸಿ")}</button>}
        </section>
        <details className="panel extra">
          <summary>
            {tr(
              "Document and label readers",
              "दस्तावेज़ और लेबल",
              "ದಾಖಲೆ ಮತ್ತು ಲೇಬಲ್‌ಗಳು",
            )}
          </summary>
          <div className="reader-options">
            {readers.map((r) => (
              <button key={r.id} disabled={busy} onClick={() => void run(r.id)}>
                {r.name[idx]}
              </button>
            ))}
          </div>
        </details>
        <section className="panel output" id="results">
          <div className="panelhead">
            <h2>
              <AudioLines />
              {tr("Recognition log", "पहचान रिकॉर्ड", "ಗುರುತಿಸುವಿಕೆ ದಾಖಲೆ")}
            </h2>
            <button
              className="replay"
              disabled={!history.length || !sound}
              onClick={() => speech(history[0]!.text)}
            >
              <Volume2 />
              {tr("Replay latest", "फिर सुनें", "ಮತ್ತೆ ಕೇಳಿ")}
            </button>
          </div>
          <div role="status" className="feedback">
            {message ||
              recognition.error ||
              (!history.length &&
                tr(
                  "Your camera results will appear here.",
                  "कैमरे के परिणाम यहाँ दिखेंगे।",
                  "ಕ್ಯಾಮೆರಾ ಫಲಿತಾಂಶಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.",
                ))}
          </div>
          {history.map((h, i) => (
            <article key={i}>
              <Radio size={18} />
              <div>
                <b>{h.title}</b>
                <p>{h.text}</p>
              </div>
              <div className="entry-actions"><time>{h.time}</time><button disabled={!sound} aria-label={tr("Replay result", "परिणाम सुनें", "ಫಲಿತಾಂಶ ಕೇಳಿ") + " " + h.time} onClick={() => speech(h.text)}><Volume2 size={18}/></button></div>
            </article>
          ))}
        </section>
        <details className="panel extra">
          <summary>
            {tr("Camera preferences", "कैमरा विकल्प", "ಕ್ಯಾಮೆರಾ ಆಯ್ಕೆಗಳು")}
          </summary>
          <label className="cloud"><input type="checkbox" checked={largeText} onChange={e => {
            setLargeText(e.target.checked);
            localStorage.setItem("drishti.largeText", String(e.target.checked));
          }} />{tr("Large text", "बड़ा टेक्स्ट", "ದೊಡ್ಡ ಅಕ್ಷರಗಳು")}</label>
          <label className="cloud">
            <input
              type="checkbox"
              checked={cloud}
              onChange={(e) => setCloud(e.target.checked)}
            />
            {tr(
              "Send a frame to the backend for detailed scene and label descriptions",
              "दृश्य और लेबल के विस्तृत विवरण के लिए एक चित्र सर्वर को भेजें",
              "ದೃಶ್ಯ ಮತ್ತು ಲೇಬಲ್ ವಿವರಗಳಿಗಾಗಿ ಒಂದು ಚಿತ್ರವನ್ನು ಸರ್ವರ್‌ಗೆ ಕಳುಹಿಸಿ",
            )}
          </label>
        </details>
        <Contacts
          lang={lang}
          capture={() =>
            live && video.current?.readyState && video.current.readyState >= 2
              ? frame()
              : null
          }
          speak={speech}
        />
        <button
          className="compact-toggle"
          aria-pressed={compact}
          onClick={() => setCompact(!compact)}
        >
          {tr("Compact wearable layout", "कॉम्पैक्ट लेआउट", "ಸಣ್ಣ ಪರದೆ ವಿನ್ಯಾಸ")}
        </button>
        <details className="panel extra">
          <summary>
            {tr("Assistant commands", "सहायक आदेश", "ಸಹಾಯಕ ಆದೇಶಗಳು")}
          </summary>
          <p className="feedback">
            {tr(
              "Try “count cash”, “undo last note”, “find my chair”, “repeat”, “pause”, “continue”, “slower”, “brief alerts”, “vibration on”, “save this result”, or “saved result”.",
              "नोट गिनो, कुर्सी खोजें, दोहराएँ, धीरे या सहेजें कहें।",
              "ನೋಟು ಎಣಿಸು, ಕುರ್ಚಿ ಹುಡುಕಿ, ಮತ್ತೆ, ನಿಧಾನ ಅಥವಾ ಉಳಿಸಿ ಎಂದು ಹೇಳಿ.",
            )}
          </p>
          <button onClick={() => void offlineReport(true)}>
            {tr(
              "Prepare offline camera tools",
              "ऑफ़लाइन कैमरा तैयार करें",
              "ಆಫ್‌ಲೈನ್ ಕ್ಯಾಮೆರಾ ಸಿದ್ಧಪಡಿಸಿ",
            )}
          </button>
        </details>
        <footer>
          {tr(
            "Obstacle alerts use apparent object size. Keep using your usual mobility aid.",
            "बाधा चेतावनी वस्तु के दिखने वाले आकार पर आधारित है। अपने चलने के सहायक साधन का उपयोग जारी रखें।",
            "ಅಡಚಣೆ ಎಚ್ಚರಿಕೆ ಕಾಣುವ ಗಾತ್ರವನ್ನು ಆಧರಿಸಿದೆ. ನಿಮ್ಮ ಸಾಮಾನ್ಯ ಚಲನ ಸಹಾಯಕವನ್ನು ಬಳಸುತ್ತಿರಿ.",
          )}
        </footer>
      </main>
    </>
  );
}
export default App;