/**
 * Wall-clock accurate rest timer (drift-free across background / screen lock).
 */
import { triggerNativeTimer, cancelNativeTimer, triggerCompletionFeedback, triggerRestCompletionFeedback, playCountdownBeep, unlockWebAudio } from "./bridge.mjs";

export function createTimerController(store, callbacks = {}) {
  const timer = {
    exerciseId: null,
    duration: 60,
    remaining: 60,
    endTimestamp: 0,
    lastCountdownAnnounced: 0,
    running: false,
    intervalId: null,
    label: "휴식"
  };

  function emitTick() {
    if (typeof callbacks.onTick === "function") callbacks.onTick(timer);
  }

  function emitComplete(completedLabel) {
    if (typeof callbacks.onComplete === "function") callbacks.onComplete(completedLabel, timer);
  }

  function syncWithClock() {
    if (!timer.running || !timer.endTimestamp) return false;
    const rem = Math.max(0, Math.ceil((timer.endTimestamp - Date.now()) / 1000));
    timer.remaining = rem;
    if (rem <= 0) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
      timer.running = false;
      timer.endTimestamp = 0;
      timer.remaining = 0;
      timer.lastCountdownAnnounced = 0;
      const completedLabel = timer.label;
      emitTick();
      triggerRestCompletionFeedback(store.state.soundEnabled);
      emitComplete(completedLabel);
      return true;
    }
    if (rem <= 3 && rem !== timer.lastCountdownAnnounced) {
      timer.lastCountdownAnnounced = rem;
      playCountdownBeep(store.state.soundEnabled, false);
    }
    emitTick();
    return false;
  }

  function start(durationSec, label, exerciseId = null) {
    clearInterval(timer.intervalId);
    unlockWebAudio();
    const sec = Math.max(1, Number(durationSec) || 60);
    timer.exerciseId = exerciseId;
    timer.duration = sec;
    timer.remaining = sec;
    timer.label = label || "휴식";
    timer.endTimestamp = Date.now() + sec * 1000;
    timer.lastCountdownAnnounced = 0;
    timer.running = true;

    triggerNativeTimer(sec, timer.label);
    emitTick();

    timer.intervalId = setInterval(() => {
      syncWithClock();
    }, 250);
  }

  function toggle(defaultSec = 60, defaultLabel = "휴식", exerciseId = null) {
    if (timer.running) {
      syncWithClock();
      clearInterval(timer.intervalId);
      timer.intervalId = null;
      timer.running = false;
      timer.endTimestamp = 0;
      cancelNativeTimer();
      emitTick();
    } else {
      const rem = timer.remaining > 0 ? timer.remaining : (Number(defaultSec) || 60);
      start(rem, timer.label || defaultLabel, exerciseId || timer.exerciseId);
    }
  }

  function addSeconds(delta = 15) {
    const d = Number(delta) || 15;
    if (timer.running) {
      syncWithClock();
      timer.endTimestamp += d * 1000;
      timer.remaining = Math.max(1, Math.ceil((timer.endTimestamp - Date.now()) / 1000));
      timer.duration = Math.max(timer.duration, timer.remaining);
      triggerNativeTimer(timer.remaining, timer.label);
    } else {
      timer.remaining = Math.max(0, timer.remaining + d);
      timer.duration = Math.max(timer.duration, timer.remaining);
    }
    emitTick();
  }

  function reset(sec = 60, exerciseId = null) {
    clearInterval(timer.intervalId);
    timer.intervalId = null;
    timer.running = false;
    timer.endTimestamp = 0;
    timer.exerciseId = exerciseId;
    const s = Math.max(1, Number(sec) || 60);
    timer.remaining = s;
    timer.duration = s;
    timer.lastCountdownAnnounced = 0;
    timer.label = "휴식";
    cancelNativeTimer();
    emitTick();
  }

  function skip(defaultSec = null) {
    clearInterval(timer.intervalId);
    timer.intervalId = null;
    timer.running = false;
    timer.endTimestamp = 0;
    timer.lastCountdownAnnounced = 0;
    const s = Math.max(1, Number(defaultSec || timer.duration) || 60);
    timer.duration = s;
    timer.remaining = s;
    timer.label = "휴식";
    cancelNativeTimer();
    emitTick();
  }

  /**
   * When viewing a different exercise while timer is IDLE, update preview duration
   * to match the current exercise's default rest time.
   */
  function previewExerciseRest(ex) {
    if (!ex || timer.running) return;
    if (timer.exerciseId !== ex.id) {
      const sec = Number(ex.restSec) || 60;
      timer.exerciseId = ex.id;
      timer.duration = sec;
      timer.remaining = sec;
      timer.label = "휴식";
    }
  }

  function cancelIfExercise(exId) {
    if (!exId || !timer.running || timer.exerciseId !== exId) return false;
    skip(timer.duration);
    return true;
  }

  return {
    timer,
    start,
    toggle,
    addSeconds,
    reset,
    skip,
    cancelIfExercise,
    syncWithClock,
    previewExerciseRest
  };
}

/**
 * Separate Work-Set Countdown Timer with 3 -> 2 -> 1 Preparation Countdown
 * and optional 2-stage Left -> 5s Switch -> Right progression for unilateral timed exercises.
 */
export function createWorkTimerController(store, callbacks = {}) {
  const workTimer = {
    exerciseId: null,
    phase: "idle", // "idle" | "prep" | "running" | "switch_prep" | "paused" | "done"
    pausedFromPhase: "running",
    bilateral: false,
    sideIndex: 1,
    totalSides: 1,
    switchDuration: 5,
    prepRemaining: 0,
    duration: 45,
    remaining: 45,
    endTimestamp: 0,
    lastPrepAnnounced: 0,
    intervalId: null,
    label: ""
  };

  function emitTick() {
    if (typeof callbacks.onTick === "function") callbacks.onTick(workTimer);
  }

  function emitComplete(completedLabel) {
    if (typeof callbacks.onComplete === "function") callbacks.onComplete(completedLabel, workTimer);
  }

  function clearTicker() {
    if (workTimer.intervalId) {
      clearInterval(workTimer.intervalId);
      workTimer.intervalId = null;
    }
  }

  function armNativeWorkTimer(sec) {
    if (sec >= 10) {
      triggerNativeTimer(sec, `${workTimer.label || "수행"}`, "work");
    }
  }

  function enterRunningSide(sideNum) {
    workTimer.phase = "running";
    workTimer.sideIndex = sideNum;
    workTimer.prepRemaining = 0;
    workTimer.lastPrepAnnounced = 0;
    workTimer.remaining = workTimer.duration;
    workTimer.endTimestamp = Date.now() + workTimer.duration * 1000;
    const totalRem =
      sideNum === 1 && workTimer.totalSides === 2
        ? workTimer.duration * 2 + workTimer.switchDuration
        : workTimer.duration;
    armNativeWorkTimer(totalRem);
  }

  function syncWithClock() {
    if (workTimer.phase !== "prep" && workTimer.phase !== "running" && workTimer.phase !== "switch_prep") return false;
    if (!workTimer.endTimestamp) return false;
    const rem = Math.max(0, Math.ceil((workTimer.endTimestamp - Date.now()) / 1000));

    if (workTimer.phase === "prep") {
      if (rem <= 0) {
        playCountdownBeep(store.state.soundEnabled, true);
        enterRunningSide(1);
        emitTick();
        return false;
      }
      workTimer.prepRemaining = rem;
      if (rem !== workTimer.lastPrepAnnounced) {
        workTimer.lastPrepAnnounced = rem;
        playCountdownBeep(store.state.soundEnabled, false);
      }
      emitTick();
      return false;
    }

    if (workTimer.phase === "switch_prep") {
      if (rem <= 0) {
        playCountdownBeep(store.state.soundEnabled, true);
        enterRunningSide(2);
        emitTick();
        return false;
      }
      workTimer.prepRemaining = rem;
      if (rem <= 3 && rem !== workTimer.lastPrepAnnounced) {
        workTimer.lastPrepAnnounced = rem;
        playCountdownBeep(store.state.soundEnabled, false);
      }
      emitTick();
      return false;
    }

    // phase === "running"
    workTimer.remaining = rem;
    if (rem <= 0) {
      // If bilateral Side 1 just finished -> automatically begin 5s transition to Side 2
      if (workTimer.totalSides === 2 && workTimer.sideIndex === 1) {
        playCountdownBeep(store.state.soundEnabled, true);
        workTimer.phase = "switch_prep";
        workTimer.prepRemaining = workTimer.switchDuration;
        workTimer.lastPrepAnnounced = 0;
        workTimer.remaining = workTimer.duration;
        workTimer.endTimestamp = Date.now() + workTimer.switchDuration * 1000;
        emitTick();
        return false;
      }

      clearTicker();
      workTimer.phase = "done";
      workTimer.endTimestamp = 0;
      workTimer.remaining = 0;
      cancelNativeTimer();
      const doneLabel = workTimer.label;
      emitTick();
      triggerCompletionFeedback(store.state.soundEnabled);
      emitComplete(doneLabel);
      return true;
    }
    emitTick();
    return false;
  }

  function startWithPrep(durationSec, label, exerciseId = null, options = {}) {
    clearTicker();
    const sec = Math.max(5, Number(durationSec) || 30);
    const bilateral = Boolean(options && options.bilateral);
    const switchSec = Math.max(3, Number(options && options.switchSec) || 5);

    workTimer.exerciseId = exerciseId;
    workTimer.label = label || "수행";
    workTimer.bilateral = bilateral;
    workTimer.totalSides = bilateral ? 2 : 1;
    workTimer.sideIndex = 1;
    workTimer.switchDuration = switchSec;
    workTimer.duration = sec;
    workTimer.remaining = sec;
    workTimer.phase = "prep";
    workTimer.pausedFromPhase = "running";
    workTimer.prepRemaining = 3;
    workTimer.lastPrepAnnounced = 3;
    workTimer.endTimestamp = Date.now() + 3000;

    playCountdownBeep(store.state.soundEnabled, false);
    emitTick();

    workTimer.intervalId = setInterval(() => {
      syncWithClock();
    }, 150);
  }

  function skipToNextSide() {
    if (workTimer.totalSides !== 2) return false;
    if (workTimer.phase !== "running" && workTimer.phase !== "switch_prep" && workTimer.phase !== "prep") return false;
    if (workTimer.sideIndex >= 2 && workTimer.phase === "running") return false;
    playCountdownBeep(store.state.soundEnabled, true);
    enterRunningSide(2);
    emitTick();
    return true;
  }

  function togglePause() {
    if (workTimer.phase === "running" || workTimer.phase === "switch_prep") {
      syncWithClock();
      if (workTimer.phase !== "running" && workTimer.phase !== "switch_prep") return;
      clearTicker();
      workTimer.pausedFromPhase = workTimer.phase;
      workTimer.phase = "paused";
      workTimer.endTimestamp = 0;
      cancelNativeTimer();
      emitTick();
    } else if (workTimer.phase === "paused") {
      clearTicker();
      const targetPhase = workTimer.pausedFromPhase === "switch_prep" ? "switch_prep" : "running";
      const rem = targetPhase === "switch_prep" ? Math.max(1, workTimer.prepRemaining) : Math.max(1, workTimer.remaining);
      workTimer.phase = targetPhase;
      workTimer.endTimestamp = Date.now() + rem * 1000;
      if (targetPhase === "running") {
        const totalRem =
          workTimer.sideIndex === 1 && workTimer.totalSides === 2
            ? rem + workTimer.switchDuration + workTimer.duration
            : rem;
        armNativeWorkTimer(totalRem);
      }
      emitTick();
      workTimer.intervalId = setInterval(() => {
        syncWithClock();
      }, 150);
    } else if (workTimer.phase === "prep") {
      clearTicker();
      workTimer.phase = "idle";
      workTimer.prepRemaining = 0;
      workTimer.endTimestamp = 0;
      workTimer.remaining = workTimer.duration;
      cancelNativeTimer();
      emitTick();
    }
  }

  function reset(sec = null, exerciseId = null, bilateral = null) {
    clearTicker();
    const s = Math.max(5, Number(sec || workTimer.duration) || 30);
    if (exerciseId !== null) workTimer.exerciseId = exerciseId;
    if (typeof bilateral === "boolean") {
      workTimer.bilateral = bilateral;
      workTimer.totalSides = bilateral ? 2 : 1;
    }
    workTimer.phase = "idle";
    workTimer.pausedFromPhase = "running";
    workTimer.sideIndex = 1;
    workTimer.prepRemaining = 0;
    workTimer.lastPrepAnnounced = 0;
    workTimer.duration = s;
    workTimer.remaining = s;
    workTimer.endTimestamp = 0;
    cancelNativeTimer();
    emitTick();
  }

  function syncCardTarget(exId, targetSec, bilateral = false) {
    if (!targetSec) return;
    if (workTimer.phase === "prep" || workTimer.phase === "running" || workTimer.phase === "switch_prep" || workTimer.phase === "paused") {
      return;
    }
    const nextTotal = bilateral ? 2 : 1;
    if (workTimer.exerciseId !== exId || workTimer.duration !== targetSec || workTimer.totalSides !== nextTotal) {
      workTimer.exerciseId = exId;
      workTimer.phase = "idle";
      workTimer.sideIndex = 1;
      workTimer.bilateral = bilateral;
      workTimer.totalSides = nextTotal;
      workTimer.duration = targetSec;
      workTimer.remaining = targetSec;
    }
  }

  return {
    workTimer,
    startWithPrep,
    skipToNextSide,
    togglePause,
    reset,
    syncWithClock,
    syncCardTarget
  };
}
