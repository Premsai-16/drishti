# Changes made during the review

## Bugs fixed
- **Intent route:** "help" was classified as an SOS emergency (the SOS pattern was checked before HELP), and short words such as "ok" were mistaken for a read command by the fuzzy matcher. Logic now lives in `backend/routes/intentEngine.ts`; native-script (Hindi/Kannada) patterns no longer depend on `\b`, which only works for ASCII.
- **Vision route:** `/api/vision/followup` threw a 500 when no key was set, skipped input validation and did not strip data-URL prefixes. Missing key now returns 503; the 4.5 MB image limit from CLAUDE.md is enforced; the model's own arithmetic is no longer trusted for banknote totals; provider errors are logged, not leaked to the browser.
- **Vision prompts:** several Hindi/Kannada prompts were garbled (one contained stray Latin letters). Extraction prompts are now clean English with an explicit output-language instruction; spoken labels stay localised. Document and text results now speak the full text (it was cut to 200 characters / a generic sentence).
- **Gemini schemas** now use the SDK's `Type` enum.
- **Text-to-speech route** returned an unusable object; it now returns base64 audio plus its MIME type.
- **Transcribe route** rejected browser MIME types such as `audio/webm;codecs=opus`.
- **Server:** JSON error responses (oversized/malformed bodies, unknown `/api` paths), `limit` option for express-rate-limit v8.
- **Frontend type errors:** 22 errors from `getContext("2d")` on a canvas-or-OffscreenCanvas union, fixed with one helper (`frontend/src/canvas.ts`).

## Configuration
- `gemini-2.0-*` model names in `.env.example` were retired (June 2026); defaults now match `backend/config.ts`.
- Live model default `gemini-2.5-flash-native-audio-preview-12-2025` -> `gemini-3.8-live`.
- `npm test` now runs once (`vitest run`); `npm run test:watch` for watch mode.
- `CLAUDE.md` paths corrected (`server/` -> `backend/`, `src/` -> `frontend/src/`).

## Tests
- `tests/intent.test.ts` now tests the real backend module instead of a pasted copy, with regression cases for the bugs above.

## After copying these files in
Run `npm run build` (the existing `dist/` and `backend/dist/` predate these changes), then `npm test`.
