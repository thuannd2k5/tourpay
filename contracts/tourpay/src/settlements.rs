use crate::{
    Error, Fund, FundState, Settlement, SettlementLine, events::SettlementChanged, requests,
    storage, types::DataKey,
};
use soroban_sdk::{Address, Env, Map, Symbol, Vec, token};
pub fn find(env: &Env, fund: u64) -> Option<Settlement> {
    storage::touch_instance(env);
    let key = DataKey::Settlement(fund);
    let value = env.storage().persistent().get(&key);
    if value.is_some() {
        storage::extend(env, &key);
    }
    value
}
fn save(env: &Env, s: &Settlement) {
    let key = DataKey::Settlement(s.fund_id);
    env.storage().persistent().set(&key, s);
    storage::extend(env, &key);
}
fn event(env: &Env, f: &Fund, s: &Settlement, actor: Address, action: &str, amount: i128) {
    SettlementChanged {
        fund_id: f.id,
        settlement_id: s.id,
        actor,
        action: Symbol::new(env, action),
        amount,
        balance: f.balance,
        at: env.ledger().timestamp(),
    }
    .publish(env);
}
pub fn open_requests(env: &Env, fund: u64) -> Vec<u64> {
    requests::open_ids(env, fund)
}

fn member(f: &Fund, actor: &Address) -> Result<(), Error> {
    if !f.members.contains(actor) {
        return Err(Error::NotMember);
    }
    Ok(())
}
fn load(env: &Env, actor: &Address, fund: u64, id: u64) -> Result<(Fund, Settlement), Error> {
    let f = storage::load(env, fund)?;
    member(&f, actor)?;
    let s = find(env, fund).ok_or(Error::NotFound)?;
    if f.state != FundState::Settling || s.closed_at.is_some() {
        return Err(Error::Locked);
    }
    if s.id != id || s.fund_id != fund || s.token != storage::token(env) {
        return Err(Error::WrongSettlement);
    }
    Ok((f, s))
}
fn unanimous(f: &Fund, s: &Settlement) -> Result<(), Error> {
    if s.confirmations.len() != f.members.len()
        || f.members.iter().any(|m| !s.confirmations.contains(&m))
    {
        return Err(Error::NotUnanimous);
    }
    Ok(())
}
pub fn start(env: &Env, actor: Address, fund: u64) -> Result<Settlement, Error> {
    actor.require_auth();
    let mut f = storage::load(env, fund)?;
    if actor != f.owner {
        return Err(Error::NotOwner);
    }
    if f.state != FundState::Active || find(env, fund).is_some() {
        return Err(Error::Locked);
    }
    if f.reserved != 0 || f.outstanding != 0 || !open_requests(env, fund).is_empty() {
        return Err(Error::SettlementBlocked);
    }
    let reimbursed = crate::expenses::reimbursements(env, fund);
    let mut lines = Vec::new(env);
    let mut zero = Map::new(env);
    let mut total_debt = 0i128;
    let mut total_refund = 0i128;
    for m in f.members.iter() {
        let contributed = f.contributions.get(m.clone()).ok_or(Error::Invariant)?;
        let cost = f.expenses.get(m.clone()).ok_or(Error::Invariant)?;
        let net = contributed.checked_sub(cost).ok_or(Error::Overflow)?;
        if net >= 0 {
            total_refund = total_refund.checked_add(net).ok_or(Error::Overflow)?;
        } else {
            total_debt = total_debt
                .checked_add(net.checked_neg().ok_or(Error::Overflow)?)
                .ok_or(Error::Overflow)?;
        }
        zero.set(m.clone(), 0);
        lines.push_back(SettlementLine {
            member: m.clone(),
            contributed,
            cost,
            reimbursed: reimbursed.get(m.clone()).unwrap_or(0),
            net,
        });
    }
    if total_refund.checked_sub(total_debt) != Some(f.balance)
        || f.settlement_deposits != 0
        || f.settlement_refunds != 0
    {
        return Err(Error::Invariant);
    }
    let s = Settlement {
        id: 1,
        fund_id: fund,
        token: storage::token(env),
        created_at: env.ledger().timestamp(),
        balance_at_start: f.balance,
        total_debt,
        total_refund,
        lines,
        confirmations: Vec::new(env),
        debt_paid: zero.clone(),
        refunds_paid: zero,
        closed_at: None,
    };
    f.state = FundState::Settling;
    storage::save(env, &f);
    save(env, &s);
    event(env, &f, &s, actor, "started", 0);
    Ok(s)
}
pub fn confirm(env: &Env, actor: Address, fund: u64, id: u64) -> Result<Settlement, Error> {
    actor.require_auth();
    let (f, mut s) = load(env, &actor, fund, id)?;
    if s.confirmations.contains(&actor) {
        return Err(Error::AlreadyConfirmed);
    }
    s.confirmations.push_back(actor.clone());
    save(env, &s);
    event(env, &f, &s, actor, "confirmed", 0);
    Ok(s)
}
pub fn pay_debt(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    amount: i128,
) -> Result<Settlement, Error> {
    actor.require_auth();
    let (mut f, mut s) = load(env, &actor, fund, id)?;
    unanimous(&f, &s)?;
    let line = s
        .lines
        .iter()
        .find(|l| l.member == actor)
        .ok_or(Error::NotMember)?;
    let due = if line.net < 0 {
        line.net.checked_neg().ok_or(Error::Overflow)?
    } else {
        0
    };
    let paid = s.debt_paid.get(actor.clone()).ok_or(Error::Invariant)?;
    let remaining = due.checked_sub(paid).ok_or(Error::Invariant)?;
    if amount <= 0 || amount % 100_000 != 0 || amount > remaining {
        return Err(Error::InvalidAmount);
    }
    let balance = f.balance.checked_add(amount).ok_or(Error::Overflow)?;
    let deposits = f
        .settlement_deposits
        .checked_add(amount)
        .ok_or(Error::Overflow)?;
    let total = storage::total(env)
        .checked_add(amount)
        .ok_or(Error::Overflow)?;
    token::Client::new(env, &s.token).transfer(&actor, &env.current_contract_address(), &amount);
    f.balance = balance;
    f.settlement_deposits = deposits;
    s.debt_paid.set(
        actor.clone(),
        paid.checked_add(amount).ok_or(Error::Overflow)?,
    );
    storage::save(env, &f);
    storage::save_total(env, total);
    save(env, &s);
    event(env, &f, &s, actor, "debt_paid", amount);
    Ok(s)
}
pub fn claim(env: &Env, actor: Address, fund: u64, id: u64) -> Result<Settlement, Error> {
    actor.require_auth();
    let (mut f, mut s) = load(env, &actor, fund, id)?;
    unanimous(&f, &s)?;
    if f.settlement_deposits != s.total_debt {
        return Err(Error::UnpaidDebt);
    }
    let line = s
        .lines
        .iter()
        .find(|l| l.member == actor)
        .ok_or(Error::NotMember)?;
    if line.net <= 0 {
        return Err(Error::InvalidAmount);
    }
    if s.refunds_paid.get(actor.clone()).ok_or(Error::Invariant)? != 0 {
        return Err(Error::AlreadyRefunded);
    }
    let amount = line.net;
    let balance = f.balance.checked_sub(amount).ok_or(Error::Overflow)?;
    let total = storage::total(env)
        .checked_sub(amount)
        .ok_or(Error::Overflow)?;
    if balance < 0 || total < 0 {
        return Err(Error::Invariant);
    }
    let refunds = f
        .settlement_refunds
        .checked_add(amount)
        .ok_or(Error::Overflow)?;
    token::Client::new(env, &s.token).transfer(&env.current_contract_address(), &actor, &amount);
    f.balance = balance;
    f.settlement_refunds = refunds;
    s.refunds_paid.set(actor.clone(), amount);
    storage::save(env, &f);
    storage::save_total(env, total);
    save(env, &s);
    event(env, &f, &s, actor, "refunded", amount);
    Ok(s)
}
pub fn close(env: &Env, actor: Address, fund: u64) -> Result<Settlement, Error> {
    actor.require_auth();
    let (mut f, mut s) = load(env, &actor, fund, 1)?;
    unanimous(&f, &s)?;
    if f.balance != 0
        || f.reserved != 0
        || f.outstanding != 0
        || f.settlement_deposits != s.total_debt
        || f.settlement_refunds != s.total_refund
        || s.lines.iter().any(|l| {
            s.debt_paid.get(l.member.clone()) != Some(if l.net < 0 { -l.net } else { 0 })
                || s.refunds_paid.get(l.member.clone()) != Some(l.net.max(0))
        })
    {
        return Err(Error::SettlementBlocked);
    }
    s.closed_at = Some(env.ledger().timestamp());
    f.state = FundState::Closed;
    storage::save(env, &f);
    save(env, &s);
    event(env, &f, &s, actor, "closed", 0);
    Ok(s)
}
