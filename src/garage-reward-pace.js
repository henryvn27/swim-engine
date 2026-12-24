// Dormant policy for an ads-enabled casual garage. Count actual fixed physics
// steps, not wall time. Save this progress and the wallet in one transaction.
export const GARAGE_DRIVE_HZ = 60;
export const TICKS_PER_GARAGE_CREDIT = 18 * GARAGE_DRIVE_HZ;

const natural = n => Number.isSafeInteger(n) && n >= 0;
function readProgress(raw) {
  return {
    session: natural(raw?.session) ? raw.session : 0,
    throughTick: natural(raw?.throughTick) ? raw.throughTick : 0,
    carryTicks: natural(raw?.carryTicks) && raw.carryTicks < TICKS_PER_GARAGE_CREDIT ? raw.carryTicks : 0,
  };
}

export function beginGarageCreditSession(progress, { enabled = false } = {}) {
  if (enabled !== true) return { progress, session: null };
  const next = readProgress(progress);
  if (next.session === Number.MAX_SAFE_INTEGER) return { progress, session: null };
  const session = next.session + 1;
  return { progress: { session, throughTick: 0, carryTicks: next.carryTicks }, session };
}

export function creditGarageDriveInterval(progress, {
  enabled = false, session, fromTick, toTick, driving, paused, ranked, daily,
} = {}) {
  if (enabled !== true) return { progress, credits: 0 };
  const next = readProgress(progress);
  if (!natural(session) || session === 0 || session !== next.session
    || !natural(fromTick) || !natural(toTick) || fromTick !== next.throughTick
    || toTick <= fromTick || toTick - fromTick > GARAGE_DRIVE_HZ) return { progress, credits: 0 };
  const eligible = driving === true && paused === false && ranked === false && daily === false;
  const ticks = next.carryTicks + (eligible ? toTick - fromTick : 0);
  return {
    progress: { session, throughTick: toTick, carryTicks: ticks % TICKS_PER_GARAGE_CREDIT },
    credits: Math.floor(ticks / TICKS_PER_GARAGE_CREDIT),
  };
}
