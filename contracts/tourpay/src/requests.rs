use crate::{
    Error, Fund, FundState, Request, RequestInput, RequestState, events::RequestChanged, storage,
    types::DataKey,
};
use soroban_sdk::{Address, Env, Symbol, Vec};
pub fn execute(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    live(env, &r)?;
    crate::orders::check(env, &r, &r.input)?;
    if r.state != RequestState::Approved
        || r.approvals.len() != 2
        || r.approvals.get(0) == r.approvals.get(1)
        || r.approvals.contains(&r.creator)
    {
        return Err(Error::NotApproved);
    }
    if f.reserved < r.input.amount || f.balance < r.input.amount {
        return Err(Error::Invariant);
    }
    let balance = f
        .balance
        .checked_sub(r.input.amount)
        .ok_or(Error::Overflow)?;
    let reserved = f
        .reserved
        .checked_sub(r.input.amount)
        .ok_or(Error::Overflow)?;
    let total = storage::total(env)
        .checked_sub(r.input.amount)
        .ok_or(Error::Overflow)?;
    if total < 0 {
        return Err(Error::Invariant);
    }
    if r.advance_id.is_some() {
        crate::expenses::repay(env, &mut f, &r)?;
    } else {
        for a in r.input.allocations.iter() {
            let next = f
                .expenses
                .get(a.member.clone())
                .unwrap_or(0)
                .checked_add(a.amount)
                .ok_or(Error::Overflow)?;
            f.expenses.set(a.member, next);
        }
    }
    soroban_sdk::token::Client::new(env, &r.token).transfer(
        &env.current_contract_address(),
        &r.input.recipient,
        &r.input.amount,
    );
    crate::orders::paid(env, &r)?;
    f.balance = balance;
    f.reserved = reserved;
    r.state = RequestState::Paid;
    r.paid_at = Some(env.ledger().timestamp());
    r.expense_id = Some(r.advance_id.unwrap_or(id));
    storage::save(env, &f);
    storage::save_total(env, total);
    save(env, &r);
    event(env, &r, actor, "paid");
    Ok(r)
}
pub fn approve(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    live(env, &r)?;
    crate::orders::check(env, &r, &r.input)?;
    if actor == r.creator {
        return Err(Error::SelfApproval);
    }
    if r.approvals.contains(&actor) {
        return Err(Error::AlreadyApproved);
    }
    if r.state != RequestState::Pending {
        return Err(Error::RequestClosed);
    }
    if r.approvals.len() == 1 {
        let available = f.balance.checked_sub(f.reserved).ok_or(Error::Invariant)?;
        if available < r.input.amount {
            return Err(Error::InsufficientAvailable);
        }
        if r.advance_id.is_some() {
            crate::expenses::book(env, &mut f, &mut r)?;
        }
        f.reserved = f
            .reserved
            .checked_add(r.input.amount)
            .ok_or(Error::Overflow)?;
        r.state = RequestState::Approved;
    }
    r.approvals.push_back(actor.clone());
    storage::save(env, &f);
    save(env, &r);
    event(env, &r, actor, "approved");
    Ok(r)
}
pub fn reject(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
    reason: soroban_sdk::String,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    live(env, &r)?;
    if actor == r.creator {
        return Err(Error::SelfApproval);
    }
    if reason.is_empty() || reason.len() > 280 {
        return Err(Error::InvalidText);
    }
    release(&mut f, &r)?;
    r.state = RequestState::Rejected;
    r.reason = Some(reason);
    storage::save(env, &f);
    save(env, &r);
    event(env, &r, actor, "rejected");
    Ok(r)
}
pub fn cancel(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    live(env, &r)?;
    if actor != r.creator {
        return Err(Error::NotCreator);
    }
    release(&mut f, &r)?;
    r.state = RequestState::Cancelled;
    storage::save(env, &f);
    save(env, &r);
    event(env, &r, actor, "cancelled");
    Ok(r)
}
pub fn expire(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    if env.ledger().timestamp() < r.expires_at {
        return Err(Error::NotExpired);
    }
    release(&mut f, &r)?;
    r.state = RequestState::Expired;
    storage::save(env, &f);
    save(env, &r);
    event(env, &r, actor, "expired");
    Ok(r)
}
fn member(f: &Fund, a: &Address) -> Result<(), Error> {
    if f.state != FundState::Active {
        return Err(Error::NotActive);
    }
    if !f.members.contains(a) {
        return Err(Error::NotMember);
    }
    Ok(())
}
fn validate(env: &Env, f: &Fund, input: &RequestInput) -> Result<(), Error> {
    if input.amount <= 0 || input.amount % 100_000 != 0 {
        return Err(Error::InvalidAmount);
    }
    if input.recipient == env.current_contract_address() {
        return Err(Error::InvalidRecipient);
    }
    if input.memo.len() > 280 {
        return Err(Error::InvalidText);
    }
    if input.allocations.is_empty() || input.allocations.len() > f.members.len() {
        return Err(Error::InvalidAllocations);
    }
    let mut seen = Vec::new(env);
    let mut sum = 0i128;
    for a in input.allocations.iter() {
        if !f.members.contains(&a.member)
            || seen.contains(&a.member)
            || a.amount < 0
            || a.amount % 100_000 != 0
        {
            return Err(Error::InvalidAllocations);
        }
        seen.push_back(a.member);
        sum = sum.checked_add(a.amount).ok_or(Error::Overflow)?;
    }
    if sum != input.amount {
        return Err(Error::InvalidAllocations);
    }
    Ok(())
}
pub fn find(env: &Env, fund: u64, id: u64) -> Option<Request> {
    storage::touch_instance(env);
    let key = DataKey::Request(fund, id);
    let r = env.storage().persistent().get(&key);
    if r.is_some() {
        storage::extend(env, &key);
    }
    r
}
pub fn open_ids(env: &Env, fund: u64) -> Vec<u64> {
    let key = DataKey::OpenRequestIds(fund);
    let value = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| soroban_sdk::panic_with_error!(env, Error::Invariant));
    storage::extend(env, &key);
    value
}
fn save(env: &Env, r: &Request) {
    let index_key = DataKey::OpenRequestIds(r.fund_id);
    let mut open = open_ids(env, r.fund_id);
    let is_open = matches!(r.state, RequestState::Pending | RequestState::Approved);
    if is_open && !open.contains(&r.id) {
        open.push_back(r.id);
    }
    if !is_open {
        if let Some(i) = open.first_index_of(r.id) {
            open.remove(i);
        }
    }
    env.storage().persistent().set(&index_key, &open);
    storage::extend(env, &index_key);
    let key = DataKey::Request(r.fund_id, r.id);
    env.storage().persistent().set(&key, r);
    storage::extend(env, &key);
}
fn event(env: &Env, r: &Request, actor: Address, action: &str) {
    RequestChanged {
        fund_id: r.fund_id,
        request_id: r.id,
        version: r.version,
        action: Symbol::new(env, action),
        actor,
        recipient: r.input.recipient.clone(),
        amount: r.input.amount,
        expense_id: r.expense_id,
        advance_id: r.advance_id,
        advance_booked: r.advance_booked,
        order_merchant: r.order_merchant.clone(),
        order_id: r.order_id.clone(),
        allocations: r.input.allocations.clone(),
    }
    .publish(env);
}
fn ids(env: &Env, fund: u64) -> Vec<u64> {
    let key = DataKey::RequestIds(fund);
    let v = env.storage().persistent().get(&key);
    if v.is_some() {
        storage::extend(env, &key);
    }
    v.unwrap_or(Vec::new(env))
}
pub fn count(env: &Env, fund: u64) -> u32 {
    ids(env, fund).len()
}
pub fn list(env: &Env, fund: u64, offset: u32, limit: u32) -> Vec<Request> {
    let values = ids(env, fund);
    let mut out = Vec::new(env);
    for i in offset..offset.saturating_add(limit.min(20)).min(values.len()) {
        if let Some(r) = find(env, fund, values.get(values.len() - 1 - i).unwrap()) {
            out.push_back(r);
        }
    }
    out
}
pub fn create(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    input: RequestInput,
) -> Result<Request, Error> {
    actor.require_auth();
    create_linked(env, actor, fund, id, input, None, false, None)
}
pub(crate) fn create_linked(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    input: RequestInput,
    advance_id: Option<u64>,
    advance_booked: bool,
    order_ref: Option<crate::OrderRef>,
) -> Result<Request, Error> {
    let f = storage::load(env, fund)?;
    member(&f, &actor)?;
    validate(env, &f, &input)?;
    let previous = find(env, fund, id);
    if let Some(ref old) = previous {
        if advance_id.is_none()
            || old.advance_id != advance_id
            || old.creator != actor
            || old.input != input
            || !matches!(
                old.state,
                RequestState::Cancelled | RequestState::Rejected | RequestState::Expired
            )
        {
            return Err(Error::AlreadyExists);
        }
    }
    let mut values = ids(env, fund);
    if previous.is_none() && values.len() >= 100 {
        return Err(Error::TooManyRequests);
    }
    let now = env.ledger().timestamp();
    let r = Request {
        id,
        fund_id: fund,
        creator: actor.clone(),
        token: storage::token(env),
        version: match previous {
            Some(ref old) => old.version.checked_add(1).ok_or(Error::Overflow)?,
            None => 1,
        },
        state: RequestState::Pending,
        input,
        approvals: Vec::new(env),
        created_at: now,
        expires_at: if let Some(ref order) = order_ref {
            crate::orders::live_order(env, order)?.expires_at
        } else {
            now.checked_add(86400).ok_or(Error::Overflow)?
        },
        paid_at: None,
        reason: None,
        expense_id: None,
        advance_id,
        advance_booked,
        order_merchant: order_ref.as_ref().map(|o| o.merchant.clone()),
        order_id: order_ref.as_ref().map(|o| o.order_id.clone()),
    };
    if previous.is_none() {
        values.push_back(id);
    }
    let key = DataKey::RequestIds(fund);
    env.storage().persistent().set(&key, &values);
    storage::extend(env, &key);
    save(env, &r);
    event(
        env,
        &r,
        actor,
        if previous.is_some() {
            "reopened"
        } else {
            "created"
        },
    );
    Ok(r)
}
fn load(
    env: &Env,
    actor: &Address,
    fund: u64,
    id: u64,
    version: u32,
) -> Result<(Fund, Request), Error> {
    let f = storage::load(env, fund)?;
    member(&f, actor)?;
    let r = find(env, fund, id).ok_or(Error::NotFound)?;
    if r.fund_id != fund || r.token != storage::token(env) {
        return Err(Error::Invariant);
    }
    if r.version != version {
        return Err(Error::WrongVersion);
    }
    if r.state != RequestState::Pending && r.state != RequestState::Approved {
        return Err(Error::RequestClosed);
    }
    Ok((f, r))
}
fn live(env: &Env, r: &Request) -> Result<(), Error> {
    if env.ledger().timestamp() >= r.expires_at {
        return Err(Error::RequestExpired);
    }
    Ok(())
}
fn release(f: &mut Fund, r: &Request) -> Result<(), Error> {
    if r.state == RequestState::Approved {
        if f.reserved < r.input.amount {
            return Err(Error::Invariant);
        }
        f.reserved = f
            .reserved
            .checked_sub(r.input.amount)
            .ok_or(Error::Overflow)?;
    }
    Ok(())
}
pub fn revise(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    version: u32,
    input: RequestInput,
) -> Result<Request, Error> {
    actor.require_auth();
    let (mut f, mut r) = load(env, &actor, fund, id, version)?;
    if r.creator != actor {
        return Err(Error::NotCreator);
    }
    live(env, &r)?;
    validate(env, &f, &input)?;
    crate::orders::check(env, &r, &input)?;
    release(&mut f, &r)?;
    if r.advance_id.is_some() {
        crate::expenses::revise(env, &r, &input)?;
    }
    r.version = r.version.checked_add(1).ok_or(Error::Overflow)?;
    r.input = input;
    r.state = RequestState::Pending;
    r.approvals = Vec::new(env);
    r.created_at = env.ledger().timestamp();
    if r.order_merchant.is_none() {
        r.expires_at = r.created_at.checked_add(86400).ok_or(Error::Overflow)?;
    }
    storage::save(env, &f);
    save(env, &r);
    event(env, &r, actor, "revised");
    Ok(r)
}
