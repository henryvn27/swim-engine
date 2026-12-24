import assert from 'node:assert/strict';
import test from 'node:test';
import { createGarageReward, REWARD_CREDITS } from '../src/garage-rewards.js';
import { freshProfile, loadProfile, saveProfile, creditRecord, purchaseCar, purchaseUpgrade, recordStreak, bestStreak } from '../src/profile.js';

function setup(options = {}) {
  const shows = [], credits = [];
  let eligible = true;
  const controller = createGarageReward({
    enabled: true,
    eligible: () => eligible,
    provider: { show(attempt) { shows.push(attempt); } },
    grant(count) { credits.push(count); return true; },
    ...options,
  });
  return { ...controller, shows, credits, leaveGarage() { eligible = false; } };
}

test('disabled by default: no offer, invocation or credit', async () => {
  const { status, watch, shows, credits } = setup({ enabled: undefined });
  assert.equal(status(), 'disabled');
  assert.equal(await watch(), 'disabled');
  assert.deepEqual(shows, []);
  assert.deepEqual(credits, []);
});

test('one explicit watch grants 100 garage credits once, including duplicate and reentrant signals', async () => {
  const { watch, status, shows, credits } = setup();
  assert.equal(status(), 'available');
  assert.deepEqual(shows, []);
  const result = watch();
  assert.equal(status(), 'busy');
  assert.equal(await watch(), 'busy');
  assert.equal(shows.length, 1);
  assert.equal(shows[0].placement, 'garage-credit');
  shows[0].onResult('completed');
  shows[0].onResult('completed');
  assert.equal(await result, 'rewarded');
  assert.equal(status(), 'available');
  assert.deepEqual(credits, [REWARD_CREDITS]);
  assert.equal(REWARD_CREDITS, 100);
});

for (const outcome of ['dismissed', 'unavailable', 'error', 'played-but-not-earned']) {
  test(`${outcome} pays nothing, even if a stale callback later claims completion`, async () => {
    const { watch, shows, credits } = setup();
    const result = watch();
    shows[0].onResult(outcome);
    shows[0].onResult('completed');
    assert.equal(await result, outcome === 'played-but-not-earned' ? 'error' : outcome);
    assert.deepEqual(credits, []);
  });
}

test('only eligible garage activity can offer and redeem', async () => {
  const { watch, status, shows, credits, leaveGarage } = setup();
  const result = watch();
  leaveGarage();
  shows[0].onResult('completed');
  assert.equal(await result, 'cancelled');
  assert.equal(status(), 'unavailable');
  assert.equal(await watch(), 'unavailable');
  assert.equal(shows.length, 1);
  assert.deepEqual(credits, []);
});

test('teardown cancels the offer, aborts the provider and ignores completion', async () => {
  const { watch, cancel, shows, credits } = setup();
  const result = watch();
  cancel();
  assert.equal(shows[0].signal.aborted, true);
  shows[0].onResult('completed');
  assert.equal(await result, 'cancelled');
  assert.deepEqual(credits, []);
});

test('adapter timeout offers a retry and ignores late results from the first attempt', async () => {
  const { watch, status, shows, credits } = setup({ timeoutMs: 15 });
  assert.equal(await watch(), 'timeout');
  assert.equal(status(), 'available');
  assert.equal(shows[0].signal.aborted, true);
  const result = watch();
  shows[0].onResult('completed');
  shows[1].onResult('completed');
  assert.equal(await result, 'rewarded');
  assert.deepEqual(credits, [REWARD_CREDITS]);
});

test('failed persistence is not shown as a credit and is not retried by repeated provider callbacks', async () => {
  let writes = 0;
  const { watch, shows } = setup({ grant(count) { writes++; assert.equal(count, REWARD_CREDITS); return false; } });
  const result = watch();
  shows[0].onResult('completed');
  shows[0].onResult('completed');
  assert.equal(await result, 'save-failed');
  assert.equal(writes, 1);
});

test('blocked provider is unavailable and synchronous exceptions are contained', async () => {
  let credits = 0;
  const missing = setup({ provider: null, grant() { credits++; return true; } });
  assert.equal(missing.status(), 'unavailable');
  assert.equal(await missing.watch(), 'unavailable');
  const throwing = setup({ provider: { show() { throw new Error('blocked'); } }, grant() { credits++; return true; } });
  assert.equal(await throwing.watch(), 'error');
  assert.equal(credits, 0);
});


test('reward can buy a car and upgrade through the current garage without changing streaks', async () => {
  const state = new Map();
  const storage = { setItem: (key, value) => state.set(key, value), getItem: key => state.get(key) ?? null };
  const profile = freshProfile();
  assert.equal(creditRecord(profile, 430), 430);
  assert.equal(recordStreak(profile, 'porsche', 'endless', 430), true);
  assert.equal(saveProfile(storage, profile), true);
  const { watch, shows } = setup({ grant(count) {
    const next = loadProfile(storage);
    next.wallet += count;
    next.lifetime += count;
    return saveProfile(storage, next);
  } });
  const declined = watch();
  shows[0].onResult('dismissed');
  assert.equal(await declined, 'dismissed');
  assert.equal(loadProfile(storage).wallet, 430);
  const accepted = watch();
  shows[1].onResult('completed');
  assert.equal(await accepted, 'rewarded');
  const after = loadProfile(storage);
  assert.equal(after.wallet, 530);
  assert.equal(purchaseCar(after, 'prius'), true);
  assert.equal(purchaseUpgrade(after, 'prius', 'brakes'), true);
  assert.equal(after.wallet, 10);
  assert.equal(after.best, 430);
  assert.equal(bestStreak(after, 'porsche', 'endless'), 430);
});
