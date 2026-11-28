use soroban_sdk::{Address, contractevent};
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
