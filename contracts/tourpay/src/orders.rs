use crate::{
    Error, Order, OrderRef, Request, RequestInput, events::OrderChanged, requests, storage,
    types::DataKey,
};
use soroban_sdk::{Address, BytesN, Env, String, Symbol};
pub fn valid_id(id: &String) -> bool {
    let n = id.len();
    if n == 0 || n > 32 {
        return false;
    }
    let mut bytes = [0u8; 32];
    id.copy_into_slice(&mut bytes[..n as usize]);
    bytes[..n as usize].iter().enumerate().all(|(i, b)| {
        b.is_ascii_uppercase() || b.is_ascii_digit() || (i > 0 && (*b == b'-' || *b == b'_'))
    })
}
pub fn find(env: &Env, reference: &OrderRef) -> Option<Order> {
    storage::touch_instance(env);
    let key = DataKey::Order(reference.merchant.clone(), reference.order_id.clone());
    let order = env.storage().persistent().get(&key);
    if order.is_some() {
        storage::extend(env, &key);
        extend_fx(env, reference);
    }
    order
}
fn save(env: &Env, o: &Order) {
    let key = DataKey::Order(o.merchant.clone(), o.order_id.clone());
    env.storage().persistent().set(&key, o);
    storage::extend(env, &key);
    extend_fx(
        env,
        &OrderRef {
            merchant: o.merchant.clone(),
            order_id: o.order_id.clone(),
        },
    );
}
fn extend_fx(env: &Env, reference: &OrderRef) {
    let key = DataKey::OrderFx(reference.merchant.clone(), reference.order_id.clone());
    if env.storage().persistent().has(&key) {
        storage::extend(env, &key);
    }
}
pub fn fx_hash(env: &Env, reference: &OrderRef) -> Option<BytesN<32>> {
    find(env, reference)?;
    env.storage().persistent().get(&DataKey::OrderFx(
        reference.merchant.clone(),
        reference.order_id.clone(),
    ))
}
pub fn create_fx(
    env: &Env,
    actor: Address,
    order_id: String,
    amount: i128,
    recipient: Address,
    fx_hash: BytesN<32>,
) -> Result<Order, Error> {
    if fx_hash == BytesN::from_array(env, &[0u8; 32]) {
        return Err(Error::InvalidOrder);
    }
    let order = create(env, actor, order_id, amount, recipient)?;
    let key = DataKey::OrderFx(order.merchant.clone(), order.order_id.clone());
    env.storage().persistent().set(&key, &fx_hash);
    storage::extend(env, &key);
    Ok(order)
}
fn event(env: &Env, o: &Order, action: &str) {
    OrderChanged {
        merchant: o.merchant.clone(),
        order_id: o.order_id.clone(),
        action: Symbol::new(env, action),
        amount: o.amount,
        token: o.token.clone(),
        created_at: o.created_at,
        expires_at: o.expires_at,
        paid_at: o.paid_at,
        paid_fund: o.paid_fund,
        paid_request: o.paid_request,
    }
    .publish(env);
}
pub fn create(
    env: &Env,
    actor: Address,
    order_id: String,
    amount: i128,
    recipient: Address,
) -> Result<Order, Error> {
    actor.require_auth();
    if actor != recipient || actor == env.current_contract_address() {
        return Err(Error::InvalidRecipient);
    }
    if !valid_id(&order_id) {
        return Err(Error::InvalidOrder);
    }
    if amount <= 0 || amount % 100_000 != 0 {
        return Err(Error::InvalidAmount);
    }
    if find(
        env,
        &OrderRef {
            merchant: actor.clone(),
            order_id: order_id.clone(),
        },
    )
    .is_some()
    {
        return Err(Error::AlreadyExists);
    }
    let now = env.ledger().timestamp();
    let o = Order {
        merchant: actor,
        order_id,
        token: storage::token(env),
        amount,
        created_at: now,
        expires_at: now.checked_add(900).ok_or(Error::Overflow)?,
        paid_at: None,
        paid_fund: None,
        paid_request: None,
    };
    save(env, &o);
    event(env, &o, "created");
    Ok(o)
}
pub fn live_order(env: &Env, reference: &OrderRef) -> Result<Order, Error> {
    let o = find(env, reference).ok_or(Error::NotFound)?;
    if o.paid_at.is_some() {
        return Err(Error::OrderPaid);
    }
    if env.ledger().timestamp() >= o.expires_at {
        return Err(Error::OrderExpired);
    }
    if o.token != storage::token(env) {
        return Err(Error::Invariant);
    }
    Ok(o)
}
pub fn check(env: &Env, r: &Request, input: &RequestInput) -> Result<(), Error> {
    if let Some(reference) = reference(r) {
        let o = live_order(env, &reference)?;
        if r.advance_id.is_some()
            || o.merchant != input.recipient
            || o.amount != input.amount
            || r.token != o.token
            || r.expires_at != o.expires_at
        {
            return Err(Error::InvalidOrder);
        }
    }
    Ok(())
}
pub fn request(
    env: &Env,
    actor: Address,
    fund: u64,
    id: u64,
    reference: OrderRef,
    input: RequestInput,
) -> Result<Request, Error> {
    actor.require_auth();
    let o = live_order(env, &reference)?;
    if input.recipient != o.merchant || input.amount != o.amount {
        return Err(Error::InvalidOrder);
    }
    requests::create_linked(env, actor, fund, id, input, None, false, Some(reference))
}
pub fn paid(env: &Env, r: &Request) -> Result<(), Error> {
    if let Some(reference) = reference(r) {
        check(env, r, &r.input)?;
        let mut o = live_order(env, &reference)?;
        o.paid_at = Some(env.ledger().timestamp());
        o.paid_fund = Some(r.fund_id);
        o.paid_request = Some(r.id);
        save(env, &o);
        event(env, &o, "paid");
    }
    Ok(())
}

pub fn reference(r: &Request) -> Option<OrderRef> {
    r.order_merchant.as_ref().map(|merchant| OrderRef {
        merchant: merchant.clone(),
        order_id: r.order_id.clone().unwrap(),
    })
}
