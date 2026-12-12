# Premium Engineering Standard (PES)

**Version:** 1.0  
**Status:** Adopted baseline  
**Scope:** All new software products and material changes to existing products.

## 1. Purpose and governing principles

Deliver software that feels effortless, precise, responsive and trustworthy. Take inspiration from Apple's craftsmanship, not its visual identity. Every product must preserve its own brand, audience, information architecture and functional requirements.

The target is Level IV craftsmanship within the agreed project scope. Never trade accessibility, reliability, privacy, security, performance or maintainability for visual novelty. Prefer native platform behaviour and lightweight CSS to unnecessary dependencies. A deliberate omission is better than an unjustified effect.

Requirement language: **MUST** is a release requirement; **SHOULD** is the default unless an exception is justified; **MAY** is optional. Quantitative targets below are project defaults, not Apple specifications or universal guarantees.

## 2. Project setup and execution

Every project MUST maintain `task.md` and `DESIGN_STANDARD.md` at its root. `AGENTS.md` SHOULD direct coding agents to both files. Integrate these instructions into an existing `AGENTS.md`; never replace its established security, architecture or workflow rules.

Before implementation:

- Define the audience, primary workflows, brand, device/network constraints, accessibility requirements and product-specific quality targets in `task.md`.
- For existing products, inventory and protect current functionality; capture baseline screenshots, tests and relevant performance measurements before changing affected surfaces.
- Identify design tokens, shared primitives, interaction states, and affected routes. Record acceptance criteria before implementation.
- Work in reversible increments. Avoid unrelated refactors and dependencies. Prefer an isolated branch for existing production products; require approval for production deployment according to project policy.

## 3. The twelve pillars

| Pillar | Required outcome |
|---|---|
| Visual precision | Intentional spacing, alignment, geometry, iconography and density. |
| Typography | Clear hierarchy, readable text, coherent font roles and responsive sizing. |
| Motion | Purposeful, interruptible, responsive movement; reduced-motion support. |
| Microinteractions | Every meaningful input is acknowledged immediately and appropriately. |
| Navigation | Predictable routes, history, focus and state restoration where appropriate. |
| Performance | Fast feedback, stable rendering and efficient loading on target hardware. |
| Consistency | Semantic tokens, reusable primitives and coherent patterns. |
| Accessibility | Inclusive interaction, perceivable content and independent task completion. |
| Interface states | Intentional loading, empty, success, failure, offline and permission states as applicable. |
| Responsiveness | Designed, tested layouts for actual devices, not just resized desktop screens. |
| Reliability | Correctness, recoverability and protection against regressions and data loss. |
| Restraint | Every effect, control and dependency earns its place. |

## 4. Visual system

### 4.1 Tokens and geometry

Define semantic tokens for background, surface, text, muted text, accent, border, focus, success, warning and danger; also define spacing, type scale, radii, elevation and motion. Use CSS custom properties or the project's existing equivalent. Preserve existing brand colours and typefaces unless a redesign is explicitly approved.

Use a coherent spacing scale (a suggested base is 4px, with 4/8/12/16/24/32/48/64px steps). Optical corrections are allowed where geometric alignment looks wrong. Avoid arbitrary values unless there is a documented reason. Do not force every component into the same radius or card pattern.

### 4.2 Hierarchy and content

One clearly identifiable primary action per decision context. Use typography, layout and contrast before adding borders, colours or shadows. Use appropriate line lengths, readable body sizes, and deliberate heading levels. Avoid placeholder copy, gratuitous gradients, excessive badges, redundant cards and decorative chrome.

Use consistent icon families and stroke weights; label unfamiliar or ambiguous icons. Decorative images MUST NOT convey essential information. Use meaningful alternative text for informative images.

## 5. Interaction and motion

All interactive components MUST define applicable default, hover, focus-visible, pressed, disabled, pending, success and error states. Hover is supplemental, never the only way to discover or perform a task. Pending actions must prevent unintended duplicate submissions without trapping the user.

Motion MUST clarify causality, hierarchy, navigation or feedback. Keep the interaction responsive; never delay the user's next action merely to finish an animation. Prefer transform and opacity when appropriate, avoid expensive effects in scrolling paths, and clean up animations on interruption or unmount. Use springs for direct manipulation only when they improve control. Avoid custom cursors, scroll hijacking, excessive parallax and continuous background animations by default.

Suggested starting durations (adjust after testing):

| Interaction | Duration |
|---|---:|
| Press feedback | 80–120 ms |
| Hover/focus visual transition | 120–180 ms |
| Menu/popover | 150–250 ms |
| Dialog/drawer | 200–350 ms |
| Route transition | 200–400 ms, only when non-blocking |
| Success feedback | 250–500 ms |

Under `prefers-reduced-motion: reduce`, remove nonessential movement, parallax and animated scrolling; preserve meaningful state changes using static or minimal feedback. Do not make a transition the only indication of success or failure.

Use CSS first. Use Motion, GSAP or another library only when the existing stack or a demonstrated interaction need justifies it. Do not install multiple animation libraries by default.

## 6. Functional states and recovery

For each core workflow, identify which of these states apply and verify them: initial, loading, empty, populated, partial data, success, validation failure, server failure, offline, permission denied and interrupted operation.

- Loading indicators SHOULD match the context; skeletons must not create false content or major layout shifts. Avoid indefinite spinners; provide recovery when a request times out.
- Empty states should distinguish first use, no search results and missing permissions where relevant.
- Errors MUST use plain language, preserve safe user input where possible, and explain a concrete next step. Do not expose internal errors, secrets or stack traces to users.
- Success messages MUST reflect actual confirmed outcomes. Optimistic changes need rollback or reconciliation on failure; never report a completed server operation prematurely.
- Protect destructive actions with suitable confirmation or undo. Preserve drafts or progress when appropriate, without storing sensitive information insecurely.
- Offline support must be honest about what is available locally and what still requires a connection.

## 7. Accessibility and responsive behaviour

Target WCAG 2.2 AA for web interfaces, subject to applicable requirements. Automated tools support, but do not prove, conformance.

- Use semantic HTML, accessible names, visible focus, logical tab order, keyboard-operable controls, and appropriate live announcements. Dialogs must manage and restore focus.
- Normal text contrast target: at least 4.5:1; large text: 3:1. Apply the relevant non-text contrast requirements. Never rely on colour alone.
- Aim for 44×44 CSS-pixel touch targets for primary mobile controls where practical; meet applicable WCAG 2.2 AA target-size rules and exceptions.
- Support zoom/reflow, text enlargement, system motion preferences, and platform navigation conventions. Do not disable zoom.
- Test at 320, 360, 390, 768, 1024 and 1440 CSS pixels where relevant, plus actual target devices. Verify no unintended horizontal overflow, clipped controls, obscured focus, or content hidden behind fixed elements. Intentional canvas/table scrolling is an exception, not a blanket exemption.
- Test mobile input/keyboard behaviour, orientation where relevant, and touch independently of mouse interactions. Preserve native scrolling unless a specific interaction requires otherwise.

## 8. Performance and resource budgets

Performance is part of design. Establish baseline and target budgets per route and target device. For web products, use the following Core Web Vitals targets where applicable, assessed at the 75th percentile of real-user visits when sufficient field data exists:

| Metric | Target |
|---|---:|
| Largest Contentful Paint (LCP) | ≤ 2.5 seconds |
| Interaction to Next Paint (INP) | ≤ 200 ms |
| Cumulative Layout Shift (CLS) | ≤ 0.1 |

Lab results are diagnostic, not a substitute for field data; label test environment and limitations. Do not claim INP from an unrelated proxy metric or declare a field-data pass solely from Lighthouse.

Use responsive images and appropriate formats, explicit media dimensions, lazy loading below the fold, sensible font loading, route-level code splitting, caching with correct invalidation, and minimal client-side JavaScript. Avoid blocking critical input with unnecessary work. Keep the primary experience usable on constrained networks and hardware. Compare material changes to baseline and investigate regressions before release. Do not hide regressions behind averaged metrics.

## 9. Architecture and maintainability

Use existing project conventions and primitives before introducing new ones. Separate tokens, primitives, domain components and business logic as appropriate. Keep client/server boundaries explicit. Do not create an abstraction solely for imagined reuse. Document new dependencies, their purpose and relevant trade-offs. Preserve authentication, authorization, data integrity and existing tests. Never place secrets in client bundles, logs or committed files.

Recommended tools, not mandated dependencies: existing framework, CSS, Radix or equivalent accessible primitives, Motion for complex interaction physics, Lucide or an existing icon system, Playwright, axe-core, and Lighthouse. Reuse the existing stack when it already meets requirements.

## 10. Verification and release gate

Record evidence in `task.md`: commands, environments, results, screenshots or report paths, known limitations, and approval state. Mark untested or blocked criteria explicitly; never mark them as passing. Use N/A only with a reason.

| Gate | Evidence required |
|---|---|
| Functional correctness | Core workflows and changed behaviour verified; relevant existing tests pass. |
| Visual precision | Screenshots reviewed on target viewports; brand and hierarchy preserved. |
| Interaction | Keyboard, pointer, touch, feedback and reduced-motion behaviours checked as applicable. |
| Interface states | Applicable loading, empty, error, success and recovery paths verified. |
| Accessibility | Automated checks plus manual keyboard/focus/contrast review; unresolved issues recorded. |
| Performance | Relevant lab/field evidence and baseline comparison; constrained-device/network checks where applicable. |
| Reliability and security | Failure paths, authorization and persistence verified as relevant; no new known critical defects. |
| Maintainability | Lint, type checks, build and tests as available; dependencies justified; documentation updated. |

A known critical defect, security/accessibility blocker, destructive regression or failed core workflow blocks production release. Other exceptions require explicit documentation of impact, mitigation and acceptance by the appropriate project owner. Passing one automated score does not establish Level IV quality.

## 11. Craftsmanship maturity

| Level | Definition |
|---|---|
| I — Functional | Core requirements work correctly. |
| II — Refined | Visual and structural consistency; accessible, intentional layouts. |
| III — Fluid | Responsive feedback, natural navigation, polished motion and interface states. |
| IV — Exceptional | All applicable gates satisfied with documented evidence; edge cases, constrained environments and fine details deliberately refined. |

Level IV is an aspiration and evidence-based release designation, not a marketing claim. A project with justified scope limitations may release at a lower level after explicit acceptance; never describe it as Level IV without supporting evidence.

## 12. Product-specific application

- **Scholars:** Speed, low data usage, reliable onboarding and scholarship workflows, affordable Android devices, existing navy/parchment brand and mascot. Avoid heavyweight visual effects.
- **AUREL:** Editorial restraint, property photography, accessible inquiry flows, refined typography and smooth property browsing. Media must not compromise loading or mobile usability.
- **Quil:** Responsive canvas manipulation, predictable scroll and zoom, discoverable tools, accessible shortcuts, state preservation and GitHub authentication. Protect the existing workspace and workflow.
- **Prospect:** Fast search, readable data density, transparent scoring and loading states, precise tables and filtering, existing industrial identity. Do not sacrifice clarity for spectacle.

These are initial priorities. Each project's actual architecture, requirements and current brand documentation take precedence over illustrative implementation choices. New products define their own priorities in `task.md`.

## 13. Completion record (copy into task.md)

- [ ] Scope, protected behaviour and acceptance criteria documented.
- [ ] Brand, typography, tokens and layout reviewed.
- [ ] Applicable interaction and interface states implemented and tested.
- [ ] Mobile, desktop, keyboard and reduced-motion checks completed.
- [ ] Accessibility checks and manual review recorded.
- [ ] Core workflow, build, type/lint and regression tests recorded as applicable.
- [ ] Performance baseline and post-change results documented.
- [ ] Known limitations, exceptions, rollback and release approval recorded.

**Evidence:**  
**Remaining issues / N/A rationale:**  
**Craftsmanship level supported by evidence:**  
**Release status:**


## Quil-specific binding
Apply VISION.md and ACCEPTANCE_CRITERIA.md as project-specific extensions of this standard. Upstream baseline: ImperioKDB/Premium-Engineering-Standard main, blob 5687edf9e4dacef85219ffbbfa9468b19ec21019. No edits to the upstream repository. Preserve canvas geometry, fixed View anchor, selection accuracy, purposeful overlays, immediate direct manipulation and verified responsive states.
