# Story 20: Caching and streaming

**Size:** Medium
**Depends on:** 02, 12
**Status:** Done

## User story

As a user, I want repeated prompts to answer fast and replies to stream smoothly, so that the app feels instant without losing the live typing effect.

## Acceptance criteria

- [x] Completed chat replies are cached in memory (LRU, max 100 entries, default TTL 10 minutes).
- [x] The cache key includes the model, the windowed messages, and the request options.
- [x] A cache hit replays the reply as a chunked NDJSON stream, with the saved performance stats.
- [x] `X-Response-Cache` reports `hit`, `miss`, or `bypass`; `X-Prompt-Cache` still reports the system prompt cache.
- [x] The Regenerate action sends `cache: false` so the model runs again.
- [x] Only complete replies (done, no error, non-empty) are stored. Stopped or partial streams are not cached.
- [x] `X1_RESPONSE_CACHE_TTL_MS` overrides the reply cache TTL; `0` disables it.
- [x] The chat stream sends `Cache-Control: no-cache, no-store, no-transform` and `X-Accel-Buffering: no`.
- [x] When the client aborts, the upstream Ollama request is aborted too.
- [x] `/api/models` caches the Ollama model list for 30 seconds and supports `?refresh=1` (`X-Cache: hit|miss`).
- [x] `/_next/static/*` assets are cached for one year (`immutable`); images and icons for one day.
- [x] The system prompt cache (`lib/prompt-cache.ts`) is unchanged and still returns a hit on repeat prompts.
- [x] Typecheck and unit tests pass.

## Files touched

- `lib/response-cache.ts`, `lib/models-cache.ts` (new)
- `app/api/chat/route.ts`, `app/api/models/route.ts`
- `hooks/useGenerate.ts`, `components/Header.tsx`
- `next.config.js`
- `lib/response-cache.test.ts`, `app/api/chat/route.test.ts`, `app/api/models/route.test.ts`

## Testing

- `npm test`
- In the app, send the same prompt twice: the second reply streams from cache and the console/network shows `X-Response-Cache: hit`.
- Click Regenerate: the request has `cache: false` and `X-Response-Cache: bypass`.
- `curl -I` a `/_next/static/...` asset and check `Cache-Control: public, max-age=31536000, immutable`.
