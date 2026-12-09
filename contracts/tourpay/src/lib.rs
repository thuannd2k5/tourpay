#![no_std]
use soroban_sdk::{Address, Env, contract, contractimpl, token};
mod error;
mod events;
mod expenses;
mod funds;
mod orders;
mod requests;
mod settlements;
mod storage;
mod types;
pub use error::Error;
pub use types::{
    AdvanceExpense, Allocation, Fund, FundState, Order, OrderRef, Request, RequestInput,
    RequestState, Settlement, SettlementLine,
};

#[contract]
pub struct TourPay;

#[contractimpl]
impl TourPay {
    pub fn start_settlement(env: Env, actor: Address, fund_id: u64) -> Result<Settlement, Error> {
        settlements::start(&env, actor, fund_id)
    }
    pub fn confirm_settlement(
        env: Env,
        actor: Address,
        fund_id: u64,
        settlement_id: u64,
    ) -> Result<Settlement, Error> {
        settlements::confirm(&env, actor, fund_id, settlement_id)
    }
    pub fn pay_settlement_debt(
        env: Env,
        actor: Address,
        fund_id: u64,
        settlement_id: u64,
        amount: i128,
    ) -> Result<Settlement, Error> {
        settlements::pay_debt(&env, actor, fund_id, settlement_id, amount)
    }
    pub fn claim_refund(
        env: Env,
        actor: Address,
        fund_id: u64,
        settlement_id: u64,
    ) -> Result<Settlement, Error> {
        settlements::claim(&env, actor, fund_id, settlement_id)
    }
    pub fn close_fund(env: Env, actor: Address, fund_id: u64) -> Result<Settlement, Error> {
        settlements::close(&env, actor, fund_id)
    }
    pub fn get_settlement(env: Env, fund_id: u64) -> Option<Settlement> {
        settlements::find(&env, fund_id)
    }
    pub fn settlement_context(
        env: Env,
        fund_id: u64,
    ) -> Result<
        (
            Fund,
            Option<Settlement>,
            soroban_sdk::Vec<u64>,
            u64,
            soroban_sdk::Map<Address, i128>,
        ),
        Error,
    > {
        Ok((
            storage::load(&env, fund_id)?,
            settlements::find(&env, fund_id),
            settlements::open_requests(&env, fund_id),
            env.ledger().timestamp(),
            expenses::reimbursements(&env, fund_id),
        ))
    }

    pub fn create_order(
        env: Env,
        actor: Address,
        order_id: soroban_sdk::String,
        amount: i128,
        recipient: Address,
    ) -> Result<Order, Error> {
        orders::create(&env, actor, order_id, amount, recipient)
    }
    pub fn create_order_fx(
        env: Env,
        actor: Address,
        order_id: soroban_sdk::String,
        amount: i128,
        recipient: Address,
        fx_hash: soroban_sdk::BytesN<32>,
    ) -> Result<Order, Error> {
        orders::create_fx(&env, actor, order_id, amount, recipient, fx_hash)
    }
    pub fn order_fx_hash(
        env: Env,
        merchant: Address,
        order_id: soroban_sdk::String,
    ) -> Option<soroban_sdk::BytesN<32>> {
        orders::fx_hash(&env, &OrderRef { merchant, order_id })
    }
    pub fn get_order(env: Env, merchant: Address, order_id: soroban_sdk::String) -> Option<Order> {
        orders::find(&env, &OrderRef { merchant, order_id })
    }
    pub fn order_context(
        env: Env,
        merchant: Address,
        order_id: soroban_sdk::String,
    ) -> (Option<Order>, u64) {
        (
            orders::find(&env, &OrderRef { merchant, order_id }),
            env.ledger().timestamp(),
        )
    }
    pub fn create_qr_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        merchant: Address,
        order_id: soroban_sdk::String,
        input: RequestInput,
    ) -> Result<Request, Error> {
        orders::request(
            &env,
            actor,
            fund_id,
            request_id,
            OrderRef { merchant, order_id },
            input,
        )
    }

    pub fn create_reimbursement_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expense_id: u64,
        proof_hash: soroban_sdk::BytesN<32>,
        input: RequestInput,
    ) -> Result<Request, Error> {
        expenses::create(
            &env, actor, fund_id, request_id, expense_id, proof_hash, input,
        )
    }
    pub fn get_expense(env: Env, fund_id: u64, expense_id: u64) -> Option<AdvanceExpense> {
        expenses::find(&env, fund_id, expense_id)
    }
    pub fn list_expenses(env: Env, fund_id: u64) -> soroban_sdk::Vec<AdvanceExpense> {
        expenses::list(&env, fund_id)
    }
    pub fn expense_context(
        env: Env,
        fund_id: u64,
    ) -> Result<
        (
            Fund,
            soroban_sdk::Vec<AdvanceExpense>,
            u64,
            soroban_sdk::Vec<Request>,
        ),
        Error,
    > {
        let expenses = expenses::list(&env, fund_id);
        let mut latest = soroban_sdk::Vec::new(&env);
        for e in expenses.iter() {
            latest.push_back(requests::find(&env, fund_id, e.request_id).ok_or(Error::Invariant)?);
        }
        Ok((
            storage::load(&env, fund_id)?,
            expenses,
            env.ledger().timestamp(),
            latest,
        ))
    }
    pub fn request_context(
        env: Env,
        fund_id: u64,
        offset: u32,
        limit: u32,
    ) -> Result<(Fund, soroban_sdk::Vec<Request>, u64, u32), Error> {
        Ok((
            storage::load(&env, fund_id)?,
            requests::list(&env, fund_id, offset, limit),
            env.ledger().timestamp(),
            requests::count(&env, fund_id),
        ))
    }
    pub fn create_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        input: RequestInput,
    ) -> Result<Request, Error> {
        requests::create(&env, actor, fund_id, request_id, input)
    }
    pub fn revise_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
        input: RequestInput,
    ) -> Result<Request, Error> {
        requests::revise(&env, actor, fund_id, request_id, expected_version, input)
    }
    pub fn get_request(env: Env, fund_id: u64, request_id: u64) -> Option<Request> {
        requests::find(&env, fund_id, request_id)
    }
    pub fn list_requests(
        env: Env,
        fund_id: u64,
        offset: u32,
        limit: u32,
    ) -> soroban_sdk::Vec<Request> {
        requests::list(&env, fund_id, offset, limit)
    }
    pub fn approve_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
    ) -> Result<Request, Error> {
        requests::approve(&env, actor, fund_id, request_id, expected_version)
    }
    pub fn reject_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
        reason: soroban_sdk::String,
    ) -> Result<Request, Error> {
        requests::reject(&env, actor, fund_id, request_id, expected_version, reason)
    }
    pub fn cancel_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
    ) -> Result<Request, Error> {
        requests::cancel(&env, actor, fund_id, request_id, expected_version)
    }
    pub fn expire_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
    ) -> Result<Request, Error> {
        requests::expire(&env, actor, fund_id, request_id, expected_version)
    }
    pub fn execute_request(
        env: Env,
        actor: Address,
        fund_id: u64,
        request_id: u64,
        expected_version: u32,
    ) -> Result<Request, Error> {
        requests::execute(&env, actor, fund_id, request_id, expected_version)
    }
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&types::DataKey::Token, &token);
        storage::save_total(&env, 0);
        storage::touch_instance(&env);
    }
    pub fn version() -> u32 {
        7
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
