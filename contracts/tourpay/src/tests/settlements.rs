use super::requests::{Fixture, UNIT};
use crate::{Allocation, FundState, RequestState};
use soroban_sdk::{BytesN, Vec, testutils::Ledger};
pub fn spent(contributions: [i128; 4]) -> Fixture {
    let f = Fixture::new();
    let c = f.client();
    for i in 0..4 {
        if contributions[i] > 0 {
            c.contribute(&f.member(i as u32), &1, &(contributions[i] * UNIT));
        }
    }
    let mut input = f.input(200 * UNIT);
    input.allocations = Vec::new(&f.env);
    for i in 0..4 {
        input.allocations.push_back(Allocation {
            member: f.member(i),
            amount: 50 * UNIT,
        });
    }
    c.create_request(&f.member(0), &1, &1, &input);
    c.approve_request(&f.member(1), &1, &1, &1);
    c.approve_request(&f.member(2), &1, &1, &1);
    c.execute_request(&f.member(3), &1, &1, &1);
    f
}
pub fn confirm_all(f: &Fixture) {
    for i in 0..4 {
        f.client().confirm_settlement(&f.member(i), &1, &1);
    }
}
#[test]
fn settlements_owner_auth_and_immutable_equal_cost_snapshot() {
    let f = spent([160, 100, 80, 60]);
    let c = f.client();
    assert!(c.try_start_settlement(&f.member(1), &1).is_err());
    f.env.set_auths(&[]);
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    f.env.mock_all_auths();
    let s = c.start_settlement(&f.member(0), &1);
    assert_eq!(s.id, 1);
    assert_eq!(s.balance_at_start, 200 * UNIT);
    assert_eq!(s.total_debt, 0);
    assert_eq!(s.total_refund, 200 * UNIT);
    for (i, want) in [110, 50, 30, 10].iter().enumerate() {
        let line = s.lines.get(i as u32).unwrap();
        assert_eq!(line.member, f.member(i as u32));
        assert_eq!(line.cost, 50 * UNIT);
        assert_eq!(line.net, *want * UNIT);
    }
    assert_eq!(c.get_fund(&1).state, FundState::Settling);
    assert!(c.try_contribute(&f.member(0), &1, &UNIT).is_err());
    assert!(
        c.try_create_request(&f.member(0), &1, &2, &f.input(UNIT))
            .is_err()
    );
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    assert!(c.try_confirm_settlement(&f.member(1), &1, &2).is_err());
    assert!(c.try_confirm_settlement(&f.recipient, &1, &1).is_err());
    c.confirm_settlement(&f.member(0), &1, &1);
    assert!(c.try_confirm_settlement(&f.member(0), &1, &1).is_err());
    assert!(c.try_claim_refund(&f.member(0), &1, &1).is_err());
    assert!(c.try_close_fund(&f.member(0), &1).is_err());
    assert_eq!(c.get_settlement(&1).unwrap().lines, s.lines);
}
#[test]
fn settlements_open_requests_even_expired_and_outstanding_advances_block_start() {
    let f = spent([100; 4]);
    let c = f.client();
    c.create_request(&f.member(0), &1, &2, &f.input(UNIT));
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    f.env.ledger().with_mut(|l| l.timestamp += 86401);
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    c.expire_request(&f.member(1), &1, &2, &1);
    let mut input = f.input(40 * UNIT);
    input.recipient = f.member(2);
    input.allocations = Vec::new(&f.env);
    for i in 0..4 {
        input.allocations.push_back(Allocation {
            member: f.member(i),
            amount: 10 * UNIT,
        });
    }
    c.create_reimbursement_request(
        &f.member(2),
        &1,
        &3,
        &99,
        &BytesN::from_array(&f.env, &[1; 32]),
        &input,
    );
    c.approve_request(&f.member(0), &1, &3, &1);
    c.approve_request(&f.member(1), &1, &3, &1);
    c.cancel_request(&f.member(2), &1, &3, &1);
    assert_eq!(c.get_fund(&1).outstanding, 40 * UNIT);
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    c.create_reimbursement_request(
        &f.member(2),
        &1,
        &3,
        &99,
        &BytesN::from_array(&f.env, &[1; 32]),
        &input,
    );
    c.approve_request(&f.member(0), &1, &3, &2);
    c.approve_request(&f.member(1), &1, &3, &2);
    c.execute_request(&f.member(3), &1, &3, &2);
    assert_eq!(c.get_request(&1, &3).unwrap().state, RequestState::Paid);
    let s = c.start_settlement(&f.member(0), &1);
    assert_eq!(s.total_refund, 160 * UNIT);
    assert_eq!(s.lines.get(2).unwrap().net, 40 * UNIT);
    assert_eq!(s.lines.get(2).unwrap().reimbursed, 40 * UNIT);
}
#[test]
fn settlements_debt_is_separate_from_frozen_contributions_and_requires_every_confirmation() {
    let f = spent([10, 100, 100, 100]);
    let c = f.client();
    let s = c.start_settlement(&f.member(0), &1);
    assert_eq!(s.total_debt, 40 * UNIT);
    assert_eq!(s.total_refund, 150 * UNIT);
    assert_eq!(s.lines.get(0).unwrap().net, -40 * UNIT);
    for i in 0..3 {
        c.confirm_settlement(&f.member(i), &1, &1);
    }
    assert!(
        c.try_pay_settlement_debt(&f.member(0), &1, &1, &(40 * UNIT))
            .is_err()
    );
    assert!(c.try_claim_refund(&f.member(1), &1, &1).is_err());
    c.confirm_settlement(&f.member(3), &1, &1);
    assert!(
        c.try_pay_settlement_debt(&f.member(1), &1, &1, &UNIT)
            .is_err()
    );
    assert!(
        c.try_pay_settlement_debt(&f.member(0), &1, &1, &(41 * UNIT))
            .is_err()
    );
    assert!(c.try_pay_settlement_debt(&f.member(0), &1, &1, &1).is_err());
    let before = c.get_fund(&1).contributions;
    c.pay_settlement_debt(&f.member(0), &1, &1, &(20 * UNIT));
    assert!(c.try_claim_refund(&f.member(1), &1, &1).is_err());
    c.pay_settlement_debt(&f.member(0), &1, &1, &(20 * UNIT));
    assert!(
        c.try_pay_settlement_debt(&f.member(0), &1, &1, &UNIT)
            .is_err()
    );
    assert_eq!(c.get_fund(&1).contributions, before);
    assert_eq!(c.get_fund(&1).settlement_deposits, 40 * UNIT);
    assert_eq!(c.get_settlement(&1).unwrap().lines, s.lines);
}
#[test]
fn settlements_empty_fund_still_requires_unanimity_and_cannot_close_early() {
    let f = Fixture::new();
    let c = f.client();
    assert_eq!(c.version(), 7);
    c.start_settlement(&f.member(0), &1);
    assert!(c.try_close_fund(&f.member(0), &1).is_err());
    confirm_all(&f);
    assert!(c.try_claim_refund(&f.member(0), &1, &1).is_err());
    assert!(c.try_close_fund(&f.recipient, &1).is_err());
    c.close_fund(&f.member(2), &1);
    assert_eq!(c.get_fund(&1).state, FundState::Closed);
    assert!(c.try_confirm_settlement(&f.member(1), &1, &1).is_err());
    assert!(c.try_close_fund(&f.member(0), &1).is_err());
}

#[test]
fn settlements_scan_all_request_pages_including_oldest_open_request() {
    let f = spent([100; 4]);
    f.env.cost_estimate().budget().reset_unlimited();
    let c = f.client();
    for id in 2..=100 {
        c.create_request(&f.member(0), &1, &id, &f.input(UNIT));
        if id > 2 {
            c.cancel_request(&f.member(0), &1, &id, &1);
        }
    }
    assert!(c.try_start_settlement(&f.member(0), &1).is_err());
    c.cancel_request(&f.member(0), &1, &2, &1);
    c.start_settlement(&f.member(0), &1);
}
#[test]
fn settlements_every_confirm_debt_refund_and_close_requires_the_wallet_signature() {
    let f = spent([10, 100, 100, 100]);
    let c = f.client();
    c.start_settlement(&f.member(0), &1);
    f.env.set_auths(&[]);
    assert!(c.try_confirm_settlement(&f.member(1), &1, &1).is_err());
    f.env.mock_all_auths();
    confirm_all(&f);
    f.env.set_auths(&[]);
    assert!(
        c.try_pay_settlement_debt(&f.member(0), &1, &1, &(40 * UNIT))
            .is_err()
    );
    f.env.mock_all_auths();
    c.pay_settlement_debt(&f.member(0), &1, &1, &(40 * UNIT));
    f.env.set_auths(&[]);
    assert!(c.try_claim_refund(&f.member(1), &1, &1).is_err());
    f.env.mock_all_auths();
    for i in 1..4 {
        c.claim_refund(&f.member(i), &1, &1);
    }
    f.env.set_auths(&[]);
    assert!(c.try_close_fund(&f.member(0), &1).is_err());
    f.env.mock_all_auths();
    c.close_fund(&f.member(0), &1);
}

#[test]
fn settlements_compact_index_does_not_read_terminal_request_bodies() {
    let f = Fixture::new();
    let c = f.client();
    f.env.cost_estimate().budget().reset_unlimited();
    for id in 1..=100 {
        c.create_request(&f.member(0), &1, &id, &f.input(UNIT));
        c.cancel_request(&f.member(0), &1, &id, &1);
    }
    f.env.as_contract(&f.id, || {
        for id in 1..=100 {
            f.env
                .storage()
                .persistent()
                .set(&crate::types::DataKey::Request(1, id), &42u64);
        }
    });
    f.env.cost_estimate().budget().reset_default();
    c.start_settlement(&f.member(0), &1);
    assert_eq!(c.get_fund(&1).state, FundState::Settling);
}

#[test]
fn settlements_worst_history_metered_with_ten_members_and_long_text() {
    use soroban_sdk::{Address, String, testutils::Address as _};
    let f = Fixture::new();
    let c = f.client();
    f.env.cost_estimate().budget().reset_unlimited();
    let owner = f.member(0);
    c.create_fund(&owner, &99);
    let mut members = Vec::new(&f.env);
    members.push_back(owner.clone());
    for _ in 1..10 {
        let m = Address::generate(&f.env);
        c.invite_member(&owner, &99, &m);
        c.accept_invite(&m, &99);
        members.push_back(m);
    }
    c.activate_fund(&owner, &99);
    let mut input = f.input(10 * UNIT);
    input.allocations = Vec::new(&f.env);
    for m in members.iter() {
        input.allocations.push_back(Allocation {
            member: m,
            amount: UNIT,
        });
    }
    input.memo = String::from_str(&f.env, &"m".repeat(280));
    let reason = String::from_str(&f.env, &"r".repeat(280));
    for id in 1..=100 {
        c.create_request(&owner, &99, &id, &input);
        c.reject_request(&members.get(1).unwrap(), &99, &id, &1, &reason);
    }
    f.env.cost_estimate().budget().reset_default();
    c.start_settlement(&owner, &99);
    assert!(f.env.cost_estimate().budget().cpu_instruction_cost() < 100_000_000);
    assert!(f.env.cost_estimate().budget().memory_bytes_cost() < 40_000_000);
    f.env.cost_estimate().budget().reset_default();
    assert!(c.settlement_context(&99).2.is_empty());
}
