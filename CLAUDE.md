# Drishti AI - Development Guidelines

## Project Overview

**Drishti AI** (दृष्टि AI | ದೃಷ್ಟಿ AI) is a voice-first assistive vision companion for blind and low-vision users.

## Architecture

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4
- **Backend**: Express + WebSocket for Live sessions
- **AI**: Gemini API (server-side only, key in `.env`)
- **Offline**: COCO-SSD, Tesseract.js, Web Speech API

## Key Files

- `frontend/src/config.ts` - Frontend configuration (overridable via VITE_ env vars)
- `frontend/src/i18n/` - Translation tables for English, Kannada, Hindi
- `frontend/src/hooks/useTranslation.ts` - Language hook
- `backend/config.ts` - Server configuration with API key validation
- `backend/routes/*.ts` - API endpoints (`intentEngine.ts` holds the pure, unit-tested intent logic)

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

Import translations from `frontend/src/i18n/*.ts` and use `t('key')` via `useTranslation()` hook.

Language names: `en`, `kn`, `hi`

## Server Safety

- API key never sent to browser
- Rate limiting on all `/api/` endpoints
- Helmet headers enabled
- Image size limited to 4.5MB (enforced by request validation)
- No logging of sensitive data

## Privacy First

- Camera frames never persisted
- IndexedDB only for preferences, memory, contacts
- One-tap "Delete Everything" required