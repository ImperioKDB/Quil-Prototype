# Quil waitlist · frontend deadline tracker

**Snapshot** — 16 December 2026 · Africa/Lagos (WAT, UTC+1)

**Deliverable** — One draft PR from `feat/prelaunch-frontend` into `EO7dev/Quil:main` with the isolated landing page, waitlist UI and verification evidence.

**Next action** — Inspect the existing checkout and check for a remote PR. If the React folder is intact, run `npx --no-install tsc -p quil-launch/tsconfig.json` from the target root.

**Working instructions** — [Open the integration guide](QUIL_WAITLIST_GUIDE.md).

This is the working record for the cross-account handoff. Keep updates in `docs/quil-waitlist/task.md` on `ImperioKDB/Quil-Prototype:docs/quil-waitlist-handoff`. Check for newer entries there after reading the pinned snapshot. The prototype's root tracker and the older transfer notes cover earlier work.

## Deadline tracker

All dates are **proposed planning targets**. No launch date or owner deadline has been agreed. If a target has passed, retain the original, record the reason and set a revised date. A deadline never authorizes a release.

| ID | Target in WAT | Owner | Status | Completion evidence |
| --- | --- | --- | --- | --- |
| F1 | 16 Dec 2026 | Frontend | Verified on GitHub | React source and proposed API contract located at [37c8751](https://github.com/ImperioKDB/Quil-Prototype/commit/37c875113ae0d8c4452274a49af8e046e1d1fc06). |
| F2 | 17 Dec 2026, 10 am | Frontend | Next | Identify local branch, HEAD, changes, remote branch and any existing PR. Reconcile assets and original work. |
| F3 | 17 Dec 2026, noon | Frontend | Partial | Dedicated typecheck exits 0. Record the isolated test and build results for the exact candidate and compare with prior evidence. |
| F4 | 17 Dec 2026, 4 pm | Frontend | Partial | Record responsive widths, keyboard, reduced motion, assets, form scenarios, accessibility findings and screenshots at 360 and 1280 px. |
| F5 | 18 Dec 2026, 11 am | Frontend | Pending | Review staged files, licences, secrets, isolated output and target regressions. Record candidate SHA and full checks, including unresolved failures. |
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
- [ ] **W03 · Client HTTP behaviour** — Reconfirm strict config, explicit consent, exact 202 acknowledgement, invalid input, timeout, malformed responses, 429 and provider failure using synthetic tests. Leave server enforcement to EO7dev.
- [ ] **W05 · Regression evidence** — Record isolated TypeScript, Vitest, build, responsive screenshots, reduced motion, overflow, lint, full-suite and CI results. Document performance or accessibility gaps.
- [ ] **Draft delivery** — Review the file list and diff, verify the remote SHA, then record the draft PR and outstanding owner decisions.

**W04 and W06** cover provider and release verification in the earlier prototype. They remain with EO7dev. Leave registration closed pending the real backend and separate approval. No production or provider changes are required to deliver F6.

## Update log

| Date and time in WAT | Milestone and revision | Evidence or blocker | Next action and owner |
| --- | --- | --- | --- |
| 15 Dec 2026 | F3–F4 · local SHA unknown | Six tests passed, Vite built, user confirmed responsive preview. | Frontend to capture typecheck and remaining evidence. |
| 16 Dec 2026 | F1 · 37c8751 | Verified source, target baseline, asset paths and ignore rule. | Frontend to resume at F2 and preserve all local changes. |

For each update append the time, milestone, SHA, command or observation, exact result, evidence link, unresolved issues and next owner. Record any revised deadline here. Exclude subscriber details, credentials and personal machine paths.
