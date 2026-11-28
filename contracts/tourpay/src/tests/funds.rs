use crate::{Error, FundState, TourPay, TourPayClient, types::DataKey};
use soroban_sdk::{
    Address, Env, IntoVal, Map, Vec,
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token,
};
const UNIT: i128 = 10_000_000;
struct Fixture {
    env: Env,
    id: Address,
    token: Address,
    members: Vec<Address>,
}
impl Fixture {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        let admin = Address::generate(&env);
        let token = env.register_stellar_asset_contract_v2(admin).address();
        let id = env.register(TourPay, (&token,));
        let mut members = Vec::new(&env);
        for _ in 0..4 {
            let a = Address::generate(&env);
            token::StellarAssetClient::new(&env, &token).mint(&a, &(1000 * UNIT));
            members.push_back(a);
        }
        Self {
            env,
            id,
            token,
            members,
        }
    }
    fn client(&self) -> TourPayClient<'_> {
        TourPayClient::new(&self.env, &self.id)
    }
    fn owner(&self) -> Address {
        self.members.get(0).unwrap()
    }
    fn active(&self, id: u64, count: u32) {
        let c = self.client();
        c.create_fund(&self.owner(), &id);
        for i in 1..count {
            let a = self.members.get(i).unwrap();
            c.invite_member(&self.owner(), &id, &a);
            c.accept_invite(&a, &id);
        }
        c.activate_fund(&self.owner(), &id);
    }
}
#[test]
fn funds_create_uses_fixed_asset_and_does_not_overwrite() {
    let f = Fixture::new();
    let c = f.client();
    assert_eq!(c.asset(), f.token);
    let fund = c.create_fund(&f.owner(), &1);
    assert_eq!(fund.owner, f.owner());
    assert_eq!(fund.state, FundState::Draft);
    assert_eq!(fund.members.len(), 1);
    assert_eq!(fund.balance, 0);
    assert_eq!(
        c.try_create_fund(&f.members.get(1).unwrap(), &1),
        Err(Ok(Error::AlreadyExists))
    );
    assert_eq!(c.get_fund(&1).owner, f.owner());
    assert_eq!(c.find_fund(&42), None);
}
#[test]
fn funds_members_must_accept_and_only_owner_invites() {
    let f = Fixture::new();
    let c = f.client();
    c.create_fund(&f.owner(), &1);
    let b = f.members.get(1).unwrap();
    let outsider = f.members.get(2).unwrap();
    assert_eq!(
        c.try_invite_member(&b, &1, &outsider),
        Err(Ok(Error::NotOwner))
    );
    assert_eq!(c.try_accept_invite(&b, &1), Err(Ok(Error::NotInvited)));
    c.invite_member(&f.owner(), &1, &b);
    assert_eq!(c.get_fund(&1).members.len(), 1);
    c.accept_invite(&b, &1);
    assert_eq!(c.get_fund(&1).members.len(), 2);
    assert_eq!(c.try_accept_invite(&b, &1), Err(Ok(Error::AlreadyMember)));
    assert_eq!(
        c.try_invite_member(&f.owner(), &1, &b),
        Err(Ok(Error::AlreadyMember))
    );
}
#[test]
fn funds_activation_requires_three_accepted_members_and_no_pending_invites() {
    let f = Fixture::new();
    let c = f.client();
    c.create_fund(&f.owner(), &1);
    let b = f.members.get(1).unwrap();
    c.invite_member(&f.owner(), &1, &b);
    c.accept_invite(&b, &1);
    assert_eq!(
        c.try_activate_fund(&f.owner(), &1),
        Err(Ok(Error::TooFewMembers))
    );
    let d = f.members.get(2).unwrap();
    c.invite_member(&f.owner(), &1, &d);
    c.accept_invite(&d, &1);
    let pending = f.members.get(3).unwrap();
    c.invite_member(&f.owner(), &1, &pending);
    assert_eq!(
        c.try_activate_fund(&f.owner(), &1),
        Err(Ok(Error::PendingInvitations))
    );
    c.accept_invite(&pending, &1);
    assert_eq!(c.activate_fund(&f.owner(), &1).state, FundState::Active);
    assert_eq!(
        c.try_invite_member(&f.owner(), &1, &Address::generate(&f.env)),
        Err(Ok(Error::Locked))
    );
    assert_eq!(
        c.try_accept_invite(&Address::generate(&f.env), &1),
        Err(Ok(Error::Locked))
    );
}
#[test]
fn funds_limit_members_to_ten() {
    let f = Fixture::new();
    let c = f.client();
    c.create_fund(&f.owner(), &1);
    for _ in 0..9 {
        let a = Address::generate(&f.env);
        c.invite_member(&f.owner(), &1, &a);
        c.accept_invite(&a, &1);
    }
    assert_eq!(
        c.try_invite_member(&f.owner(), &1, &Address::generate(&f.env)),
        Err(Ok(Error::TooManyMembers))
    );
    assert_eq!(c.activate_fund(&f.owner(), &1).members.len(), 10);
}
#[test]
fn funds_four_members_contribute_100_and_keep_per_member_totals() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 4);
    for a in f.members.iter() {
        c.contribute(&a, &1, &(100 * UNIT));
    }
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 400 * UNIT);
    assert_eq!(fund.reserved, 0);
    for a in f.members.iter() {
        assert_eq!(fund.contributions.get(a.clone()), Some(100 * UNIT));
        assert_eq!(token::Client::new(&f.env, &f.token).balance(&a), 900 * UNIT);
    }
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.id),
        400 * UNIT
    );
}
#[test]
fn funds_reject_invalid_amount_non_member_and_contribution_before_activation() {
    let f = Fixture::new();
    let c = f.client();
    c.create_fund(&f.owner(), &1);
    assert_eq!(
        c.try_contribute(&f.owner(), &1, &UNIT),
        Err(Ok(Error::NotActive))
    );
    f.active(2, 3);
    for amount in [0, -UNIT, 1, UNIT + 1] {
        assert_eq!(
            c.try_contribute(&f.owner(), &2, &amount),
            Err(Ok(Error::InvalidAmount))
        );
    }
    assert_eq!(
        c.try_contribute(&f.members.get(3).unwrap(), &2, &UNIT),
        Err(Ok(Error::NotMember))
    );
    assert_eq!(c.get_fund(&2).balance, 0);
}
#[test]
fn funds_are_isolated_and_direct_token_transfers_are_unallocated() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 3);
    f.active(2, 4);
    c.contribute(&f.owner(), &1, &(100 * UNIT));
    c.contribute(&f.owner(), &2, &(200 * UNIT));
    token::Client::new(&f.env, &f.token).transfer(&f.owner(), &f.id, &UNIT);
    assert_eq!(c.get_fund(&1).balance, 100 * UNIT);
    assert_eq!(c.get_fund(&2).balance, 200 * UNIT);
    assert_eq!(c.reconciliation(), (301 * UNIT, 300 * UNIT, UNIT));
}
#[test]
fn funds_failed_token_transfer_does_not_record_a_contribution() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 3);
    assert!(c.try_contribute(&f.owner(), &1, &(1001 * UNIT)).is_err());
    assert_eq!(c.get_fund(&1).balance, 0);
    assert_eq!(c.get_fund(&1).contributions.get(f.owner()), Some(0));
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.owner()),
        1000 * UNIT
    );
    assert_eq!(c.reconciliation(), (0, 0, 0));
}
#[test]
fn funds_checked_arithmetic_rejects_overflow_before_token_transfer() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 3);
    let mut fund = c.get_fund(&1);
    fund.balance = i128::MAX;
    f.env.as_contract(&f.id, || {
        f.env.storage().persistent().set(&DataKey::Fund(1), &fund)
    });
    assert_eq!(
        c.try_contribute(&f.owner(), &1, &100000),
        Err(Ok(Error::Overflow))
    );
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.owner()),
        1000 * UNIT
    );
    let mut normal = fund;
    normal.balance = 0;
    normal.contributions = Map::new(&f.env);
    normal.contributions.set(f.owner(), i128::MAX);
    f.env.as_contract(&f.id, || {
        f.env.storage().persistent().set(&DataKey::Fund(1), &normal)
    });
    assert_eq!(
        c.try_contribute(&f.owner(), &1, &100000),
        Err(Ok(Error::Overflow))
    );
}
#[test]
fn funds_requires_correct_authorization_without_mock_all_auths() {
    let f = Fixture::new();
    let c = f.client();
    f.env.set_auths(&[]);
    assert!(c.try_create_fund(&f.owner(), &1).is_err());
    let other = f.members.get(1).unwrap();
    let owner = f.owner();
    assert!(
        c.mock_auths(&[MockAuth {
            address: &other,
            invoke: &MockAuthInvoke {
                contract: &f.id,
                fn_name: "create_fund",
                args: (&owner, 1u64).into_val(&f.env),
                sub_invokes: &[]
            }
        }])
        .try_create_fund(&owner, &1)
        .is_err()
    );
    let owner = f.owner();
    c.mock_auths(&[MockAuth {
        address: &owner,
        invoke: &MockAuthInvoke {
            contract: &f.id,
            fn_name: "create_fund",
            args: (&owner, 1u64).into_val(&f.env),
            sub_invokes: &[],
        },
    }])
    .create_fund(&owner, &1);
    assert_eq!(c.get_fund(&1).owner, owner);
}
#[test]
fn funds_allow_unequal_and_repeated_contributions_without_a_minimum_per_member() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 3);
    c.contribute(&f.owner(), &1, &(50 * UNIT + UNIT / 2));
    c.contribute(&f.owner(), &1, &(49 * UNIT + UNIT / 2));
    c.contribute(&f.members.get(1).unwrap(), &1, &100_000);
    let fund = c.get_fund(&1);
    assert_eq!(fund.balance, 100 * UNIT + 100_000);
    assert_eq!(fund.contributions.get(f.owner()), Some(100 * UNIT));
    assert_eq!(fund.contributions.get(f.members.get(2).unwrap()), Some(0));
}
#[test]
fn funds_nested_token_transfer_matches_explicit_actor_authorization() {
    let f = Fixture::new();
    let c = f.client();
    f.active(1, 3);
    f.env.set_auths(&[]);
    let owner = f.owner();
    let amount = UNIT;
    assert!(c.try_contribute(&owner, &1, &amount).is_err());
    let nested = MockAuthInvoke {
        contract: &f.token,
        fn_name: "transfer",
        args: (&owner, &f.id, amount).into_val(&f.env),
        sub_invokes: &[],
    };
    c.mock_auths(&[MockAuth {
        address: &owner,
        invoke: &MockAuthInvoke {
            contract: &f.id,
            fn_name: "contribute",
            args: (&owner, 1u64, amount).into_val(&f.env),
            sub_invokes: &[nested],
        },
    }])
    .contribute(&owner, &1, &amount);
    assert_eq!(c.get_fund(&1).balance, UNIT);
}
