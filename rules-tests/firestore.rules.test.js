/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Security-rules tests (lesson 30). The rules in firestore.rules are code, and
 * code without tests drifts: lesson 25's "profiles are readable by any signed-in
 * user" read fine and let anyone list every email in the app.
 *
 * `@firebase/rules-unit-testing` talks to the local Firestore EMULATOR with
 * the rules file loaded, and lets a test act as any user (or no user) with any
 * token claims. `npm run test:rules` starts the emulator around this file.
 * Each test says who is acting, what they try, and whether the rules should
 * let them: assertSucceeds / assertFails.
 */
const fs = require('fs');
const path = require('path');
const { assertFails, assertSucceeds, initializeTestEnvironment } = require('@firebase/rules-unit-testing');

const OWNER = 'owner-uid';
const MEMBER = 'member-uid';
const STRANGER = 'stranger-uid';
const HOUSEHOLD = `users/${OWNER}/settings/household`;

let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-kanaku',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

/** A Firestore handle acting as `uid` with the given token claims (null = signed out). */
function as(uid, claims = {}) {
  return uid ? env.authenticatedContext(uid, claims).firestore() : env.unauthenticatedContext().firestore();
}

/** Seed data with the rules switched off, the way the app's own writes would have left it. */
async function seedHousehold(members = [MEMBER]) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const memberDetails = {};
    for (const uid of members) memberDetails[uid] = { email: `${uid}@example.com`, name: uid, addedAt: 'x' };
    await ctx.firestore().doc(HOUSEHOLD).set({ name: 'Home', members, memberDetails, updatedAt: 'x' });
    await ctx.firestore().doc(`users/${OWNER}/expenses/e1`).set({ amount: 100, date: '2026-12-01' });
  });
}

describe('a ledger', () => {
  it('is readable and writable by its owner, invisible to a stranger', async () => {
    await seedHousehold();
    await assertSucceeds(as(OWNER).doc(`users/${OWNER}/expenses/e1`).get());
    await assertSucceeds(as(OWNER).doc(`users/${OWNER}/expenses/e2`).set({ amount: 5 }));
    await assertFails(as(STRANGER).doc(`users/${OWNER}/expenses/e1`).get());
    await assertFails(as(null).doc(`users/${OWNER}/expenses/e1`).get());
  });

  it('opens to a household member through settings/household.members', async () => {
    await seedHousehold();
    await assertSucceeds(as(MEMBER).doc(`users/${OWNER}/expenses/e1`).get());
    await assertSucceeds(as(MEMBER).doc(`users/${OWNER}/expenses/e3`).set({ amount: 7 }));
    await assertSucceeds(as(MEMBER).doc(`users/${OWNER}/settings/budget`).set({ monthlyLimit: 1 }));
  });

  it('opens investment holdings (lesson 54) to the owner and members, never a stranger', async () => {
    await seedHousehold();
    await assertSucceeds(as(OWNER).doc(`users/${OWNER}/holdings/h1`).set({ name: 'Index fund', currentValue: 1 }));
    await assertSucceeds(as(MEMBER).doc(`users/${OWNER}/holdings/h1`).get());
    await assertFails(as(STRANGER).doc(`users/${OWNER}/holdings/h1`).get());
  });

  it('keeps the owner profile photo and the household document owner-only', async () => {
    await seedHousehold();
    await assertFails(as(MEMBER).doc(`users/${OWNER}/settings/profile`).set({ photo: 'x' }));
    await assertFails(
      as(MEMBER)
        .doc(HOUSEHOLD)
        .set({ name: 'Mine now', members: [MEMBER], memberDetails: {} }),
    );
    await assertSucceeds(as(OWNER).doc(`users/${OWNER}/settings/profile`).set({ photo: 'x' }));
  });
});

describe('leaving a household', () => {
  it('lets a member remove exactly themself', async () => {
    await seedHousehold([MEMBER, STRANGER]);
    const leave = as(MEMBER).doc(HOUSEHOLD);
    await assertSucceeds(
      leave.update({
        members: [STRANGER],
        memberDetails: { [STRANGER]: { email: 'stranger-uid@example.com', name: STRANGER, addedAt: 'x' } },
        updatedAt: 'y',
      }),
    );
  });

  it('refuses to remove someone else, rename, or touch another member details', async () => {
    await seedHousehold([MEMBER, STRANGER]);
    const doc = as(MEMBER).doc(HOUSEHOLD);
    await assertFails(doc.update({ members: [MEMBER], updatedAt: 'y' })); // removing the other member
    await assertFails(doc.update({ name: 'Renamed' }));
    await assertFails(doc.update({ members: [STRANGER], memberDetails: {}, updatedAt: 'y' })); // dropped STRANGER's details too
  });
});

describe('membership index', () => {
  it('is written by the owner, only for someone the household lists after the same batch', async () => {
    await seedHousehold([]);
    const db = as(OWNER);
    const batch = db.batch();
    batch.set(
      db.doc(HOUSEHOLD),
      { members: [MEMBER], memberDetails: { [MEMBER]: { email: 'm', name: 'M', addedAt: 'x' } } },
      { merge: true },
    );
    batch.set(db.doc(`memberships/${MEMBER}/households/${OWNER}`), { ownerUid: OWNER, householdName: 'Home' });
    await assertSucceeds(batch.commit());
    // the same entry for someone NOT in the list
    await assertFails(db.doc(`memberships/${STRANGER}/households/${OWNER}`).set({ ownerUid: OWNER }));
  });

  it('cannot be planted by a stranger, and is readable only by its member', async () => {
    await seedHousehold();
    await assertFails(as(STRANGER).doc(`memberships/${MEMBER}/households/${STRANGER}`).set({ ownerUid: STRANGER }));
    await assertSucceeds(as(MEMBER).doc(`memberships/${MEMBER}/households/${OWNER}`).get());
    await assertFails(as(STRANGER).doc(`memberships/${MEMBER}/households/${OWNER}`).get());
  });
});

describe('emailIndex (invites)', () => {
  const EMAIL = 'priya@example.com';
  const verified = { email: EMAIL, email_verified: true };

  it('is written only by the verified owner of that email, under its own address', async () => {
    await assertSucceeds(as(MEMBER, verified).doc(`emailIndex/${EMAIL}`).set({ uid: MEMBER, displayName: 'Priya' }));
    await assertFails(
      as(MEMBER, { email: EMAIL, email_verified: false }).doc(`emailIndex/${EMAIL}`).set({ uid: MEMBER }),
    );
    await assertFails(
      as(STRANGER, { email: 'x@example.com', email_verified: true }).doc(`emailIndex/${EMAIL}`).set({ uid: STRANGER }),
    );
    await assertFails(as(MEMBER, verified).doc(`emailIndex/${EMAIL}`).set({ uid: STRANGER })); // claiming another uid
  });

  it('can be fetched one address at a time by any signed-in user, never listed', async () => {
    await as(MEMBER, verified).doc(`emailIndex/${EMAIL}`).set({ uid: MEMBER, displayName: 'Priya' });
    await assertSucceeds(as(OWNER).doc(`emailIndex/${EMAIL}`).get());
    await assertFails(as(OWNER).collection('emailIndex').get());
    await assertFails(as(null).doc(`emailIndex/${EMAIL}`).get());
  });

  it('can be deleted by the owner of that address (account deletion, lesson 31), by nobody else', async () => {
    await as(MEMBER, verified).doc(`emailIndex/${EMAIL}`).set({ uid: MEMBER, displayName: 'Priya' });
    await assertFails(as(STRANGER, { email: 'x@example.com', email_verified: true }).doc(`emailIndex/${EMAIL}`).delete());
    await assertFails(as(null).doc(`emailIndex/${EMAIL}`).delete());
    await assertSucceeds(as(MEMBER, verified).doc(`emailIndex/${EMAIL}`).delete());
  });

  it('leaves the legacy profiles collection owner-only', async () => {
    await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`profiles/${MEMBER}`).set({ email: EMAIL }));
    await assertFails(as(OWNER).doc(`profiles/${MEMBER}`).get());
    await assertFails(as(OWNER).collection('profiles').get());
    await assertSucceeds(as(MEMBER).doc(`profiles/${MEMBER}`).get());
  });
});
