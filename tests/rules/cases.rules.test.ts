// Success cases are an admin-only bank; clients and prospects never read them from the client SDK.
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, type Firestore } from 'firebase/firestore';
import { ADMIN, OWNER, as, createEnv, seed } from './setup';

let env: RulesTestEnvironment;
beforeAll(async () => { env = await createEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await seed(env);
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, 'cases/c1'), { name: 'Milohas', sector: 'food', canShow: true, status: 'ready' });
  });
});

describe('cases', () => {
  it('admin reads, creates, edits and deletes cases', async () => {
    const db = as(env, ADMIN);
    await assertSucceeds(getDocs(collection(db, 'cases')));
    await assertSucceeds(setDoc(doc(db, 'cases/c2'), { name: 'Olea Legal', sector: 'legal', canShow: false, status: 'draft' }));
    await assertSucceeds(updateDoc(doc(db, 'cases/c1'), { canShow: false }));
    await assertSucceeds(deleteDoc(doc(db, 'cases/c2')));
  });

  it('clients and anonymous visitors cannot read or write cases', async () => {
    for (const db of [as(env, OWNER), as(env, null)]) {
      await assertFails(getDoc(doc(db, 'cases/c1')));
      await assertFails(getDocs(collection(db, 'cases')));
      await assertFails(setDoc(doc(db, 'cases/c3'), { name: 'x', sector: 'other', canShow: true, status: 'ready' }));
    }
  });
});
