# Story 10: Security hardening

**Size:** Medium
**Depends on:** 01 (user accounts, so routes can check identity)
**Status:** Done (desktop beta scope)

## User story

As a maintainer, I want the app hardened against common attacks, so that it is safe to run as a public or shared deployment.

## Why this matters

The app renders model output as Markdown, accepts base64 images, runs API routes without strong validation, and has only an in-memory rate limiter on `/api/stop`. These are common attack points.

## Current state

- `lib/markdown.ts`: `stripXSS()` uses regexes on raw HTML, then `cleanNode()` enforces an allowlist in the browser DOM. Raw HTML is escaped, but regex sanitizers are easy to slip past; better to never parse unsafe HTML into the DOM before cleaning. `marked` output goes straight into `template.innerHTML` before `cleanNode`, which is risky.
- `app/api/chats/[id]/messages/route.ts`: `POST` requires `role` and `content` but does not limit length, check image count, check role values, or check the chat exists and is owned by the caller. `PUT` accepts any message id in the body.
- `components/Composer.tsx`: image input has `accept="image/*"`, which is a hint only. There is no size or count limit before images become base64 in the store and database.
- `app/api/chat/route.ts`: limits the whole body to 32 MB and message count to 1000 and each content to 100000 chars, but there is no per-IP or per-user rate limit.
- `app/api/stop/route.ts`: rate limiter is an in-memory `Map`, so it resets on restart and does not work across multiple server instances.
- No Content-Security-Policy or other security headers in `next.config.js`.

## Acceptance criteria

- [x] Markdown rendering never assigns uncleaned HTML to `innerHTML`. Clean the parsed DOM first, then insert the cleaned nodes, or render without raw HTML at all. Add tests with common XSS payloads: `<img onerror>`, `<script>`, `javascript:` links, `<svg onload>`, `<iframe>`, `data:` URLs, and malformed tags.
- [x] Only `http:`, `https:`, and `mailto:` links are allowed, with `rel="noopener noreferrer"`, `target="_blank"`. Images in Markdown are not rendered as remote loads unless allowed (remote images can leak data); keep the current text fallback or route them through a safe proxy.
- [x] Image uploads are checked on the client and the server: allowed MIME types (png, jpeg, webp, gif), a max size per image (for example 5 MB), and a max count per message (for example 4). Reject with a clear error.
- [x] Every message write route validates: role is one of `user`, `assistant`, `system`; content length limit; chat id is a valid UUID and exists; message id is valid and belongs to the chat; body size limit.
- [ ] Rate limiting works across instances (cloud only; single-user desktop needs no shared limiter) (for example a Postgres table or an external store) and covers `/api/chat`, `/api/chats` writes, `/api/stop`, and any new embedding or upload routes. Return `429` with `Retry-After`. Keys are per user (story 01) or per IP with sane limits.
- [x] `next.config.js` sends security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` or `frame-ancestors`, and a Content-Security-Policy that fits the app (inline styles are used, so plan the policy around that).
- [x] Error responses never leak stack traces, SQL, or `DATABASE_URL`.
- [x] No secrets are committed; `.env.local` stays ignored.
- [x] Tests for the sanitizer and validation (added in story 11).

## Implementation notes

1. Markdown: parse with `marked`, then use a DOM-based sanitizer (or write a small DOM walker that only builds allowed elements from an inert document). Never set `innerHTML` from raw input. Run tests in a DOM test environment (jsdom or happy-dom) when story 11 lands.
2. Images: validate magic bytes (file signature), not only the declared MIME type. Downscale large images before sending if you can. Do not log base64 data.
3. Validation: put shared validators in `lib/validate.ts` (uuid, role, string length, image list) and use them in routes. Keep client checks as UX only; the server is the authority.
4. Rate limiter: a simple `rate_limits (key, window_start, count)` table with an upsert works on Postgres and is shared by instances. Clean old rows periodically.
5. Headers: add a `headers()` block in `next.config.js`. Test with `curl -I http://localhost:3000`.
6. Do not trust client-supplied `user_id`; read the session (story 01).

## Files likely touched

- `lib/markdown.ts`, new `lib/validate.ts`, new `lib/rate-limit.ts`
- `app/api/chat/route.ts`, `app/api/stop/route.ts`, all routes under `app/api/chats/`
- `components/Composer.tsx`
- `next.config.js`
- Tests for markdown and validation

## Out of scope

- Penetration testing or a formal security audit
- Login brute-force protection details (cover in story 01 if you add passwords)

## Testing

- Add a unit test suite with XSS payloads and confirm only plain text or safe links come out.
- Send a 50 MB image and a text file renamed to `.png` to the API; both must fail cleanly.
- Send `role: "admin"` or a 10 MB message body to the messages route; must return `400`.
- Hit `/api/chat` over the limit; must return `429`.
- Check response headers with `curl -I`.

## Definition of done

Acceptance criteria are checked, tests pass, and the security-relevant changes are listed in the pull request.
