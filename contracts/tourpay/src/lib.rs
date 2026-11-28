#![no_std]
use soroban_sdk::{Address, Env, contract, contractimpl, token};
mod error;
mod events;
mod funds;
mod storage;
mod types;
pub use error::Error;
pub use types::{Fund, FundState};

#[contract]
pub struct TourPay;

#[contractimpl]
impl TourPay {
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&types::DataKey::Token, &token);
        storage::save_total(&env, 0);
        storage::touch_instance(&env);
    }
    pub fn version() -> u32 {
        2
    }
    pub fn asset(env: Env) -> Address {
        storage::token(&env)
    }
    pub fn create_fund(env: Env, actor: Address, fund_id: u64) -> Result<Fund, Error> {
        funds::create(&env, actor, fund_id)
    }
    pub fn invite_member(
        env: Env,
        actor: Address,
        fund_id: u64,
        member: Address,
    ) -> Result<Fund, Error> {
        funds::invite(&env, actor, fund_id, member)
    }
    pub fn accept_invite(env: Env, actor: Address, fund_id: u64) -> Result<Fund, Error> {
        funds::accept(&env, actor, fund_id)
    }
    pub fn activate_fund(env: Env, actor: Address, fund_id: u64) -> Result<Fund, Error> {
        funds::activate(&env, actor, fund_id)
    }
    pub fn contribute(env: Env, actor: Address, fund_id: u64, amount: i128) -> Result<Fund, Error> {
        funds::contribute(&env, actor, fund_id, amount)
    }
    pub fn get_fund(env: Env, fund_id: u64) -> Result<Fund, Error> {
        storage::load(&env, fund_id)
    }
    pub fn find_fund(env: Env, fund_id: u64) -> Option<Fund> {
        storage::find(&env, fund_id)
    }
    pub fn reconciliation(env: Env) -> (i128, i128, i128) {
        let actual = token::Client::new(&env, &storage::token(&env))
            .balance(&env.current_contract_address());
        let total = storage::total(&env);
        (actual, total, actual - total)
    }
}

#[cfg(test)]
mod tests;
