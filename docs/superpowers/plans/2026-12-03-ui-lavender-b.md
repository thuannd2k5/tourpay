# TourPay lavender B implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline. User selected preview B and wants to test before committing.

**Goal:** Apply approved B to responsive TourPay screens while preserving business behavior.
**Spec:** docs/superpowers/specs/2026-12-03-ui-lavender-b.md
**Baseline:** 956240a; existing checkout, branch codex/ui-lavender-b; no commits pending acceptance.
**Architecture:** Existing Next App Router and global CSS; shared TripShell extended with client-side navigation, native modal dialog for mobile More. Decorative splash in root layout. Existing providers, handlers, queries and services unchanged.

## Task 1: Responsive shell and entry
- [x] Add browser regression cases in fe/e2e/lavender-ui.spec.ts: mobile More opens/closes with Escape, focus restoration, route access, active links; desktop sidebar; no writes on navigation.
- [x] Run against existing Docker app: expected failure because More does not exist.
- [x] Implement presentation components in fe/src/features/presentation; update trip-shell and root home to share shell, add splash in layout and theme-color/manifest styling only.
- [x] Run new browser cases after production build: expected pass.

## Task 2: Theme and compact screens
- [x] Revise globals.css tokens and add focused responsive presentation stylesheet. Recompose connect-wallet markup and TripsList cards only. Preserve all handler/query/conditional logic.
- [x] Run wallet unit suite then all FE tests: expected pass; no money behavior changes.
- [x] Run lint, FE types/build, existing Playwright navigation/financial cases. Expected pass with selector-only adaptations when navigation moves into More.
- [x] Inspect screenshots at mobile, tablet and desktop for login, trips, requests, reports; verify no horizontal overflow, safe-area actions and dialogs.

## Task 3: Review and handoff
- [x] One fresh whole-change reviewer; no implementer agents. Review focuses: navigation accessibility and persistence, modal recovery controls, provider lifetimes, initial SSR/JS failure, reduced motion, safe areas and overflow; no functional/service changes.
- [x] Fix Important/Critical findings in one tested pass; document decisions.
- [x] Rebuild FE only with Docker, verify HTTPS homepage/manifest/API and screenshots. Preserve BE/DB/storage/tunnel and their volumes.
- [x] Hand off app.tourpay.xyz, concise manual test instructions, no commit until accepted.
