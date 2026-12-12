use soroban_sdk::{contracterror, contractevent, contracttype, Address, Vec};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum AllowanceError {
    PolicyAlreadyExists = 1,
    PolicyNotFound = 2,
    Unauthorized = 3,
    PolicyRevoked = 4,
    PolicyExpired = 5,
    InvalidAmount = 6,
    InvalidPolicy = 7,
    ExceedsPerTxCap = 8,
    ExceedsDailyCap = 9,
    PayeeNotAllowed = 10,
    InsufficientBalance = 11,
    Overflow = 12,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Policy {
    pub owner: Address,
    pub agent: Address,
    pub token: Address,
    pub per_tx_cap: i128,
    pub daily_cap: i128,
    pub daily_spent: i128,
    pub last_reset_day: u64,
    pub expiry: u64,
    pub allowlist: Vec<Address>,
    pub balance: i128,
    pub revoked: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Policy(Address),
}

#[contractevent(topics = ["ALLOWANCE", "created"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyCreatedEvent {
    pub owner: Address,
    pub agent: Address,
    pub token: Address,
    pub per_tx_cap: i128,
    pub daily_cap: i128,
    pub expiry: u64,
}

#[contractevent(topics = ["ALLOWANCE", "deposited"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DepositedEvent {
    pub owner: Address,
    pub agent: Address,
    pub amount: i128,
    pub new_balance: i128,
}

#[contractevent(topics = ["ALLOWANCE", "paid"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentExecutedEvent {
    pub agent: Address,
    pub payee: Address,
    pub amount: i128,
    pub daily_spent: i128,
    pub remaining_balance: i128,
}

#[contractevent(topics = ["ALLOWANCE", "updated"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyUpdatedEvent {
    pub owner: Address,
    pub agent: Address,
    pub per_tx_cap: i128,
    pub daily_cap: i128,
    pub expiry: u64,
}

#[contractevent(topics = ["ALLOWANCE", "revoked"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyRevokedEvent {
    pub owner: Address,
    pub agent: Address,
    pub refunded_amount: i128,
}
