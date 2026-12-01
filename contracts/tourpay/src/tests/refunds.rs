use super::{
    requests::UNIT,
    settlements::{confirm_all, spent},
};
use crate::FundState;
use soroban_sdk::token;
#[test]
fn refunds_are_self_only_once_and_failed_refund_keeps_other_receipts() {
    let f = spent([100; 4]);
    let c = f.client();
    c.create_fund(&f.member(0), &2);
    for i in 1..4 {
        c.invite_member(&f.member(0), &2, &f.member(i));
        c.accept_invite(&f.member(i), &2);
    }
    c.activate_fund(&f.member(0), &2);
    for i in 0..4 {
        c.contribute(&f.member(i), &2, &(30 * UNIT));
    }
    c.start_settlement(&f.member(0), &1);
    confirm_all(&f);
    let before = token::Client::new(&f.env, &f.token).balance(&f.member(0));
    c.claim_refund(&f.member(0), &1, &1);
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.member(0)),
        before + 50 * UNIT
    );
    assert!(c.try_claim_refund(&f.member(0), &1, &1).is_err());
    assert!(c.try_claim_refund(&f.recipient, &1, &1).is_err());
    assert!(c.try_close_fund(&f.member(0), &1).is_err());
    let actual = token::Client::new(&f.env, &f.token).balance(&f.id);
    token::Client::new(&f.env, &f.token).burn(&f.id, &actual);
    assert!(c.try_claim_refund(&f.member(1), &1, &1).is_err());
    assert_eq!(
        c.get_settlement(&1).unwrap().refunds_paid.get(f.member(1)),
        Some(0)
    );
    assert_eq!(c.get_fund(&1).balance, 150 * UNIT);
    token::StellarAssetClient::new(&f.env, &f.token).mint(&f.id, &actual);
    for i in 1..4 {
        c.claim_refund(&f.member(i), &1, &1);
    }
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 0);
    assert_eq!(fund.settlement_refunds, 200 * UNIT);
    assert_eq!(c.get_fund(&2).balance, 120 * UNIT);
    assert_eq!(c.reconciliation().0, 120 * UNIT);
    assert_eq!(c.reconciliation().1, 120 * UNIT);
    c.close_fund(&f.member(3), &1);
    assert_eq!(c.get_fund(&1).state, FundState::Closed);
}
#[test]
fn refunds_debt_transfer_failure_does_not_record_a_payment_and_funds_are_isolated() {
    let f = spent([10, 100, 100, 100]);
    let c = f.client();
    c.start_settlement(&f.member(0), &1);
    confirm_all(&f);
    let balance = token::Client::new(&f.env, &f.token).balance(&f.member(0));
    token::Client::new(&f.env, &f.token).burn(&f.member(0), &balance);
    assert!(
        c.try_pay_settlement_debt(&f.member(0), &1, &1, &(40 * UNIT))
            .is_err()
    );
    assert_eq!(
        c.get_settlement(&1).unwrap().debt_paid.get(f.member(0)),
        Some(0)
    );
    assert_eq!(c.get_fund(&1).balance, 110 * UNIT);
    token::StellarAssetClient::new(&f.env, &f.token).mint(&f.member(0), &(40 * UNIT));
    c.pay_settlement_debt(&f.member(0), &1, &1, &(40 * UNIT));
    assert!(c.try_claim_refund(&f.member(1), &2, &1).is_err());
    for i in 1..4 {
        c.claim_refund(&f.member(i), &1, &1);
    }
    assert_eq!(c.get_fund(&1).balance, 0);
    assert_eq!(
        c.get_fund(&1).contributions.get(f.member(0)),
        Some(10 * UNIT)
    );
    assert_eq!(c.get_fund(&1).settlement_deposits, 40 * UNIT);
    assert_eq!(c.get_fund(&1).settlement_refunds, 150 * UNIT);
    c.close_fund(&f.member(0), &1);
}
