import assert from 'node:assert/strict';
import test from 'node:test';
import { beginGarageCreditSession, creditGarageDriveInterval, GARAGE_DRIVE_HZ } from '../src/garage-reward-pace.js';
import { DT } from '../src/sim.js';

const eligible = { enabled: true, driving: true, paused: false, ranked: false, daily: false };
const start = progress => beginGarageCreditSession(progress, { enabled: true });
function elapsed(progress, session, fromTick, toTick, conditions = {}) {
  return creditGarageDriveInterval(progress, { ...eligible, session, fromTick, toTick, ...conditions });
}
function play(progress, session, seconds) {
  let credits = 0;
  for (let i = 0; i < seconds; i++) {
    const previous = progress.throughTick;
    const next = elapsed(progress, session, previous, previous + 60);
    progress = next.progress;
    credits += next.credits;
  }
  return { progress, credits };
}

test('off by default; no timed progression can change a balance when ads are off', () => {
  const old = { session: 1, throughTick: 100, carryTicks: 24 };
  assert.deepEqual(beginGarageCreditSession(old), { progress: old, session: null });
  assert.deepEqual(creditGarageDriveInterval(old, { session: 1, fromTick: 100, toTick: 160, driving: true }), { progress: old, credits: 0 });
});

test('ordinary eligible driving gets one credit per 18 seconds, 100 per 30 minutes', () => {
  assert.equal(GARAGE_DRIVE_HZ, 1 / DT);
  const { progress, session } = start();
  const short = play(progress, session, 17);
  assert.equal(short.credits, 0);
  const threshold = play(short.progress, session, 1);
  assert.equal(threshold.credits, 1);
  const halfHour = play(progress, session, 1800);
  assert.equal(halfHour.credits, 100);
  assert.equal(halfHour.progress.carryTicks, 0);
});

test('idle, paused, ranked, daily and missing context cannot earn time', () => {
  const { progress, session } = start();
  let p = play(progress, session, 17).progress;
  for (const flag of [{ driving: false }, { paused: true }, { ranked: true }, { daily: true }, { ranked: undefined }]) {
    const before = p.throughTick;
    const next = elapsed(p, session, before, before + 60, flag);
    assert.equal(next.credits, 0);
    assert.equal(next.progress.throughTick, before + 60);
    p = next.progress;
  }
  assert.equal(play(p, session, 1).credits, 1);
});

test('already processed, overlapping, out-of-order and oversized intervals mint no extra time', () => {
  const { progress, session } = start();
  const base = play(progress, session, 17).progress;
  const bad = [[0, 60], [base.throughTick - 1, base.throughTick + 59], [base.throughTick + 60, base.throughTick + 120], [base.throughTick, base.throughTick + 120]];
  for (const [from, to] of bad) assert.deepEqual(elapsed(base, session, from, to), { progress: base, credits: 0 });
  const granted = elapsed(base, session, base.throughTick, base.throughTick + 60);
  assert.equal(granted.credits, 1);
  assert.equal(elapsed(granted.progress, session, base.throughTick, base.throughTick + 60).credits, 0);
});

test('serialized carry survives a new session and stale intervals cannot be replayed', () => {
  const first = start();
  const saved = JSON.parse(JSON.stringify(play(first.progress, first.session, 11).progress));
  const second = start(saved);
  assert.equal(second.session, first.session + 1);
  assert.equal(second.progress.throughTick, 0);
  assert.equal(second.progress.carryTicks, 11 * 60);
  assert.equal(elapsed(second.progress, first.session, 0, 60).credits, 0);
  const after = play(second.progress, second.session, 7);
  assert.equal(after.credits, 1);
  assert.equal(after.progress.carryTicks, 0);
});

test('invalid carry and tick values fail closed without retroactive credits', () => {
  const { progress, session } = start({ session: 7, throughTick: 32, carryTicks: 10_000 });
  assert.equal(session, 8);
  assert.equal(progress.carryTicks, 0);
  assert.equal(elapsed(progress, session, 0, 0.4).credits, 0);
  assert.equal(elapsed(progress, session, 0, 0).credits, 0);
});
