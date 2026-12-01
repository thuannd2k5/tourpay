use soroban_sdk::{Address, Symbol, Vec, contractevent};
#[contractevent]
pub struct FundCreated {
    #[topic]
    pub fund_id: u64,
    pub owner: Address,
}
#[contractevent]
pub struct MemberInvited {
    #[topic]
    pub fund_id: u64,
    pub actor: Address,
    pub member: Address,
}
#[contractevent]
pub struct MemberAccepted {
    #[topic]
    pub fund_id: u64,
    pub actor: Address,
}
#[contractevent]
pub struct FundActivated {
    #[topic]
    pub fund_id: u64,
    pub actor: Address,
}
#[contractevent]
pub struct Contribution {
    #[topic]
    pub fund_id: u64,
    pub actor: Address,
    pub amount: i128,
    pub balance: i128,
}
#[contractevent]
pub struct RequestChanged {
    #[topic]
    pub fund_id: u64,
    pub request_id: u64,
    pub version: u32,
    pub action: Symbol,
    pub actor: Address,
    pub recipient: Address,
    pub amount: i128,
    pub expense_id: Option<u64>,
    pub advance_id: Option<u64>,
    pub advance_booked: bool,
    pub order_merchant: Option<Address>,
    pub order_id: Option<soroban_sdk::String>,
    pub allocations: Vec<crate::Allocation>,
}

#[contractevent]
pub struct OrderChanged {
    #[topic]
    pub merchant: Address,
    #[topic]
    pub order_id: soroban_sdk::String,
    pub action: Symbol,
    pub amount: i128,
    pub token: Address,
    pub created_at: u64,
    pub expires_at: u64,
    pub paid_at: Option<u64>,
    pub paid_fund: Option<u64>,
    pub paid_request: Option<u64>,
}

#[contractevent]
pub struct SettlementChanged {
    #[topic]
    pub fund_id: u64,
    pub settlement_id: u64,
    pub actor: Address,
    pub action: Symbol,
    pub amount: i128,
    pub balance: i128,
    pub at: u64,
}
