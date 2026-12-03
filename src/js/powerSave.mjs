/**
 * Adaptive Auto Power-Save Controller.
 * Keeps screen awake only while actively training (active timers, card grace window, or opt-out),
 * and releases FLAG_KEEP_SCREEN_ON / Web Screen Wake Lock automatically during idle or non-card views.
 */
import { syncNativePowerSave } from "./bridge.mjs";

export const DEFAULT_CARD_IDLE_TIMEOUT_MS = 90_000;
export const DEFAULT_COMPLETED_CARD_IDLE_MS = 15_000;

export function evaluateShouldKeepScreenOn({
  autoPowerSave = true,
  isVisible = true,
  hasRunningTimer = false,
  activeTab = "today",
  todayScreen = "dashboard",
  allExercisesDone = false,
  elapsedSinceInteractionMs = 0,
  cardIdleTimeoutMs = DEFAULT_CARD_IDLE_TIMEOUT_MS,
  completedCardIdleMs = DEFAULT_COMPLETED_CARD_IDLE_MS
} = {}) {
  if (!isVisible) return false;
  if (!autoPowerSave) return true;
  if (hasRunningTimer) return true;
  if (activeTab === "today" && todayScreen === "card") {
    const limit = allExercisesDone ? completedCardIdleMs : cardIdleTimeoutMs;
    return elapsedSinceInteractionMs < limit;
  }
  return false;
}

export function createPowerSaveController(
  store,
  {
    getRuntimeContext = () => ({}),
    nowFn = () => Date.now(),
    cardIdleTimeoutMs = DEFAULT_CARD_IDLE_TIMEOUT_MS,
    completedCardIdleMs = DEFAULT_COMPLETED_CARD_IDLE_MS,
    onAutoSleepTransition = null,
    onStateChange = null
  } = {}
) {
  let lastInteractionAt = nowFn();
  let lastThrottleAt = 0;
  let idleTimeoutId = null;
  let currentKeepScreenOn = false;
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

  async function syncBrowserWakeLock(keepOn) {
    if (typeof navigator === "undefined" || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
      return;
    }
    if (keepOn) {
      if (wakeLockSentinel || wakeLockPending || !isDocVisible()) return;
      wakeLockPending = true;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        wakeLockPending = false;
        if (!currentKeepScreenOn || !isDocVisible()) {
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
    const activeTab = rt.activeTab != null ? rt.activeTab : store.state.activeTab;
    const todayScreen = rt.todayScreen != null ? rt.todayScreen : store.state.todayScreen;
    const allExercisesDone = Boolean(rt.allExercisesDone);
    const now = nowFn();
    const elapsedSinceInteractionMs = Math.max(0, now - lastInteractionAt);
    const limitMs = allExercisesDone ? completedCardIdleMs : cardIdleTimeoutMs;

    const shouldKeep = evaluateShouldKeepScreenOn({
      autoPowerSave,
      isVisible,
      hasRunningTimer,
      activeTab,
      todayScreen,
      allExercisesDone,
      elapsedSinceInteractionMs,
      cardIdleTimeoutMs,
      completedCardIdleMs
    });

    const inTimedGraceWindow =
      shouldKeep && autoPowerSave && !hasRunningTimer && activeTab === "today" && todayScreen === "card";
    const remainingGraceMs = inTimedGraceWindow ? Math.max(0, limitMs - elapsedSinceInteractionMs) : 0;

    return {
      autoPowerSave,
      shouldKeep,
      inTimedGraceWindow,
      remainingGraceMs,
      hasRunningTimer,
      isVisible
    };
  }

  function sync({ reason = "sync" } = {}) {
    clearIdleTimer();
    const snap = computeSnapshot();
    const wasKeeping = currentKeepScreenOn;
    currentKeepScreenOn = snap.shouldKeep;

    syncNativePowerSave(snap.shouldKeep, snap.autoPowerSave);
    syncBrowserWakeLock(snap.shouldKeep);

    if (snap.inTimedGraceWindow && snap.remainingGraceMs > 0) {
      idleTimeoutId = setTimeout(() => {
        sync({ reason: "idle_timeout" });
      }, snap.remainingGraceMs + 50);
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
    if (!force && now - lastThrottleAt < 1000 && currentKeepScreenOn) {
      return null;
    }
    lastThrottleAt = now;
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
    syncNativePowerSave(false, store.state.autoPowerSave !== false);
    syncBrowserWakeLock(false);
  }

  function getState() {
    return {
      keepScreenOn: currentKeepScreenOn,
      ...computeSnapshot()
    };
  }

  return {
    sync,
    markInteraction,
    attachWindowListeners,
    destroy,
    getState
  };
}
