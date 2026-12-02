use super::requests::{Fixture, UNIT};
use crate::{Allocation, FundState, RequestInput, TourPay, TourPayClient};
use soroban_sdk::{Address, BytesN, Env, String, TryFromVal, Vec, testutils::Snapshot, token, xdr};
fn equal(f: &Fixture, amount: i128) -> RequestInput {
    let mut input = f.input(amount);
    input.allocations = Vec::new(&f.env);
    for i in 0..4 {
        input.allocations.push_back(Allocation {
            member: f.member(i),
            amount: amount / 4,
        });
    }
    input
}
#[test]
fn demo_main_400_280_240_200_then_four_50_refunds_and_close() {
    let f = Fixture::new();
    let c = f.client();
    for i in 0..4 {
        c.contribute(&f.member(i), &1, &(100 * UNIT));
    }
    assert_eq!(c.get_fund(&1).balance, 400 * UNIT);
    c.create_request(&f.member(0), &1, &1, &equal(&f, 120 * UNIT));
    c.approve_request(&f.member(1), &1, &1, &1);
    c.approve_request(&f.member(2), &1, &1, &1);
    c.execute_request(&f.member(3), &1, &1, &1);
    assert_eq!(c.get_fund(&1).balance, 280 * UNIT);
    let before = token::Client::new(&f.env, &f.token).balance(&f.member(2));
    let mut advance = equal(&f, 40 * UNIT);
    advance.recipient = f.member(2);
    c.create_reimbursement_request(
        &f.member(2),
        &1,
        &2,
        &99,
        &BytesN::from_array(&f.env, &[9; 32]),
        &advance,
    );
    c.approve_request(&f.member(0), &1, &2, &1);
    c.approve_request(&f.member(1), &1, &2, &1);
    assert_eq!(c.get_fund(&1).outstanding, 40 * UNIT);
    c.execute_request(&f.member(3), &1, &2, &1);
    assert_eq!(c.get_fund(&1).balance, 240 * UNIT);
    assert_eq!(
        token::Client::new(&f.env, &f.token).balance(&f.member(2)),
        before + 40 * UNIT
    );
    let order = String::from_str(&f.env, "BKK-M9");
    c.create_order(&f.recipient, &order, &(40 * UNIT), &f.recipient);
    c.create_qr_request(
        &f.member(0),
        &1,
        &3,
        &f.recipient,
        &order,
        &equal(&f, 40 * UNIT),
    );
    c.approve_request(&f.member(1), &1, &3, &1);
    c.approve_request(&f.member(2), &1, &3, &1);
    c.execute_request(&f.member(3), &1, &3, &1);
    assert_eq!(c.get_fund(&1).balance, 200 * UNIT);
    assert_eq!(c.get_fund(&1).outstanding, 0);
    for i in 0..4 {
        assert_eq!(c.get_fund(&1).expenses.get(f.member(i)), Some(50 * UNIT));
    }
    c.start_settlement(&f.member(0), &1);
    for i in 0..3 {
        c.confirm_settlement(&f.member(i), &1, &1);
    }
    assert!(c.try_claim_refund(&f.member(0), &1, &1).is_err());
    c.confirm_settlement(&f.member(3), &1, &1);
    for i in 0..4 {
        let start = token::Client::new(&f.env, &f.token).balance(&f.member(i));
        c.claim_refund(&f.member(i), &1, &1);
        assert_eq!(
            token::Client::new(&f.env, &f.token).balance(&f.member(i)),
            start + 50 * UNIT
        );
        assert!(c.try_claim_refund(&f.member(i), &1, &1).is_err());
        assert_eq!(c.get_fund(&1).balance, (150 - i as i128 * 50) * UNIT);
    }
    c.close_fund(&f.member(1), &1);
    assert_eq!(c.get_fund(&1).state, FundState::Closed);
    assert_eq!(c.get_fund(&1).balance, 0);
    assert_eq!(c.reconciliation().2, 0);
}
fn reload(mut snapshot: Snapshot, hash: [u8; 32]) -> Env {
    // New host uses a deterministic mock-auth RNG; omit only its temporary nonce tickets.
    snapshot.ledger.ledger_entries.retain(|(key,_)|!matches!(key.as_ref(),xdr::LedgerKey::ContractData(data) if data.durability==xdr::ContractDataDurability::Temporary&&matches!(data.key,xdr::ScVal::LedgerKeyNonce(_))));
    let env = Env::from_snapshot(snapshot);
    env.upload_at(hash, TourPay);
    env.mock_all_auths();
    env
}
fn rebound(env: &Env, old: &Address) -> Address {
    Address::try_from_val(env, &xdr::ScAddress::from(old)).unwrap()
}
#[test]
fn paid_order_survives_archived_snapshot_restore_without_repay_or_balance_reset() {
    let f = Fixture::new();
    let c = f.client();
    for i in 0..4 {
        c.contribute(&f.member(i), &1, &(100 * UNIT));
    }
    let order = String::from_str(&f.env, "RESTORE-M9");
    c.create_order(&f.recipient, &order, &(40 * UNIT), &f.recipient);
    c.create_qr_request(
        &f.member(0),
        &1,
        &1,
        &f.recipient,
        &order,
        &equal(&f, 40 * UNIT),
    );
    c.approve_request(&f.member(1), &1, &1, &1);
    c.approve_request(&f.member(2), &1, &1, &1);
    c.execute_request(&f.member(3), &1, &1, &1);
    let mut archived = f.env.to_snapshot();
    let contract = xdr::ScAddress::from(&f.id);
    let hash = archived
        .ledger
        .ledger_entries
        .iter()
        .find_map(|(_, (entry, _))| {
            if let xdr::LedgerEntryData::ContractData(data) = &entry.data {
                if data.contract == contract {
                    if let xdr::ScVal::ContractInstance(instance) = &data.val {
                        if let xdr::ContractExecutable::Wasm(hash) = &instance.executable {
                            return Some(hash.0);
                        }
                    }
                }
            }
            None
        })
        .unwrap();
    archived.ledger.sequence_number = 100;
    let mut count = 0;
    for (_, (entry, ttl)) in archived.ledger.ledger_entries.iter_mut() {
        if let xdr::LedgerEntryData::ContractData(data) = &entry.data {
            if data.contract == contract
                && data.durability == xdr::ContractDataDurability::Persistent
            {
                *ttl = Some(99);
                count += 1;
            }
        }
    }
    assert!(count >= 4);
    // Host fixture restoration renews TTL only. It is not a claim of public Testnet archival.
    let before = archived.ledger.ledger_entries.clone();
    for (_, (entry, ttl)) in archived.ledger.ledger_entries.iter_mut() {
        if let xdr::LedgerEntryData::ContractData(data) = &entry.data {
            if data.contract == contract
                && data.durability == xdr::ContractDataDurability::Persistent
            {
                *ttl = Some(100_000);
            }
        }
    }
    for (a, b) in before.iter().zip(archived.ledger.ledger_entries.iter()) {
        assert_eq!(a.1.0, b.1.0);
    }
    let env = reload(archived, hash);
    let id = rebound(&env, &f.id);
    let client = TourPayClient::new(&env, &id);
    let owner = rebound(&env, &f.member(0));
    let executor = rebound(&env, &f.member(3));
    let merchant = rebound(&env, &f.recipient);
    let order = String::from_str(&env, "RESTORE-M9");
    let token_id = rebound(&env, &f.token);
    let merchant_before = token::Client::new(&env, &token_id).balance(&merchant);
    assert_eq!(client.get_fund(&1).balance, 360 * UNIT);
    assert_eq!(
        client.get_order(&merchant, &order).unwrap().paid_fund,
        Some(1)
    );
    assert!(client.try_execute_request(&executor, &1, &1, &1).is_err());
    client.create_fund(&owner, &2);
    for i in 1..4 {
        let member = rebound(&env, &f.member(i));
        client.invite_member(&owner, &2, &member);
        client.accept_invite(&member, &2);
    }
    client.activate_fund(&owner, &2);
    client.contribute(&owner, &2, &(100 * UNIT));
    let mut input = equal(&f, 40 * UNIT);
    input.recipient = merchant.clone();
    input.allocations = Vec::new(&env);
    input.memo = String::from_str(&env, "Replay after restore");
    for i in 0..4 {
        input.allocations.push_back(Allocation {
            member: rebound(&env, &f.member(i)),
            amount: 10 * UNIT,
        });
    }
    assert!(
        client
            .try_create_qr_request(&owner, &2, &1, &merchant, &order, &input)
            .is_err()
    );
    assert_eq!(
        token::Client::new(&env, &token_id).balance(&merchant),
        merchant_before
    );
    assert_eq!(client.get_fund(&2).balance, 100 * UNIT);
}
