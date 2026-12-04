export const SERVER_CONFIG = {
  PORT: Number(process.env.PORT) || 3000,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  RATE_LIMIT_WINDOW: 60000, // 1 minute
  RATE_LIMIT_MAX: 60, // 60 requests per minute per IP
  // Base64 length of the largest accepted image (~4.5 MB of binary data)
  MAX_IMAGE_BASE64_CHARS: Math.ceil((4.5 * 1024 * 1024 * 4) / 3),

  // Model IDs (all overridable via environment variables)
  MODEL_VISION: process.env.MODEL_VISION || 'gemini-3.5-flash-lite',
  MODEL_FAST: process.env.MODEL_FAST || 'gemini-3.5-flash-lite',
  MODEL_LIVE: process.env.MODEL_LIVE || 'gemini-3.8-live',
  MODEL_TRANSCRIBE: process.env.MODEL_TRANSCRIBE || 'gemini-3.5-flash-lite',
  MODEL_TTS: process.env.MODEL_TTS || 'gemini-2.5-flash-preview-tts',
};

// Validate API key on startup
export function validateConfig() {
  if (!SERVER_CONFIG.GEMINI_API_KEY) {
    console.error('⚠️  GEMINI_API_KEY is not set. Cloud features (vision, transcription, live) are disabled.');
    console.error('   Set it in the .env file or environment variables. On-device features still work.');
  }
}
