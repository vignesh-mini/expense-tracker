import { defaultHouseholdName, normalizeEmail, resolveLedgerUid } from '../ledger';
import type { Membership } from '../types';

const shared: Membership = { ownerUid: 'owner', ownerName: 'Priya', householdName: "Priya's household", addedAt: '' };

describe('resolveLedgerUid', () => {
  it('shows the own ledger when signed out, when nothing is chosen, or when the choice is oneself', () => {
    expect(resolveLedgerUid(null, 'owner', [shared], 'succeeded')).toBeNull();
    expect(resolveLedgerUid('me', null, [shared], 'succeeded')).toBe('me');
    expect(resolveLedgerUid('me', 'me', [shared], 'succeeded')).toBe('me');
  });

  it('trusts the stored choice until memberships have loaded, then checks it', () => {
    expect(resolveLedgerUid('me', 'owner', [], 'loading')).toBe('owner');
    expect(resolveLedgerUid('me', 'owner', [shared], 'succeeded')).toBe('owner');
    expect(resolveLedgerUid('me', 'owner', [], 'succeeded')).toBe('me'); // removed from the household
  });
});

describe('normalizeEmail / defaultHouseholdName', () => {
  it('normalises case and whitespace, and names the household after the first name', () => {
    expect(normalizeEmail('  Manoj@Example.COM ')).toBe('manoj@example.com');
    expect(defaultHouseholdName('Vignesh Murugan')).toBe("Vignesh's household");
    expect(defaultHouseholdName(null)).toBe('My household');
  });
});
