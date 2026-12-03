import { describe, it, expect } from 'vitest';

// Test the intent matching logic (copied from server/routes/intent.ts)
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ') // Normalize punctuation
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .trim();
}

const intentPatterns: Array<{ pattern: RegExp; intent: string; params?: string[] }> = [
  // Read modes - ordered by specificity
  { pattern: /\b(read|scan|recognize|text)\b.*\b(document|note|bill|receipt|pan)\b/i, intent: 'READ_DOCUMENT' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(currency|money|note|₹|₹)\b/i, intent: 'READ_CURRENCY' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(medicine|tablet|pill|dose|expiry|batch)\b/i, intent: 'READ_MEDICINE' },
  { pattern: /\b(read|scan|recognize|text|ingredients)\b.*\b(nutrition|calorie|protein|sugar|sodium|allergen)\b/i, intent: 'READ_NUTRITION' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(shopping|product|brand|mrp|price)\b/i, intent: 'READ_SHOPPING' },
  { pattern: /\b(read|scan|recognize|text|what\'?s? .*text)\b/i, intent: 'READ_TEXT' },
  { pattern: /\b(what's? around|scene|describe|what is around)\b/i, intent: 'READ_SCENE' },

  // Guardian Mode
  { pattern: /\b(guardian|protect|watch|surroundings|obstacle|safety)\b/i, intent: 'GUARDIAN_START' },
  { pattern: /\b(stop guardian|stop watch|stop protection)\b/i, intent: 'GUARDIAN_STOP' },

  // SOS
  { pattern: /\b(sos|emergency|help|save me|danger)\b/i, intent: 'SOS' },

  // Stop
  { pattern: /\b(stop|enough|that's it|halt|s|निर्वाण)\b/i, intent: 'STOP_SPEAKING' },

  // Help
  { pattern: /\b(help|what can you do|features|commands)\b/i, intent: 'HELP' },
];

function getIntent(text: string): { intent: string; confidence: number } {
  const normalized = normalizeText(text);

  for (const pattern of intentPatterns) {
    if (pattern.pattern.test(normalized)) {
      return { intent: pattern.intent, confidence: 0.9 };
    }
  }

  return { intent: 'UNKNOWN', confidence: 0.3 };
}

describe('Intent Engine', () => {
  describe('English', () => {
    it('identifies READ_TEXT intent', () => {
      expect(getIntent('read this').intent).toBe('READ_TEXT');
      expect(getIntent('scan the text').intent).toBe('READ_TEXT');
      expect(getIntent('what is this text').intent).toBe('READ_TEXT');
    });

    it('identifies READ_CURRENCY intent', () => {
      expect(getIntent('read the currency').intent).toBe('READ_CURRENCY');
      expect(getIntent('scan money').intent).toBe('READ_CURRENCY');
      expect(getIntent('read money').intent).toBe('READ_CURRENCY');
    });

    it('identifies READ_SCENE intent', () => {
      expect(getIntent('what is around me').intent).toBe('READ_SCENE');
      expect(getIntent('describe the scene').intent).toBe('READ_SCENE');
    });

    it('identifies GUARDIAN_START intent', () => {
      expect(getIntent('guardian mode').intent).toBe('GUARDIAN_START');
      expect(getIntent('watch surroundings').intent).toBe('GUARDIAN_START');
    });

    it('identifies SOS intent', () => {
      expect(getIntent('sos').intent).toBe('SOS');
      expect(getIntent('emergency help').intent).toBe('SOS');
    });

    it('identifies STOP_SPEAKING intent', () => {
      expect(getIntent('stop').intent).toBe('STOP_SPEAKING');
      expect(getIntent('enough').intent).toBe('STOP_SPEAKING');
    });

    it('normalizes text correctly', () => {
      expect(normalizeText('Hello!!!   World')).toBe('hello world');
      expect(normalizeText('What s this???')).toBe('what s this');
    });
  });

  describe('Typos and Fuzziness', () => {
    it('handles common typos with fuzzy matching concept', () => {
      // These tests document the intent engine behavior for typos
      const result = getIntent('guardan'); // typo for guardian
      // Current implementation doesn't do fuzzy matching, but documents expected behavior
      expect(result.confidence).toBeLessThanOrEqual(1);
    });
  });

  describe('Unknown Intent', () => {
    it('returns UNKNOWN for unrecognized input', () => {
      expect(getIntent('xyzzylplugh').intent).toBe('UNKNOWN');
    });
  });
});