import { planAccountDeletion, SETTINGS_DOCUMENTS, USER_COLLECTIONS } from '../deletionPlan';

const membership = (ownerUid: string) => ({ ownerUid, ownerName: '', householdName: '', addedAt: '' });

describe('planAccountDeletion', () => {
  it('lists every collection, the membership index, the settings documents, the legacy profile and the email index', () => {
    const plan = planAccountDeletion({
      uid: 'me',
      email: '  Priya@Example.com ',
      memberships: [],
      householdMembers: [],
    });
    expect(plan.collections).toEqual([
      ...USER_COLLECTIONS.map((name) => ['users', 'me', name]),
      ['memberships', 'me', 'households'],
    ]);
    expect(plan.documents).toEqual([
      ...SETTINGS_DOCUMENTS.map((name) => ['users', 'me', 'settings', name]),
      ['profiles', 'me'],
      ['emailIndex', 'priya@example.com'], // normalised, like the write that created it
    ]);
  });

  it('empties the recurring rules before the transactions, so the processor cannot re-create entries', () => {
    expect(USER_COLLECTIONS.indexOf('recurring')).toBeLessThan(USER_COLLECTIONS.indexOf('expenses'));
  });

  it('skips the email index entry when the account has no email', () => {
    const plan = planAccountDeletion({ uid: 'me', email: null, memberships: [], householdMembers: [] });
    expect(plan.documents.some(([root]) => root === 'emailIndex')).toBe(false);
  });

  it('leaves every shared ledger once and removes every member once, never itself', () => {
    const plan = planAccountDeletion({
      uid: 'me',
      email: null,
      memberships: [membership('a'), membership('a'), membership('me')],
      householdMembers: ['b', 'c', 'b', 'me', ''],
    });
    expect(plan.leaveOwnerUids).toEqual(['a']);
    expect(plan.removeMemberUids).toEqual(['b', 'c']);
  });
});
