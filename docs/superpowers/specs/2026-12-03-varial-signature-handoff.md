# Open Varial for every PWA signature

User explicitly selected PWA over Discover and authorized opening Varial for each signature. Keep UI commit74935ec and prior same-phone connection repair untouched/uncommitted; no new commit until user acceptance.

Scope: SEP-53 login message and all stellar_signXDR actions (trustline, fund membership/activation/contribution, spending, reimbursements, QR, settlement/close/storage where existing shared wait controls apply). Desktop extension and desktop QR behavior unchanged.

Design: observe actual WalletConnect request lifecycle at its shared transport. Report sending/ready/finished with an opaque local ID, kind and 90-second opening deadline. Expose no message/XDR/key/topic in presentation state. Ready only after matching SDK session_request_sent (topic + Testnet + method + exact message/XDR). No new RPC from UI opening, focus, background return, repeated taps or rerender.

Mobile shared inline panel appears inside existing transaction wait controls and login panel. Bring newly ready action into view once. It offers a direct user-gesture anchor to `freighterwallet://wc-redirect` WITHOUT pairing URI; the request is already sent. Recheck current request identity/phase/expiry and online state on click; hide after response/rejection/disconnect/context change or local transaction stop. Native launch does not imply approval. Existing signature validation, stop/timeout, late-result discard, reconciliation and submit-once rules remain intact. Returning to the original PWA uses existing response/reconciliation, never signs again.

No automatic app launch after async preparation, automatic native return guarantee, approval bypass, new pairing per signature, contract/business/backend changes, or hidden resubmission.

Primary evidence: Varial verified native redirect from official WalletConnect directory and iOS scheme (prior connection spec); wallet URL handler ignores URI-less opening for pairing while WalletKit still handles session requests. Installed @walletconnect/sign-client exposes session_request_sent with topic/chainId/method/params/id. https://docs.walletconnect.com/wallets/react-native/mobile-linking describes sign-request handoff and manual/automatic return; physical iPhone acceptance is required.

Validation: transport and UI RED→GREEN including sending gate, repeated opening no RPC, mismatched events, messages/XDR, rejection, late response/new request isolation, offline and stop/expiry; FE full suites, browser existing scenarios, one final reviewer. Rebuild FE only, HTTPS checks and actual-relay QA with a temporary test wallet and mocked backend (no on-chain/API writes). Actual Varial/iPhone launch and approval remain user tests.
