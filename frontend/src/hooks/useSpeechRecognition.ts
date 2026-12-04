import { useState, useRef, useCallback } from "react";

type MicPermission = "granted" | "denied" | "default";

export interface SpeechRecognitionResult {
  transcript: string;
  isFinal: boolean;
  confidence?: number;
}

export interface SpeechRecognitionError {
  error: string;
  message: string;
}

interface WebSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function detectWakePhrase(
  transcript: string,
  language: "en" | "kn" | "hi",
): { isWakePhrase: boolean; cleanedText: string } {
  const wakePhrases: Record<string, RegExp> = {
    en: /\b(hey|hi|ok|hello)?\s*drishti\b/i,
    kn: /(ಹೇ\s*ದೃಷ್ಟಿ|ದೃಷ್ಟಿ)/i,
    hi: /(हे\s*दृष्टि|दृष्टि)/i,
  };

  const normalized = transcript.trim();
  const regex = wakePhrases[language] ?? /\b(hey|hi|ok|hello)?\s*drishti\b/i;
  const match = regex.exec(normalized);
  if (match) {
    const cleanedText = normalized.replace(match[0], "").trim();
    return { isWakePhrase: true, cleanedText };
  }
  return { isWakePhrase: false, cleanedText: normalized };
}

export function useSpeechRecognition(
  defaultLanguage: "en" | "kn" | "hi" = "en",
) {
  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  const onResultCallbackRef = useRef<((text: string) => void) | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [micPermission, setMicPermission] = useState<MicPermission>("default");
  const [error, setError] = useState<string | null>(null);

  const _setOnResult = useCallback((cb: (text: string) => void) => {
    onResultCallbackRef.current = cb;
  }, []);

  const stopListening = useCallback(() => {
    try {
      const old = recognitionRef.current;
      recognitionRef.current = null;
      if (old) {
        old.onend = null;
        old.onresult = null;
        old.onerror = null;
        old.stop();
      }
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (lang: string = defaultLanguage, continuous = false, onError?: (message: string) => void) => {
      function fail(message: string) {
        setError(message);
        setIsListening(false);
        onError?.(message);
      }
      stopListening();
      const localized = (en: string, hi: string, kn: string) => lang === "hi" ? hi : lang === "kn" ? kn : en;
      const Ctor =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (!Ctor) {
        fail(localized("Speech recognition not supported in this browser.", "इस ब्राउज़र में आवाज़ आदेश उपलब्ध नहीं हैं।", "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಆದೇಶಗಳು ಲಭ್ಯವಿಲ್ಲ."));
        return;
      }

      const rec: WebSpeechRecognition = new Ctor();
      rec.continuous = continuous;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.lang = lang === "kn" ? "kn-IN" : lang === "hi" ? "hi-IN" : "en-IN";
      recognitionRef.current = rec;

      rec.onresult = (event: any) => {
        if (recognitionRef.current !== rec) return;
        let finalStr = "";
        let interimStr = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalStr += `${text} `;
          } else {
            interimStr += text;
          }
        }
        const combined = (finalStr + interimStr).trim();
        setTranscript(combined);
        if (finalStr.trim()) {
          const clean = finalStr.trim();
          setTranscripts((prev) => [...prev.slice(-19), clean]);
          onResultCallbackRef.current?.(clean);
        }
      };

      let restart = continuous;
      rec.onerror = (event: any) => {
        if (recognitionRef.current !== rec) return;
        const code = event?.error || "unknown";
        if (code !== "no-speech") restart = false;
        if (code === "no-speech" && restart) return;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setMicPermission("denied");
          fail(localized("Microphone permission denied.", "माइक्रोफ़ोन की अनुमति नहीं मिली।", "ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ."));
        } else if (code === "no-speech") {
          fail("No speech detected.");
        } else {
          fail(`Speech recognition error: ${code}`);
        }
      };

      rec.onend = () => {
        if (recognitionRef.current !== rec) return;
        setIsListening(false);
        if (restart)
          setTimeout(() => {
            if (recognitionRef.current !== rec) return;
            try {
              rec.start();
              setIsListening(true);
            } catch {
              fail("Microphone stopped. Restart the assistant.");
            }
          }, 300);
      };

      try {
        setError(null);
        setMicPermission("granted");
        setIsListening(true);
        rec.start();
      } catch {
        fail("Failed to start listening.");
      }
    },
    [defaultLanguage, stopListening],
  );

  const toggleListening = useCallback(() => {
    if (isListening) stopListening();
    else startListening(defaultLanguage, false);
  }, [defaultLanguage, isListening, startListening, stopListening]);

  const getLastTranscript = useCallback(() => {
    return transcripts[transcripts.length - 1] || transcript || "";
  }, [transcript, transcripts]);

  return {
    isListening,
    listening: isListening,
    state: isListening,
    transcript,
    transcripts,
    micPermission,
    error,
    startListening,
    stopListening,
    toggleListening,
    getLastTranscript,
    setTranscript,
    _setOnResult,
    _recognitionRef: recognitionRef,
  };
}
