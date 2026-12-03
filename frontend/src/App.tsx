import { useEffect, useRef, useState } from "react";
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
import { describe, readFrame, phrase, type Lang, type Mode } from "./vision";
import { useSpeechRecognition } from "./hooks/useSpeechRecognition";

import { Contacts } from "./components/Contacts";
import { obstacleTracker, type Track } from "./tracking";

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
  const [lang, setLang] = useState<Lang>("en");
  const tr = (en: string, hi: string, kn: string) => phrase(lang, en, hi, kn);
  const idx = ({ en: 0, hi: 1, kn: 2 } as const)[lang];
  const [live, setLive] = useState(false),
    [busy, setBusy] = useState(false),
    [guardian, setGuardian] = useState(false);
  const [mode, setMode] = useState<Mode>("scene"),
    [message, setMessage] = useState(""),
    [sound, setSound] = useState(true);
  const [history, setHistory] = useState<
    { title: string; text: string; time: string }[]
  >([]);
  const [cloud, setCloud] = useState(false);
  const [compact, setCompact] = useState(false);
  const [tracks, setTracks] = useState<Track[]>([]);
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    epoch = useRef(0),
    locked = useRef(0),
    audio = useRef(true);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const selectedDevice = useRef("");
  const recognition = useSpeechRecognition(lang);
  const speech = (text: string) => {
    if (audio.current && window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang + "-IN";
      speechSynthesis.speak(u);
    }
  };
  const report = (text: string) => {
    setMessage(text);
    speech(text);
  };
  function stop() {
    epoch.current++;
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
  useEffect(
    () => () => {
      epoch.current++;
      stream.current?.getTracks().forEach((t) => t.stop());
      window.speechSynthesis?.cancel();
      recognition.stopListening();
    },
    [recognition.stopListening],
  );
  useEffect(() => {
    document.documentElement.lang = lang;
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
  async function run(action: Mode | "camera") {
    if (locked.current) return;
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
        setMessage("");
        return;
      }
      if (action === "guardian") setGuardian(true);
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
        const c = frame();
        let growingAhead = false;
        let result =
          action === "scene" || action === "guardian"
            ? await describe(c, lang, action === "guardian", (objects) => {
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
              })
            : await readFrame(c, action, lang);
        if (token !== epoch.current) break;
        if (growingAhead)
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
            action === "guardian"
              ? tr("Possible obstacle. ", "संभावित बाधा। ", "ಅಡಚಣೆ ಇರಬಹುದು. ") +
                text
              : text;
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
              ) + (err instanceof Error ? err.message : ""),
        );
      }
    } finally {
      if (locked.current === token) locked.current = 0;
      if (token === epoch.current) setBusy(false);
    }
  }
  function voice() {
    setMessage("");
    if (recognition.listening) {
      recognition.stopListening();
      return;
    }
    window.speechSynthesis?.cancel();
    recognition._setOnResult((text) => {
      if (/stop|बंद|ನಿಲ್ಲಿಸು/i.test(text)) {
        stop();
        return;
      }
      const labelMode = /medicine|दवा|ಔಷಧ/i.test(text)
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
          : /read|text|पढ़|पढ़|ಓದ/i.test(text)
            ? "read"
            : /obstacle|alert|guardian|बाधा|ಅಡಚಣೆ/i.test(text)
              ? "guardian"
              : /scene|describe|around|see|दृश्य|आसपास|ದೃಶ್ಯ|ಸುತ್ತ/i.test(text)
                ? "scene"
                : null);
      if (action) void run(action);
      else
        report(
          tr(
            "Try “describe scene” or “read text”.",
            "“दृश्य बताएँ” या “पढ़ें” बोलें।",
            "“ದೃಶ್ಯ ವಿವರಿಸಿ” ಅಥವಾ “ಓದಿ” ಎಂದು ಹೇಳಿ.",
          ),
        );
    });
    recognition.startListening(lang);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        recognition.stopListening();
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
  return (
    <>
      <header>
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          <strong>Drishti</strong>
        </div>
        <div className="preferences">
          <label>
            <Languages size={19} />
            <select
              aria-label="Language / भाषा / ಭಾಷೆ"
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
      <main className={compact ? "compact" : ""}>
        <h1>{tr("Vision workspace", "दृष्टि कार्यक्षेत्र", "ದೃಷ್ಟಿ ಕಾರ್ಯಕ್ಷೇತ್ರ")}</h1>
        <p className="intro">
          {tr(
            "Explore your surroundings, read print and recognize rupee notes.",
            "आसपास की वस्तुएँ पहचानें, लिखावट पढ़ें और नोट का मूल्य सुनें।",
            "ಸುತ್ತಲಿನ ವಸ್ತುಗಳನ್ನು ಗುರುತಿಸಿ, ಅಕ್ಷರಗಳನ್ನು ಓದಿ ಮತ್ತು ನೋಟಿನ ಮುಖಬೆಲೆ ಕೇಳಿ.",
          )}
        </p>
        <div className="workspace">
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
                muted
                autoPlay
                playsInline
                aria-label={cameraTitle}
              />
              {guardian && video.current && (
                <svg
                  aria-hidden="true"
                  className="tracks"
                  viewBox={`0 0 ${video.current.videoWidth} ${video.current.videoHeight}`}
                >
                  {tracks.map((obj) => {
                    const width = video.current!.videoWidth,
                      height = video.current!.videoHeight;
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
                  value={selectedDevice.current}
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
                onClick={() => (live ? stop() : void run("camera"))}
              >
                {live ? <CircleStop /> : <Camera />}
                {live
                  ? tr("Stop camera", "कैमरा रोकें", "ಕ್ಯಾಮೆರಾ ನಿಲ್ಲಿಸಿ")
                  : tr("Start camera", "कैमरा चालू करें", "ಕ್ಯಾಮೆರಾ ಆರಂಭಿಸಿ")}
              </button>
              <button disabled={busy} onClick={voice}>
                <Mic />
                {recognition.listening
                  ? tr("Listening…", "सुन रहा है…", "ಕೇಳುತ್ತಿದೆ…")
                  : tr("Voice command", "आवाज़ से चलाएँ", "ಧ್ವನಿ ಆದೇಶ")}
              </button>
            </div>
            <p className="hint">
              {tr(
                "Try saying “describe scene” or “read text”.",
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
          </section>
        </div>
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
        <section className="panel output">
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
              <time>{h.time}</time>
            </article>
          ))}
        </section>
        <details className="panel extra">
          <summary>
            {tr("Camera preferences", "कैमरा विकल्प", "ಕ್ಯಾಮೆರಾ ಆಯ್ಕೆಗಳು")}
          </summary>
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
