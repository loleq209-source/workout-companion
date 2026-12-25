/**
 * Native AndroidBridge (v3.2 sound-unified) & shared Web Audio feedback (zero vibration).
 */

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === "suspended" && typeof sharedAudioCtx.resume === "function") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (e) {
    return null;
  }
}

export function unlockWebAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended" && typeof ctx.resume === "function") {
    ctx.resume().catch(() => {});
  }
}

function playWebToneSequence(notes, peakGain = 0.16) {
  const ctx = getAudioContext();
  if (!ctx) return false;
  // In Android WebView when AudioContext stays suspended asynchronously, fall back to AndroidBridge AudioTrack
  if (hasAndroidBridge() && ctx.state !== "running") {
    return false;
  }
  try {
    const schedule = () => {
      const baseTime = ctx.currentTime;
      for (const note of notes) {
        const freqStart = note.freqStart;
        const freqEnd = note.freqEnd !== undefined ? note.freqEnd : note.freqStart;
        const offset = note.offset || 0;
        const dur = note.dur || 0.1;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = note.type || "sine";
        osc.frequency.setValueAtTime(freqStart, baseTime + offset);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(freqEnd, baseTime + offset + dur);
        }
        gain.gain.setValueAtTime(0.001, baseTime + offset);
        gain.gain.exponentialRampToValueAtTime(peakGain, baseTime + offset + Math.min(0.015, dur * 0.25));
        gain.gain.exponentialRampToValueAtTime(0.001, baseTime + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(baseTime + offset);
        osc.stop(baseTime + offset + dur + 0.02);
      }
    };
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
    return true;
  } catch (e) {
    return false;
  }
}

export function hasAndroidBridge() {
  return typeof window !== "undefined" && typeof window.AndroidBridge === "object" && window.AndroidBridge !== null;
}

export function hasGasBridge() {
  return (
    typeof window !== "undefined" &&
    typeof window.google === "object" &&
    window.google &&
    window.google.script &&
    typeof window.google.script.run === "object"
  );
}

export function syncNativeSoundEnabled(soundEnabled = true) {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.setSoundEnabled === "function") {
      b.setSoundEnabled(Boolean(soundEnabled));
    }
  } catch (e) {}
}

export function syncNativePowerSave(keepScreenOn = false, autoPowerSave = true, stage1Sec = 300) {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.setPowerSaveIdleTimeoutSec === "function" && Number.isFinite(Number(stage1Sec))) {
      b.setPowerSaveIdleTimeoutSec(Number(stage1Sec));
    }
    if (typeof b.setPowerSaveConfig === "function") {
      b.setPowerSaveConfig(Boolean(keepScreenOn), Boolean(autoPowerSave));
    } else if (typeof b.setKeepScreenOn === "function") {
      b.setKeepScreenOn(Boolean(keepScreenOn));
    }
  } catch (e) {}
}

export function syncNativeTimerActive(timerActive = false) {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.setTimerActive === "function") {
      b.setTimerActive(Boolean(timerActive));
    }
  } catch (e) {}
}

export function syncNativeUserInteraction() {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.reportUserInteraction === "function") {
      b.reportUserInteraction();
    }
  } catch (e) {}
}

export function syncNativeSyncInProgress(inProgress = false) {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.setSyncInProgress === "function") {
      b.setSyncInProgress(Boolean(inProgress));
    }
  } catch (e) {}
}

export function syncNativeScreenDim(dimmed = false) {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.setScreenDim === "function") {
      b.setScreenDim(Boolean(dimmed));
    }
  } catch (e) {}
}

export function triggerNativeTimer(seconds, label, kind = "rest") {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  const safeSec = Math.max(0, Math.round(Number(seconds) || 0));
  if (safeSec <= 0) return;
  const safeLabel = label || (kind === "work" ? "수행" : "휴식");
  try {
    if (typeof b.startTimerWithKind === "function") {
      b.startTimerWithKind(safeSec, safeLabel, kind);
    } else if (typeof b.startRestTimer === "function") {
      b.startRestTimer(safeSec, safeLabel);
    } else if (typeof b.startRestTimerNotification === "function") {
      b.startRestTimerNotification(safeSec, safeLabel);
    }
  } catch (e) {}
}

export function cancelNativeTimer() {
  if (!hasAndroidBridge()) return;
  const b = window.AndroidBridge;
  try {
    if (typeof b.cancelRestTimer === "function") {
      b.cancelRestTimer();
    } else if (typeof b.cancelRestTimerNotification === "function") {
      b.cancelRestTimerNotification();
    }
  } catch (e) {}
}

export function playTapSound(soundEnabled = true) {
  if (!soundEnabled) return;
  const played = playWebToneSequence(
    [{ freqStart: 660, freqEnd: 990, offset: 0, dur: 0.042 }],
    0.12
  );
  if (!played && hasAndroidBridge()) {
    const b = window.AndroidBridge;
    try {
      if (typeof b.playClickSound === "function") {
        b.playClickSound();
      }
    } catch (e) {}
  }
}

/**
 * Legacy alias retained for callers expecting triggerNativeHaptic — strictly sound-only (zero vibration).
 */
export function triggerNativeHaptic(soundEnabled = true) {
  playTapSound(soundEnabled);
}

export function playCountdownBeep(soundEnabled = true, isGo = false) {
  if (!soundEnabled) return;
  const freq = isGo ? 1046.5 : 660;
  const dur = isGo ? 0.16 : 0.08;
  const played = playWebToneSequence([{ freqStart: freq, offset: 0, dur }], 0.16);
  if (!played && hasAndroidBridge()) {
    const b = window.AndroidBridge;
    try {
      if (typeof b.playCountdownSound === "function") {
        b.playCountdownSound(Boolean(isGo));
      }
    } catch (e) {}
  }
}

export function playCompletionChime(soundEnabled = true) {
  if (!soundEnabled) return;
  const played = playWebToneSequence(
    [
      { freqStart: 880, offset: 0, dur: 0.18 },
      { freqStart: 1174.66, offset: 0.15, dur: 0.22 },
      { freqStart: 1318.51, offset: 0.31, dur: 0.30 }
    ],
    0.18
  );
  if (!played && hasAndroidBridge()) {
    const b = window.AndroidBridge;
    try {
      if (typeof b.playCompletionSound === "function") {
        b.playCompletionSound();
      }
    } catch (e) {}
  }
}

export function playRestCompleteSound(soundEnabled = true) {
  if (!soundEnabled) return;
  if (hasAndroidBridge()) {
    const b = window.AndroidBridge;
    try {
      if (typeof b.playRestCompleteSound === "function") {
        b.playRestCompleteSound();
        return;
      }
      if (typeof b.playCompletionSound === "function") {
        b.playCompletionSound();
        return;
      }
    } catch (e) {}
  }
  playWebToneSequence(
    [
      { freqStart: 783.99, offset: 0, dur: 0.11 },
      { freqStart: 987.77, offset: 0.1, dur: 0.11 },
      { freqStart: 1174.66, offset: 0.2, dur: 0.13 },
      { freqStart: 1567.98, offset: 0.32, dur: 0.28 }
    ],
    0.22
  );
}

export function triggerCompletionFeedback(soundEnabled = true) {
  playCompletionChime(soundEnabled);
}

export function triggerRestCompletionFeedback(soundEnabled = true) {
  playRestCompleteSound(soundEnabled);
}

export function hasRideMateBridge() {
  return hasAndroidBridge() && typeof window.AndroidBridge.openRideMate === "function";
}

export function buildRideMateIndoorUri(cyclingGuideText) {
  const raw = String(cyclingGuideText || "").trim();
  if (!raw) return "ridemate://indoor";
  const lower = raw.toLowerCase();
  const durMatch = raw.match(/(?:총\s*)?(\d{1,3})\s*(?:~\s*\d{1,3}\s*)?분/);
  let mins = durMatch ? Number(durMatch[1]) : 0;
  if (!Number.isFinite(mins) || mins <= 0) {
    if (lower.includes("인터벌") || lower.includes("vo2") || lower.includes("hiit")) mins = 20;
    else if (raw.includes("회복") || raw.includes("리커버리")) mins = 25;
    else if (lower.includes("z2") || raw.includes("지구력") || raw.includes("지방")) mins = 40;
    else mins = 30;
  }
  mins = Math.max(10, Math.min(120, Math.round(mins)));
  const snappedMin = mins <= 15 ? 10 : (mins >= 16 && mins <= 24 ? 20 : Math.round(mins / 10) * 10);
  let goal = "FAT_BURN";
  if (lower.includes("vo2") || lower.includes("hiit") || raw.includes("인터벌") || raw.includes("고강도")) goal = "VO2_MAX";
  else if (lower.includes("threshold") || raw.includes("역치")) goal = "THRESHOLD";
  else if (lower.includes("sweet") || lower.includes("sst") || raw.includes("스위트스팟")) goal = "SWEET_SPOT";
  else if (raw.includes("회복") || raw.includes("리커버리") || lower.includes("z1")) goal = "RECOVERY";
  else if (raw.includes("지방") || lower.includes("fat")) goal = "FAT_BURN";
  else if (lower.includes("z2") || raw.includes("유산소") || raw.includes("지구력")) goal = "ENDURANCE";
  return `ridemate://indoor?mode=workout&goal=${encodeURIComponent(goal)}&minutes=${encodeURIComponent(snappedMin)}&source=workout_companion`;
}

export function openRideMateFromApp(cyclingGuideText, storeRef) {
  if (!hasRideMateBridge()) return false;
  const uri = buildRideMateIndoorUri(cyclingGuideText);
  let logJson = null;
  try {
    let payload = null;
    if (storeRef && typeof storeRef.buildWorkoutLogPayload === "function") {
      payload = storeRef.buildWorkoutLogPayload();
    } else if (typeof window !== "undefined" && typeof window.__workoutCompanionBuildLog === "function") {
      payload = window.__workoutCompanionBuildLog();
    }
    if (payload) {
      const serialized = JSON.stringify(payload);
      const byteLen = typeof TextEncoder !== "undefined"
        ? new TextEncoder().encode(serialized).length
        : serialized.length * 2;
      if (serialized && byteLen <= 200000) logJson = serialized;
    }
  } catch (e) {}
  try {
    window.AndroidBridge.openRideMate(uri, logJson);
    return true;
  } catch (e) {
    return false;
  }
}
