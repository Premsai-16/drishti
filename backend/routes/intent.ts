import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';

const router = Router();

// Intent classification
type Intent =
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

// Local intent matching (regex + keywords)
const intentPatterns: Array<{ pattern: RegExp; intent: Intent; params?: string[] }> = [
  // Read modes - ordered by specificity
  { pattern: /\b(read|scan|recognize|text)\b.*\b(document|bill|receipt|pan)\b/i, intent: 'READ_DOCUMENT' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(currency|money|note|₹|₹)\b/i, intent: 'READ_CURRENCY' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(medicine|tablet|pill|dose|expiry|batch)\b/i, intent: 'READ_MEDICINE' },
  { pattern: /\b(read|scan|recognize|text|ingredients)\b.*\b(nutrition|calorie|protein|sugar|sodium|allergen)\b/i, intent: 'READ_NUTRITION' },
  { pattern: /\b(read|scan|recognize|text)\b.*\b(shopping|product|brand|mrp|price)\b/i, intent: 'READ_SHOPPING' },
  { pattern: /\b(read|scan|recognize|text|what\'?s? .*text)\b/i, intent: 'READ_TEXT' },
  { pattern: /\b(what's? around|scene|describe|what is around)\b/i, intent: 'READ_SCENE' },

  // Guardian Mode
  { pattern: /\b(stop guardian|stop watch|stop protection)\b/i, intent: 'GUARDIAN_STOP' },
  { pattern: /\b(guardian|protect|watch|surroundings|obstacle|safety)\b/i, intent: 'GUARDIAN_START' },


  // SOS
  { pattern: /\b(sos|emergency|help|save me|danger)\b/i, intent: 'SOS' },

  // Stop
  { pattern: /\b(stop|enough|that's it|halt|s|निर्वाण)\b/i, intent: 'STOP_SPEAKING' },

  // Help
  { pattern: /\b(help|what can you do|features|commands)\b/i, intent: 'HELP' },
];

// Transliterated Kannada/Hindi patterns
const transliterationPatterns: Array<{ pattern: RegExp; intent: Intent }> = [
  // Kannada: "ಓದು" (read), "ಪಢ" (read), "ದೃಷ್ಟಿಯ" (vision), "ಸಹಾಯ" (help)
  { pattern: /(ಓದು|ಪಢ|ವಾದ|ಪಠ).*(ದೃಷ್ಟಿ|ಕಿತಾವ|ನೋಟ)/i, intent: 'READ_TEXT' },
  { pattern: /(ಹಣ|ನಾಣ್ಯ)/i, intent: 'READ_CURRENCY' },
  { pattern: /(ಉಪದೇಶ|ಸಂರಕ್ಷ|ರಕ್ಷ)/i, intent: 'GUARDIAN_START' },
  { pattern: /(ಸಹಾಯ|ಆಪತ್)/i, intent: 'SOS' },
  { pattern: /(ನಿಲ್ಲ|ನಿಲ್ದಾರ)/i, intent: 'STOP_SPEAKING' },

  // Hindi: "पढ़" (read), "रुक" (stop), "मदद" (help)
  { pattern: /(पढ़|पठ|ओढ़).*(पैसा|नोट|रुपये)/i, intent: 'READ_CURRENCY' },
  { pattern: /(दवा|मेडिसिन|टैबलेट)/i, intent: 'READ_MEDICINE' },
  { pattern: /(रुक|निर्णय|समाप्त)/i, intent: 'STOP_SPEAKING' },
  { pattern: /(मदद|सहायता|आपात)/i, intent: 'SOS' },
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ') // Normalize punctuation
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = Array(a.length + 1).fill(null).map(() => Array(b.length + 1).fill(0));

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[a.length][b.length];
}

function fuzzyMatch(input: string, keywords: string[]): { match: string; distance: number } | null {
  const inputNorm = normalizeText(input);
  let bestMatch: { match: string; distance: number } | null = null;

  for (const keyword of keywords) {
    const distance = levenshteinDistance(inputNorm, normalizeText(keyword));
    const threshold = Math.max(keyword.length * 0.4, 2);

    if (distance <= threshold) {
      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { match: keyword, distance };
      }
    }
  }

  return bestMatch;
}

router.post('/',
  body('text').isString().notEmpty(),
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const { text } = req.body as { text: string };
    const normalizedText = normalizeText(text);

    // Try direct pattern matching first
    for (const pattern of intentPatterns) {
      if (pattern.pattern.test(normalizedText)) {
        return res.json({
          intent: pattern.intent,
          params: {},
          confidence: 0.9,
        });
      }
    }

    // Try transliteration patterns
    for (const pattern of transliterationPatterns) {
      if (pattern.pattern.test(normalizedText)) {
        return res.json({
          intent: pattern.intent,
          params: {},
          confidence: 0.85,
        });
      }
    }

    // Fuzzy matching for typos
    const typos: Record<string, string[]> = {
      guardian: ['guardan', 'guardians', 'gardian'],
      read: ['re', 'rad', 'ri', 'red'],
      currency: ['curreny', 'currnecy', 'momey', 'mony'],
    };

    for (const [keyword, variants] of Object.entries(typos)) {
      if (fuzzyMatch(normalizedText, [keyword, ...variants])) {
        // Map fuzzy matches to their intents
        const intentMap: Record<string, Intent> = {
          read: 'READ_TEXT',
          guardian: 'GUARDIAN_START',
          currency: 'READ_CURRENCY',
        };

        const intent = intentMap[keyword];
        if (intent) {
          return res.json({
            intent,
            params: {},
            confidence: 0.7,
          });
        }
      }
    }

    // Default to unknown with low confidence
    res.json({
      intent: 'UNKNOWN',
      params: {},
      confidence: 0.3,
    });
  }
);

export default router;