# Quil waitlist frontend handoff

**Goal** — Deliver the existing React early-access page to EO7dev for review in one draft pull request against `EO7dev/Quil:main`. The change belongs under `quil-launch/` on `feat/prelaunch-frontend`. A visitor should be able to explore the landing page while registration stays closed until the backend is ready.

Start with the [deadline tracker](task.md). The first unresolved check is TypeScript in the existing integration checkout. Verify the checkout before changing anything. The user already previewed the responsive page.

## Recovery points

| Purpose | Repository and revision | How to use it |
| --- | --- | --- |
| Transfer source | [ImperioKDB/Quil-Prototype · handoff/react-prelaunch](https://github.com/ImperioKDB/Quil-Prototype/commit/37c875113ae0d8c4452274a49af8e046e1d1fc06) | Restore missing React files and the selected root assets only. |
| Target baseline on 16 December 2026 | [EO7dev/Quil · main](https://github.com/EO7dev/Quil/commit/c6414c78db14808c5646a1f05caa5786c32fcc38) | Compare with current origin/main. Preserve later changes. |
| Handoff records | [docs/quil-waitlist](https://github.com/ImperioKDB/Quil-Prototype/tree/docs/quil-waitlist-handoff/docs/quil-waitlist) | Maintain this folder's task.md on the docs branch. Keep it out of the product PR. |

This handoff supersedes the progress notes in the prototype root and the earlier [transfer checklist](../../quil-launch/task.md) for this task. The root prototype, older `prelaunch/server.mjs` experiment and full studio are separate projects for this purpose. Leave them alone. Avoid linking their auth, workspace, mock data, provider integrations or preview servers into the public frontend.

## Responsibilities

| Owner | Scope |
| --- | --- |
| Frontend contributor | Landing page, responsive layout, keyboard access, explicit consent, client validation, form states, proposed HTTP client, tests, evidence and draft PR. |
| EO7dev | Approve design and HTTP contract, implement the API and server validation, store subscribers, prevent abuse, manage confirmation and unsubscribe, provide the privacy URL and handle hosting. |

Keep the current **DESIGN. EVOLVE.** hero, side-lit portrait, illustrated workflow, decision diagram, wave footer and native scrolling. Preserve the existing workspace and its design system. Leave backend settings, credentials, email providers, DNS and production alone. No real signups, deployment or merge are part of this handoff.

## 1. Inspect the existing work

Use PowerShell 7 from the integration repository. A different ChatGPT account may have access to GitHub without access to the laptop. Local files may be the only copy of edits. If the checkout is unavailable, complete the read-only remote checks and use a separate working copy for verification. Keep any recovered work separate until local changes are reconciled.

```powershell
Set-Location (Join-Path $HOME 'Development/Quil-Prelaunch-Integration') -ErrorAction Stop
git rev-parse --show-toplevel
git status --short --branch --untracked-files=normal
git branch -vv
git rev-parse HEAD
git diff --stat
git diff --cached --stat
git ls-remote --heads origin refs/heads/main refs/heads/feat/prelaunch-frontend
node --version
Test-Path ./quil-launch/tsconfig.json
```

Verify locally that origin points to `EO7dev/Quil`. Fetch origin before comparing against `origin/main` and inspect `git log --oneline origin/main..HEAD` for local-only commits. Redact credentials from any output. Check open, closed and merged PRs for the branch before creating one. Read the current target's [AGENTS.md](https://github.com/EO7dev/Quil/blob/c6414c78db14808c5646a1f05caa5786c32fcc38/AGENTS.md), PRODUCT.md, docs/COLLABORATION.md, design_plan (2).md and [.github/pull_request_template.md](https://github.com/EO7dev/Quil/blob/c6414c78db14808c5646a1f05caa5786c32fcc38/.github/pull_request_template.md). Summarize the scope, proposed changes and checks before edits.

- If the local branch and folder exist, preserve them. Check for newer local commits and staged or untracked files. Proceed to step 2.
- If the branch exists only on the remote, fetch it and track it in a clean worktree. If a PR exists, continue that PR.
- For a genuinely fresh checkout, start from current `origin/main` in a separate directory and create `feat/prelaunch-frontend` only if absent. Use the recovery procedure below for missing files. Compare divergent changes before integrating. Never reset, clean, force-push or overwrite local work.

## 2. Verify the React entry

First confirm the asset list in step 4. Restore only missing files if needed. Use the target repository's Node 22.x and root lockfile. Reuse a matching installation. Run `npm ci` in a fresh checkout or when dependencies are missing or stale. The root TypeScript configuration excludes this entry, so run the dedicated check first. A successful Vite build alone cannot settle it.

```powershell
npx --no-install tsc -p quil-launch/tsconfig.json
npx --no-install vitest run --root quil-launch tests/api.test.ts
npx --no-install vite build --config quil-launch/vite.config.ts
npx --no-install vite --config quil-launch/vite.config.ts
```

Record each exit code and actual output. Investigate failures individually. Preview [the local page](http://127.0.0.1:4180/) and stop the server after review. If the usual port is occupied, identify the existing process before taking action. Keep `quil-launch/dist/` disposable and untracked. Inspect the built HTML and network requests for missing assets, app routes, workspace bundles and provider credentials.

### What to check in the browser

- Test 320, 360, 390, 768, 1280 and 1440 px widths. Capture 360 and 1280 px for the PR. Check the portrait, typography, SVG arrows, anchors, footer, no horizontal overflow, touch, zoom, reduced motion, tab order, visible focus and announced form status.
- With no backend, the controls stay disabled and “Check availability again” rechecks the configuration. This is expected on the standalone Vite server. Keep the page's noindex setting.
- Use synthetic addresses such as `designer@example.test` and intercepted responses in local tests only. Cover missing consent, invalid email, duplicate clicks while pending, a delayed response, timeout, offline retry, a bad response, rate limiting and successful acknowledgement. Record which cases were actually exercised.
- Check the target's typecheck, lint and full suite against a clean baseline. Record CI separately. The [Node workflow](https://github.com/EO7dev/Quil/blob/c6414c78db14808c5646a1f05caa5786c32fcc38/.github/workflows/node.js.yml) also builds the app, checks generated contracts and runs the performance benchmark. Keep generated files, build output and screenshots out of the staged source. Distinguish existing failures from regressions.

## 3. Keep the API boundary intact

Read the [proposed waitlist contract](../../quil-launch/WAITLIST_CONTRACT.md), [HTTP client](../../quil-launch/src/api.ts) and [form component](../../quil-launch/src/Waitlist.tsx). EO7dev still needs to confirm the contract. The frontend uses same-origin endpoints and a 10-second request timeout.

| Event | Expected behaviour |
| --- | --- |
| `GET /api/waitlist/config` | Require a boolean `enabled` and safe same-origin `privacyUrl`. Missing, malformed or disabled settings keep the form closed. |
| `POST /api/waitlist` | Send the trimmed email and `consent: true` only after validation. Allow one request at a time. Never automatically retry a POST. |
| HTTP 202 with exactly `{"status":"accepted"}` | Show generic acknowledgement. The response gives no proof of email delivery, confirmation or subscriber status. |
| 400 or 422 · 429 · other failures | Show invalid input, rate limit or unavailable feedback respectively. Treat HTML and malformed success bodies as failures. Keep raw provider errors private. |

The client uses React 19, TypeScript, Vite and Zod. [main.tsx](../../quil-launch/src/main.tsx) mounts [Landing](../../quil-launch/src/Landing.tsx) inside WaitlistProvider. The [Vite config](../../quil-launch/vite.config.ts) sets an isolated root, public directory and build. Keep the existing app entry, shared packages, engine, auth, database, generated contracts and workflows untouched. Route any new backend requirement to EO7dev.

## 4. Audit the transfer and prepare the draft

The pinned source has **13 files** under `quil-launch/`. It references resources at `/assets/` that live in the prototype root. The matching set adds **22 files** under `quil-launch/public/assets/` in the target.

| Source | Target under quil-launch/public/assets | Count |
| --- | --- | ---: |
| `assets/images/portrait-{480,768,1200}.webp` | images/ | 3 |
| `assets/icons/quil.svg` and `assets/icons/LICENSE` | icons/ | 2 |
| `assets/type/` | type/ with fonts.css, eight WOFF2 files and seven licence files | 16 |
| `assets/SOURCES.md` | SOURCES.md | 1 |

The target ignores `*.txt`. An ordinary add skips the seven font licences on a fresh import. Inspect all paths first. Run the following only on the intended branch after confirming the index is free of unrelated changes. The exception applies to seven named files only.

```powershell
git status --short --untracked-files=all -- quil-launch/
git add -- quil-launch/
$families = 'archivo','barlowcondensed','bricolagegrotesque','geist','geistmono','ibmplexmono','spacegrotesk'
$licences = $families | ForEach-Object { "quil-launch/public/assets/type/$($_)-license.txt" }
git add -f -- @licences
git diff --cached --check
git diff --cached --name-status
git ls-files -- 'quil-launch/public/assets/type/*-license.txt'
git ls-files -- quil-launch/ | Measure-Object
```

The unchanged baseline totals 35 tracked paths. Inspect actual contents and account for legitimate differences. Exclude unrelated sample photos, private files, `.env*`, installed dependencies, build output and application code. Review the full staged diff. If the intended change is already committed, skip the commit and verify the existing SHA.

```powershell
git commit -m "feat: integrate Quil prelaunch React frontend"
git rev-parse HEAD
git diff --name-status origin/main...HEAD
git push -u origin feat/prelaunch-frontend
git ls-remote --heads origin refs/heads/feat/prelaunch-frontend
```

Only push the reviewed frontend branch. Verify remote and local SHAs match. Open one **draft** PR against `EO7dev/Quil:main` using the repository template. Include the exact SHA, results and gaps, two screenshots, proposed endpoints, closed-registration behaviour and requests for design and API review. Keep unresolved checks explicit. If GitHub denies the push, preserve the commit, report the exact failure without secrets and use an authorized Git session. Do not infer write access from metadata.

Record the draft URL, review status and CI outcome in the [tracker](task.md). Delivery ends at draft review. A later public release requires separate approval and real integration evidence. Only the isolated `quil-launch/dist/` is a candidate for future hosting.

## Recovery only if files are missing

Use this from the target repository root. It reads the pinned transfer into a new temporary folder and copies absent files only. Compare any skipped files with the temporary source. A missing or changed branch must be reconciled against the recorded SHA before use.

```powershell
$pin = '37c875113ae0d8c4452274a49af8e046e1d1fc06'
$copy = Join-Path ([IO.Path]::GetTempPath()) ("quil-" + [guid]::NewGuid())
git clone --depth 1 --single-branch --branch handoff/react-prelaunch --no-checkout https://github.com/ImperioKDB/Quil-Prototype.git $copy
if ($LASTEXITCODE -ne 0) { throw 'Source clone failed' }
if ((git -C $copy rev-parse HEAD) -ne $pin) { throw 'Source revision changed. Compare with the pinned commit.' }
$paths = @('quil-launch','assets/SOURCES.md','assets/icons','assets/type',
  'assets/images/portrait-480.webp','assets/images/portrait-768.webp','assets/images/portrait-1200.webp')
git -C $copy restore --source=$pin --worktree -- @paths
if ($LASTEXITCODE -ne 0) { throw 'Source extraction failed' }
$files = @(git -C $copy ls-tree -r --name-only $pin -- @paths)
if ($files.Count -ne 35) { throw 'Check the transfer manifest' }
foreach ($file in $files) {
  $dest = if ($file.StartsWith('assets/')) { "quil-launch/public/$file" } else { $file }
  if (Test-Path -LiteralPath $dest) { Write-Output "Preserved $dest"; continue }
  New-Item -ItemType Directory -Path (Split-Path $dest) -Force | Out-Null
  [IO.File]::Copy((Join-Path $copy $file), (Join-Path $PWD.Path $dest), $false)
}
Write-Output "Compare existing files with $copy"
```

Repeat the dedicated checks after recovery or any edits. If the work needs to be set aside, retain the feature branch and its SHA and use a clean worktree for comparison. No production rollback is involved in this documentation handoff.
