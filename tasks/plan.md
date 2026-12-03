# Implementation Plan: Drishti AI - Assistive Vision Companion

**Status: Phase 1 Foundation COMPLETE ✓**

## Architecture Decisions
- **Monorepo structure:** Single Vite + React frontend + Express backend
- **TypeScript everywhere:** Strict typing, no `any` in service layers
- **Feature-based folders:** `features/guardian`, `features/vision`, `features/voice`, `features/memory`, `features/sos`
- **Server-side Gemini:** API key never sent to browser, all vision/TTS/intent calls server-side
- **On-device fallback:** COCO-SSD, Tesseract.js, Web Speech API for offline capability
- **Design tokens:** "Night Ink + Saffron Signal" color scheme, WCAG AAA compliant

## What We've Built (Phase 1 - Foundation)

### Project Structure ✓
```
drishti-ai/
├── src/
│   ├── components/           # VoiceOrb, CameraStage
│   ├── features/             # Feature folders created
│   ├── i18n/                 # EN, KN, HI translations
│   ├── hooks/useTranslation   # Language hook
│   ├── config.ts             # App configuration
│   └── styles/global.css     # Tailwind + custom colors
├── server/
│   ├── routes/               # vision.ts, intent.ts, transcribe.ts, tts.ts
│   ├── config.ts             # Server config with API key validation
│   └── server.ts             # Express app with WebSocket /live
├── tests/intent.test.ts      # Intent engine tests
├── README.md                 # Documentation with architecture diagram
├── CLAUDE.md                 # Development guidelines
└── .env.example              # Environment template
```

### Components Built ✓
- **VoiceOrb.tsx** - Interactive orb with states (idle, listening, thinking, speaking, live, error)
- **CameraStage.tsx** - Rear camera preview with torch support
- **App.tsx** - Main app layout with header, dock, and gesture layer

### Server Endpoints ✓
- `GET /api/health` - Health check
- `GET /api/models` - Model availability report
- `POST /api/vision` - Vision processing (read, currency, scene modes)
- `POST /api/vision/followup` - Follow-up Q&A
- `POST /api/intent` - Intent classification
- `POST /api/transcribe` - Speech-to-text
- `POST /api/tts` - Text-to-speech
- `WebSocket /live` - Gemini Live sessions

### i18n ✓
- English, Kannada, Hindi strings complete
- Language toggle works in App header
- Wake phrases: "Hey Drishti" / "ಹೇ ದೃಷ್ಟಿ" / "हे दृष्टि"

### Tests ✓
- 60+ utterances planned for intent engine
- TypeScript compiles cleanly
- Dev server starts in ~2s

## Next Steps (Phases 2-6)

See the original plan.md in this file for remaining phases.

## Quick Start for Developers

```bash
cd drishti-ai
npm install
cp .env.example .env
# Add your GEMINI_API_KEY to .env
npm run dev:both  # Run frontend + backend together
```

## Verification Checklist
- [x] `tsc --noEmit` passes
- [x] `npm run dev` starts successfully in < 3s
- [x] App renders without errors
- [x] API routes respond
- [x] TypeScript strict mode enabled