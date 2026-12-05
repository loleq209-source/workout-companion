/**
 * Adaptive 2-Stage Auto Power-Save Controller (Active -> Dim -> Blackout)
 * + 10-minute Zombie Timer Cap & Wake-Tap Ghost-Click Guard.
 */
import { syncNativePowerSave, syncNativeScreenDim } from "./bridge.mjs";

export const DEFAULT_CARD_IDLE_TIMEOUT_MS = 90_000;
export const DEFAULT_COMPLETED_CARD_IDLE_MS = 15_000;
export const IDLE_BLACKOUT_PRESETS = [60, 120, 180, 300, 0];
export const DEFAULT_IDLE_BLACKOUT_SEC = 180;
export const DEFAULT_TIMER_ZOMBIE_CAP_MS = 600_000;

export function evaluateShouldKeepScreenOn({
  autoPowerSave = true,
  isVisible = true,
  hasRunningTimer = false,
  activeTab = "today",
  todayScreen = "dashboard",
  allExercisesDone = false,
  elapsedSinceInteractionMs = 0,
  cardIdleTimeoutMs = DEFAULT_CARD_IDLE_TIMEOUT_MS,
  completedCardIdleMs = DEFAULT_COMPLETED_CARD_IDLE_MS,
  timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS
} = {}) {
  if (!isVisible) return false;
  if (!autoPowerSave) return true;
  if (hasRunningTimer) return elapsedSinceInteractionMs < timerZombieCapMs;
  if (activeTab === "today" && todayScreen === "card") {
    const limit = allExercisesDone ? completedCardIdleMs : cardIdleTimeoutMs;
    return elapsedSinceInteractionMs < limit;
  }
  return false;
}

export function computeDimThresholdMs(totalMs) {
  if (totalMs <= 0) return 0;
  const seventyPct = Math.round(totalMs * 0.7);
  const thirtyBefore = totalMs - 30_000;
  return Math.max(1000, Math.min(seventyPct, thirtyBefore > 0 ? thirtyBefore : seventyPct));
}

export function evaluatePowerSaveStage({
  autoPowerSave = true,
  isVisible = true,
  hasRunningTimer = false,
  activeTab = "today",
  todayScreen = "dashboard",
  allExercisesDone = false,
  elapsedSinceInteractionMs = 0,
  idleBlackoutSec = DEFAULT_IDLE_BLACKOUT_SEC,
  cardIdleTimeoutMs = DEFAULT_CARD_IDLE_TIMEOUT_MS,
  completedCardIdleMs = DEFAULT_COMPLETED_CARD_IDLE_MS,
  timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS
} = {}) {
  if (!isVisible) {
    return {
      stage: "active",
      keepScreenOn: false,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      warnDue: false,
      nextTransitionMs: 0
    };
  }
  if (!autoPowerSave) {
    return {
      stage: "active",
      keepScreenOn: true,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      warnDue: false,
      nextTransitionMs: 0
    };
  }

  if (hasRunningTimer) {
    if (elapsedSinceInteractionMs >= timerZombieCapMs) {
      return {
        stage: "blackout",
        keepScreenOn: false,
        dimmed: true,
        blackout: true,
        zombieTriggered: true,
        warnDue: false,
        nextTransitionMs: 0
      };
    }
    return {
      stage: "active",
      keepScreenOn: true,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      warnDue: false,
      nextTransitionMs: Math.max(50, timerZombieCapMs - elapsedSinceInteractionMs)
    };
  }

  const cardKeep = evaluateShouldKeepScreenOn({
    autoPowerSave,
    isVisible,
    hasRunningTimer: false,
    activeTab,
    todayScreen,
    allExercisesDone,
    elapsedSinceInteractionMs,
    cardIdleTimeoutMs,
    completedCardIdleMs
  });
  const cardLimitMs = allExercisesDone ? completedCardIdleMs : cardIdleTimeoutMs;
  const cardRemainingMs = cardKeep ? Math.max(0, cardLimitMs - elapsedSinceInteractionMs) : 0;

  const blackoutSec = Number(idleBlackoutSec);
  if (!Number.isFinite(blackoutSec) || blackoutSec <= 0) {
    return {
      stage: "active",
      keepScreenOn: cardKeep,
      dimmed: false,
      blackout: false,
      zombieTriggered: false,
      warnDue: false,
      nextTransitionMs: cardRemainingMs
    };
  }

  const totalMs = blackoutSec * 1000;
  const dimStartMs = computeDimThresholdMs(totalMs);
  const warnAtMs = totalMs > 15_000 ? Math.max(dimStartMs, totalMs - 10_000) : 0;

  if (elapsedSinceInteractionMs >= totalMs) {
    return {
      stage: "blackout",
      keepScreenOn: false,
      dimmed: true,
      blackout: true,
      zombieTriggered: false,
      warnDue: false,
      nextTransitionMs: 0
    };
  }

  if (elapsedSinceInteractionMs >= dimStartMs) {
    const nextWarnMs = warnAtMs > 0 && elapsedSinceInteractionMs < warnAtMs ? warnAtMs - elapsedSinceInteractionMs : Infinity;
    const toBlackoutMs = totalMs - elapsedSinceInteractionMs;
    return {
      stage: "dim",
      keepScreenOn: false,
      dimmed: true,
      blackout: false,
      zombieTriggered: false,
      warnDue: warnAtMs > 0 && elapsedSinceInteractionMs >= warnAtMs,
      nextTransitionMs: Math.max(50, Math.min(nextWarnMs, toBlackoutMs))
    };
  }

  const toDimMs = dimStartMs - elapsedSinceInteractionMs;
  const nextWake = cardKeep && cardRemainingMs > 0 ? Math.min(cardRemainingMs, toDimMs) : toDimMs;
  return {
    stage: "active",
    keepScreenOn: cardKeep,
    dimmed: false,
    blackout: false,
    zombieTriggered: false,
    warnDue: false,
    nextTransitionMs: Math.max(50, nextWake)
  };
}

export function createPowerSaveController(
  store,
  {
    getRuntimeContext = () => ({}),
    nowFn = () => Date.now(),
    cardIdleTimeoutMs = DEFAULT_CARD_IDLE_TIMEOUT_MS,
    completedCardIdleMs = DEFAULT_COMPLETED_CARD_IDLE_MS,
    timerZombieCapMs = DEFAULT_TIMER_ZOMBIE_CAP_MS,
    onPreBlackoutWarning = null,
    onZombieTimerPause = null,
    onBlackoutChange = null,
    onWakeFromBlackout = null,
    onAutoSleepTransition = null,
    onStateChange = null
  } = {}
) {
  let lastInteractionAt = nowFn();
  let lastThrottleAt = 0;
  let idleTimeoutId = null;
  let clockIntervalId = null;
  let currentKeepScreenOn = false;
  let currentStage = "active";
  let currentDimmed = false;
  let warnedThisCycle = false;
  let zombiePausedNoticePending = false;
  let wakeLockSentinel = null;
  let wakeLockPending = false;
  let attached = false;
  let cleanupFns = [];
  let overlayElRef = null;
  let clockElRef = null;
  let swallowClicksUntil = 0;

  function clearIdleTimer() {
    if (idleTimeoutId !== null) {
      clearTimeout(idleTimeoutId);
      idleTimeoutId = null;
    }
  }

  function stopBlackoutClock() {
    if (clockIntervalId !== null) {
      clearInterval(clockIntervalId);
      clockIntervalId = null;
    }
  }

  function updateBlackoutClockText() {
    if (!clockElRef) return;
    const d = new Date(nowFn());
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    clockElRef.textContent = `${hh}:${mm}`;
  }

  function applyBlackoutOverlay(show) {
    if (overlayElRef) {
      overlayElRef.classList.toggle("hidden", !show);
      if (show) {
        updateBlackoutClockText();
        stopBlackoutClock();
        clockIntervalId = setInterval(updateBlackoutClockText, 15_000);
      } else {
        stopBlackoutClock();
      }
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
      activeTab,
      todayScreen,
      allExercisesDone,
      elapsedSinceInteractionMs,
      idleBlackoutSec,
      cardIdleTimeoutMs,
      completedCardIdleMs,
      timerZombieCapMs
    });

    return {
      autoPowerSave,
      idleBlackoutSec,
      shouldKeep: evalRes.keepScreenOn,
      stage: evalRes.stage,
      dimmed: evalRes.dimmed,
      blackout: evalRes.blackout,
      zombieTriggered: evalRes.zombieTriggered,
      warnDue: evalRes.warnDue,
      nextTransitionMs: evalRes.nextTransitionMs,
      hasRunningTimer,
      isVisible
    };
  }

  function sync({ reason = "sync" } = {}) {
    clearIdleTimer();
    const snap = computeSnapshot();
    const wasKeeping = currentKeepScreenOn;
    const prevStage = currentStage;
    const prevDimmed = currentDimmed;

    currentKeepScreenOn = snap.shouldKeep;
    currentStage = snap.stage;
    currentDimmed = snap.dimmed;

    if (snap.zombieTriggered) {
      zombiePausedNoticePending = true;
      if (typeof onZombieTimerPause === "function") {
        onZombieTimerPause(snap);
      }
    }

    syncNativePowerSave(snap.shouldKeep, snap.autoPowerSave);
    syncBrowserWakeLock(snap.shouldKeep);

    if (snap.dimmed !== prevDimmed || reason === "init") {
      syncNativeScreenDim(snap.dimmed);
    }

    if (snap.stage === "dim" && snap.warnDue && !warnedThisCycle) {
      warnedThisCycle = true;
      if (typeof onPreBlackoutWarning === "function") {
        onPreBlackoutWarning(snap);
      }
    }

    if (snap.blackout !== (prevStage === "blackout")) {
      applyBlackoutOverlay(snap.blackout);
      if (typeof onBlackoutChange === "function") {
        onBlackoutChange(snap.blackout, snap);
      }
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

  function wakeFromBlackout(event = null) {
    if (event) {
      if (typeof event.preventDefault === "function") event.preventDefault();
      if (typeof event.stopPropagation === "function") event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
    }
    swallowClicksUntil = nowFn() + 450;
    const hadZombie = zombiePausedNoticePending;
    zombiePausedNoticePending = false;
    warnedThisCycle = false;
    lastInteractionAt = nowFn();
    lastThrottleAt = lastInteractionAt;
    const snap = sync({ reason: "wake_from_blackout" });
    if (typeof onWakeFromBlackout === "function") {
      onWakeFromBlackout({ hadZombiePause: hadZombie, snap });
    }
    return snap;
  }

  function markInteraction({ force = false } = {}) {
    const now = nowFn();
    if (currentStage === "blackout" && !force) {
      return null;
    }
    lastInteractionAt = now;
    warnedThisCycle = false;
    if (!force && now - lastThrottleAt < 1000 && currentKeepScreenOn && currentStage === "active" && !currentDimmed) {
      return null;
    }
    lastThrottleAt = now;
    return sync({ reason: "interaction" });
  }

  function attachBlackoutOverlay(overlayEl, clockEl = null) {
    overlayElRef = overlayEl || null;
    clockElRef = clockEl || null;
    if (!overlayElRef) return;
    const onWakeEvent = e => {
      if (currentStage !== "blackout") return;
      wakeFromBlackout(e);
    };
    ["pointerdown", "touchstart", "click"].forEach(evt => {
      overlayElRef.addEventListener(evt, onWakeEvent, { passive: false });
      cleanupFns.push(() => overlayElRef.removeEventListener(evt, onWakeEvent));
    });
  }

  function attachWindowListeners() {
    if (attached || typeof document === "undefined") return;
    attached = true;
    const onUserAct = () => markInteraction();
    const onCaptureClickGuard = e => {
      if (nowFn() <= swallowClicksUntil) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (typeof e.stopPropagation === "function") e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
      }
    };
    const onVisChange = () => {
      if (document.visibilityState === "visible") {
        lastInteractionAt = nowFn();
        warnedThisCycle = false;
      } else {
        syncNativeScreenDim(false);
      }
      sync({ reason: "visibility" });
    };

    const events = [
      [document, "click", onCaptureClickGuard, true],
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
    stopBlackoutClock();
    applyBlackoutOverlay(false);
    cleanupFns.forEach(fn => {
      try {
        fn();
      } catch (e) {}
    });
    cleanupFns = [];
    attached = false;
    currentKeepScreenOn = false;
    currentStage = "active";
    currentDimmed = false;
    syncNativeScreenDim(false);
    syncNativePowerSave(false, store.state.autoPowerSave !== false);
    syncBrowserWakeLock(false);
  }

  function getState() {
    return {
      keepScreenOn: currentKeepScreenOn,
      stage: currentStage,
      dimmed: currentDimmed,
      ...computeSnapshot()
    };
  }

  return {
    sync,
    markInteraction,
    wakeFromBlackout,
    attachBlackoutOverlay,
    attachWindowListeners,
    destroy,
    getState
  };
}
