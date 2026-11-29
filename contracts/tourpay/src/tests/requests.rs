use crate::{Allocation, RequestInput, RequestState, TourPay, TourPayClient};
use soroban_sdk::{
    Address, Env, String, Vec,
    testutils::{Address as _, Ledger},
    token,
};
pub const UNIT: i128 = 10_000_000;
#[test]
fn requests_list_is_bounded_and_newest_first() {
    let f = Fixture::new();
    let c = f.client();
    for id in 1..=3 {
        c.create_request(&f.member(0), &1, &id, &f.input(UNIT));
    }
    let page = c.list_requests(&1, &0, &2);
    assert_eq!(page.len(), 2);
    assert_eq!(page.get(0).unwrap().id, 3);
    assert_eq!(c.list_requests(&1, &2, &20).get(0).unwrap().id, 1);
    assert_eq!(c.request_context(&1, &0, &20).3, 3);
}
pub struct Fixture {
    pub env: Env,
    pub id: Address,
    pub token: Address,
    pub members: Vec<Address>,
    pub recipient: Address,
}
impl Fixture {
    pub fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().with_mut(|l| l.timestamp = 1000);
        let admin = Address::generate(&env);
        let token = env.register_stellar_asset_contract_v2(admin).address();
        let id = env.register(TourPay, (&token,));
        let mut members = Vec::new(&env);
        for _ in 0..4 {
            let a = Address::generate(&env);
            token::StellarAssetClient::new(&env, &token).mint(&a, &(1000 * UNIT));
            members.push_back(a);
        }
        let recipient = Address::generate(&env);
        let f = Self {
            env,
            id,
            token,
            members,
            recipient,
        };
        let c = f.client();
        c.create_fund(&f.member(0), &1);
        for i in 1..4 {
            c.invite_member(&f.member(0), &1, &f.member(i));
            c.accept_invite(&f.member(i), &1);
        }
        c.activate_fund(&f.member(0), &1);
        f
    }
    pub fn client(&self) -> TourPayClient<'_> {
        TourPayClient::new(&self.env, &self.id)
    }
    pub fn member(&self, i: u32) -> Address {
        self.members.get(i).unwrap()
    }
    pub fn input(&self, amount: i128) -> RequestInput {
        RequestInput {
            recipient: self.recipient.clone(),
            amount,
            allocations: Vec::from_array(
                &self.env,
                [Allocation {
                    member: self.member(0),
                    amount,
                }],
            ),
            memo: String::from_str(&self.env, "Khach san"),
        }
    }
}
#[test]
fn requests_create_member_only_fixed_asset_expiry_and_no_overwrite() {
    let f = Fixture::new();
    let c = f.client();
    let r = c.create_request(&f.member(0), &1, &9, &f.input(120 * UNIT));
    assert_eq!(r.creator, f.member(0));
    assert_eq!(r.token, f.token);
    assert_eq!(r.version, 1);
    assert_eq!(r.state, RequestState::Pending);
    assert_eq!(r.expires_at, 87400);
    assert_eq!(r.approvals.len(), 0);
    assert!(
        c.try_create_request(&f.member(1), &1, &9, &f.input(UNIT))
            .is_err()
    );
    assert!(
        c.try_create_request(&f.recipient, &1, &10, &f.input(UNIT))
            .is_err()
    );
    assert_eq!(c.list_requests(&1, &0, &20).len(), 1);
    assert_eq!(c.get_request(&1, &99), None);
}
#[test]
fn requests_validate_allocation_sum_duplicates_outsiders_and_cent_precision() {
    let f = Fixture::new();
    let c = f.client();
    let mut cases = Vec::new(&f.env);
    for amount in [0, -1, 1, 10_000_001] {
        cases.push_back(f.input(amount));
    }
    let mut a = f.input(UNIT);
    a.allocations.set(
        0,
        Allocation {
            member: f.member(0),
            amount: 2 * UNIT,
        },
    );
    cases.push_back(a);
    let mut a = f.input(UNIT);
    a.allocations = Vec::from_array(
        &f.env,
        [
            Allocation {
                member: f.member(0),
                amount: 0,
            },
            Allocation {
                member: f.member(0),
                amount: UNIT,
            },
        ],
    );
    cases.push_back(a);
    let mut a = f.input(UNIT);
    a.allocations.set(
        0,
        Allocation {
            member: f.recipient.clone(),
            amount: UNIT,
        },
    );
    cases.push_back(a);
    for input in cases {
        assert!(c.try_create_request(&f.member(0), &1, &10, &input).is_err());
    }
    let allocations = Vec::from_array(
        &f.env,
        [
            Allocation {
                member: f.member(0),
                amount: 33_400_000,
            },
            Allocation {
                member: f.member(1),
                amount: 33_300_000,
            },
            Allocation {
                member: f.member(2),
                amount: 33_300_000,
            },
        ],
    );
    let mut a = f.input(10 * UNIT);
    a.allocations = allocations;
    assert_eq!(
        c.create_request(&f.member(0), &1, &11, &a).input.amount,
        10 * UNIT
    );
}
#[test]
fn requests_revision_checks_creator_version_and_deadline() {
    let f = Fixture::new();
    let c = f.client();
    c.create_request(&f.member(0), &1, &9, &f.input(UNIT));
    assert!(
        c.try_revise_request(&f.member(1), &1, &9, &1, &f.input(2 * UNIT))
            .is_err()
    );
    assert!(
        c.try_revise_request(&f.member(0), &1, &9, &2, &f.input(2 * UNIT))
            .is_err()
    );
    let r = c.revise_request(&f.member(0), &1, &9, &1, &f.input(2 * UNIT));
    assert_eq!(r.version, 2);
    assert_eq!(r.input.amount, 2 * UNIT);
    assert_eq!(r.approvals.len(), 0);
    f.env.ledger().with_mut(|l| l.timestamp = 87400);
    assert!(
        c.try_revise_request(&f.member(0), &1, &9, &2, &f.input(UNIT))
            .is_err()
    );
}
