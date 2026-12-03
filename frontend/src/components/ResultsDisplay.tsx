import { useEffect, useRef } from 'react';
import type { VisionResponse } from '../types';
import { cn } from '../utils/cn';

type Language = 'en' | 'kn' | 'hi';

interface ResultsDisplayProps {
  result: VisionResponse;
  onClose: () => void;
  language: Language;
}

const LABELS: Record<Language, Record<string, string>> = {
  en: {
    heading: 'Result',
    confidence: 'Confidence',
    extractedText: 'Extracted text',
    dismiss: 'Dismiss',
    close: 'Close results',
    retry: 'Reading unclear, try again',
  },
  kn: {
    heading: 'ಫಲಿತಾಂಶ',
    confidence: 'ವಿಶ್ವಾಸ',
    extractedText: 'ಪಡೆದ ಪಠ್ಯ',
    dismiss: 'ಮುಚ್ಚಿ',
    close: 'ಫಲಿತಾಂಶ ಮುಚ್ಚಿ',
    retry: 'ಓದು ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  },
  hi: {
    heading: 'परिणाम',
    confidence: 'विश्वास',
    extractedText: 'निकाला गया टेक्स्ट',
    dismiss: 'बंद करें',
    close: 'परिणाम बंद करें',
    retry: 'पढ़ाई स्पष्ट नहीं, फिर कोशिश करें',
  },
};

const CONFIDENCE_COLORS: Record<VisionResponse['confidence'], string> = {
  high: 'bg-listening-teal text-night-ink',
  medium: 'bg-saffron text-night-ink',
  low: 'bg-alert-coral text-night-ink',
};

export function ResultsDisplay({ result, onClose, language }: ResultsDisplayProps) {
  const labels = LABELS[language];
  const closeRef = useRef<HTMLButtonElement>(null);

  // Move focus to the dialog so screen readers announce it immediately
  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const fontClass = language === 'kn' ? 'font-kannada' : language === 'hi' ? 'font-devanagari' : '';
  const confidenceLabel = labels[result.confidence as keyof typeof LABELS.en] ?? result.confidence;

  return (
    <section
      role="region"
      aria-label={labels.heading}
      aria-live="polite"
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto',
        'bg-ink-text-dark border-t-2 border-saffron rounded-t-orb p-4 shadow-2xl',
        fontClass
      )}
    >
      <div className="max-w-md mx-auto space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-h2 font-bold text-saffron">{result.headline}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full bg-night-ink text-ink-text text-xl"
          >
            ✕<span aria-hidden="true" className="sr-only">{labels.dismiss}</span>
          </button>
        </div>

        {/* Spoken summary is already voiced; aria-live would double-speak it */}
        <p className="text-base text-ink-text" aria-hidden="true">{result.spokenSummary}</p>

        {result.extractedText && (
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-ink-text/70">
              {labels.extractedText}
            </h3>
            <p className="text-base text-ink-text whitespace-pre-wrap bg-night-ink rounded-control p-3">
              {result.extractedText}
            </p>
          </div>
        )}

        {result.needsRetry && (
          <p role="status" className="text-base text-alert-coral font-medium">{labels.retry}</p>
        )}

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'px-3 py-1 rounded-control text-sm font-bold',
              CONFIDENCE_COLORS[result.confidence]
            )}
          >
            {labels.confidence}: {confidenceLabel}
          </span>
        </div>

        <p className="text-sm text-ink-text/70 border-t border-border pt-2">
          {result.disclaimer}
        </p>
      </div>
    </section>
  );
}
