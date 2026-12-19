/**
 * Hardware Auto Power-Save Controller (No fake blackout curtain / No brightness hack):
 * - Web `navigator.wakeLock` is requested ONLY while a workout/rest timer is actively running,
 *   and released immediately when stopped or hidden.
 * - Android Native `FLAG_KEEP_SCREEN_ON` stays active while interacting (< Stage 1 timeout, default 5 min)
 *   or while a timer is running, then clears so Android system Screen Off + Doze engage natively.
 */
import {
  syncNativePowerSave,
  syncNativeTimerActive,
  syncNativeUserInteraction,
  syncNativeScreenDim
} from "./bridge.mjs";

export const DEFAULT_CARD_IDLE_TIMEOUT_MS = 300_000;
export const DEFAULT_COMPLETED_CARD_IDLE_MS = 300_000;
export const IDLE_BLACKOUT_PRESETS = [60, 120, 180, 300, 0];
export const DEFAULT_IDLE_BLACKOUT_SEC = 300;
export const DEFAULT_STAGE2_EXIT_SEC = 900;
export const DEFAULT_TIMER_ZOMBIE_CAP_MS = 600_000;

export function evaluateShouldKeepScreenOn({
  autoPowerSave = true,
  isVisible = true,
  hasRunningTimer = false,
  elapsedSinceInteractionMs = 0,
  idleBlackoutSec = DEFAULT_IDLE_BLACKOUT_SEC,
  timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS
} = {}) {
  if (!isVisible) return false;
  if (!autoPowerSave) return true;
  if (hasRunningTimer) return elapsedSinceInteractionMs < timerZombieCapMs;
  const stage1Sec = Number(idleBlackoutSec);
  if (!Number.isFinite(stage1Sec) || stage1Sec <= 0) return true;
  return elapsedSinceInteractionMs < stage1Sec * 1000;
}

export function evaluatePowerSaveStage({
  autoPowerSave = true,
  isVisible = true,
  hasRunningTimer = false,
  elapsedSinceInteractionMs = 0,
  idleBlackoutSec = DEFAULT_IDLE_BLACKOUT_SEC,
  timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS
} = {}) {
  if (!isVisible) {
    return {
      stage: "background",
      keepScreenOn: false,
      wakeLockActive: false,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      nextTransitionMs: 0
    };
  }

  if (hasRunningTimer) {
    if (autoPowerSave && elapsedSinceInteractionMs >= timerZombieCapMs) {
      return {
        stage: "sleep_allowed",
        keepScreenOn: false,
        wakeLockActive: false,
        dimmed: false,
        blackout: false,
        zombieTriggered: true,
        nextTransitionMs: 0
      };
    }
    return {
      stage: "timer_active",
      keepScreenOn: true,
      wakeLockActive: true,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      nextTransitionMs: autoPowerSave ? Math.max(50, timerZombieCapMs - elapsedSinceInteractionMs) : 0
    };
  }

  if (!autoPowerSave) {
    return {
      stage: "active",
      keepScreenOn: true,
      wakeLockActive: false,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      nextTransitionMs: 0
    };
  }

  const stage1Sec = Number(idleBlackoutSec);
  if (!Number.isFinite(stage1Sec) || stage1Sec <= 0) {
    return {
      stage: "active",
      keepScreenOn: true,
      wakeLockActive: false,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      nextTransitionMs: 0
    };
  }

  const totalMs = stage1Sec * 1000;
  if (elapsedSinceInteractionMs >= totalMs) {
    return {
      stage: "sleep_allowed",
      keepScreenOn: false,
      wakeLockActive: false,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      nextTransitionMs: 0
    };
  }

  return {
    stage: "active",
    keepScreenOn: true,
    wakeLockActive: false,
    dimmed: false,
    blackout: false,
    zombieTriggered: false,
    nextTransitionMs: Math.max(50, totalMs - elapsedSinceInteractionMs)
  };
}

export function createPowerSaveController(
  store,
  {
    getRuntimeContext = () => ({}),
    nowFn = () => Date.now(),
    timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS,
    onZombieTimerPause = null,
    onAutoSleepTransition = null,
    onStateChange = null
  } = {}
) {
  let lastInteractionAt = nowFn();
  let lastThrottleAt = 0;
  let idleTimeoutId = null;
  let currentKeepScreenOn = false;
  let currentWakeLockActive = false;
  let currentTimerProtected = false;
  let currentStage = "active";
  let wakeLockSentinel = null;
  let wakeLockPending = false;
  let attached = false;
  let cleanupFns = [];

  function clearIdleTimer() {
    if (idleTimeoutId !== null) {
      clearTimeout(idleTimeoutId);
      idleTimeoutId = null;
    }
  }

  function isDocVisible() {
    if (typeof document === "undefined") return true;
    return document.visibilityState !== "hidden";
  }

  async function syncBrowserWakeLock(shouldAcquire) {
    if (typeof navigator === "undefined" || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
      return;
    }
    if (shouldAcquire) {
      if (wakeLockSentinel || wakeLockPending || !isDocVisible()) return;
      wakeLockPending = true;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        wakeLockPending = false;
        if (!currentWakeLockActive || !isDocVisible()) {
          sentinel.release?.().catch(() => {});
          return;
        }
        wakeLockSentinel = sentinel;
        sentinel.addEventListener?.("release", () => {
          if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
        });
      } catch (e) {
        wakeLockPending = false;
      }
    } else if (wakeLockSentinel) {
      const s = wakeLockSentinel;
      wakeLockSentinel = null;
      try {
        await s.release();
      } catch (e) {}
    }
  }

  function computeSnapshot() {
    const rt = getRuntimeContext() || {};
    const autoPowerSave = store.state.autoPowerSave !== false;
    const isVisible = rt.isVisible !== undefined ? Boolean(rt.isVisible) : isDocVisible();
    const hasRunningTimer = Boolean(rt.hasRunningTimer);
    const idleBlackoutSec =
      rt.idleBlackoutSec !== undefined
        ? Number(rt.idleBlackoutSec)
        : (typeof store.state.idleBlackoutSec === "number" ? store.state.idleBlackoutSec : DEFAULT_IDLE_BLACKOUT_SEC);
    const now = nowFn();
    const elapsedSinceInteractionMs = Math.max(0, now - lastInteractionAt);

    const evalRes = evaluatePowerSaveStage({
      autoPowerSave,
      isVisible,
      hasRunningTimer,
      elapsedSinceInteractionMs,
      idleBlackoutSec,
      timerZombieCapMs
    });

    return {
      autoPowerSave,
      idleBlackoutSec,
      shouldKeep: evalRes.keepScreenOn,
      wakeLockActive: evalRes.wakeLockActive,
      stage: evalRes.stage,
      dimmed: false,
      blackout: false,
      zombieTriggered: evalRes.zombieTriggered,
      nextTransitionMs: evalRes.nextTransitionMs,
      hasRunningTimer,
      timerProtected: Boolean(hasRunningTimer && !evalRes.zombieTriggered && isVisible),
      isVisible,
      lastInteractionAt,
      elapsedSinceInteractionMs
    };
  }

  function sync({ reason = "sync" } = {}) {
    clearIdleTimer();
    let snap = computeSnapshot();
    const wasKeeping = currentKeepScreenOn;
    const prevTimerProtected = currentTimerProtected;

    currentKeepScreenOn = snap.shouldKeep;
    currentWakeLockActive = snap.wakeLockActive;
    currentTimerProtected = snap.timerProtected;
    currentStage = snap.stage;

    if (snap.zombieTriggered && typeof onZombieTimerPause === "function") {
      onZombieTimerPause(snap);
      snap = computeSnapshot();
      currentKeepScreenOn = snap.shouldKeep;
      currentWakeLockActive = snap.wakeLockActive;
      currentTimerProtected = snap.timerProtected;
      currentStage = snap.stage;
    }

    if (reason === "init" || snap.timerProtected !== prevTimerProtected) {
      syncNativeTimerActive(snap.timerProtected);
    }
    syncNativePowerSave(snap.shouldKeep, snap.autoPowerSave, snap.idleBlackoutSec);
    syncBrowserWakeLock(snap.wakeLockActive);
    if (reason === "init") {
      syncNativeScreenDim(false);
    }

    if (snap.nextTransitionMs > 0) {
      idleTimeoutId = setTimeout(() => {
        sync({ reason: "idle_timeout" });
      }, snap.nextTransitionMs + 50);
    }

    if (reason === "idle_timeout" && wasKeeping && !snap.shouldKeep && typeof onAutoSleepTransition === "function") {
      onAutoSleepTransition(snap);
    }
    if (typeof onStateChange === "function") {
      onStateChange(snap);
    }
    return snap;
  }

  function markInteraction({ force = false } = {}) {
    const now = nowFn();
    lastInteractionAt = now;
    if (!force && now - lastThrottleAt < 1000 && currentKeepScreenOn && currentStage === "active") {
      return null;
    }
    lastThrottleAt = now;
    syncNativeUserInteraction();
    return sync({ reason: "interaction" });
  }

  function attachWindowListeners() {
    if (attached || typeof document === "undefined") return;
    attached = true;
    const onUserAct = () => markInteraction();
    const onVisChange = () => {
      if (document.visibilityState === "visible") {
        lastInteractionAt = nowFn();
      }
      sync({ reason: "visibility" });
    };

    const events = [
      [document, "pointerdown", onUserAct, { passive: true }],
      [document, "touchstart", onUserAct, { passive: true }],
      [document, "click", onUserAct, { passive: true }],
      [document, "keydown", onUserAct, { passive: true }],
      [document, "visibilitychange", onVisChange, false]
    ];
    if (typeof window !== "undefined") {
      events.push([window, "scroll", onUserAct, { passive: true }]);
    }

    events.forEach(([target, evt, fn, opts]) => {
      target.addEventListener(evt, fn, opts);
      cleanupFns.push(() => target.removeEventListener(evt, fn, opts));
    });
  }

  function destroy() {
    clearIdleTimer();
    cleanupFns.forEach(fn => {
      try {
        fn();
      } catch (e) {}
    });
    cleanupFns = [];
    attached = false;
    currentKeepScreenOn = false;
    currentWakeLockActive = false;
    currentTimerProtected = false;
    currentStage = "active";
    syncNativeTimerActive(false);
    syncNativeScreenDim(false);
    syncNativePowerSave(false, store.state.autoPowerSave !== false, DEFAULT_IDLE_BLACKOUT_SEC);
    syncBrowserWakeLock(false);
  }

  function getState() {
    return {
      keepScreenOn: currentKeepScreenOn,
      wakeLockActive: currentWakeLockActive,
      stage: currentStage,
      ...computeSnapshot()
    };
  }

  return {
    sync,
    markInteraction,
    attachBlackoutOverlay: () => {},
    attachWindowListeners,
    destroy,
    getState
  };
}
