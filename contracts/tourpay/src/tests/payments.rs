use super::requests::{Fixture, UNIT};
use crate::{RequestState, types::DataKey};
use soroban_sdk::{
    IntoVal,
    testutils::{Ledger, MockAuth, MockAuthInvoke},
    token,
};
fn ready() -> Fixture {
    let f = Fixture::new();
    let c = f.client();
    for i in 0..4 {
        c.contribute(&f.member(i), &1, &(100 * UNIT));
    }
    c.create_request(&f.member(0), &1, &1, &f.input(120 * UNIT));
    c.approve_request(&f.member(1), &1, &1, &1);
    c.approve_request(&f.member(2), &1, &1, &1);
    f
}
#[test]
fn payments_any_member_executes_exactly_once_and_books_allocations_once() {
    let f = ready();
    let c = f.client();
    assert!(c.try_execute_request(&f.recipient, &1, &1, &1).is_err());
    assert!(c.try_execute_request(&f.member(3), &1, &1, &2).is_err());
    let r = c.execute_request(&f.member(3), &1, &1, &1);
    assert_eq!(r.state, RequestState::Paid);
    assert_eq!(r.expense_id, Some(1));
    assert_eq!(r.paid_at, Some(1000));
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 280 * UNIT);
    assert_eq!(fund.reserved, 0);
    assert_eq!(fund.expenses.get(f.member(0)), Some(120 * UNIT));
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.recipient),
        120 * UNIT
    );
    assert_eq!(c.reconciliation(), (280 * UNIT, 280 * UNIT, 0));
    assert!(c.try_execute_request(&f.member(3), &1, &1, &1).is_err());
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.recipient),
        120 * UNIT
    );
    assert!(
        c.try_revise_request(&f.member(0), &1, &1, &1, &f.input(UNIT))
            .is_err()
    );
}
#[test]
fn payments_failed_token_transfer_rolls_back_paid_and_allocations_and_preserves_reserve() {
    let f = ready();
    let c = f.client();
    token::Client::new(&f.env, &f.token).burn(&f.id, &(400 * UNIT));
    assert!(c.try_execute_request(&f.member(3), &1, &1, &1).is_err());
    let r = c.get_request(&1, &1).unwrap();
    assert_eq!(r.state, RequestState::Approved);
    assert_eq!(r.expense_id, None);
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 400 * UNIT);
    assert_eq!(fund.reserved, 120 * UNIT);
    assert_eq!(fund.expenses.get(f.member(0)), Some(0));
}
#[test]
fn payments_unapproved_expired_or_missing_auth_cannot_transfer() {
    let f = ready();
    let c = f.client();
    c.create_request(&f.member(0), &1, &2, &f.input(UNIT));
    assert!(c.try_execute_request(&f.member(1), &1, &2, &1).is_err());
    f.env.set_auths(&[]);
    assert!(c.try_execute_request(&f.member(3), &1, &1, &1).is_err());
    f.env.mock_all_auths();
    f.env.ledger().with_mut(|l| l.timestamp = 87400);
    assert!(c.try_execute_request(&f.member(3), &1, &1, &1).is_err());
    assert_eq!(c.get_fund(&1).reserved, 120 * UNIT);
}
#[test]
fn payments_expense_overflow_and_fund_isolation_cannot_move_money() {
    let f = ready();
    let c = f.client();
    let mut fund = c.get_fund(&1);
    fund.expenses.set(f.member(0), i128::MAX);
    f.env.as_contract(&f.id, || {
        f.env.storage().persistent().set(&DataKey::Fund(1), &fund)
    });
    assert!(c.try_execute_request(&f.member(3), &1, &1, &1).is_err());
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.recipient),
        0
    );
    assert!(c.try_execute_request(&f.member(3), &2, &1, &1).is_err());
}
#[test]
fn payments_nested_sac_authorization_only_requires_member_root_not_contract_key() {
    let f = ready();
    let c = f.client();
    f.env.set_auths(&[]);
    let actor = f.member(3);
    let r = c
        .mock_auths(&[MockAuth {
            address: &actor,
            invoke: &MockAuthInvoke {
                contract: &f.id,
                fn_name: "execute_request",
                args: (&actor, 1u64, 1u64, 1u32).into_val(&f.env),
                sub_invokes: &[],
            },
        }])
        .execute_request(&actor, &1, &1, &1);
    assert_eq!(r.state, RequestState::Paid);
}
