# UI flow cleanup specification

- UI only: retain transaction identity, FX verification, wallet ownership, approvals, idempotence and recovery.
- Scanner at /pay/scan; public order at /pay/confirm. Configure and final review replace each other, preserve edited allocations. Never sign on navigation. Pending transaction takes priority over a newly scanned order.
- Root is connection/login only. Profile owns wallet money, trustline controls and simulated balances. Remove new demo transfers, retain recovery for existing intents. One profile link opens ramps; balance component has no self-links.
- Stellar activity defaults collapsed with keyboard accessible expansion.
- Preserve mobile/desktop lavender design. No dependencies, new worktree, BE change, private-key access, automatic transfers or commit before manual acceptance.
