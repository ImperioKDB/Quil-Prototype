# PES release checklist — v1.0

For each applicable item record status (PASS / FAIL / NOT RUN / N/A), evidence, and any approved exception with owner and expiry. An unchecked item is not a pass. This checklist does not replace project security or deployment rules.

## Scope and correctness
- [ ] Scope, audience, constraints, acceptance criteria and protected workflows recorded in task.md.
- [ ] Baseline captured for affected existing routes; relevant regression and core journey tests pass.
- [ ] No known critical defects, data loss, authorization regression or broken core workflows.

## Visual and interaction quality
- [ ] Brand, semantic tokens, typography, hierarchy, alignment, spacing and iconography are coherent.
- [ ] Controls have applicable default, hover, focus, pressed, disabled and pending states.
- [ ] Loading, empty, success, error, offline and recovery states verified where applicable.
- [ ] Motion is purposeful, interruptible where appropriate, and respects reduced motion.
- [ ] Keyboard, touch, navigation history and focus restoration behave correctly.

## Accessibility and responsiveness
- [ ] WCAG 2.2 AA applicable criteria assessed using automated and manual checks; axe alone does not prove conformance.
- [ ] Keyboard navigation, visible focus, accessible names and contrast verified.
- [ ] Mobile, tablet and desktop layouts tested at relevant widths, with no unintended overflow.
- [ ] Zoom, text scaling and representative device constraints assessed.

## Performance and release
- [ ] LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 assessed at field p75 when available; lab results labelled separately and not presented as field INP.
- [ ] Relevant slow network and constrained device scenarios checked; no unjustified bundle growth.
- [ ] Type checking, linting, applicable tests and build pass.
- [ ] Manual visual and interaction review complete; evidence and unresolved issues recorded.
- [ ] Rollback path and project-required deployment approval confirmed.

## Evidence record
| Gate | Status | Evidence / limitation | Exception owner / expiry |
|---|---|---|---|
| | NOT RUN | | |

Critical failures block release. Unknowns remain unknown; do not claim Level IV without evidence.
