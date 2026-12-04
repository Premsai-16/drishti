import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { SERVER_CONFIG } from '../config.js';

const router = Router();
const genAI = SERVER_CONFIG.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY })
  : null;

type Language = 'en' | 'kn' | 'hi';
type Confidence = 'high' | 'medium' | 'low';

interface VisionResponse {
  headline: string;
  spokenSummary: string;
  extractedText?: string;
  details?: Record<string, unknown>;
  confidence: Confidence;
  needsRetry: boolean;
  disclaimer: string;
  language: Language;
}

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const pick = (lang: Language, en: string, hi: string, kn: string) => ({ en, hi, kn })[lang];
const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', hi: 'Hindi', kn: 'Kannada' };
const CONFIDENCES: readonly Confidence[] = ['high', 'medium', 'low'];
const VALID_NOTES = new Set([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]);

const confidenceSchema: Schema = { type: Type.STRING, enum: [...CONFIDENCES] };

function asConfidence(value: unknown): Confidence {
  return CONFIDENCES.includes(value as Confidence) ? (value as Confidence) : 'low';
}

// Remove an optional "data:image/...;base64," prefix.
function stripDataUrl(image: string): string {
  return image.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
}

async function askGemini(prompt: string, imageBase64: string, schema?: Schema): Promise<string> {
  if (!genAI) throw new HttpError(503, 'Cloud vision is not configured.');
  const response = await genAI.models.generateContent({
    model: SERVER_CONFIG.MODEL_VISION,
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } }],
      },
    ],
    config: schema ? { responseMimeType: 'application/json', responseSchema: schema } : undefined,
  });
  return response.text ?? '';
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

function failure(lang: Language, what: string, disclaimer: string): VisionResponse {
  return {
    headline: `${what} failed`,
    spokenSummary: pick(
      lang,
      `Sorry, I could not process the ${what.toLowerCase()}. Please try again.`,
      'क्षमा करें, प्रक्रिया पूरी नहीं हो सकी। कृपया फिर प्रयास करें।',
      'ಕ್ಷಮಿಸಿ, ಇದನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    ),
    confidence: 'low',
    needsRetry: true,
    disclaimer,
    language: lang,
  };
}

// Spoken labels for structured label readers.
const L = (lang: Language) => ({
  name: pick(lang, 'Name', 'नाम', 'ಹೆಸರು'),
  strength: pick(lang, 'Strength', 'शक्ति', 'ಪ್ರಮಾಣ'),
  dosage: pick(lang, 'Dosage', 'खुराक', 'ಡೋಸ್'),
  warning: pick(lang, 'Warning', 'चेतावनी', 'ಎಚ್ಚರಿಕೆ'),
  expires: pick(lang, 'Expires', 'समाप्ति', 'ಮುಕ್ತಾಯ'),
  calories: pick(lang, 'Calories', 'कैलोरी', 'ಕ್ಯಾಲೋರಿ'),
  protein: pick(lang, 'Protein', 'प्रोटीन', 'ಪ್ರೋಟೀನ್'),
  carbs: pick(lang, 'Carbs', 'कार्ब्स', 'ಕಾರ್ಬ್ಸ್'),
  fat: pick(lang, 'Fat', 'वसा', 'ಕೊಬ್ಬು'),
  sugar: pick(lang, 'Sugar', 'चीनी', 'ಸಕ್ಕರೆ'),
  sodium: pick(lang, 'Sodium', 'सोडियम', 'ಸೋಡಿಯಂ'),
  allergens: pick(lang, 'Allergens', 'एलर्जन', 'ಅಲರ್ಜನ್'),
  product: pick(lang, 'Product', 'उत्पाद', 'ಉತ್ಪನ್ನ'),
  brand: pick(lang, 'Brand', 'ब्रांड', 'ಬ್ರಾಂಡ್'),
  mrp: pick(lang, 'MRP', 'MRP', 'MRP'),
  qty: pick(lang, 'Quantity', 'मात्रा', 'ಪ್ರಮಾಣ'),
  total: pick(lang, 'Total', 'कुल', 'ಒಟ್ಟು'),
  notes: pick(lang, 'Notes', 'नोट', 'ನೋಟುಗಳು'),
  left: pick(lang, 'Left', 'बाईं ओर', 'ಎಡಕ್ಕೆ'),
  center: pick(lang, 'Center', 'मध्य में', 'ಮಧ್ಯದಲ್ಲಿ'),
  right: pick(lang, 'Right', 'दाईं ओर', 'ಬಲಕ್ಕೆ'),
  noText: pick(lang, 'No readable text was found.', 'पढ़ने योग्य पाठ नहीं मिला।', 'ಓದಬಹುದಾದ ಪಠ್ಯ ಸಿಗಲಿಲ್ಲ.'),
});

const READ_PROMPT =
  'Read all the text visible in this image completely and accurately, keeping the original wording and language. Do not translate or add commentary.';

const visionHandlers: Record<string, (image: string, lang: Language) => Promise<VisionResponse>> = {
  read: async (image, language) => {
    const schema: Schema = {
      type: Type.OBJECT,
      properties: { extractedText: { type: Type.STRING }, confidence: confidenceSchema },
      required: ['extractedText', 'confidence'],
    };
    const raw = await askGemini(READ_PROMPT, image, schema);
    const data = parseJson(raw) ?? { extractedText: raw, confidence: 'medium' };
    const text = str(data.extractedText);
    const confidence = asConfidence(data.confidence);
    return {
      headline: pick(language, 'Text detected', 'पाठ मिला', 'ಪಠ್ಯ ಪತ್ತೆಯಾಗಿದೆ'),
      spokenSummary: text.slice(0, 1500) || L(language).noText,
      extractedText: text,
      confidence: text ? confidence : 'low',
      needsRetry: !text || confidence === 'low',
      disclaimer: pick(language, 'Please verify the text.', 'कृपया पाठ जाँच लें।', 'ದಯವಿಟ್ಟು ಪಠ್ಯವನ್ನು ಪರಿಶೀಲಿಸಿ.'),
      language,
    };
  },

  document: async (image, language) => {
    const schema: Schema = {
      type: Type.OBJECT,
      properties: { text: { type: Type.STRING }, confidence: confidenceSchema },
      required: ['text', 'confidence'],
    };
    const raw = await askGemini(
      'Read the document in this image completely, in reading order, keeping the original wording and language.',
      image,
      schema,
    );
    const data = parseJson(raw) ?? { text: raw, confidence: 'medium' };
    const text = str(data.text);
    const confidence = asConfidence(data.confidence);
    return {
      headline: pick(language, 'Document content', 'दस्तावेज़ की सामग्री', 'ದಾಖಲೆಯ ವಿಷಯ'),
      spokenSummary: text.slice(0, 1500) || L(language).noText,
      extractedText: text,
      confidence: text ? confidence : 'low',
      needsRetry: !text || confidence === 'low',
      disclaimer: pick(language, 'Please verify the document text.', 'कृपया दस्तावेज़ का पाठ जाँच लें।', 'ದಯವಿಟ್ಟು ದಾಖಲೆಯ ಪಠ್ಯವನ್ನು ಪರಿಶೀಲಿಸಿ.'),
      language,
    };
  },

  currency: async (image, language) => {
    const disclaimer = pick(
      language,
      'Please verify the currency amounts manually.',
      'कृपया राशि स्वयं जाँच लें।',
      'ದಯವಿಟ್ಟು ಮೊತ್ತವನ್ನು ನೀವೇ ಪರಿಶೀಲಿಸಿ.',
    );
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        notes: { type: Type.ARRAY, items: { type: Type.STRING } },
        confidence: confidenceSchema,
      },
      required: ['notes', 'confidence'],
    };
    const raw = await askGemini(
      'Identify clearly visible Indian rupee banknotes. For each note output only its face value in decimal digits. Verify the value against visible printing or identifiable design details. If no banknote is visible return an empty list and low confidence. If a value is unclear, use low confidence.',
      image,
      schema,
    );
    const data = parseJson(raw);
    if (!data || !Array.isArray(data.notes)) return failure(language, 'Currency detection', disclaimer);

    // Never trust model arithmetic: keep only real denominations and sum them here.
    const values = data.notes
      .map((n) => Number(String(n).replace(/[^\d]/g, '')))
      .filter((n) => VALID_NOTES.has(n));
    const allValid = values.length === data.notes.length;
    const total = values.reduce((sum, n) => sum + n, 0);
    const confidence = allValid ? asConfidence(data.confidence) : 'low';
    const l = L(language);
    const list = values.map((n) => `₹${n}`).join(', ');
    return {
      headline: `${l.total}: ₹${total}`,
      spokenSummary: values.length ? `${l.notes}: ${list}. ${l.total}: ₹${total}` : pick(language, 'No banknote found.', 'कोई नोट नहीं मिला।', 'ಯಾವುದೇ ನೋಟು ಸಿಗಲಿಲ್ಲ.'),
      details: { total, notes: values.map(String) },
      confidence: values.length ? confidence : 'low',
      needsRetry: !values.length || confidence === 'low',
      disclaimer,
      language,
    };
  },

  scene: async (image, language) => {
    const disclaimer = pick(
      language,
      'This is an AI description. Please verify your surroundings.',
      'यह AI का विवरण है। कृपया अपने आसपास की जाँच करें।',
      'ಇದು AI ವಿವರಣೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸುತ್ತಮುತ್ತಲನ್ನು ಪರಿಶೀಲಿಸಿ.',
    );
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        left: { type: Type.STRING },
        center: { type: Type.STRING },
        right: { type: Type.STRING },
        confidence: confidenceSchema,
      },
      required: ['left', 'center', 'right', 'confidence'],
    };
    const raw = await askGemini(
      `Describe this scene for a blind person in three short parts: what is on the left, in the center, and on the right. Mention obstacles and approximate distances. Write the descriptions in ${LANGUAGE_NAMES[language]}.`,
      image,
      schema,
    );
    const data = parseJson(raw);
    if (!data) return failure(language, 'Scene detection', disclaimer);
    const l = L(language);
    return {
      headline: pick(language, 'Scene overview', 'दृश्य सारांश', 'ದೃಶ್ಯ ಸಾರಾಂಶ'),
      spokenSummary: `${l.left}: ${str(data.left)}. ${l.center}: ${str(data.center)}. ${l.right}: ${str(data.right)}.`,
      details: data,
      confidence: asConfidence(data.confidence),
      needsRetry: false,
      disclaimer,
      language,
    };
  },

  medicine: async (image, language) => {
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        strength: { type: Type.STRING },
        dosage: { type: Type.STRING },
        warning: { type: Type.STRING },
        expiry: { type: Type.STRING },
        confidence: confidenceSchema,
      },
      required: ['confidence'],
    };
    const raw = await askGemini(
      `Read the medicine label in this image. Extract the medicine name, strength, dosage instructions, warnings and expiry date exactly as printed. Omit anything that is not visible. Write the warning text in ${LANGUAGE_NAMES[language]}.`,
      image,
      schema,
    );
    const data = parseJson(raw) ?? { confidence: 'low' };
    const l = L(language);
    const details = [
      str(data.name) && `${l.name}: ${str(data.name)}`,
      str(data.strength) && `${l.strength}: ${str(data.strength)}`,
      str(data.dosage) && `${l.dosage}: ${str(data.dosage)}`,
      str(data.warning) && `${l.warning}: ${str(data.warning)}`,
      str(data.expiry) && `${l.expires}: ${str(data.expiry)}`,
    ]
      .filter(Boolean)
      .join('. ');
    const confidence = details ? asConfidence(data.confidence) : 'low';
    return {
      headline: pick(language, 'Medicine information', 'दवा की जानकारी', 'ಔಷಧ ಮಾಹಿತಿ'),
      spokenSummary: details || pick(language, 'Could not extract medicine details.', 'दवा की जानकारी नहीं मिल सकी।', 'ಔಷಧ ವಿವರ ಸಿಗಲಿಲ್ಲ.'),
      details: data,
      confidence,
      needsRetry: confidence === 'low',
      disclaimer: pick(language, 'This is not medical advice. Consult a healthcare professional.', 'यह चिकित्सा सलाह नहीं है। डॉक्टर से परामर्श लें।', 'ಇದು ವೈದ್ಯಕೀಯ ಸಲಹೆಯಲ್ಲ. ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.'),
      language,
    };
  },

  nutrition: async (image, language) => {
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        calories: { type: Type.NUMBER },
        protein: { type: Type.NUMBER },
        carbs: { type: Type.NUMBER },
        fat: { type: Type.NUMBER },
        sugar: { type: Type.NUMBER },
        sodium: { type: Type.NUMBER },
        allergens: { type: Type.ARRAY, items: { type: Type.STRING } },
        confidence: confidenceSchema,
      },
      required: ['confidence'],
    };
    const raw = await askGemini(
      'Read the nutrition label in this image. Extract calories (kcal), protein, carbohydrates, fat and sugar in grams, sodium in milligrams, and any allergens, per serving as printed. Omit anything that is not visible.',
      image,
      schema,
    );
    const data = parseJson(raw) ?? { confidence: 'low' };
    const l = L(language);
    const allergens = Array.isArray(data.allergens) ? data.allergens.map(String).filter(Boolean) : [];
    const field = (label: string, value: unknown, unit = '') =>
      num(value) !== undefined ? `${label}: ${num(value)}${unit}` : '';
    const details = [
      field(l.calories, data.calories),
      field(l.protein, data.protein, 'g'),
      field(l.carbs, data.carbs, 'g'),
      field(l.fat, data.fat, 'g'),
      field(l.sugar, data.sugar, 'g'),
      field(l.sodium, data.sodium, 'mg'),
      allergens.length ? `${l.allergens}: ${allergens.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('. ');
    const confidence = details ? asConfidence(data.confidence) : 'low';
    return {
      headline: pick(language, 'Nutrition facts', 'पोषण जानकारी', 'ಪೌಷ್ಟಿಕಾಂಶ ಮಾಹಿತಿ'),
      spokenSummary: details || pick(language, 'Could not extract nutrition information.', 'पोषण जानकारी नहीं मिल सकी।', 'ಪೌಷ್ಟಿಕಾಂಶ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ.'),
      details: data,
      confidence,
      needsRetry: confidence === 'low',
      disclaimer: pick(language, 'Please verify nutrition information on the package.', 'कृपया पैकेट पर पोषण जानकारी जाँच लें।', 'ದಯವಿಟ್ಟು ಪ್ಯಾಕೇಜ್‌ನಲ್ಲಿ ಪೌಷ್ಟಿಕಾಂಶ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.'),
      language,
    };
  },

  shopping: async (image, language) => {
    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        productName: { type: Type.STRING },
        brand: { type: Type.STRING },
        mrp: { type: Type.NUMBER },
        quantity: { type: Type.STRING },
        expiry: { type: Type.STRING },
        confidence: confidenceSchema,
      },
      required: ['confidence'],
    };
    const raw = await askGemini(
      'Read the product or price label in this image. Extract the product name, brand, printed MRP in rupees, net quantity and expiry or best-before date exactly as printed. Omit anything that is not visible.',
      image,
      schema,
    );
    const data = parseJson(raw) ?? { confidence: 'low' };
    const l = L(language);
    const details = [
      str(data.productName) && `${l.product}: ${str(data.productName)}`,
      str(data.brand) && `${l.brand}: ${str(data.brand)}`,
      num(data.mrp) !== undefined && `${l.mrp}: ₹${num(data.mrp)}`,
      str(data.quantity) && `${l.qty}: ${str(data.quantity)}`,
      str(data.expiry) && `${l.expires}: ${str(data.expiry)}`,
    ]
      .filter(Boolean)
      .join('. ');
    const confidence = details ? asConfidence(data.confidence) : 'low';
    return {
      headline: pick(language, 'Shopping label', 'शॉपिंग लेबल', 'ಶಾಪಿಂಗ್ ಲೇಬಲ್'),
      spokenSummary: details || pick(language, 'Could not extract label information.', 'लेबल की जानकारी नहीं मिल सकी।', 'ಲೇಬಲ್ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ.'),
      details: data,
      confidence,
      needsRetry: confidence === 'low',
      disclaimer: pick(language, 'Please verify price and details on the actual product.', 'कृपया उत्पाद पर कीमत और विवरण जाँच लें।', 'ದಯವಿಟ್ಟು ಉತ್ಪನ್ನದಲ್ಲಿ ಬೆಲೆ ಮತ್ತು ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.'),
      language,
    };
  },
};

function sendError(res: Response, label: string, error: unknown) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  // Log the provider error server-side; do not leak internals to the browser.
  console.error(`${label}:`, error instanceof Error ? error.message : error);
  return res.status(502).json({ error: 'The vision provider is unavailable. Please try again.' });
}

const imageField = body('image')
  .isString()
  .notEmpty()
  .isLength({ max: SERVER_CONFIG.MAX_IMAGE_BASE64_CHARS + 64 })
  .withMessage('Image is missing or larger than 4.5 MB.');

// Vision API endpoint
router.post(
  '/',
  imageField,
  body('mode').isIn(Object.keys(visionHandlers)),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid input', details: errors.array() });
    }
    const { image, mode, language = 'en' } = req.body as {
      image: string;
      mode: string;
      language?: Language;
    };
    try {
      const result = await visionHandlers[mode]!(stripDataUrl(image), language);
      res.json(result);
    } catch (error) {
      sendError(res, 'Vision API error', error);
    }
  },
);

// Follow-up Q&A endpoint
router.post(
  '/followup',
  imageField,
  body('question').isString().trim().notEmpty().isLength({ max: 500 }),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid input', details: errors.array() });
    }
    const { image, question, language = 'en' } = req.body as {
      image: string;
      question: string;
      language?: Language;
    };
    try {
      const answer = await askGemini(
        `Answer this question about the image for a blind person, briefly and in ${LANGUAGE_NAMES[language]}: ${question}`,
        stripDataUrl(image),
      );
      res.json({ headline: question, spokenSummary: answer.trim() });
    } catch (error) {
      sendError(res, 'Follow-up error', error);
    }
  },
);

export default router;
