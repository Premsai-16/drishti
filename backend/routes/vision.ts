import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI } from '@google/genai';
import { SERVER_CONFIG } from '../config.js';

const router = Router();
let genAI: GoogleGenAI | null = null;

// Initialize Gemini client
if (SERVER_CONFIG.GEMINI_API_KEY) {
  genAI = new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY });
}

// Vision response types
interface VisionResponse {
  headline: string;
  spokenSummary: string;
  extractedText?: string;
  details?: Record<string, unknown>;
  confidence: 'high' | 'medium' | 'low';
  needsRetry: boolean;
  disclaimer: string;
  language: 'en' | 'kn' | 'hi';
}

// Helper to extract text response
function getResponseText(response: any): string {
  return response?.candidates?.[0]?.content?.parts?.[0]?.text || response?.text || '';
}

// Vision mode handlers
const visionHandlers = {
  read: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದಲ್ಲಿನ ಎಲ್ಲಾ ಪಠ್ಯವನ್ನು ಪೂರ್ಣವಾಗಿ ಓದಿ. ಮೂಲ ಪಠ್ಯವನ್ನು ನೀಡಿ.'
      : language === 'hi'
        ? 'इस छवि में मौजूद सभी पाठ को पूरी तरह से पढ़ें। मूल पाठ दें।'
        : 'Read all the text in the image completely. Provide the original text.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            extractedText: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['extractedText', 'confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let parsedData: any;
    try {
      parsedData = JSON.parse(textResponse);
    } catch {
      parsedData = { extractedText: textResponse, confidence: 'medium' };
    }

    return {
      headline: 'Text detected',
      spokenSummary: `I found text in the image.`,
      extractedText: parsedData.extractedText || textResponse,
      confidence: parsedData.confidence || 'high',
      needsRetry: false,
      disclaimer: 'Please verify the text displayed.',
      language,
    };
  },

  currency: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದಲ್ಲಿನ ಇಂಡಿಯನ್ ರೂಪಿಯ ನೋಟ್‌ಗಳನ್ನು ಪತ್ತಾವಾಸಿಸಿ. ಪ್ರತಿ ನೋಟ್ ಮತ್ತು ಒಟ್ಟು ರಾಶಿಯನ್ನು ತಮ್ಮ ಮೂಲಕ್ಕೆ ತಿಂಗಳಿಸಿ.'
      : language === 'hi'
        ? 'इस छवि में भारतीय रुपया नोट्स की पहचान करें। प्रत्येक नोट और कुल राशि दिखाएं।'
        : 'Identify the Indian rupee notes in the image. State each denomination and the total amount.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            notes: {
              type: 'array',
              items: { type: 'string' },
            },
            total: { type: 'number' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['notes', 'total', 'confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let data: any;
    try {
      data = JSON.parse(textResponse);
    } catch {
      // Return error response if parsing fails
      return {
        headline: 'Currency detection failed',
        spokenSummary: language === 'kn'
          ? 'ನಿಮಿಷ ಜಾಗತಿಕರಣದಲ್ಲಿ ತಪ್ಪೇಸಿದ್ದಿದೆ.'
          : language === 'hi'
            ? 'कृपया पुनः प्रयास करें। त्रुटि हुई।'
            : 'Sorry, I could not process the currency. Please try again.',
        confidence: 'low',
        needsRetry: true,
        disclaimer: 'Please verify the currency amounts manually.',
        language,
      };
    }

    const notesList = data.notes.map((n: string) => `₹${n} note`).join(' and ');

    return {
      headline: `Total: ₹${data.total}`,
      spokenSummary: language === 'kn'
        ? `${notesList}. ಒಟ್ಟು ₹${data.total}`
        : language === 'hi'
          ? `${notesList}. कुल ₹${data.total}`
          : `Notes: ${notesList}. Total: ₹${data.total}`,
      details: { total: data.total, notes: data.notes },
      confidence: data.confidence,
      needsRetry: data.confidence === 'low',
      disclaimer: 'Please verify the currency amounts manually.',
      language,
    };
  },

  scene: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಚಿತ್ರದ ಎಡಭಾಗ, ಮಧ್ಯಭಾಗ ಮತ್ತು ಬಲಭಾಗದಲ್ಲಿ ಏನು ಕಾಣುತ್ತದೆ ಎಂಬುದನ್ನು ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ.'
      : language === 'hi'
        ? 'इस चित्र क्षेत्र का विवरण दें। बाईं, मध्य और दाईं ओर के बिंदुओं में विवरण दें।'
        : 'Describe this scene in three parts: left, center, and right.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            left: { type: 'string' },
            center: { type: 'string' },
            right: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['left', 'center', 'right', 'confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let data: any;
    try {
      data = JSON.parse(textResponse);
    } catch {
      return {
        headline: 'Scene detection failed',
        spokenSummary: language === 'kn'
          ? 'ನಿಮಿಷ ಜಾಗತಿಕರಣದಲ್ಲಿ ತಪ್ಪೇಸಿದ್ದಿದೆ.'
          : language === 'hi'
            ? 'कृपया पुनः प्रयास करें। त्रुटि हुई।'
            : 'Sorry, I could not process the scene. Please try again.',
        confidence: 'low',
        needsRetry: true,
        disclaimer: 'This is an AI description. Please verify your surroundings.',
        language,
      };
    }

    return {
      headline: 'Scene Overview',
      spokenSummary: language === 'kn'
        ? `ಎಡಕ್ಕೆ: ${data.left}. ಮಧ್ಯದಲ್ಲಿ: ${data.center}. ಬಲಕ್ಕೆ: ${data.right}`
        : language === 'hi'
          ? `बाईं ओर: ${data.left}. मध्य में: ${data.center}. दाईं ओर: ${data.right}`
          : `Left: ${data.left}. Center: ${data.center}. Right: ${data.right}`,
      details: data,
      confidence: data.confidence,
      needsRetry: false,
      disclaimer: 'This is an AI description. Please verify your surroundings.',
      language,
    };
  },

  document: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದಲ್ಲಿನ ಸರಳ ಅಥವಾ ಸ್ಪಷ್ಟ ದಸ್ತಾವೇಜ ಪಠ್ಯವನ್ನು ಓದಿ. ಸಂಪೂರ್ಣ ಮತ್ತು ಮೂಲ ಪಠ್ಯವನ್ನು ನೀಡಿ.'
      : language === 'hi'
        ? 'इस छवि में साफ़ और स्पष्ट दस्तावेज़ का पाठ पढ़ें। पूरा और मूल पाठ दें।'
        : 'Read the clear and legible document text in the image. Provide complete and original text.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            text: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['text', 'confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let parsed: any;
    try {
      parsed = JSON.parse(textResponse);
    } catch {
      parsed = { text: textResponse, confidence: 'medium' };
    }

    return {
      headline: 'Document content',
      spokenSummary: parsed.text?.substring(0, 200) + (parsed.text?.length > 200 ? '...' : ''),
      extractedText: parsed.text,
      confidence: parsed.confidence as 'high' | 'medium' | 'low',
      needsRetry: parsed.confidence === 'low',
      disclaimer: 'Please verify the document text.',
      language,
    };
  },

  medicine: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದ ಔಷಧಿ ಲೇಬಲ್‌ವನ್ನು ಓದಿ. ಒಟ್ಟು ವಿವರಗಳನ್ನು ನೀಡಿ: ಔಷಧಿ ಹೆಸರು, ಮಧ್ಯಮ, ದೂರು, ತೀವ್ರ, ಬಳಿಯ, ಮತ್ತು ಆಪಾಯ.'
      : language === 'hi'
        ? 'इस छवि में दवा के लेबल को पढ़ें। सभी विवरण दें: नाम, मध्यम, तीव्र, बल, आपाध, और आपतकाल।'
        : 'Read the medicine label in the image. Provide all details: name, strength, dosage, warnings, and expiry.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            strength: { type: 'string' },
            dosage: { type: 'string' },
            warning: { type: 'string' },
            expiry: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let data: any;
    try {
      data = JSON.parse(textResponse);
    } catch {
      data = { confidence: 'low' };
    }

    const details = [
      data.name && `Name: ${data.name}`,
      data.strength && `Strength: ${data.strength}`,
      data.dosage && `Dosage: ${data.dosage}`,
      data.warning && `Warning: ${data.warning}`,
      data.expiry && `Expires: ${data.expiry}`,
    ].filter(Boolean).join('. ');

    return {
      headline: 'Medicine information',
      spokenSummary: details || 'Could not extract medicine details.',
      details: data,
      confidence: data.confidence,
      needsRetry: data.confidence === 'low',
      disclaimer: 'This is not medical advice. Consult a healthcare professional.',
      language,
    };
  },

  nutrition: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದ ಪೌಷ್ಟಿಕ ಲೇಬಲ್‌ವನ್ನು ಓದಿ. ಕ್ಯಾಲೋರಿ, ಪ್ರೋಟೀನ್, ಕಾರ್ಬೋಹೈಡ್ರೇಟ್, ಕಡriends, ಸಕ್ಕರೆ, ಒಣಗಿದ ನೀರಿನ ಭಾಗ, ಮತ್ತು ಅಲೆರ್ಜನ್‌ಗಳನ್ನು ನೀಡಿ.'
      : language === 'hi'
        ? 'इस छवि में पौष्टिक लेबल को पढ़ें। कैलोरी, प्रोटीन, कार्बोहाइड्रेट, फैट, शुगर, सोडियम, और एलर्जन्स दें।'
        : 'Read the nutrition label in the image. Provide calories, protein, carbs, fat, sugar, sodium, and allergens.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            calories: { type: 'number' },
            protein: { type: 'number' },
            carbs: { type: 'number' },
            fat: { type: 'number' },
            sugar: { type: 'number' },
            sodium: { type: 'number' },
            allergens: { type: 'array', items: { type: 'string' } },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let data: any;
    try {
      data = JSON.parse(textResponse);
    } catch {
      data = { confidence: 'low' };
    }

    const details = [
      data.calories !== undefined && `Calories: ${data.calories}`,
      data.protein !== undefined && `Protein: ${data.protein}g`,
      data.carbs !== undefined && `Carbs: ${data.carbs}g`,
      data.fat !== undefined && `Fat: ${data.fat}g`,
      data.sugar !== undefined && `Sugar: ${data.sugar}g`,
      data.sodium !== undefined && `Sodium: ${data.sodium}mg`,
      data.allergens?.length && `Allergens: ${data.allergens.join(', ')}`,
    ].filter(Boolean).join('. ');

    return {
      headline: 'Nutrition facts',
      spokenSummary: details || 'Could not extract nutrition information.',
      details: data,
      confidence: data.confidence,
      needsRetry: data.confidence === 'low',
      disclaimer: 'Please verify nutrition information on the package.',
      language,
    };
  },

  shopping: async (imageBase64: string, language: 'en' | 'kn' | 'hi'): Promise<VisionResponse> => {
    if (!genAI) throw new Error('Gemini API key not configured');

    const prompt = language === 'kn'
      ? 'ಈ ಚಿತ್ರದ ಷಾಪಿಂಗ್ ಲೇಬಲ್‌ವನ್ನು ಓದಿ.ಉತ್ಪನ್ನದ ಹೆಸರು, ಬ್ರಾಂಡ್, MRP,Qty, ಮತ್ತು ತೀರ್ಮಾನವನ್ನು ನೀಡಿ.'
      : language === 'hi'
        ? 'इस छवि में शॉपिंग लेबल को पढ़ें। उत्पाद का नाम, ब्रांड, MRP, मात्रा, और एक्सपायरी दें।'
        : 'Read the shopping label in the image. Provide product name, brand, MRP, quantity, and expiry.';

    const response = await genAI.models.generateContent({
      model: SERVER_CONFIG.MODEL_VISION,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          properties: {
            productName: { type: 'string' },
            brand: { type: 'string' },
            mrp: { type: 'number' },
            quantity: { type: 'string' },
            expiry: { type: 'string' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['confidence'],
        },
      },
    });

    const textResponse = getResponseText(response);
    let data: any;
    try {
      data = JSON.parse(textResponse);
    } catch {
      data = { confidence: 'low' };
    }

    const details = [
      data.productName && `Product: ${data.productName}`,
      data.brand && `Brand: ${data.brand}`,
      data.mrp !== undefined && `MRP: ₹${data.mrp}`,
      data.quantity && `Qty: ${data.quantity}`,
      data.expiry && `Expires: ${data.expiry}`,
    ].filter(Boolean).join('. ');

    return {
      headline: 'Shopping label',
      spokenSummary: details || 'Could not extract shopping label information.',
      details: data,
      confidence: data.confidence,
      needsRetry: data.confidence === 'low',
      disclaimer: 'Please verify price and details on the actual product.',
      language,
    };
  },
};

// Vision API endpoint
router.post('/',
  body('image').isString().notEmpty(),
  body('mode').isIn(['read', 'currency', 'scene', 'document', 'medicine', 'nutrition', 'shopping']),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid input', details: errors.array() });
    }

    const { image, mode, language = 'en' } = req.body;
    const cleanImage = String(image).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

    try {
      const handler = visionHandlers[mode as keyof typeof visionHandlers];
      if (!handler) {
        return res.status(400).json({ error: `Unknown mode: ${mode}` });
      }

      const result = await handler(cleanImage, language as 'en' | 'kn' | 'hi');
      res.json(result);
    } catch (error) {
      console.error('Vision API error:', error);
      res.status(500).json({ error: 'Processing failed', message: (error as Error).message });
    }
  }
);

// Follow-up Q&A endpoint
router.post('/followup',
  body('image').isString().notEmpty(),
  body('question').isString().notEmpty(),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    const { image, question, language = 'en' } = req.body;

    if (!genAI) throw new Error('Gemini API key not configured');

    try {
      const prompt = language === 'kn'
        ? `ಈ ಚಿತ್ರದಿಂದ ಈ ಪ್ರಶ್ನೆ ಮೇಲೆ ಉತ್ತರ ನೀಡಿ: ${question}`
        : language === 'hi'
          ? `इस छवि के आधार पर इस प्रश्न का उत्तर दें: ${question}`
          : `Answer this question about the image: ${question}`;

      const response = await genAI.models.generateContent({
        model: SERVER_CONFIG.MODEL_VISION,
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: image,
                },
              },
            ],
          },
        ],
      });

      res.json({ headline: question, spokenSummary: getResponseText(response) });
    } catch (error) {
      console.error('Follow-up error:', error);
      res.status(500).json({ error: 'Follow-up failed', message: (error as Error).message });
    }
  }
);

export default router;