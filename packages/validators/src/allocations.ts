import type { Allocation } from '@tourpay/shared-types';
import { parseAtomicAmount } from './money';

function validateMembers(members: string[]): void {
  if (!Array.isArray(members) || members.length < 1 || members.length > 10 ||
      Array.from(members).some(member => typeof member !== 'string' || member.trim() !== member || member.length === 0) ||
      new Set(members).size !== members.length) throw new Error('Participants must be a nonempty unique list of up to ten members');
}

export function splitEven(amount: string, orderedMembers: string[]): Allocation[] {
  validateMembers(orderedMembers);
  const cents = BigInt(parseAtomicAmount(amount)) / 100_000n;
  const count = BigInt(orderedMembers.length);
  return orderedMembers.map((memberAddress, index) => ({
    memberAddress,
    amountAtomic: parseAtomicAmount(((cents / count + (BigInt(index) < cents % count ? 1n : 0n)) * 100_000n).toString()),
  }));
}

export function validateAllocations(amount: string, allocations: Allocation[], members: string[]): void {
  validateMembers(members);
  const total = BigInt(parseAtomicAmount(amount));
  if (!Array.isArray(allocations) || allocations.length === 0 || allocations.length > members.length) throw new Error('Invalid allocation list');
  const seen = new Set<string>();
  let sum = 0n;
  for (const allocation of allocations) {
    if (!allocation || !members.includes(allocation.memberAddress) || seen.has(allocation.memberAddress)) throw new Error('Allocation must refer to a unique fund member');
    seen.add(allocation.memberAddress);
    sum += BigInt(parseAtomicAmount(allocation.amountAtomic));
  }
  if (sum !== total) throw new Error('Allocation sum must equal the expense');
}
