#![no_std]

mod types;

use soroban_sdk::{contract, contractimpl, token, Address, Env, Vec};
pub use types::{
    AllowanceError, DataKey, DepositedEvent, PaymentExecutedEvent, Policy, PolicyCreatedEvent,
    PolicyRevokedEvent, PolicyUpdatedEvent,
};

const SECONDS_PER_DAY: u64 = 86_400;
// ~30 days of ledgers (assuming ~5s ledger close)
const POLICY_TTL_THRESHOLD: u32 = 100_000;
const POLICY_TTL_BUMP: u32 = 518_400;

#[contract]
pub struct AgentAllowanceContract;

#[contractimpl]
impl AgentAllowanceContract {
    /// Creates a spending policy for `agent` funded by `owner` with `initial_deposit` of `token`.
    #[allow(clippy::too_many_arguments)]
    pub fn create_policy(
        env: Env,
        owner: Address,
        agent: Address,
        token: Address,
        per_tx_cap: i128,
        daily_cap: i128,
        expiry: u64,
        allowlist: Vec<Address>,
        initial_deposit: i128,
    ) -> Result<(), AllowanceError> {
        owner.require_auth();

        let key = DataKey::Policy(agent.clone());
        if env.storage().persistent().has(&key) {
            return Err(AllowanceError::PolicyAlreadyExists);
        }

        if per_tx_cap <= 0 || daily_cap < per_tx_cap || initial_deposit < 0 {
            return Err(AllowanceError::InvalidPolicy);
        }

        if initial_deposit > 0 {
            let token_client = token::Client::new(&env, &token);
            token_client.transfer(&owner, &env.current_contract_address(), &initial_deposit);
        }

        let current_day = env.ledger().timestamp() / SECONDS_PER_DAY;
        let policy = Policy {
            owner: owner.clone(),
            agent: agent.clone(),
            token: token.clone(),
            per_tx_cap,
            daily_cap,
            daily_spent: 0,
            last_reset_day: current_day,
            expiry,
            allowlist,
            balance: initial_deposit,
            revoked: false,
        };

        save_policy(&env, &key, &policy);

        PolicyCreatedEvent {
            owner: owner.clone(),
            agent: agent.clone(),
            token,
            per_tx_cap,
            daily_cap,
            expiry,
        }
        .publish(&env);

        if initial_deposit > 0 {
            DepositedEvent {
                owner,
                agent,
                amount: initial_deposit,
                new_balance: initial_deposit,
            }
            .publish(&env);
        }

        Ok(())
    }

    /// Deposits additional `token` from the policy owner into the agent's allowance balance.
    pub fn deposit(env: Env, agent: Address, amount: i128) -> Result<i128, AllowanceError> {
        if amount <= 0 {
            return Err(AllowanceError::InvalidAmount);
        }

        let key = DataKey::Policy(agent.clone());
        let mut policy = load_policy(&env, &key)?;
        policy.owner.require_auth();

        if policy.revoked {
            return Err(AllowanceError::PolicyRevoked);
        }

        let token_client = token::Client::new(&env, &policy.token);
        token_client.transfer(&policy.owner, &env.current_contract_address(), &amount);

        policy.balance = policy
            .balance
            .checked_add(amount)
            .ok_or(AllowanceError::Overflow)?;
        save_policy(&env, &key, &policy);

        DepositedEvent {
            owner: policy.owner,
            agent,
            amount,
            new_balance: policy.balance,
        }
        .publish(&env);

        Ok(policy.balance)
    }

    /// Executes a payment from the agent's delegated budget to `payee` if all policy rules pass.
    pub fn pay(
        env: Env,
        agent: Address,
        payee: Address,
        amount: i128,
    ) -> Result<i128, AllowanceError> {
        agent.require_auth();

        if amount <= 0 {
            return Err(AllowanceError::InvalidAmount);
        }

        let key = DataKey::Policy(agent.clone());
        let mut policy = load_policy(&env, &key)?;

        if policy.revoked {
            return Err(AllowanceError::PolicyRevoked);
        }

        let now = env.ledger().timestamp();
        if policy.expiry != 0 && now > policy.expiry {
            return Err(AllowanceError::PolicyExpired);
        }

        if amount > policy.per_tx_cap {
            return Err(AllowanceError::ExceedsPerTxCap);
        }

        // Reset daily counter when crossing a UTC 24h boundary.
        let current_day = now / SECONDS_PER_DAY;
        if current_day > policy.last_reset_day {
            policy.daily_spent = 0;
            policy.last_reset_day = current_day;
        }

        let new_daily_spent = policy
            .daily_spent
            .checked_add(amount)
            .ok_or(AllowanceError::Overflow)?;
        if new_daily_spent > policy.daily_cap {
            return Err(AllowanceError::ExceedsDailyCap);
        }

        if !policy.allowlist.is_empty() && !policy.allowlist.contains(&payee) {
            return Err(AllowanceError::PayeeNotAllowed);
        }

        if policy.balance < amount {
            return Err(AllowanceError::InsufficientBalance);
        }

        policy.daily_spent = new_daily_spent;
        policy.balance -= amount;
        save_policy(&env, &key, &policy);

        let token_client = token::Client::new(&env, &policy.token);
        token_client.transfer(&env.current_contract_address(), &payee, &amount);

        PaymentExecutedEvent {
            agent,
            payee,
            amount,
            daily_spent: policy.daily_spent,
            remaining_balance: policy.balance,
        }
        .publish(&env);

        Ok(policy.balance)
    }

    /// Updates policy limits, expiry, and allowlist. Only callable by the policy owner.
    pub fn update_policy(
        env: Env,
        agent: Address,
        per_tx_cap: i128,
        daily_cap: i128,
        expiry: u64,
        allowlist: Vec<Address>,
    ) -> Result<(), AllowanceError> {
        if per_tx_cap <= 0 || daily_cap < per_tx_cap {
            return Err(AllowanceError::InvalidPolicy);
        }

        let key = DataKey::Policy(agent.clone());
        let mut policy = load_policy(&env, &key)?;
        policy.owner.require_auth();

        if policy.revoked {
            return Err(AllowanceError::PolicyRevoked);
        }

        policy.per_tx_cap = per_tx_cap;
        policy.daily_cap = daily_cap;
        policy.expiry = expiry;
        policy.allowlist = allowlist;
        save_policy(&env, &key, &policy);

        PolicyUpdatedEvent {
            owner: policy.owner,
            agent,
            per_tx_cap,
            daily_cap,
            expiry,
        }
        .publish(&env);

        Ok(())
    }

    /// Immediately revokes the agent's policy and refunds remaining balance to the owner.
    pub fn revoke(env: Env, agent: Address) -> Result<i128, AllowanceError> {
        let key = DataKey::Policy(agent.clone());
        let mut policy = load_policy(&env, &key)?;
        policy.owner.require_auth();

        if policy.revoked {
            return Err(AllowanceError::PolicyRevoked);
        }

        let refund = policy.balance;
        policy.revoked = true;
        policy.balance = 0;
        save_policy(&env, &key, &policy);

        if refund > 0 {
            let token_client = token::Client::new(&env, &policy.token);
            token_client.transfer(&env.current_contract_address(), &policy.owner, &refund);
        }

        PolicyRevokedEvent {
            owner: policy.owner,
            agent,
            refunded_amount: refund,
        }
        .publish(&env);

        Ok(refund)
    }

    /// Returns the current policy state for `agent` (with `daily_spent` normalized for the current UTC day).
    pub fn get_policy(env: Env, agent: Address) -> Result<Policy, AllowanceError> {
        let key = DataKey::Policy(agent);
        let mut policy = load_policy(&env, &key)?;
        let current_day = env.ledger().timestamp() / SECONDS_PER_DAY;
        if current_day > policy.last_reset_day {
            policy.daily_spent = 0;
            policy.last_reset_day = current_day;
        }
        Ok(policy)
    }
}

fn load_policy(env: &Env, key: &DataKey) -> Result<Policy, AllowanceError> {
    env.storage()
        .persistent()
        .get(key)
        .ok_or(AllowanceError::PolicyNotFound)
}

fn save_policy(env: &Env, key: &DataKey, policy: &Policy) {
    env.storage().persistent().set(key, policy);
    env.storage()
        .persistent()
        .extend_ttl(key, POLICY_TTL_THRESHOLD, POLICY_TTL_BUMP);
}

#[cfg(test)]
mod test;
