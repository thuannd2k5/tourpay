use soroban_sdk::contracterror;
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyExists = 1,
    NotFound = 2,
    NotOwner = 3,
    Locked = 4,
    AlreadyMember = 5,
    NotInvited = 6,
    TooManyMembers = 7,
    TooFewMembers = 8,
    PendingInvitations = 9,
    NotActive = 10,
    NotMember = 11,
    InvalidAmount = 12,
    Overflow = 13,
    Invariant = 14,
}
