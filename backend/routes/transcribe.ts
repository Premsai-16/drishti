import { Router } from "express";
import { body, validationResult } from "express-validator";
import { GoogleGenAI } from "@google/genai";
import { SERVER_CONFIG } from "../config.js";

const router = Router();
router.post(
  "/",
  body("audio").isString().notEmpty(),
  body("language").optional().isIn(["en", "hi", "kn"]),
  body("mimeType")
    .optional()
    .isIn([
      "audio/wav",
      "audio/webm",
      "audio/mp3",
      "audio/mpeg",
      "audio/ogg",
      "audio/flac",
    ]),
  async (req, res) => {
    if (!validationResult(req).isEmpty())
      return res
        .status(400)
        .json({ error: "Expected base64 audio and a supported MIME type." });
    if (!SERVER_CONFIG.GEMINI_API_KEY)
      return res
        .status(503)
        .json({ error: "Cloud transcription is not configured." });
    const { audio, language = "en", mimeType = "audio/wav" } = req.body;
    try {
      const ai = new GoogleGenAI({ apiKey: SERVER_CONFIG.GEMINI_API_KEY });
      const result = await ai.models.generateContent({
        model: SERVER_CONFIG.MODEL_TRANSCRIBE,
        contents: [
          {
            text:
              "Transcribe the recording verbatim in its original language. Expected language: " +
              language +
              ". Return only the transcript.",
          },
          { inlineData: { data: audio, mimeType } },
        ],
      });
      if (!result.text?.trim())
        return res.status(422).json({ error: "No transcript returned." });
      res.json({ status: "success", language, transcript: result.text.trim() });
    } catch {
      res.status(502).json({ error: "Speech provider unavailable." });
    }
  },
);
export default router;
