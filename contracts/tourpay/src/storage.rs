use crate::{Error, Fund, types::DataKey};
use soroban_sdk::{Address, Env, panic_with_error};

fn lifetime(env: &Env) -> (u32, u32) {
    let target = env.storage().max_ttl().min(1_000_000);
    (target.min(100_000), target)
}
pub fn touch_instance(env: &Env) {
    let (threshold, target) = lifetime(env);
    env.storage().instance().extend_ttl(threshold, target);
}
pub fn extend(env: &Env, key: &DataKey) {
    let (threshold, target) = lifetime(env);
    env.storage()
        .persistent()
        .extend_ttl(key, threshold, target);
}
pub fn token(env: &Env) -> Address {
    touch_instance(env);
    env.storage()
        .instance()
        .get(&DataKey::Token)
        .unwrap_or_else(|| panic_with_error!(env, Error::Invariant))
}
pub fn find(env: &Env, id: u64) -> Option<Fund> {
    touch_instance(env);
    let key = DataKey::Fund(id);
    let fund = env.storage().persistent().get(&key);
    if fund.is_some() {
        extend(env, &key);
    }
    fund
}
pub fn load(env: &Env, id: u64) -> Result<Fund, Error> {
    find(env, id).ok_or(Error::NotFound)
}
pub fn save(env: &Env, fund: &Fund) {
    let key = DataKey::Fund(fund.id);
    env.storage().persistent().set(&key, fund);
    extend(env, &key);
}
pub fn total(env: &Env) -> i128 {
    let key = DataKey::TotalAccounted;
    let total = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| panic_with_error!(env, Error::Invariant));
    extend(env, &key);
    total
}
pub fn save_total(env: &Env, total: i128) {
    let key = DataKey::TotalAccounted;
    env.storage().persistent().set(&key, &total);
    extend(env, &key);
}
