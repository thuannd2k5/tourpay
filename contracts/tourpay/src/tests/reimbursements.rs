use super::requests::{Fixture, UNIT};
use crate::{RequestInput, RequestState};
use soroban_sdk::{BytesN, testutils::Ledger, token};
#[test]
fn reimbursements_require_claimant_auth_and_context_is_bounded() {
    let f = funded();
    let c = f.client();
    f.env.set_auths(&[]);
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &10,
            &99,
            &BytesN::from_array(&f.env, &[1; 32]),
            &input(&f)
        )
        .is_err()
    );
    f.env.mock_all_auths();
    for n in 1..=20u64 {
        c.create_reimbursement_request(
            &f.member(0),
            &1,
            &n,
            &n,
            &BytesN::from_array(&f.env, &[n as u8; 32]),
            &input(&f),
        );
    }
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &21,
            &21,
            &BytesN::from_array(&f.env, &[21; 32]),
            &input(&f)
        )
        .is_err()
    );
    let context = c.expense_context(&1);
    assert_eq!(context.1.len(), 20);
    assert_eq!(context.3.len(), 20);
    assert_eq!(context.0.outstanding, 0);
}
fn funded() -> Fixture {
    let f = Fixture::new();
    for i in 0..4 {
        f.client().contribute(&f.member(i), &1, &(100 * UNIT));
    }
    f
}
fn input(f: &Fixture) -> RequestInput {
    let mut i = f.input(40 * UNIT);
    i.recipient = f.member(0);
    i
}
fn claim(f: &Fixture, id: u64, expense: u64) {
    f.client().create_reimbursement_request(
        &f.member(0),
        &1,
        &id,
        &expense,
        &BytesN::from_array(&f.env, &[1; 32]),
        &input(f),
    );
}
fn approve(f: &Fixture, id: u64) {
    f.client().approve_request(&f.member(1), &1, &id, &1);
    f.client().approve_request(&f.member(2), &1, &id, &1);
}
#[test]
fn reimbursements_book_once_on_confirmation_then_pay_without_new_cost() {
    let f = funded();
    let c = f.client();
    let before = token::Client::new(&f.env, &f.token).balance(&f.member(0));
    claim(&f, 10, 99);
    assert_eq!(c.get_fund(&1).expenses.get(f.member(0)), Some(0));
    assert_eq!(c.get_fund(&1).outstanding, 0);
    assert_eq!(c.get_expense(&1, &99).unwrap().claimant, f.member(0));
    assert!(c.try_approve_request(&f.member(0), &1, &10, &1).is_err());
    approve(&f, 10);
    let fund = c.get_fund(&1);
    assert_eq!(fund.expenses.get(f.member(0)), Some(40 * UNIT));
    assert_eq!(fund.balance, 400 * UNIT);
    assert_eq!(fund.reserved, 40 * UNIT);
    assert_eq!(fund.outstanding, 40 * UNIT);
    c.execute_request(&f.member(3), &1, &10, &1);
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 360 * UNIT);
    assert_eq!(fund.outstanding, 0);
    assert_eq!(fund.reserved, 0);
    assert_eq!(fund.expenses.get(f.member(0)), Some(40 * UNIT));
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.member(0)),
        before + 40 * UNIT
    );
    assert_eq!(c.get_request(&1, &10).unwrap().expense_id, Some(99));
    assert!(c.try_execute_request(&f.member(3), &1, &10, &1).is_err());
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &11,
            &99,
            &BytesN::from_array(&f.env, &[1; 32]),
            &input(&f)
        )
        .is_err()
    );
    assert_eq!(c.reconciliation(), (360 * UNIT, 360 * UNIT, 0));
}
#[test]
fn reimbursements_bind_claimant_proof_and_expense_id_and_fund() {
    let f = funded();
    let c = f.client();
    let mut wrong = input(&f);
    wrong.recipient = f.member(1);
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &10,
            &99,
            &BytesN::from_array(&f.env, &[1; 32]),
            &wrong
        )
        .is_err()
    );
    assert!(
        c.try_create_reimbursement_request(
            &f.recipient,
            &1,
            &10,
            &99,
            &BytesN::from_array(&f.env, &[1; 32]),
            &input(&f)
        )
        .is_err()
    );
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &10,
            &99,
            &BytesN::from_array(&f.env, &[0; 32]),
            &input(&f)
        )
        .is_err()
    );
    claim(&f, 10, 99);
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &11,
            &100,
            &BytesN::from_array(&f.env, &[1; 32]),
            &input(&f)
        )
        .is_err()
    );
    assert!(
        c.try_create_reimbursement_request(
            &f.member(0),
            &1,
            &11,
            &99,
            &BytesN::from_array(&f.env, &[1; 32]),
            &input(&f)
        )
        .is_err()
    );
    assert!(c.get_expense(&2, &99).is_none());
    assert_eq!(c.list_expenses(&1).len(), 1);
}
#[test]
fn reimbursements_cancelled_booked_claim_stays_owed_and_retry_does_not_rebook() {
    let f = funded();
    let c = f.client();
    claim(&f, 10, 99);
    approve(&f, 10);
    c.cancel_request(&f.member(0), &1, &10, &1);
    let fund = c.get_fund(&1);
    assert_eq!(fund.reserved, 0);
    assert_eq!(fund.outstanding, 40 * UNIT);
    assert_eq!(fund.expenses.get(f.member(0)), Some(40 * UNIT));
    claim(&f, 11, 99);
    assert!(c.get_request(&1, &11).unwrap().advance_booked);
    approve(&f, 11);
    assert_eq!(c.get_fund(&1).expenses.get(f.member(0)), Some(40 * UNIT));
    c.execute_request(&f.member(1), &1, &11, &1);
    assert_eq!(c.get_fund(&1).outstanding, 0);
    assert_eq!(
        c.get_request(&1, &10).unwrap().state,
        RequestState::Cancelled
    );
}
#[test]
fn reimbursements_revise_unbooked_claim_but_never_mutate_acknowledged_cost() {
    let f = funded();
    let c = f.client();
    claim(&f, 10, 99);
    c.approve_request(&f.member(1), &1, &10, &1);
    let mut changed = input(&f);
    changed.amount = 50 * UNIT;
    changed.allocations.set(
        0,
        crate::Allocation {
            member: f.member(0),
            amount: 50 * UNIT,
        },
    );
    c.revise_request(&f.member(0), &1, &10, &1, &changed);
    assert_eq!(c.get_request(&1, &10).unwrap().approvals.len(), 0);
    assert_eq!(c.get_expense(&1, &99).unwrap().input.amount, 50 * UNIT);
    c.approve_request(&f.member(1), &1, &10, &2);
    c.approve_request(&f.member(2), &1, &10, &2);
    assert!(
        c.try_revise_request(&f.member(0), &1, &10, &2, &input(&f))
            .is_err()
    );
    assert_eq!(c.get_fund(&1).outstanding, 50 * UNIT);
}
#[test]
fn reimbursements_transfer_failure_preserves_booked_cost_debt_and_reserve() {
    let f = funded();
    let c = f.client();
    claim(&f, 10, 99);
    approve(&f, 10);
    token::Client::new(&f.env, &f.token).burn(&f.id, &(400 * UNIT));
    assert!(c.try_execute_request(&f.member(1), &1, &10, &1).is_err());
    assert_eq!(c.get_fund(&1).outstanding, 40 * UNIT);
    assert_eq!(c.get_fund(&1).reserved, 40 * UNIT);
    assert!(c.get_expense(&1, &99).unwrap().paid_at.is_none());
}
#[test]
fn reimbursements_rejection_before_booking_and_expiry_leave_cost_unbooked() {
    let f = funded();
    let c = f.client();
    claim(&f, 10, 99);
    c.reject_request(
        &f.member(1),
        &1,
        &10,
        &1,
        &soroban_sdk::String::from_str(&f.env, "Wrong receipt"),
    );
    assert_eq!(c.get_fund(&1).outstanding, 0);
    claim(&f, 11, 99);
    f.env.ledger().with_mut(|l| l.timestamp = 87400);
    c.expire_request(&f.member(2), &1, &11, &1);
    assert_eq!(c.get_fund(&1).outstanding, 0);
    assert_eq!(c.get_fund(&1).expenses.get(f.member(0)), Some(0));
}

#[test]
fn reimbursements_reopen_closed_linked_request_even_at_capacity_with_fresh_votes() {
    let f = funded();
    let c = f.client();
    for id in 1..100 {
        c.create_request(&f.member(0), &1, &id, &f.input(UNIT));
    }
    claim(&f, 100, 99);
    approve(&f, 100);
    c.cancel_request(&f.member(0), &1, &100, &1);
    claim(&f, 100, 99);
    let reopened = c.get_request(&1, &100).unwrap();
    assert_eq!(reopened.version, 2);
    assert_eq!(reopened.approvals.len(), 0);
    assert!(reopened.advance_booked);
    assert_eq!(c.request_context(&1, &0, &20).3, 100);
    assert!(c.try_approve_request(&f.member(1), &1, &100, &1).is_err());
    c.approve_request(&f.member(1), &1, &100, &2);
    c.approve_request(&f.member(2), &1, &100, &2);
    c.execute_request(&f.member(3), &1, &100, &2);
    assert_eq!(c.get_fund(&1).outstanding, 0);
    assert_eq!(c.get_fund(&1).expenses.get(f.member(0)), Some(40 * UNIT));
}
