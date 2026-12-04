# Varial per-signature PWA handoff plan

> **For agentic workers:** Use superpowers:executing-plans inline. User authorized implementation; no further approval round.

**Spec:** docs/superpowers/specs/2026-12-03-varial-signature-handoff.md
**Goal:** Make the existing mobile wallet readily accessible during each actual pending signature.
**State:** branch codex/varial-mobile-connect at74935ec plus prior uncommitted connection repair. Preserve it. No commits yet.

## Task 1: Shared transport observability
- [x] Add failing transport tests for lifecycle callback, matching sent event, XDR/message kinds, rejection/timeout/disconnect/context changes and late-response/new-request isolation.
- [x] Forward SDK session_request_sent in walletconnect-provider; add optional lifecycle callback in WalletConnectPort with local IDs and safe metadata only. Preserve pending guard and validation semantics.
- [x] Wire reactive state and synchronous current-request guard in WalletProvider; expose no signature payload.
- [x] Focused tests pass.

## Task 2: Mobile signing panel and integration
- [x] Add failing UI tests for sending/ready/expired/offline/desktop, no RPC on open or return, valid same native scheme without URI, stale click prevention, explicit stop hides panel, login and tx integration.
- [x] Implement reusable inline MobileSignatureHandoff and wrapper; render inside SignatureWaitControls and busy WalletLoginPanel; scroll only once per ready request; respect existing stop/recovery UI. Native anchor only, no automatic switch.
- [x] Full FE tests, lint, type/build and existing browser suite pass.

## Task 3: Review/deploy/acceptance
- [x] One fresh final read-only whole-change reviewer; fix Important/Critical in one tested pass.
- [x] Actual WalletConnect relay QA: simulated test wallet connects, sends login/XDR via real SDK; backend mocked, no Stellar submit; native link appears only after send event; repeated clicks/focus no extra requests, Cancel and late-result stop rules hold.
- [x] Deploy only FE Docker, verify HTTPS CSS/JS/readiness and mobile/desktop layout. Keep connection/signing repair uncommitted.
- [x] Hand off actual iPhone PWA login, transaction signing, Cancel/stop and return tests.
