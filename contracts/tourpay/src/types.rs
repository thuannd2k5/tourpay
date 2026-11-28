use soroban_sdk::{Address, Map, Vec, contracttype};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum FundState {
    Draft,
    Active,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Fund {
    pub id: u64,
    pub owner: Address,
    pub state: FundState,
    pub invited: Vec<Address>,
    pub members: Vec<Address>,
    pub contributions: Map<Address, i128>,
    pub balance: i128,
    pub reserved: i128,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Token,
    Fund(u64),
    TotalAccounted,
}
