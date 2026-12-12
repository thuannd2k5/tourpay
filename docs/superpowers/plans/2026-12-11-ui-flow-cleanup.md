# UI flow cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Simplify QR and wallet presentation without changing payment behavior.
**Architecture:** Separate scanner and confirmation routes. Reuse existing signing/FX hooks and move wallet controls to Profile. Native details folds Stellar history.
**Tech Stack:** Next App Router, React, TanStack Query, Vitest.
**Spec:** docs/superpowers/specs/2026-12-11-ui-flow-cleanup.md

## Global Constraints
UI only; no dependencies or extra worktree. Sequential low-memory checks. Preserve pending intents, ownership and FX snapshots. Commit deferred until owner acceptance.

## Review Focus
- Pending old intent with a different scanned order: recover old transaction explicitly.
- Wallet account changes during async response: no stale signing or data.
- Editing confirmation: allocations preserved.
- Missing trustline: still enable receiving USDC in Profile.
- Small viewport: controls fit and QR scan navigation remains usable.

### Task 1: Separate QR screens
**Files:** QR flow/scanner, new qr-routes helper, pay/confirm page, transaction-route, RequestForm, QR tests.
**Interfaces:** qrConfirmationRoute(reference?, tripId?) returns fixed relative route containing public reference only; confirmation consumes OrderReferenceV1 or pending action.
- [x] Write tests for scanner-only navigation, paid receipt, review replacing configuration, draft preservation and pending priority. Run focused Vitest; Expected: new tests FAIL before implementation.
- [x] Implement route separation, one summary per stage and preserve draft. Run QR tests; Expected: PASS without signature on scan/review.
- [x] Defer commit for manual acceptance.

### Task 2: Consolidate wallet into Profile
**Files:** connect-wallet, new wallet-account controls, ProfileWalletSummary/ProfileClient, SimulatedAccounts, navigation, wallet/profile tests.
**Interfaces:** WalletAccount(address) owns existing signing recovery and trustline controls; ProfileWalletSummary accepts children. Shared SimulatedAccounts has no navigation.
- [x] Add tests root contains no financial actions, no new demo transfer, Profile keeps trustline/recovery, one ramps link and ownership guards. Run focused tests; Expected: new assertions FAIL.
- [x] Move controls and balances to Profile, one ramps link, remove duplicate navigation and self links. Run focused wallet/profile/ramps/navigation tests; Expected: PASS.
- [x] Defer commit for manual acceptance.

### Task 3: Collapsible Stellar activity and final verification
**Files:** FundPanel/new activity component, CSS, related tests.
**Interfaces:** Fund activity list renders default-closed native details; no data/signing change.
- [x] Add collapse/expand test; Expected: FAIL. Implement; Expected: PASS.
- [x] Run FE type/lint and relevant tests sequentially. Read-only fresh whole-change review; one important fix pass. Check responsive browser and disk before one FE-only Docker build; preserve data.
- [x] Leave uncommitted for owner manual acceptance.
