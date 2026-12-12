use crate::{AgentAllowanceContract, AgentAllowanceContractClient, AllowanceError};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, vec, Address, Env,
};

struct TestFixture<'a> {
    env: Env,
    owner: Address,
    agent: Address,
    payee_a: Address,
    payee_b: Address,
    token_id: Address,
    token_client: token::Client<'a>,
    contract_client: AgentAllowanceContractClient<'a>,
}

fn setup_fixture<'a>() -> TestFixture<'a> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_000;
    });

    let owner = Address::generate(&env);
    let agent = Address::generate(&env);
    let payee_a = Address::generate(&env);
    let payee_b = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();
    let token_admin_client = token::StellarAssetClient::new(&env, &token_id);
    let token_client = token::Client::new(&env, &token_id);

    // Mint 1,000 USDC (7 decimals in Stellar SAC: 10_000_000_000)
    token_admin_client.mint(&owner, &10_000_000_000);

    let contract_id = env.register(AgentAllowanceContract, ());
    let contract_client = AgentAllowanceContractClient::new(&env, &contract_id);

    TestFixture {
        env,
        owner,
        agent,
        payee_a,
        payee_b,
        token_id,
        token_client,
        contract_client,
    }
}

#[test]
fn test_allowed_payment_and_events() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,  // 5 USDC per-tx cap
        &100_000_000, // 10 USDC daily cap
        &(1_700_000_000 + 3600),
        &allowlist,
        &200_000_000, // 20 USDC initial deposit
    );

    let remaining = f.contract_client.pay(&f.agent, &f.payee_a, &30_000_000);
    assert_eq!(remaining, 170_000_000);
    assert_eq!(f.token_client.balance(&f.payee_a), 30_000_000);

    let policy = f.contract_client.get_policy(&f.agent);
    assert_eq!(policy.daily_spent, 30_000_000);
    assert_eq!(policy.balance, 170_000_000);
}

#[test]
fn test_rejects_exceeds_per_tx_cap() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,
        &100_000_000,
        &0,
        &allowlist,
        &200_000_000,
    );

    let err = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &60_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, AllowanceError::ExceedsPerTxCap);
}

#[test]
fn test_rejects_exceeds_daily_cap_and_resets_next_day() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &60_000_000,  // 6 USDC per-tx
        &100_000_000, // 10 USDC daily
        &0,
        &allowlist,
        &500_000_000,
    );

    f.contract_client.pay(&f.agent, &f.payee_a, &60_000_000);

    // 6 + 5 = 11 > 10 daily cap
    let err = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &50_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, AllowanceError::ExceedsDailyCap);

    // Advance ledger by 1 day (86,400 seconds)
    f.env.ledger().with_mut(|li| {
        li.timestamp += 86_400;
    });

    // View resets daily_spent
    let policy_next_day = f.contract_client.get_policy(&f.agent);
    assert_eq!(policy_next_day.daily_spent, 0);

    // Payment succeeds again on the new day
    let remaining = f.contract_client.pay(&f.agent, &f.payee_a, &50_000_000);
    assert_eq!(remaining, 390_000_000);
}

#[test]
fn test_rejects_payee_not_in_allowlist() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,
        &100_000_000,
        &0,
        &allowlist,
        &200_000_000,
    );

    let err = f
        .contract_client
        .try_pay(&f.agent, &f.payee_b, &10_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, AllowanceError::PayeeNotAllowed);
}

#[test]
fn test_rejects_expired_policy() {
    let f = setup_fixture();
    let allowlist = vec![&f.env];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,
        &100_000_000,
        &1_700_000_100,
        &allowlist,
        &200_000_000,
    );

    f.env.ledger().with_mut(|li| {
        li.timestamp = 1_700_000_101;
    });

    let err = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &10_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, AllowanceError::PolicyExpired);
}

#[test]
fn test_rejects_insufficient_balance_and_invalid_amount() {
    let f = setup_fixture();
    let allowlist = vec![&f.env];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,
        &100_000_000,
        &0,
        &allowlist,
        &20_000_000,
    );

    let err_zero = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &0)
        .unwrap_err()
        .unwrap();
    assert_eq!(err_zero, AllowanceError::InvalidAmount);

    let err_bal = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &30_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err_bal, AllowanceError::InsufficientBalance);
}

#[test]
fn test_revoke_refunds_and_blocks_future_payments() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &50_000_000,
        &100_000_000,
        &0,
        &allowlist,
        &200_000_000,
    );

    f.contract_client.pay(&f.agent, &f.payee_a, &40_000_000);
    let owner_before_revoke = f.token_client.balance(&f.owner);

    let refunded = f.contract_client.revoke(&f.agent);
    assert_eq!(refunded, 160_000_000);
    assert_eq!(
        f.token_client.balance(&f.owner),
        owner_before_revoke + 160_000_000
    );

    let err = f
        .contract_client
        .try_pay(&f.agent, &f.payee_a, &10_000_000)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, AllowanceError::PolicyRevoked);
}

#[test]
fn test_update_policy_and_deposit() {
    let f = setup_fixture();
    let allowlist = vec![&f.env, f.payee_a.clone()];

    f.contract_client.create_policy(
        &f.owner,
        &f.agent,
        &f.token_id,
        &20_000_000,
        &50_000_000,
        &0,
        &allowlist,
        &50_000_000,
    );

    let new_bal = f.contract_client.deposit(&f.agent, &50_000_000);
    assert_eq!(new_bal, 100_000_000);

    let new_allowlist = vec![&f.env, f.payee_a.clone(), f.payee_b.clone()];
    f.contract_client.update_policy(
        &f.agent,
        &80_000_000,
        &100_000_000,
        &(1_700_000_000 + 7200),
        &new_allowlist,
    );

    let remaining = f.contract_client.pay(&f.agent, &f.payee_b, &70_000_000);
    assert_eq!(remaining, 30_000_000);
}
