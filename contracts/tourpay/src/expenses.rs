use crate::{
    AdvanceExpense, Error, Fund, Request, RequestInput, RequestState, requests, storage,
    types::DataKey,
};
use soroban_sdk::{Address, BytesN, Env, Map, Vec};
pub fn find(env: &Env, fund: u64, id: u64) -> Option<AdvanceExpense> {
    storage::touch_instance(env);
    let key = DataKey::Expense(fund, id);
    let value: Option<AdvanceExpense> = env.storage().persistent().get(&key);
    if let Some(ref expense) = value {
        storage::extend(env, &key);
        storage::extend(env, &DataKey::Receipt(fund, expense.proof_hash.clone()));
    }
    value
}
fn save(env: &Env, e: &AdvanceExpense) {
    let key = DataKey::Expense(e.fund_id, e.id);
    env.storage().persistent().set(&key, e);
    storage::extend(env, &key);
}
pub fn list(env: &Env, fund: u64) -> Vec<AdvanceExpense> {
    let key = DataKey::ExpenseIds(fund);
    let ids: Vec<u64> = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or(Vec::new(env));
    if !ids.is_empty() {
        storage::extend(env, &key);
    }
    let mut out = Vec::new(env);
    for id in ids.iter() {
        if let Some(e) = find(env, fund, id) {
            out.push_back(e);
        }
    }
    out
}
pub fn create(
    env: &Env,
    actor: Address,
    fund: u64,
    request_id: u64,
    expense_id: u64,
    proof: BytesN<32>,
    input: RequestInput,
) -> Result<Request, Error> {
    actor.require_auth();
    if input.recipient != actor || proof == BytesN::from_array(env, &[0; 32]) {
        return Err(Error::InvalidRecipient);
    }
    let mut expense = if let Some(e) = find(env, fund, expense_id) {
        if e.claimant != actor || e.proof_hash != proof || e.input != input {
            return Err(Error::Locked);
        }
        if e.paid_at.is_some() {
            return Err(Error::RequestClosed);
        }
        if let Some(r) = requests::find(env, fund, e.request_id) {
            if r.state == RequestState::Pending || r.state == RequestState::Approved {
                return Err(Error::AlreadyExists);
            }
        }
        e
    } else {
        let proof_key = DataKey::Receipt(fund, proof.clone());
        if env.storage().persistent().has(&proof_key) {
            return Err(Error::AlreadyExists);
        }
        let ids_key = DataKey::ExpenseIds(fund);
        let mut ids: Vec<u64> = env
            .storage()
            .persistent()
            .get(&ids_key)
            .unwrap_or(Vec::new(env));
        if ids.len() >= 20 {
            return Err(Error::TooManyRequests);
        }
        ids.push_back(expense_id);
        env.storage().persistent().set(&ids_key, &ids);
        storage::extend(env, &ids_key);
        env.storage().persistent().set(&proof_key, &expense_id);
        storage::extend(env, &proof_key);
        AdvanceExpense {
            id: expense_id,
            fund_id: fund,
            claimant: actor.clone(),
            input: input.clone(),
            proof_hash: proof,
            booked: false,
            paid_at: None,
            request_id,
        }
    };
    let request = requests::create_linked(
        env,
        actor,
        fund,
        request_id,
        input,
        Some(expense_id),
        expense.booked,
        None,
    )?;
    expense.request_id = request_id;
    save(env, &expense);
    Ok(request)
}
fn linked(env: &Env, r: &Request) -> Result<AdvanceExpense, Error> {
    let e = find(env, r.fund_id, r.advance_id.ok_or(Error::Invariant)?).ok_or(Error::Invariant)?;
    if e.claimant != r.creator || e.input != r.input || e.request_id != r.id || e.paid_at.is_some()
    {
        return Err(Error::Invariant);
    }
    Ok(e)
}
pub fn book(env: &Env, f: &mut Fund, r: &mut Request) -> Result<(), Error> {
    let mut e = linked(env, r)?;
    if !e.booked {
        for a in e.input.allocations.iter() {
            let next = f
                .expenses
                .get(a.member.clone())
                .unwrap_or(0)
                .checked_add(a.amount)
                .ok_or(Error::Overflow)?;
            f.expenses.set(a.member, next);
        }
        f.outstanding = f
            .outstanding
            .checked_add(e.input.amount)
            .ok_or(Error::Overflow)?;
        e.booked = true;
        save(env, &e);
    }
    r.advance_booked = true;
    Ok(())
}
pub fn reimbursements(env: &Env, fund: u64) -> Map<Address, i128> {
    let key = DataKey::Reimbursements(fund);
    let value = env.storage().persistent().get(&key);
    if value.is_some() {
        storage::extend(env, &key);
    }
    value.unwrap_or(Map::new(env))
}
pub fn repay(env: &Env, f: &mut Fund, r: &Request) -> Result<(), Error> {
    let mut e = linked(env, r)?;
    if !e.booked || !r.advance_booked || f.outstanding < e.input.amount {
        return Err(Error::Invariant);
    }
    f.outstanding = f
        .outstanding
        .checked_sub(e.input.amount)
        .ok_or(Error::Overflow)?;
    let mut totals = reimbursements(env, f.id);
    let next = totals
        .get(e.claimant.clone())
        .unwrap_or(0)
        .checked_add(e.input.amount)
        .ok_or(Error::Overflow)?;
    totals.set(e.claimant.clone(), next);
    let key = DataKey::Reimbursements(f.id);
    env.storage().persistent().set(&key, &totals);
    storage::extend(env, &key);
    e.paid_at = Some(env.ledger().timestamp());
    save(env, &e);
    Ok(())
}
pub fn revise(env: &Env, r: &Request, input: &RequestInput) -> Result<(), Error> {
    let mut e = linked(env, r)?;
    if e.booked {
        return Err(Error::Locked);
    }
    if input.recipient != e.claimant {
        return Err(Error::InvalidRecipient);
    }
    e.input = input.clone();
    save(env, &e);
    Ok(())
}
