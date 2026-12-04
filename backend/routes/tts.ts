import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI } from '@google/genai';
import { SERVER_CONFIG } from '../config.js';

const router = Router();
const genAI = SERVER_CONFIG.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY })
  : null;

const LOCALES: Record<string, string> = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' };

// Text-to-speech via Gemini. On success the response carries base64 audio
// (Gemini returns 24 kHz 16-bit mono PCM, see `mimeType`). When cloud speech is
// unavailable the client should fall back to the browser's speechSynthesis.
router.post(
  '/',
  body('text').isString().trim().notEmpty().isLength({ max: 2000 }),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    const { text, language = 'en' } = req.body as { text: string; language?: string };

    if (!genAI) {
      return res.json({
        status: 'fallback',
        language,
        message: 'Cloud speech is not configured. Use the browser speech synthesis.',
        text,
      });
    }

    try {
      const response = await genAI.models.generateContent({
        model: SERVER_CONFIG.MODEL_TTS,
        contents: [{ role: 'user', parts: [{ text }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            languageCode: LOCALES[language] ?? 'en-IN',
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) throw new Error('No audio returned');
      res.json({
        status: 'success',
        language,
        audio: part.inlineData.data,
        mimeType: part.inlineData.mimeType ?? 'audio/L16;codec=pcm;rate=24000',
      });
    } catch (error) {
      console.error('TTS error:', error instanceof Error ? error.message : error);
      res.json({
        status: 'fallback',
        language,
        message: 'Cloud speech failed. Use the browser speech synthesis.',
        text,
      });
    }
  },
);

export default router;
