# Varial connection on the same iPhone

User authorized this repair after committing lavender UI B (74935ec). Replace the same-phone screenshot workflow with an explicit button opening Varial. Keep desktop QR and cancellation, do not change authentication/signing/money logic. No automatic navigation, new pairing on return, or claims of approval merely because the wallet opened.

Verified primary sources, 2026-12-03:
- Official WalletConnect Explorer API v3, exact Varial listing id `997a355c8f682468706a76cff1b004a7115f505fb962dac54b6e9b442dd1c380`: mobile.native = `freighterwallet://wc-redirect`, no universal URL. The public project ID used to query the directory is omitted here.
- https://github.com/stellar/freighter-mobile/blob/main/ios/freighter-mobile/Info.plist registers `freighterwallet`.
- https://github.com/stellar/freighter-mobile/blob/main/src/hooks/useWalletKitEventsManager.ts handles URLs containing its configured native redirect, extracts `uri=`, decodes once, pairs the original WC URI; handles both foreground and initial URL.

Mobile primary action: Mở Varial để kết nối; user approves in Varial, then returns to original TourPay tab/PWA. Desktop primary remains QR. Mobile QR/copy available under a fallback disclosure; no suggestion to send pairing through Zalo or another device. Explain app-install fallback and copying only if the wallet offers URI import. Detect iOS/iPadOS and Android without changing desktop behavior or SSR output.

Link contains only the existing original pairing URI encoded once, with fixed trusted scheme/path. Reject malformed/non-v2 URIs, invalid topic/key/relay and expired timestamps; recheck freshness synchronously on user click. Never log/store/forward pairing URI to third-party services.

Acceptance: focused tests RED→GREEN, FE suite and existing browser functional suite; HTTPS live pairing renders correct link under iPhone UA, cancellation closes pairing, desktop QR stays usable. Physical iPhone v1.31.30/iOS26.2 handoff required for actual OS launch and approval. New connection repair stays uncommitted until user tests.
