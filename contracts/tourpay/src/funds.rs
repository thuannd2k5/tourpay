use crate::{
    Error, Fund, FundState,
    events::{Contribution, FundActivated, FundCreated, MemberAccepted, MemberInvited},
    storage,
};
use soroban_sdk::{Address, Env, Map, Vec, token};

pub fn create(env: &Env, actor: Address, id: u64) -> Result<Fund, Error> {
    actor.require_auth();
    if storage::find(env, id).is_some() {
        return Err(Error::AlreadyExists);
    }
    let mut members = Vec::new(env);
    members.push_back(actor.clone());
    let mut contributions = Map::new(env);
    contributions.set(actor.clone(), 0);
    let fund = Fund {
        id,
        owner: actor.clone(),
        state: FundState::Draft,
        invited: Vec::new(env),
        members,
        expenses: contributions.clone(),
        contributions,
        balance: 0,
        reserved: 0,
        outstanding: 0,
        settlement_deposits: 0,
        settlement_refunds: 0,
    };
    storage::save(env, &fund);
    let open_key = crate::types::DataKey::OpenRequestIds(id);
    env.storage()
        .persistent()
        .set(&open_key, &Vec::<u64>::new(env));
    storage::extend(env, &open_key);
    FundCreated {
        fund_id: id,
        owner: actor,
    }
    .publish(env);
    Ok(fund)
}
pub fn invite(env: &Env, actor: Address, id: u64, member: Address) -> Result<Fund, Error> {
    actor.require_auth();
    let mut fund = storage::load(env, id)?;
    if fund.state != FundState::Draft {
        return Err(Error::Locked);
    }
    if fund.owner != actor {
        return Err(Error::NotOwner);
    }
    if fund.members.contains(&member) || fund.invited.contains(&member) {
        return Err(Error::AlreadyMember);
    }
    if fund.members.len() + fund.invited.len() >= 10 {
        return Err(Error::TooManyMembers);
    }
    fund.invited.push_back(member.clone());
    storage::save(env, &fund);
    MemberInvited {
        fund_id: id,
        actor,
        member,
    }
    .publish(env);
    Ok(fund)
}
pub fn accept(env: &Env, actor: Address, id: u64) -> Result<Fund, Error> {
    actor.require_auth();
    let mut fund = storage::load(env, id)?;
    if fund.state != FundState::Draft {
        return Err(Error::Locked);
    }
    if fund.members.contains(&actor) {
        return Err(Error::AlreadyMember);
    }
    let index = fund
        .invited
        .first_index_of(actor.clone())
        .ok_or(Error::NotInvited)?;
    if fund.members.len() >= 10 {
        return Err(Error::TooManyMembers);
    }
    fund.invited.remove(index);
    fund.members.push_back(actor.clone());
    fund.contributions.set(actor.clone(), 0);
    fund.expenses.set(actor.clone(), 0);
    storage::save(env, &fund);
    MemberAccepted { fund_id: id, actor }.publish(env);
    Ok(fund)
}
pub fn activate(env: &Env, actor: Address, id: u64) -> Result<Fund, Error> {
    actor.require_auth();
    let mut fund = storage::load(env, id)?;
    if fund.state != FundState::Draft {
        return Err(Error::Locked);
    }
    if fund.owner != actor {
        return Err(Error::NotOwner);
    }
    if fund.members.len() < 3 {
        return Err(Error::TooFewMembers);
    }
    if fund.members.len() > 10 {
        return Err(Error::TooManyMembers);
    }
    if !fund.invited.is_empty() {
        return Err(Error::PendingInvitations);
    }
    fund.state = FundState::Active;
    storage::save(env, &fund);
    FundActivated { fund_id: id, actor }.publish(env);
    Ok(fund)
}
pub fn contribute(env: &Env, actor: Address, id: u64, amount: i128) -> Result<Fund, Error> {
    actor.require_auth();
    let mut fund = storage::load(env, id)?;
    if fund.state != FundState::Active {
        return Err(Error::NotActive);
    }
    if !fund.members.contains(&actor) {
        return Err(Error::NotMember);
    }
    if amount <= 0 || amount % 100_000 != 0 {
        return Err(Error::InvalidAmount);
    }
    let balance = fund.balance.checked_add(amount).ok_or(Error::Overflow)?;
    let contributed = fund
        .contributions
        .get(actor.clone())
        .unwrap_or(0)
        .checked_add(amount)
        .ok_or(Error::Overflow)?;
    let total = storage::total(env)
        .checked_add(amount)
        .ok_or(Error::Overflow)?;
    token::Client::new(env, &storage::token(env)).transfer(
        &actor,
        &env.current_contract_address(),
        &amount,
    );
    fund.balance = balance;
    fund.contributions.set(actor.clone(), contributed);
    storage::save(env, &fund);
    storage::save_total(env, total);
    Contribution {
        fund_id: id,
        actor,
        amount,
        balance,
    }
    .publish(env);
    Ok(fund)
}
