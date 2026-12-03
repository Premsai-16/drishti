export const SERVER_CONFIG = {
  PORT: process.env.PORT || 3000,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  RATE_LIMIT_WINDOW: 60000, // 1 minute
  RATE_LIMIT_MAX: 60, // 60 requests per minute per IP

  // Model IDs
  MODEL_VISION: process.env.MODEL_VISION || 'gemini-3.5-flash-lite',
  MODEL_FAST: process.env.MODEL_FAST || 'gemini-3.5-flash-lite',
  MODEL_LIVE: process.env.MODEL_LIVE || 'gemini-2.5-flash-native-audio-preview-12-2025',
  MODEL_TRANSCRIBE: process.env.MODEL_TRANSCRIBE || 'gemini-3.5-flash-lite',
  MODEL_TTS: process.env.MODEL_TTS || 'gemini-2.5-flash-preview-tts',
};

// Validate API key on startup
export function validateConfig() {
  if (!SERVER_CONFIG.GEMINI_API_KEY) {
    console.error('⚠️  GEMINI_API_KEY is not set. Server will fail to process vision requests.');
    console.error('   Set it in .env file or environment variables.');
  }
}