#![no_std]
use soroban_sdk::{contract, contractimpl};

/// Milestone 1 scaffold only; no fund custody or payment entry points yet.
#[contract]
pub struct TourPay;

#[contractimpl]
impl TourPay {
    pub fn version() -> u32 {
        1
    }
}
