use super::requests::{Fixture, UNIT};
use crate::{Error, RequestState};
use soroban_sdk::{
    IntoVal, String,
    testutils::{Ledger, MockAuth, MockAuthInvoke},
};
fn funded() -> Fixture {
    let f = Fixture::new();
    f.client().contribute(&f.member(0), &1, &(100 * UNIT));
    f
}
#[test]
fn approvals_two_distinct_noncreators_without_minimum_contributions() {
    let f = funded();
    let c = f.client();
    c.create_request(&f.member(0), &1, &1, &f.input(80 * UNIT));
    assert_eq!(
        c.try_approve_request(&f.member(0), &1, &1, &1),
        Err(Ok(Error::SelfApproval))
    );
    assert!(c.try_approve_request(&f.member(1), &1, &1, &2).is_err());
    assert_eq!(
        c.approve_request(&f.member(1), &1, &1, &1).state,
        RequestState::Pending
    );
    assert_eq!(c.get_fund(&1).reserved, 0);
    assert_eq!(
        c.try_approve_request(&f.member(1), &1, &1, &1),
        Err(Ok(Error::AlreadyApproved))
    );
    assert_eq!(
        c.approve_request(&f.member(2), &1, &1, &1).state,
        RequestState::Approved
    );
    assert_eq!(c.get_fund(&1).reserved, 80 * UNIT);
    assert_eq!(c.get_fund(&1).balance, 100 * UNIT);
    assert!(c.try_approve_request(&f.member(3), &1, &1, &1).is_err());
}
#[test]
fn approvals_competing_requests_keep_last_approval_uncommitted_until_available() {
    let f = funded();
    let c = f.client();
    for (id, n) in [(1, 80), (2, 40)] {
        c.create_request(&f.member(0), &1, &id, &f.input(n * UNIT));
        c.approve_request(&f.member(1), &1, &id, &1);
    }
    c.approve_request(&f.member(2), &1, &1, &1);
    assert_eq!(
        c.try_approve_request(&f.member(2), &1, &2, &1),
        Err(Ok(Error::InsufficientAvailable))
    );
    assert_eq!(c.get_request(&1, &2).unwrap().approvals.len(), 1);
    c.cancel_request(&f.member(0), &1, &1, &1);
    assert_eq!(c.get_fund(&1).reserved, 0);
    assert!(c.try_cancel_request(&f.member(0), &1, &1, &1).is_err());
    c.approve_request(&f.member(2), &1, &2, &1);
    assert_eq!(c.get_fund(&1).reserved, 40 * UNIT);
}
#[test]
fn approvals_revision_releases_and_clears_even_when_only_recipient_or_allocations_change() {
    let f = funded();
    let c = f.client();
    c.create_request(&f.member(0), &1, &1, &f.input(80 * UNIT));
    c.approve_request(&f.member(1), &1, &1, &1);
    c.approve_request(&f.member(2), &1, &1, &1);
    let mut input = f.input(80 * UNIT);
    input.recipient = f.member(3);
    input.allocations.set(
        0,
        crate::Allocation {
            member: f.member(3),
            amount: 80 * UNIT,
        },
    );
    let r = c.revise_request(&f.member(0), &1, &1, &1, &input);
    assert_eq!(r.version, 2);
    assert_eq!(r.approvals.len(), 0);
    assert_eq!(r.state, RequestState::Pending);
    assert_eq!(c.get_fund(&1).reserved, 0);
    assert!(c.try_approve_request(&f.member(1), &1, &1, &1).is_err());
}
#[test]
fn approvals_reject_cancel_and_expire_release_exactly_once() {
    for mode in 0..3 {
        let f = funded();
        let c = f.client();
        c.create_request(&f.member(0), &1, &1, &f.input(80 * UNIT));
        c.approve_request(&f.member(1), &1, &1, &1);
        c.approve_request(&f.member(2), &1, &1, &1);
        assert!(c.try_cancel_request(&f.member(1), &1, &1, &1).is_err());
        assert!(c.try_expire_request(&f.member(1), &1, &1, &1).is_err());
        let r = match mode {
            0 => c.reject_request(
                &f.member(3),
                &1,
                &1,
                &1,
                &String::from_str(&f.env, "Khong dong y"),
            ),
            1 => c.cancel_request(&f.member(0), &1, &1, &1),
            _ => {
                f.env.ledger().with_mut(|l| l.timestamp = 87400);
                c.expire_request(&f.member(2), &1, &1, &1)
            }
        };
        assert_eq!(c.get_fund(&1).reserved, 0);
        assert_eq!(c.get_fund(&1).balance, 100 * UNIT);
        assert!(
            c.try_revise_request(&f.member(0), &1, &1, &1, &f.input(UNIT))
                .is_err()
        );
        assert!(c.try_expire_request(&f.member(2), &1, &1, &1).is_err());
        assert_ne!(r.state, RequestState::Paid);
    }
}
#[test]
fn approvals_expiry_boundary_blocks_votes_and_revision() {
    let f = funded();
    let c = f.client();
    c.create_request(&f.member(0), &1, &1, &f.input(80 * UNIT));
    f.env.ledger().with_mut(|l| l.timestamp = 87400);
    assert_eq!(
        c.try_approve_request(&f.member(1), &1, &1, &1),
        Err(Ok(Error::RequestExpired))
    );
    assert!(
        c.try_reject_request(&f.member(2), &1, &1, &1, &String::from_str(&f.env, "no"))
            .is_err()
    );
}
#[test]
fn approvals_require_actual_actor_auth() {
    let f = funded();
    let c = f.client();
    c.create_request(&f.member(0), &1, &1, &f.input(UNIT));
    f.env.set_auths(&[]);
    assert!(c.try_approve_request(&f.member(1), &1, &1, &1).is_err());
    let actor = f.member(1);
    let r = c
        .mock_auths(&[MockAuth {
            address: &actor,
            invoke: &MockAuthInvoke {
                contract: &f.id,
                fn_name: "approve_request",
                args: (&actor, 1u64, 1u64, 1u32).into_val(&f.env),
                sub_invokes: &[],
            },
        }])
        .approve_request(&actor, &1, &1, &1);
    assert_eq!(r.approvals.len(), 1);
}
