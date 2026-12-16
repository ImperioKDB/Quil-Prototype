# Quil waitlist · frontend deadline tracker

**Snapshot** — 16 December 2026 · Africa/Lagos (WAT, UTC+1)

**Deliverable** — One draft PR from `feat/prelaunch-frontend` into `EO7dev/Quil:main` with the isolated landing page, waitlist UI and verification evidence.

**Next action** — F4 browser launch blocked and F5 root comparison in progress. Preserve current evidence; inspect candidate test activity/logs and compare completed baseline/candidate failures. Retry only browser phase with an alternate installed browser or capture manual evidence. Do not rerun the already-passing isolated frontend suite or publish before review.

**Working instructions** — [Open the integration guide](QUIL_WAITLIST_GUIDE.md).

This is the working record for the cross-account handoff. Keep updates in `docs/quil-waitlist/task.md` on `ImperioKDB/Quil-Prototype:docs/quil-waitlist-handoff`. Check for newer entries there after reading the pinned snapshot. The prototype's root tracker and the older transfer notes cover earlier work.

## Deadline tracker

All dates are **proposed planning targets**. No launch date or owner deadline has been agreed. If a target has passed, retain the original, record the reason and set a revised date. A deadline never authorizes a release.

| ID | Target in WAT | Owner | Status | Completion evidence |
| --- | --- | --- | --- | --- |
| F1 | 16 Dec 2026 | Frontend | Verified on GitHub | React source and proposed API contract located at [37c8751](https://github.com/ImperioKDB/Quil-Prototype/commit/37c875113ae0d8c4452274a49af8e046e1d1fc06). |
| F2 | 17 Dec 2026, 10 am | Frontend | Verified — local and remote reconciled | Identify local branch, HEAD, changes, remote branch and any existing PR. Reconcile assets and original work. |
| F3 | 17 Dec 2026, noon | Frontend | Verified — isolated RED/GREEN passed | Dedicated typecheck exits 0. Record the isolated test and build results for the exact candidate and compare with prior evidence. |
| F4 | 17 Dec 2026, 4 pm | Frontend | Blocked — browser startup | Record responsive widths, keyboard, reduced motion, assets, form scenarios, accessibility findings and screenshots at 360 and 1280 px. |
| F5 | 18 Dec 2026, 11 am | Frontend | In progress — root comparison | Review staged files, licences, secrets, isolated output and target regressions. Record candidate SHA and full checks, including unresolved failures. |
| F6 | 18 Dec 2026, 2 pm | Frontend | Pending | Remote SHA matches local SHA. Record one draft PR URL, CI status, gaps and review requests for design and API. |
| R1 | After draft review | EO7dev | Awaiting owner | Confirm the design, endpoint contract and privacy path. Report required frontend revisions. |
| R2 | Unscheduled | EO7dev | Outside frontend scope | Backend, abuse prevention, subscriber handling, confirmation, unsubscribe, privacy, hosting and launch approval remain separate. |

The frontend handoff is complete at F6. Keep the PR in draft while checks or owner decisions remain unresolved. A working preview does not establish that signups are live.

## Evidence at transfer

| Item | What is known | What remains |
| --- | --- | --- |
| Remote baseline | On 16 Dec, [EO7dev/Quil main](https://github.com/EO7dev/Quil/commit/c6414c78db14808c5646a1f05caa5786c32fcc38) had no `quil-launch/` entry. Searches found no matching remote branch or PR. | Recheck before writing. The laptop can have unpublished commits or files. |
| Local integration | The user ran the React frontend in `Quil-Prelaunch-Integration` and confirmed a responsive browser preview on 15 Dec. | Exact local HEAD, pending changes, viewport coverage and screenshots are unverified. |
| TypeScript | No successful isolated typecheck was captured. | Record output and exit code. Root typecheck omits this entry. |
| API tests | Prior local output on 15 Dec showed 1 file and 6/6 Vitest tests passing. [Test source](../../quil-launch/tests/api.test.ts) uses mocked fetch. | Run against the final candidate. Actual server behaviour and browser interactions remain unverified. |
| Vite build | Prior local output on 15 Dec reported a successful build with 46 transformed modules. | Inspect the new output and asset loads. Use the module count as historical context. |
| File transfer | The pinned tree has 13 React folder files and 22 selected assets and credits. A temporary Git path test with the target ignore rules staged 28/35 normally and 35/35 after explicitly adding seven font licences. | Inspect the real index. This rehearsal tested Git file selection only. No Windows commands or application checks were rerun on the laptop during documentation. |
| Publishing | A prior GitHub connection returned 403 on a target branch write. This session only inspected the target. | Verify authorized access when pushing. A permissions flag alone cannot confirm success. |

## Acceptance record

Keep original evidence when updating a row. Mark a pass only with the command, revision and result or a reproducible manual observation. Label prior user reports separately from reruns.

- [x] **Source located** — [React entry](../../quil-launch/src/main.tsx), [landing page](../../quil-launch/src/Landing.tsx), [form](../../quil-launch/src/Waitlist.tsx) and [API proposal](../../quil-launch/WAITLIST_CONTRACT.md).
- [ ] **W01 · Public page** — Preserve portrait, workflow, decision diagram, footer, anchors and native scroll. Verify all assets and exclude studio/auth code from the build.
- [ ] **W02 · Form and accessibility** — Check closed mode and retry, validation, consent, privacy link, announced status, keyboard, touch and focus. Confirm a second click cannot send a duplicate request.
- [x] **W03 · Client HTTP behaviour (synthetic isolated tests)** — Reconfirm strict config, explicit consent, exact 202 acknowledgement, invalid input, timeout, malformed responses, 429 and provider failure using synthetic tests. Leave server enforcement to EO7dev.
- [ ] **W05 · Regression evidence** — Record isolated TypeScript, Vitest, build, responsive screenshots, reduced motion, overflow, lint, full-suite and CI results. Document performance or accessibility gaps.
- [ ] **Draft delivery** — Review the file list and diff, verify the remote SHA, then record the draft PR and outstanding owner decisions.

**W04 and W06** cover provider and release verification in the earlier prototype. They remain with EO7dev. Leave registration closed pending the real backend and separate approval. No production or provider changes are required to deliver F6.

## Update log

| Date and time in WAT | Milestone and revision | Evidence or blocker | Next action and owner |
| --- | --- | --- | --- |
| 15 Dec 2026 | F3–F4 · local SHA unknown | Six tests passed, Vite built, user confirmed responsive preview. | Frontend to capture typecheck and remaining evidence. |
| 16 Dec 2026 | F1 · 37c8751 | Verified source, target baseline, asset paths and ignore rule. | Frontend to resume at F2 and preserve all local changes. |
| 16 Dec 2026, ~21:00 | F2/F5 preliminary · target main `c6414c7`, source `37c8751` | Read both pinned handoff docs and current tracker. GitHub main still at baseline; exact branch search returned no matches, all-state PR query for `EO7dev:feat/prelaunch-frontend` returned `[]`. Target metadata reports push permission, not a successful write. Source tree lists 13 React files and 22 selected assets; 11 binary assets retrieved as base64 with expected byte counts and WebP/WOFF2 signatures. Seven OFL 1.1 licence files read (permission and disclaimer present); Lucide licence blob exactly matches upstream 0.468.0. Pexels source and licence located; avoid implied endorsement and confirm actual local portrait. Current Lucide licence explicitly lists Feather-derived icons and MIT notice; review inclusion of full Feather notice for redistribution. All referenced sprite symbols exist; static source includes noindex, local assets, reduced-motion and focus-visible rules. No runtime or visual qualification claimed. | Local checkout unavailable in chat's Linux runtime; direct read-only `git ls-remote` failed (exit 128: could not resolve host github.com). Preserve unpublished work. Frontend contributor to run original checkout inspection, asset comparison, isolated TypeScript/tests/build and then browser/regression checks. No product branch write or PR attempted. |
| 16 Dec 2026, 21:22 WAT (local test start) | F2/F3/F5 · uncommitted 35-path frontend on `c6414c78db14808c5646a1f05caa5786c32fcc38` | Contributor supplied terminal evidence: branch `feat/prelaunch-frontend`, origin `EO7dev/Quil`, local and remote main identical, no tracked/staged differences or local-only commits; 28 visible untracked paths plus seven ignored font licences, all 35 present. Node v22.20.0/npm 10.9.3. `npx --no-install tsc -p quil-launch/tsconfig.json` exit 0; `npx --no-install vitest run --root quil-launch tests/api.test.ts` exit 0, 1 file/6 tests, 4.77 s; `npx --no-install vite build --config quil-launch/vite.config.ts` exit 0, 46 modules, 4.99 s, CSS 31.36 kB (gzip 6.86), JS 297.68 kB (gzip 86.75). Independently computed SHA-256 over pinned GitHub bytes and matched all 11 local binary asset hashes (3 WebP, 8 WOFF2). Seven local licence files present; text/blob equivalence still to check. [Portrait](https://www.pexels.com/photo/man-in-side-lit-on-the-black-background-9759916/) and [Pexels licence](https://www.pexels.com/legal-pages/license/) confirm general commercial website use subject to no implied endorsement and other rights; [terms](https://www.pexels.com/terms-of-service/) restrict standalone distribution and may require third-party consent. [Feather v4.29.2 MIT notice](https://github.com/feathericons/feather/blob/v4.29.2/LICENSE) retrieved. | Local user to run guarded 35-path comparison and test-first changes. Planned: exact 200 GET gate, 5 API adversarial cases, 5 synthetic form cases, full Feather notice and attribution note. These changes and their tests have not been run yet. Browser and baseline regression evidence, staged SHA and PR pending; no release clearance or backend changes. |
| 16 Dec 2026, ~21:37 WAT | F2/F3 · local uncommitted frontend on `c6414c78db14808c5646a1f05caa5786c32fcc38` | Contributor supplied guarded script output: 35 pinned paths, 0 mismatches (24 CRLF-only text files, 11 exact binary files). F2 reconciliation complete. Script wrote `quil-launch/tests/api-adversarial.test.ts` and `quil-launch/tests/waitlist.test.tsx`; RED command `npx --no-install vitest run --root quil-launch tests/api-adversarial.test.ts -t 'requires exactly HTTP 200'` exited 1 with `npm error could not determine executable to run`, not a test assertion. Guard stopped before API/licence edits. | Resume with direct installed Node CLI entry points, reverify the 37-path inventory including both new tests, require exactly the targeted failing assertion in Vitest JSON report, then apply the planned minimal changes and rerun qualification. No passing RED/GREEN evidence yet; no staging, push or PR. |
| 16 Dec 2026, 21:42 WAT (test start) | F3/F5 · uncommitted 37-path candidate on `c6414c78db14808c5646a1f05caa5786c32fcc38` | Contributor ran direct installed CLI resume script: Vitest 2.1.9/Node 22.20.0; pre-edit 37 paths, 0 mismatches; exact targeted RED assertion failed at `api-adversarial.test.ts:24` (exit 1, expected enabled config to be null). Minimal `api.ts` status-200 gate applied; original ISC preserved, full Feather MIT notice and source credits appended. GREEN: dedicated tsc exit 0, Vitest exit 0 (3 files, 16/16 tests, 14.59 s; timeout test included), Vite exit 0 (46 modules, 2.81 s; CSS 31.36 kB gzip 6.86; JS 297.69 kB gzip 86.75). Built output byte-for-byte 22/22 assets, HTML plus 1 JS and 1 CSS, noindex retained. No staged files, commit or product push. | F4 browser viewport/keyboard/touch/reduced-motion/form and screenshot evidence plus F5 root baseline/candidate comparison remain. Browser/production integration not inferred from jsdom. Prepare isolated browser/regression runner, inspect resulting evidence, stage only reviewed paths and seven named ignored licences. |
| 16 Dec 2026, ~22:21 WAT | F4/F5 · in-progress verification of 37-path uncommitted candidate on `c6414c7` | Contributor's runner output: reviewed 37 source paths, expected API/licence changes only; isolated Vite build passed (46 modules, 3.00 s). Browser startup blocked (`Browser exited: 0`), no browser assertions or screenshots established. Isolated root worktrees: baseline typecheck/lint/build/contract-generate exits 0/0/0/0, contract-check 2, test 1, bench 1; candidate typecheck/lint/build/contract-generate exits 0/0/0/0, contract-check 2, test in progress. Runner uses per-command 600000 ms timeout and JSON Vitest reporter with redirected logs, so console is quiet during tests. | Preserve existing run/evidence; inspect candidate test log/process activity and await actual terminal result or diagnose timeout. Compare detailed baseline/candidate failures before classification, then resume browser only with alternate installed browser or manual evidence. No qualification of browser or root full suite claimed; no product push. |

### Earlier source-review follow-ups (resolved in isolated tests except browser/release review)

- The pinned API tests mock fetch and cover malformed configuration, missing consent, invalid email, strict acknowledgement, invalid responses and HTTP errors. They do not demonstrate actual timeout, delayed/offline POST, duplicate UI submission or all browser states. Add/run adversarial tests against the reconciled local candidate before claiming W02/W03.
- Check strict `GET` HTTP 200 semantics (pinned client currently uses `response.ok`) against the proposed contract. Review successful response content handling and timeout behaviour; do not change the proposed endpoints or backend.
- [Pexels source](https://www.pexels.com/photo/man-in-side-lit-on-the-black-background-9759916/) · [Pexels licence](https://www.pexels.com/license/) · [Lucide 0.468.0 licence](https://github.com/lucide-icons/lucide/blob/0.468.0/LICENSE) · [current Lucide licence and Feather MIT notice](https://lucide.dev/license). Source-file audit is not proof of local asset identity, rendered accessibility or release clearance.

For each update append the time, milestone, SHA, command or observation, exact result, evidence link, unresolved issues and next owner. Record any revised deadline here. Exclude subscriber details, credentials and personal machine paths.
