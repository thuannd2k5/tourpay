# TourPay — approved visual direction B

User selected B after comparing generated previews. Implement the compact lavender direction in the existing app. Approval covers presentation, not changes to wallet, authentication, transactions, contracts, API, money calculations or permissions.

- Near-white lavender background #F6F4FA, white cards, pale lavender #E6E0F6, primary blue #3045D9, restrained borders/shadows, 14–18px radii.
- Preserve the `tourpay.` wordmark. Brief decorative launch screen, no artificial blocking or transaction effects; reduced motion supported.
- Desktop sidebar exposes the existing eight destinations. Mobile bottom navigation: Ví, Chuyến đi, Quét QR, Thêm. Thêm opens an accessible menu with all remaining destinations, keyboard dismissal and focus restoration.
- Wallet connection becomes a compact, coherent panel. Preserve both mobile WalletConnect and browser extension methods, pairing, login, errors, signing and recovery controls.
- Trips use compact white cards with existing name, destination, dates, state, member and fund information; no invented app features/data.
- Remove the “Bản thử nghiệm” badge. Retain accurate Stellar Testnet/DEMOUSD information near wallet balances and network details.
- Shared typography, fields, cards and financial screens follow the theme. Responsive at 360/390/768/1024/1440px; safe area space; dialogs and action controls remain reachable.

Acceptance: existing automated functional suites pass; keyboard/mobile navigation, splash and overflow checks pass; inspect screenshots of login, trips, requests/reports and mobile/desktop. Update only the FE Docker container at app.tourpay.xyz for user testing. No commit until user acceptance.
