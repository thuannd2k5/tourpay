use soroban_sdk::{Address, BytesN, Map, String, Vec, contracttype};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum FundState {
    Draft,
    Active,
    Settling,
    Closed,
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
    pub expenses: Map<Address, i128>,
    pub balance: i128,
    pub reserved: i128,
    pub outstanding: i128,
    pub settlement_deposits: i128,
    pub settlement_refunds: i128,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Token,
    Fund(u64),
    TotalAccounted,
    Settlement(u64),
    Request(u64, u64),
    RequestIds(u64),
    OpenRequestIds(u64),
    Reimbursements(u64),
    Expense(u64, u64),
    ExpenseIds(u64),
    Receipt(u64, BytesN<32>),
    Order(Address, String),
    OrderFx(Address, String),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Allocation {
    pub member: Address,
    pub amount: i128,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RequestInput {
    pub recipient: Address,
    pub amount: i128,
    pub allocations: Vec<Allocation>,
    pub memo: String,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum RequestState {
    Pending,
    Approved,
    Paid,
    Rejected,
    Cancelled,
    Expired,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Request {
    pub id: u64,
    pub fund_id: u64,
    pub creator: Address,
    pub token: Address,
    pub version: u32,
    pub state: RequestState,
    pub input: RequestInput,
    pub approvals: Vec<Address>,
    pub created_at: u64,
    pub expires_at: u64,
    pub paid_at: Option<u64>,
    pub reason: Option<String>,
    pub expense_id: Option<u64>,
    pub advance_id: Option<u64>,
    pub advance_booked: bool,
    pub order_merchant: Option<Address>,
    pub order_id: Option<String>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdvanceExpense {
    pub id: u64,
    pub fund_id: u64,
    pub claimant: Address,
    pub input: RequestInput,
    pub proof_hash: BytesN<32>,
    pub booked: bool,
    pub paid_at: Option<u64>,
    pub request_id: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OrderRef {
    pub merchant: Address,
    pub order_id: String,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub merchant: Address,
    pub order_id: String,
    pub token: Address,
    pub amount: i128,
    pub created_at: u64,
    pub expires_at: u64,
    pub paid_at: Option<u64>,
    pub paid_fund: Option<u64>,
    pub paid_request: Option<u64>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SettlementLine {
    pub member: Address,
    pub contributed: i128,
    pub cost: i128,
    pub reimbursed: i128,
    pub net: i128,
}
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Settlement {
    pub id: u64,
    pub fund_id: u64,
    pub token: Address,
    pub created_at: u64,
    pub balance_at_start: i128,
    pub total_debt: i128,
    pub total_refund: i128,
    pub lines: Vec<SettlementLine>,
    pub confirmations: Vec<Address>,
    pub debt_paid: Map<Address, i128>,
    pub refunds_paid: Map<Address, i128>,
    pub closed_at: Option<u64>,
}
