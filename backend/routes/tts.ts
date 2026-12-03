import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { GoogleGenAI } from '@google/genai';
import { SERVER_CONFIG } from '../config.js';

const router = Router();
let genAI: GoogleGenAI | null = null;

if (SERVER_CONFIG.GEMINI_API_KEY) {
  genAI = new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY });
}

// Text-to-speech via Gemini
router.post('/',
  body('text').isString().notEmpty(),
  body('language').optional().isIn(['en', 'kn', 'hi']),
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid input' });
    }

    const { text, language = 'en' } = req.body as { text: string; language?: string };

    if (!genAI) {
      // Fallback to Web Speech API synthesis info
      return res.json({
        status: 'fallback',
        language,
        message: 'Using browser Web Speech API for speech synthesis',
        text,
      });
    }

    try {
      const response = await genAI.models.generateContent({
        model: SERVER_CONFIG.MODEL_TTS,
        contents: [{ text: `Please speak this text in ${language}: ${text}` }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            languageCode: language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-US',
          },
        },
      });

      // For now, return success with the audio data
      // In production, you would convert the audio to a downloadable format
      res.json({
        status: 'success',
        language,
        message: 'Audio generated successfully',
        // The audio data would be here in production
        audioData: response.candidates?.[0]?.content?.parts?.[0] || null,
      });
    } catch (error) {
      console.error('TTS error:', error);
      // Fallback to browser TTS
      res.json({
        status: 'fallback',
        language,
        message: 'Falling back to browser TTS',
        text,
      });
    }
  }
);

export default router;