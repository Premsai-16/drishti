import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI } from '@google/genai';
import { SERVER_CONFIG } from '../config.js';

const router = Router();
const genAI = SERVER_CONFIG.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY })
  : null;

router.post(
  '/',
  body('audio').isString().notEmpty().isLength({ max: 8 * 1024 * 1024 }),
  body('language').optional().isIn(['en', 'hi', 'kn']),
  // Browsers report e.g. "audio/webm;codecs=opus"; only the base type matters.
  body('mimeType')
    .optional()
    .customSanitizer((value: unknown) =>
      typeof value === 'string' ? (value.split(';')[0] ?? '').trim().toLowerCase() : value,
    )
    .isIn(['audio/wav', 'audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/ogg', 'audio/flac']),
  async (req, res) => {
    if (!validationResult(req).isEmpty())
      return res.status(400).json({ error: 'Expected base64 audio and a supported MIME type.' });
    if (!genAI) return res.status(503).json({ error: 'Cloud transcription is not configured.' });

    const { audio, language = 'en', mimeType = 'audio/wav' } = req.body as {
      audio: string;
      language?: string;
      mimeType?: string;
    };
    try {
      const result = await genAI.models.generateContent({
        model: SERVER_CONFIG.MODEL_TRANSCRIBE,
        contents: [
          {
            text: `Transcribe the recording verbatim in its original language. Expected language: ${language}. Return only the transcript.`,
          },
          { inlineData: { data: audio, mimeType } },
        ],
      });
      const transcript = result.text?.trim();
      if (!transcript) return res.status(422).json({ error: 'No transcript returned.' });
      res.json({ status: 'success', language, transcript });
    } catch (error) {
      console.error('Transcribe error:', error instanceof Error ? error.message : error);
      res.status(502).json({ error: 'Speech provider unavailable.' });
    }
  },
);

export default router;
