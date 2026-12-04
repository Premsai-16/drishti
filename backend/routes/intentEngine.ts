// Pure intent-matching logic. Kept free of Express so it can be unit-tested directly.

export type Intent =
  | 'READ_TEXT'
  | 'READ_CURRENCY'
  | 'READ_DOCUMENT'
  | 'READ_SCENE'
  | 'READ_MEDICINE'
  | 'READ_NUTRITION'
  | 'READ_SHOPPING'
  | 'GUARDIAN_START'
  | 'GUARDIAN_STOP'
  | 'SOS'
  | 'STOP_SPEAKING'
  | 'HELP'
  | 'UNKNOWN';

export interface IntentResult {
  intent: Intent;
  params: Record<string, string>;
  confidence: number;
}

// Order matters: the first matching pattern wins, so specific patterns come first.
// Note: JavaScript's \b only understands ASCII word characters, so patterns for
// Devanagari/Kannada text live in `scriptPatterns` and do not use \b.
const intentPatterns: Array<{ pattern: RegExp; intent: Intent }> = [
  // Read modes
  { pattern: /\b(read|scan|recognize|text)\b.*\b(document|bill|receipt|pan)\b/i, intent: 'READ_DOCUMENT' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(currency|money|note|rupee|rupees)\b/i, intent: 'READ_CURRENCY' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(medicine|tablet|pill|dose|expiry|batch)\b/i, intent: 'READ_MEDICINE' },
  { pattern: /\b(read|scan|recognize|text|ingredients)\b.*\b(nutrition|calorie|protein|sugar|sodium|allergen)\b/i, intent: 'READ_NUTRITION' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(shopping|product|brand|mrp|price)\b/i, intent: 'READ_SHOPPING' },
  { pattern: /\b(read|scan|recognize|text)\b/i, intent: 'READ_TEXT' },
  { pattern: /\b(what s around|around me|scene|describe)\b/i, intent: 'READ_SCENE' },

  // Guardian mode: "stop" variants must be tested before the start pattern.
  { pattern: /\b(stop|end)\b.*\b(tracking|guardian|watch|protection|obstacle|obstacles)\b/i, intent: 'GUARDIAN_STOP' },
  { pattern: /\b(tracking|guardian|protect|watch|surroundings|obstacle|obstacles|safety)\b/i, intent: 'GUARDIAN_START' },

  // Help requests that are about the app come before the emergency pattern,
  // so asking "help" or "what can you do" never raises an SOS by accident.
  { pattern: /^help$/i, intent: 'HELP' },
  { pattern: /\b(what can you do|features|commands)\b/i, intent: 'HELP' },

  // SOS
  { pattern: /\b(sos|emergency|save me|danger|help me)\b/i, intent: 'SOS' },

  // Stop
  { pattern: /\b(stop|enough|that s it|halt)\b/i, intent: 'STOP_SPEAKING' },
];

// Native-script patterns (no \b: it does not work for non-ASCII letters).
const scriptPatterns: Array<{ pattern: RegExp; intent: Intent }> = [
  // Kannada
  { pattern: /^(?=.*(ಓದು|ಓದಿ))(?=.*(ಹಣ|ನೋಟು|ನಾಣ್ಯ))/u, intent: 'READ_CURRENCY' },
  { pattern: /(ಓದು|ಓದಿ)/u, intent: 'READ_TEXT' },
  { pattern: /(ಹಣ|ನಾಣ್ಯ|ನೋಟು)/u, intent: 'READ_CURRENCY' },
  { pattern: /(ರಕ್ಷ|ಸಂರಕ್ಷ|ಅಡಚಣೆ)/u, intent: 'GUARDIAN_START' },
  { pattern: /(ಸಹಾಯ|ಆಪತ್)/u, intent: 'SOS' },
  { pattern: /(ನಿಲ್ಲಿಸು|ನಿಲ್ಲ)/u, intent: 'STOP_SPEAKING' },

  // Hindi
  { pattern: /^(?=.*(पढ़|पढ))(?=.*(पैसा|नोट|रुपये|रुपय))/u, intent: 'READ_CURRENCY' },
  { pattern: /(पढ़|पढ|पढ़ें)/u, intent: 'READ_TEXT' },
  { pattern: /(दवा|मेडिसिन|टैबलेट)/u, intent: 'READ_MEDICINE' },
  { pattern: /(रुक|रुको|बंद|समाप्त)/u, intent: 'STOP_SPEAKING' },
  { pattern: /(मदद|सहायता|आपात)/u, intent: 'SOS' },
];

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ') // punctuation (including apostrophes) -> space
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) matrix[i]![0] = i;
  for (let j = 0; j < cols; j++) matrix[0]![j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      matrix[i]![j] =
        a[i - 1] === b[j - 1]
          ? matrix[i - 1]![j - 1]!
          : Math.min(matrix[i - 1]![j - 1]! + 1, matrix[i]![j - 1]! + 1, matrix[i - 1]![j]! + 1);
    }
  }
  return matrix[a.length]![b.length]!;
}

// Typo tolerance works word by word, and only for longer words, so short
// utterances such as "ok" can never be mistaken for a command.
const typoTargets: Array<{ word: string; intent: Intent }> = [
  { word: 'guardian', intent: 'GUARDIAN_START' },
  { word: 'currency', intent: 'READ_CURRENCY' },
  { word: 'emergency', intent: 'SOS' },
  { word: 'describe', intent: 'READ_SCENE' },
];

export function fuzzyIntent(normalized: string): Intent | null {
  for (const word of normalized.split(' ')) {
    if (word.length < 5) continue;
    for (const target of typoTargets) {
      if (levenshteinDistance(word, target.word) <= 2) return target.intent;
    }
  }
  return null;
}

export function classifyIntent(text: string): IntentResult {
  const normalized = normalizeText(text);

  for (const { pattern, intent } of intentPatterns) {
    if (pattern.test(normalized)) return { intent, params: {}, confidence: 0.9 };
  }
  for (const { pattern, intent } of scriptPatterns) {
    if (pattern.test(normalized)) return { intent, params: {}, confidence: 0.85 };
  }
  const fuzzy = fuzzyIntent(normalized);
  if (fuzzy) return { intent: fuzzy, params: {}, confidence: 0.7 };

  return { intent: 'UNKNOWN', params: {}, confidence: 0.3 };
}
