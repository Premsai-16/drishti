// Model configuration - all overridable via environment variables
export const CONFIG = {
  // Vision models
  MODEL_VISION: import.meta.env.VITE_MODEL_VISION || 'gemini-2.0-flash',
  MODEL_FAST: import.meta.env.VITE_MODEL_FAST || 'gemini-2.0-flash-lite',
  MODEL_LIVE: import.meta.env.VITE_MODEL_LIVE || 'gemini-2.0-flash-live-001',

  // Transcription and TTS
  MODEL_TRANSCRIBE: import.meta.env.VITE_MODEL_TRANSCRIBE || 'gemini-2.0-flash',
  MODEL_TTS: import.meta.env.VITE_MODEL_TTS || 'gemini-2.0-flash',

  // API configuration
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',

  // Language settings
  DEFAULT_LANGUAGE: (import.meta.env.VITE_DEFAULT_LANGUAGE as 'en' | 'kn' | 'hi') || 'en',
  SUPPORTED_LANGUAGES: ['en', 'kn', 'hi'] as const,

  // Detection thresholds
  GUARDIAN_FPS: 8,
  COCO_CONFIDENCE_THRESHOLD: 0.5,

  // Latency targets (ms)
  TARGET_WAKE_TO_LISTEN: 300,
  TARGET_INTENT_MATCH: 20,
  TARGET_OBSTACLE_ALERT: 400,
  TARGET_SCAN_TO_SPEAK: 2500,
  TARGET_LIVE_REPLY: 1500,
};

// Design tokens
export const DESIGN_TOKENS = {
  colors: {
    primary: '#FFB020',      // Saffron
    listening: '#2DD4BF',     // Teal
    alert: '#FF6B5E',         // Coral
    background: '#0A0F24',    // Night Ink
    surface: '#FBF8F2',       // Paper
    textLight: '#EAF0FF',     // Ink Text
    textDark: '#10142B',      // Ink Text Dark
  },
  spacing: {
    xs: '12px',
    sm: '16px',
    md: '24px',
    lg: '32px',
    xl: '48px',
  },
  radii: {
    orb: '28px',
    control: '16px',
    card: '12px',
  },
} as const;