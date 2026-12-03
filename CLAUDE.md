# Drishti AI - Development Guidelines

## Project Overview

**Drishti AI** (दृष्टि AI | ದೃಷ್ಟಿ AI) is a voice-first assistive vision companion for blind and low-vision users.

## Architecture

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Backend**: Express + WebSocket for Live sessions
- **AI**: Gemini API (server-side only, key in `.env`)
- **Offline**: COCO-SSD, Tesseract.js, Web Speech API

## Key Files

- `src/config.ts` - Model configuration (overridable via env vars)
- `src/i18n/` - Translations for English, Kannada, Hindi
- `src/hooks/useTranslation.ts` - Language hook
- `server/config.ts` - Server configuration with API key validation
- `server/routes/*.ts` - API endpoints

## Development

```bash
npm run dev:both  # Run frontend + backend together
npm run build     # Production build
npm run typecheck # Check types
```

## Code Style

- Strict TypeScript (no `any`)
- Feature-based folders in `src/features/`
- CSS variables in `:root`, not Tailwind classes
- WCAG AAA color contrast (7:1 minimum)
- Voice-first: all UI elements must be screen-reader friendly

## i18n Pattern

Import translations from `src/i18n/*.ts` and use `t('key')` via `useTranslation()` hook.

Language names: `en`, `kn`, `hi`

## Server Safety

- API key never sent to browser
- Rate limiting on all `/api/` endpoints
- Helmet headers enabled
- Image size limited to 4.5MB
- No logging of sensitive data

## Privacy First

- Camera frames never persisted
- IndexedDB only for preferences, memory, contacts
- One-tap "Delete Everything" required