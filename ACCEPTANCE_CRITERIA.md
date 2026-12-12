# Quil — evidence-based completion gates

All rows initially NOT RUN for current handoff; historical isolated checks are not a browser pass. Record PASS/FAIL/BLOCKED/NOT RUN/N/A (reason) with test command, viewport/browser, commit, screenshot or trace and actual result in task.md. A blocked requirement is not completed. Owner visual review remains separate.

| ID | Acceptance and verification |
|---|---|
| A01 | F01 homepage: baseline screenshot comparison desktop/mobile; logo, accepted hero/footer and links preserved; no broken or unauthorized navigation. |
| A02 | F02: synthetic signup/signin, valid/invalid/expired demo verification, resend, restore, deep link, logout and expiry. No protected flash; two synthetic accounts cannot view each other's project fixtures. No production calls. |
| A03 | F03: create/open/rename/delete, search/sort/grid/list, empty/no results/error/retry. Confirm cancel and storage failure do not silently delete; reject normalized duplicate names on creation and rename. |
| A04 | F04: exactly current question displayed; available/taken/unknown name tests, alternatives, final recheck; starter search/empty state, editable brief, back/continue and keyboard; retained draft, final review only. |
| A05 | F05: page add/rename/reorder/duplicate/delete and reopen, stable page IDs; switch using thumbnails and shortcuts, exactly one editable artboard. Last page safe; old three-page data migrates without loss. |
| A06 | F06: View bounding rect x/y unchanged within 1 CSS px through each individual chrome toggle, selection/deselection and page switch at fixed viewport. Canvas bounding rect unchanged by overlay toggles. Top/bottom indicators discoverable and recoverable using mouse, touch, keyboard; Focus restores settings. Blueprint/Review/Rules never replace canvas DOM. |
| A07 | F07: zoom at low, normal and high values, width/full fit, wheel/native scroll, hand pan; double-tap empty area zooms, object double-tap does not; target anchoring where scroll bounds allow; no accidental page changes. |
| A08 | F08: use real pointer coords on CTA text and exposed shape; select correct object at multiple zooms and overlapping positions; layers pick individual obscured items; select first, edit only explicit/double gesture. Check caret, Enter/blur commit, Escape cancel and safe paste. |
| A09 | F09: drag/resize all handles on single and multi-selection, aspect lock, rotation, numeric inputs, snapping, alignment/distribution, ordering, duplicate/lock/hide/delete. Check zoom-adjusted geometry within 2 CSS px or justified rounding. Cancel pointer gesture leaves document/history unchanged; one undo per completed gesture. |
| A10 | F10: Shift-click add/remove, marquee, touch Multi, Ctrl/Cmd shortcuts, group/ungroup and individual member selection. Group movement and resize preserve expected geometry; no missing references after deletion/reopen. |
| A11 | F11: change text content, font/size/color/weight/style/decoration/alignment/spacing/effects and shape fill/stroke/radius. Verify changes affect only intended object and are undoable. |
| A12 | F12: image selection and independent replace/edit/delete/undo, invalid URL and load failure; searchable library; keyboard/tap/drop placement at varied zoom; multiple inserted instances independently editable. No claims of remote asset storage. |
| A13 | F13: generate deterministic proposal, compare, approve/reject and view rules; no unintended page switch or false scope claim; undo/reopen correct. |
| A14 | F14: reload/return account, undo/redo, page migration, local save failure, offline, sync failure/conflict, retry, session expiry during pending work. Prevent stale writes and data loss. Distinguish demo from real sync. |
| A15 | F15: settings, sign-out and session states keyboard/touch usable, truthful and recoverable. |
| A16 | Responsive screenshots 320/360/390/768/1024/1440 widths and representative short desktop; no unintended overflow, clipping, inaccessible control or obscured focus; canvas scroll is intentional. |
| A17 | Keyboard walkthrough, touch emulation, focus restoration, aria names/states, contrast and axe checks; manual applicable WCAG 2.2 AA review. Reduced motion removes nonessential transitions. Automated tests do not prove compliance. |
| A18 | Performance baseline and comparison (record browser, CPU/network profile, payload, cold/warm). Target lab LCP <=2.5s and CLS <=0.1 under documented conditions; investigate regressions. Field INP <=200ms/p75 target only if field data exists; never substitute a lab proxy as field INP. No unapproved dependency bloat or expensive drag/scroll loops. |
| A19 | Run repeatable syntax/lint/build checks where applicable and automated browser suite from clean checkout; no new unhandled page errors or known critical bugs. Capture reviewed screenshots and trace for failures. |
| A20 | Final evidence matrix, known limitations, local run instructions, migration/rollback notes and owner review readiness. No merge/deployment or Level IV claim without appropriate approval. |

## Execution sequence
Baseline first; fix P0 reliability (auth, persistence, data loss, hit testing, input). Then canvas/page and object features, creation/gallery/settings, visual/performance polish, full regression. Use short reversible commits. Where criteria conflict with actual supported scope, report the conflict and seek owner decision rather than weakening gates. No routine approval pauses.
