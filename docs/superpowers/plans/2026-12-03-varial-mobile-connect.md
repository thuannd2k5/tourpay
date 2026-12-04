# Varial mobile connection implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline. UI B is already committed; user authorized explicit-open repair.

**Goal:** Connect TourPay to Varial on one phone without transferring QR between devices.
**Spec:** docs/superpowers/specs/2026-12-03-varial-mobile-connect.md
**Base:** 74935ec; branch codex/varial-mobile-connect; existing checkout, no new commit before acceptance.
**Architecture:** Small URI/device utility and WalletConnectPairing presentation changes. Existing WalletConnectProvider, WalletConnectPort, WalletProvider, AuthProvider and transaction services remain unchanged.

## Task 1: Link and pairing interface
- [x] Add utility tests for verified native prefix, single-encoding roundtrip, iPhone/iPadOS/desktop detection, malformed/expired URI rejection.
- [x] Add UI tests for mobile explicit link and fallback, desktop QR, no automatic navigation/cancellation, stale-click prevention and original copy/cancel.
- [x] Run tests before implementation; expect missing utility/mobile link failures.
- [x] Implement pure URI/device functions and mobile/desktop presentation with direct anchor navigation initiated only by click. Keep original pairing lifetime/QR/cancel behavior.
- [x] Run focused tests and FE unit suite, lint/types/production build; expect all pass.

## Task 2: Review, deploy, handoff
- [x] Run existing browser financial/navigation tests; inspect desktop/mobile pairing layout.
- [x] One read-only final whole-change reviewer (most capable model), focusing on URI handling, gesture timing, expired/backgrounded pairing, SSR/mobile detection, cancel preservation; fix Important/Critical in one tested pass.
- [x] Rebuild only FE Docker container; HTTPS iPhone-UA live pairing checks exact native path and decodable original URI, no automatic new pairing, Cancel; desktop QR and API readiness remain correct.
- [x] Hand off actual-iPhone opening/approval/return and Cancel checks. Keep repair uncommitted until accepted.
