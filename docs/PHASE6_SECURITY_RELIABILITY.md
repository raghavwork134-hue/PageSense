# Phase 6 — Backend reliability and security

## Implemented
- Configurable CORS for local web clients and Chrome extension origins.
- Per-client in-memory request rate limiting with HTTP 429 and `Retry-After`.
- Request size validation for webpage text.
- Bounded PDF read (configured maximum + one byte), file close, page-count cap, and selectable-text validation.
- Thread-safe session history access.
- Security response headers: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Cache-Control`.
- Minimal liveness (`/health`) and readiness (`/ready`) endpoints.
- Web search query and result length caps.
- API version bumped to 1.4.0.

## Configuration
See `.env.example`. Important settings:
- `CORS_ORIGINS`: comma-separated exact web origins.
- `CORS_ORIGIN_REGEX`: Chrome extension origin pattern. Keep this restricted to the Chrome extension scheme and 32-character extension IDs.
- `RATE_LIMIT_REQUESTS` / `RATE_LIMIT_WINDOW_SECONDS`: per-client request window.
- `MAX_PAGE_TEXT_CHARS`, `MAX_PDF_BYTES`, `MAX_PDF_PAGES`: input limits.

For a deployed web frontend, add its exact HTTPS origin to `CORS_ORIGINS`. Do not use `*` for production. Chrome extension origins are matched by the configured regex.

## Important limitations
- Rate-limit counters and conversation state are in process memory. They reset on restart and are not shared between multiple workers/instances. For production multi-instance deployment, move rate limiting and session state to Redis or an API gateway.
- IP-based limiting can group multiple users behind the same NAT and can be bypassed by distributed clients. Treat it as a basic abuse guard, not authentication.
- There is no user authentication or per-user quota in this phase. Do not expose a public endpoint with valuable paid model access without an auth layer and provider-side spend limits.
- PDF parsing limits reduce application-level buffering and processing, but hosting/proxy request-body limits should also be configured.
- Security headers and CORS are defense-in-depth, not a substitute for authentication, HTTPS, dependency updates, and deployment-level controls.

## Local verification
1. Start the API with your `.env` configured.
2. Open `http://127.0.0.1:8000/health` and expect `{"status":"ok"}`.
3. Open `http://127.0.0.1:8000/ready` and expect a ready response.
4. Send more than the configured request limit to `/chat` and confirm HTTP 429 with `Retry-After`.
5. Try an oversized page payload and an oversized/non-PDF upload; confirm clear 4xx errors.
6. Test the Chrome extension and verify CORS allows its `chrome-extension://...` origin.
7. Test your deployed frontend origin if configured.

Static source checks do not prove these runtime behaviors. Test them locally before deploying.
