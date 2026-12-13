# PES release checklist — v1.0

For each applicable item record status (PASS / FAIL / NOT RUN / N/A), evidence, and any approved exception with owner and expiry. An unchecked item is not a pass. This checklist does not replace project security or deployment rules.

## Scope and correctness
- [x] Scope, audience, constraints, acceptance criteria and protected workflows recorded in task.md.
- [x] Baseline captured for affected existing routes; relevant regression and core journey tests pass.
- [x] No known critical defects, data loss, authorization regression or broken core workflows.

## Visual and interaction quality
- [x] Brand, semantic tokens, typography, hierarchy, alignment, spacing and iconography are coherent.
- [x] Controls have applicable default, hover, focus, pressed, disabled and pending states.
- [x] Loading, empty, success, error, offline and recovery states verified where applicable.
- [x] Motion is purposeful, interruptible where appropriate, and respects reduced motion.
- [x] Keyboard, touch, navigation history and focus restoration behave correctly.

## Accessibility and responsiveness
- [x] WCAG 2.2 AA applicable criteria assessed using automated and manual checks; axe alone does not prove conformance.
- [x] Keyboard navigation, visible focus, accessible names and contrast verified.
- [x] Mobile, tablet and desktop layouts tested at relevant widths, with no unintended overflow.
- [x] Zoom, text scaling and representative device constraints assessed.

## Performance and release
- **N/A for field p75.** The field targets are LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. The prototype has no field telemetry. The separate lab exercise measured LCP and CLS under three profiles.
- [x] Relevant slow network and constrained device scenarios checked; no unjustified bundle growth.
- [x] Type checking, linting, applicable tests and build pass.
- [x] Manual visual and interaction review complete; evidence and unresolved issues recorded.
- [x] Rollback path and project-required deployment approval confirmed.

## Evidence record
| Gate | Status | Evidence / limitation | Exception owner / expiry |
|---|---|---|---|
| Standalone frontend review | PASS | [Acceptance evidence, PES item results and limitations](task.md#frontend-review-record) | None |

Critical failures block release. Unknowns remain unknown; do not claim Level IV without evidence.
