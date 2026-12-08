use super::requests::{Fixture, UNIT};
use crate::RequestState;
use soroban_sdk::{String, testutils::Ledger, token};
fn order_id(f: &Fixture) -> String {
    String::from_str(&f.env, "BKK-001")
}
#[test]
fn fx_orders_commit_an_immutable_merchant_authorized_hash_without_changing_plain_orders() {
    use soroban_sdk::BytesN;
    let f = setup();
    let c = f.client();
    let hash = BytesN::from_array(&f.env, &[7u8; 32]);
    let other = BytesN::from_array(&f.env, &[8u8; 32]);
    f.env.set_auths(&[]);
    assert!(
        c.try_create_order_fx(
            &f.recipient,
            &order_id(&f),
            &(40 * UNIT),
            &f.recipient,
            &hash
        )
        .is_err()
    );
    f.env.mock_all_auths();
    assert!(
        c.try_create_order_fx(
            &f.recipient,
            &order_id(&f),
            &(40 * UNIT),
            &f.recipient,
            &BytesN::from_array(&f.env, &[0u8; 32])
        )
        .is_err()
    );
    assert!(
        c.try_create_order_fx(
            &f.recipient,
            &order_id(&f),
            &(40 * UNIT),
            &f.member(0),
            &hash
        )
        .is_err()
    );
    c.create_order_fx(
        &f.recipient,
        &order_id(&f),
        &(40 * UNIT),
        &f.recipient,
        &hash,
    );
    assert_eq!(
        c.order_fx_hash(&f.recipient, &order_id(&f)),
        Some(hash.clone())
    );
    assert!(
        c.try_create_order_fx(
            &f.recipient,
            &order_id(&f),
            &(40 * UNIT),
            &f.recipient,
            &other
        )
        .is_err()
    );
    assert!(
        c.try_create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient)
            .is_err()
    );
    create(&f, 1, 10);
    approve(&f, 1, 10, 1);
    c.execute_request(&f.member(3), &1, &10, &1);
    assert_eq!(c.order_fx_hash(&f.recipient, &order_id(&f)), Some(hash));
    let plain = String::from_str(&f.env, "PLAIN-001");
    c.create_order(&f.recipient, &plain, &(10 * UNIT), &f.recipient);
    assert_eq!(c.order_fx_hash(&f.recipient, &plain), None);
    assert!(
        c.try_create_order_fx(&f.recipient, &plain, &(10 * UNIT), &f.recipient, &other)
            .is_err()
    );
}
fn setup() -> Fixture {
    let f = Fixture::new();
    for i in 0..4 {
        f.client().contribute(&f.member(i), &1, &(100 * UNIT));
    }
    f
}
fn create(f: &Fixture, fund: u64, id: u64) {
    f.client().create_qr_request(
        &f.member(0),
        &fund,
        &id,
        &f.recipient,
        &order_id(f),
        &f.input(40 * UNIT),
    );
}
fn approve(f: &Fixture, fund: u64, id: u64, version: u32) {
    f.client()
        .approve_request(&f.member(1), &fund, &id, &version);
    f.client()
        .approve_request(&f.member(2), &fund, &id, &version);
}
#[test]
fn orders_require_merchant_auth_lock_identity_amount_and_recipient() {
    let f = setup();
    let c = f.client();
    f.env.set_auths(&[]);
    assert!(
        c.try_create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient)
            .is_err()
    );
    f.env.mock_all_auths();
    assert!(
        c.try_create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.member(0))
            .is_err()
    );
    assert!(
        c.try_create_order(
            &f.recipient,
            &String::from_str(&f.env, "../bad"),
            &(40 * UNIT),
            &f.recipient
        )
        .is_err()
    );
    c.create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient);
    assert!(
        c.try_create_order(&f.recipient, &order_id(&f), &(50 * UNIT), &f.recipient)
            .is_err()
    );
    let o = c.get_order(&f.recipient, &order_id(&f)).unwrap();
    assert_eq!(o.amount, 40 * UNIT);
    assert_eq!(o.expires_at, 1900);
    assert_eq!(o.token, f.token);
    let mut changed = f.input(50 * UNIT);
    assert!(
        c.try_create_qr_request(&f.member(0), &1, &1, &f.recipient, &order_id(&f), &changed)
            .is_err()
    );
    changed = f.input(40 * UNIT);
    changed.recipient = f.member(1);
    assert!(
        c.try_create_qr_request(&f.member(0), &1, &1, &f.recipient, &order_id(&f), &changed)
            .is_err()
    );
}
#[test]
fn orders_pay_atomically_once_across_two_funds() {
    let f = setup();
    let c = f.client();
    c.create_fund(&f.member(0), &2);
    for i in 1..4 {
        c.invite_member(&f.member(0), &2, &f.member(i));
        c.accept_invite(&f.member(i), &2);
    }
    c.activate_fund(&f.member(0), &2);
    c.contribute(&f.member(0), &2, &(100 * UNIT));
    c.create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient);
    create(&f, 1, 10);
    create(&f, 2, 20);
    approve(&f, 1, 10, 1);
    approve(&f, 2, 20, 1);
    let before = token::Client::new(&f.env, &f.token).balance(&f.recipient);
    c.execute_request(&f.member(3), &1, &10, &1);
    assert!(c.try_execute_request(&f.member(3), &2, &20, &1).is_err());
    assert!(c.try_execute_request(&f.member(3), &1, &10, &1).is_err());
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.recipient),
        before + 40 * UNIT
    );
    assert_eq!(c.get_fund(&1).balance, 360 * UNIT);
    assert_eq!(c.get_fund(&2).balance, 100 * UNIT);
    assert_eq!(c.get_fund(&2).reserved, 40 * UNIT);
    c.cancel_request(&f.member(0), &2, &20, &1);
    assert_eq!(c.get_fund(&2).reserved, 0);
    let o = c.get_order(&f.recipient, &order_id(&f)).unwrap();
    assert_eq!(o.paid_fund, Some(1));
    assert_eq!(o.paid_request, Some(10));
    assert!(
        c.try_create_qr_request(
            &f.member(0),
            &2,
            &21,
            &f.recipient,
            &order_id(&f),
            &f.input(40 * UNIT)
        )
        .is_err()
    );
}
#[test]
fn orders_revision_resets_votes_but_never_extends_deadline_or_changes_payee() {
    let f = setup();
    let c = f.client();
    c.create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient);
    create(&f, 1, 10);
    c.approve_request(&f.member(1), &1, &10, &1);
    f.env.ledger().with_mut(|l| l.timestamp = 1100);
    c.revise_request(&f.member(0), &1, &10, &1, &f.input(40 * UNIT));
    let r = c.get_request(&1, &10).unwrap();
    assert_eq!(r.expires_at, 1900);
    assert_eq!(r.approvals.len(), 0);
    assert!(
        c.try_revise_request(&f.member(0), &1, &10, &2, &f.input(50 * UNIT))
            .is_err()
    );
    approve(&f, 1, 10, 2);
    f.env.ledger().with_mut(|l| l.timestamp = 1900);
    assert!(c.try_execute_request(&f.member(3), &1, &10, &2).is_err());
    c.expire_request(&f.member(2), &1, &10, &2);
    assert_eq!(c.get_request(&1, &10).unwrap().state, RequestState::Expired);
    assert_eq!(c.get_fund(&1).reserved, 0);
    assert!(
        c.try_create_qr_request(
            &f.member(0),
            &1,
            &11,
            &f.recipient,
            &order_id(&f),
            &f.input(40 * UNIT)
        )
        .is_err()
    );
}
#[test]
fn orders_failed_transfer_never_consumes_order_or_reserve() {
    let f = setup();
    let c = f.client();
    c.create_order(&f.recipient, &order_id(&f), &(40 * UNIT), &f.recipient);
    create(&f, 1, 10);
    approve(&f, 1, 10, 1);
    token::Client::new(&f.env, &f.token).burn(&f.id, &(400 * UNIT));
    assert!(c.try_execute_request(&f.member(3), &1, &10, &1).is_err());
    assert_eq!(
        c.get_order(&f.recipient, &order_id(&f)).unwrap().paid_at,
        None
    );
    assert_eq!(
        c.get_request(&1, &10).unwrap().state,
        RequestState::Approved
    );
    assert_eq!(c.get_fund(&1).reserved, 40 * UNIT);
}

#[test]
fn qr_deployment_reports_current_abi() {
    assert_eq!(setup().client().version(), 7);
}
