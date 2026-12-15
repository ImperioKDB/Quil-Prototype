# Quil pre-launch — runbook and release gates

This is an isolated marketing release on `feat/prelaunch-waitlist`, based on the approved frontend prototype. The studio remains in development. Do not deploy the repo root, the old preview server, or the application branch. Serve **prelaunch/server.mjs** only; it exposes the landing document, a dedicated waitlist client, the required local marketing assets and two waitlist API routes. All workspace/authentication paths and app.js return 404. The static homepage snapshot preserves the approved hero, typography, wave footer and lightweight motion; explanatory feature diagrams describe the intended product rather than promise current production functionality.

## Safe local preview

Node 22 or newer, no new runtime package dependencies:
```powershell
node prelaunch/server.mjs --demo
```
Visit http://127.0.0.1:4180/ in Chrome or Edge. Use `designer@example.test` and explicitly check consent. Demo requests never reach Brevo or Cloudflare and do not store registrations. Starting without --demo or the live environment leaves registration closed. To change the preview port, set $env:PORT = "4181". Do not put credentials in shell history, this file, source, URLs, or chats.

## Tests
```powershell
node --test prelaunch/waitlist.test.mjs
npm ci
npx playwright install chromium
node prelaunch/browser-check.mjs
```
Browser captures appear under artifacts/prelaunch/. Native HTTP tests verify the public allowlist, default-off mode, consent and input limits. Provider tests inject synthetic responses only. Browser checks use localhost and demo mode. A live canary is a separate authorization and must use a verified owner-controlled mailbox only.

## Provisioning (not performed)
- Owner approves release domain, operator/contact, retention policy, actual privacy notice, handling of deletion requests, and lawful consent/communication practices. Confirm product descriptions and approved visual design. The included notice is a draft, not a legal compliance certification.
- Use a dedicated Quil Brevo account/list and active double-opt-in transactional template with the DOI link (`{{ params.DOIurl }}`). Authenticate sender/domain; configure suppression, tracking off unless appropriate consent exists, and unsubscribe for all launch marketing. Never add unconfirmed contacts to launch campaigns. Do not reuse Scholars credentials or lists.
- Register a Turnstile widget for the exact public hostname and configure action quil_waitlist. Server validates success, hostname and action. Turnstile's public sitekey may be exposed; the secret must remain server-only.
- Choose hosting before live deployment. The reference implementation is a dependency-free Node HTTP server listening on loopback, suitable behind a trusted HTTPS reverse proxy. Cloudflare is an optional edge/hosting choice; no Cloudflare account, Worker, DNS or deployment configuration was changed. For Cloudflare Workers, adapt the endpoint to Fetch API and use isolated static assets plus production rate-limiting bindings before deployment, not the Node server unmodified.
- Restrict direct origin access; configure edge request limits for POST /api/waitlist, per-client IP rate limits, request-body limits, HTTPS, and redacted access/exception logs. The in-process backstop stores bounded hashes only; it is not distributed/durable across restarts. The default socket-IP limit is conservative behind a shared reverse proxy, and can throttle legitimate users. Validate traffic behaviour in staging and add a trusted per-client IP adapter or a shared limiter if needed before exposing publicly.
- Confirm provider behavior for pending duplicates, existing confirmed/suppressed contacts, unsubscribed contacts, and failed/ambiguous provider outcomes. Do not override suppression. Confirm list membership only after clicking DOI, and check opt-in records. Check that duplicate cooldown and provider quotas are adequate under load.
- Add privacy-respecting aggregate page-view analytics if approved; use Brevo confirmed-list totals for conversions, not HTTP 202 response counts. Do not collect raw email analytics events. Analytics instrumentation and an approved branded Open Graph image are pending; title/description and live canonical URL are implemented.

## Production-only environment
All values are provided through the hosting secret/environment manager. No example secret values in Git.
| Variable | Meaning |
|---|---|
| WAITLIST_ENABLED | 1 only after approved staging/production activation |
| WAITLIST_EDGE_PROTECTED | 1 only after edge protections actually verified; this is an operator attestation, not an automatic configuration check |
| WAITLIST_PUBLIC_ORIGIN | Exact HTTPS origin, no trailing slash |
| WAITLIST_OPERATOR | Approved controller/operator name |
| WAITLIST_CONTACT | Real privacy contact email |
| WAITLIST_RETENTION | Owner-approved retention/deletion information |
| BREVO_API_KEY | Dedicated Quil API key (secret) |
| BREVO_LIST_ID | Positive integer confirmed-waitlist list ID |
| BREVO_DOI_TEMPLATE_ID | Positive integer active DOI template ID |
| TURNSTILE_SITE_KEY | Public widget key |
| TURNSTILE_SECRET_KEY | Server secret |
| PORT | Optional listening port; default 4180 |

Without live enablement the site is noindex and POST returns 503. With live enablement missing settings fail startup. Set WAITLIST_ENABLED=0 or revert to the disabled version to close registration immediately; separately pause marketing campaigns if necessary. Neither setting deletes existing Brevo subscribers.

## Acceptance gates
- W01 Public landing identity, all navigation, and no studio/auth routes. Static source checks passed; native HTTP/browser pending.
- W02 Form labels, required explicit consent, error/retry/pending/accepted states, privacy link, fictional demo, keyboard/touch and reduced motion. Isolated logic checks passed; browser pending.
- W03 Strict same-origin JSON request, body limit, validated normalized email, honeypot, bounded IP/email backstop, disabled-by-default and secrets never in public response. Isolated checks passed; native HTTP and staging edge protection pending.
- W04 Turnstile server verification and Brevo DOI request with fixed server-controlled list/template, approved domain, no suppression bypass, duplicate and provider failure behavior. Isolated mock checks passed; native tests and actual provider canary pending.
- W05 Native HTTP/Playwright suite, screenshots, responsive overflow, accessibility audit, privacy/consent and performance review. NOT RUN.
- W06 Real sender/domain, dedicated list/template, approved privacy/retention, deployment/edge protection, live owner-only canary, confirm/unsubscribe and marketing workflow, social image and analytics decision. BLOCKED pending owner configuration and approval.

## Official integration references
Brevo DOI: https://developers.brevo.com/reference/create-doi-contact
Brevo contact lookup: https://developers.brevo.com/reference/get-contact-info
Turnstile server validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
