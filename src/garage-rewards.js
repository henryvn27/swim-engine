// Optional garage rewards controller. Nothing instantiates this module in the
// public game; a future integration must explicitly supply the approved provider.
export const REWARD_CREDITS = 100;
const PROVIDER_RESULTS = new Set(['completed', 'dismissed', 'unavailable', 'error']);

export function createGarageReward({
  enabled = false, eligible = () => false, provider, grant, timeoutMs = 90_000,
} = {}) {
  let pending = null;

  function canRedeem() {
    if (typeof provider?.show !== 'function' || typeof grant !== 'function') return false;
    try { return eligible() === true; } catch { return false; }
  }

  function status() {
    if (enabled !== true) return 'disabled';
    if (pending) return 'busy';
    return canRedeem() ? 'available' : 'unavailable';
  }

  function watch() {
    const state = status();
    if (state !== 'available') return Promise.resolve(state);
    return new Promise(resolve => {
      const aborter = new AbortController();
      let settled = false;
      const finish = result => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (result === 'cancelled' || result === 'timeout') aborter.abort();
        if (result === 'completed') {
          if (!canRedeem()) result = 'cancelled';
          else {
            try { result = grant(REWARD_CREDITS) === true ? 'rewarded' : 'save-failed'; }
            catch { result = 'save-failed'; }
          }
        }
        pending = null;
        resolve(result);
      };
      const timer = setTimeout(() => finish('timeout'), timeoutMs);
      pending = finish;
      try {
        // The provider adapter must call completed only on its reward event,
        // never on ad close, playback start, fullscreen exit, or impression.
        const started = provider.show({
          placement: 'garage-credit',
          signal: aborter.signal,
          onResult: result => finish(PROVIDER_RESULTS.has(result) ? result : 'error'),
        });
        Promise.resolve(started).catch(() => finish('error'));
      } catch { finish('error'); }
    });
  }

  return { status, watch, cancel: () => pending?.('cancelled') };
}
