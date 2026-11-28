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
    InvalidAllocations = 15,
    InvalidRecipient = 16,
    InvalidText = 17,
    TooManyRequests = 18,
    NotCreator = 19,
    WrongVersion = 20,
    RequestClosed = 21,
    RequestExpired = 22,
    NotExpired = 23,
    SelfApproval = 24,
    AlreadyApproved = 25,
    InsufficientAvailable = 26,
    NotApproved = 27,
}
