/**
 * Central state store, localStorage v9 persistence (with v8 migration),
 * midnight rollover protection, and planned-sets reconciliation.
 */
import { getTodayStr, getWorkoutDateStr, addDaysLocal, parseLocalDateNoon } from "./date.mjs";
import { EXERCISES, getAllExercises, isWarmupOrStretch, resolveExerciseId, getLegacyAliasForNewId, findPainAlertAlternative, getExerciseTags, getExerciseEffect, matchesTagFilter, isEquipmentExcluded } from "./data.mjs";
import { pickModeConversionTarget } from "./swapEngine.mjs";
import { buildHomeGoalPlan } from "./homePlanEngine.mjs";
import { calculateWorkoutMetrics } from "./metrics.mjs";
import { createIssueReportStore } from "./issueReports.mjs";

const STORAGE_KEY_V9 = "workout_companion_state_v9";
const STORAGE_KEY_V8 = "workout_companion_state_v8";
const DEFAULT_GAS_URL =
  "https://script.google.com/macros/s/AKfycbx_G6I87XVRA3LaP1vUOvn_wHHKPc8vZ4QF-dPj8uVwl6p-Phl9kGGnhgOiUc1MmgzH/exec";
const DEFAULT_STRETCH_ROTATION = [
  ["home_smr_glute", "home_smr_thoracic"],
  ["home_smr_suboccipital", "home_smr_chest_open"]
];

export function getDefaultStretchRotationIds(dateStr = getWorkoutDateStr()) {
  const dayNum = Math.floor(parseLocalDateNoon(dateStr).getTime() / 86400000);
  const idx = ((dayNum % DEFAULT_STRETCH_ROTATION.length) + DEFAULT_STRETCH_ROTATION.length) % DEFAULT_STRETCH_ROTATION.length;
  return DEFAULT_STRETCH_ROTATION[idx].slice();
}

const VALID_NEXT_DAY_MODES = ["home_30", "home_15", "gym", "riding_focus"];

/**
 * Normalizes a history entry so it always stores `exercises` only (stripping legacy duplicate `items`),
 * while preserving backward-compatible reading from `entry.items` when `entry.exercises` is absent.
 */
export function normalizeHistoryEntry(entry) {
  if (!entry || typeof entry !== "object") return entry;
  const exList = Array.isArray(entry.exercises)
    ? entry.exercises
    : Array.isArray(entry.items)
      ? entry.items
      : [];
  const normalized = Object.assign({}, entry, { exercises: exList });
  delete normalized.items;
  return normalized;
}

/**
 * Normalizes `nextDayPlan` and automatically resets expired reservations (`targetDate < today`)
 * so stale past dates do not linger in state or Drive sync files.
 */
export function normalizeNextDayPlan(plan, today = getWorkoutDateStr()) {
  if (!plan || typeof plan !== "object") {
    return { mode: null, targetDate: "", note: "", updatedAt: "" };
  }
  const rawDate = typeof plan.targetDate === "string" ? plan.targetDate.trim() : "";
  if (rawDate && today && rawDate < today) {
    return { mode: null, targetDate: "", note: "", updatedAt: "" };
  }
  const mode = VALID_NEXT_DAY_MODES.includes(plan.mode) ? plan.mode : null;
  const note = typeof plan.note === "string" ? plan.note : "";
  const updatedAt = typeof plan.updatedAt === "string" ? plan.updatedAt : "";
  return {
    mode,
    targetDate: rawDate || (mode ? addDaysLocal(today, 1) : ""),
    note,
    updatedAt
  };
}

function loadSavedRaw(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (!storage) return null;
  try {
    const rawV9 = storage.getItem(STORAGE_KEY_V9);
    if (rawV9) return JSON.parse(rawV9);
    const rawV8 = storage.getItem(STORAGE_KEY_V8);
    if (rawV8) return JSON.parse(rawV8);
  } catch (e) {}
  return null;
}

export function createStore(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  const saved = loadSavedRaw(storage);
  const today = getWorkoutDateStr();

  const state = {
    activeTab: (saved && saved.activeTab) || "today", // "today" | "stretch" | "catalog" | "sync"
    todayScreen: "dashboard", // "dashboard" | "card"
    todayCardIndex: 0,
    stretchScreen: "dashboard", // "dashboard" | "card"
    stretchCardIndex: 0,
    cardScope: "strength", // "strength" | "stretch"
    mode: (saved && saved.mode) || "home", // "home" | "gym" | "all"
    preset: (saved && saved.preset) || "all_catalog",
    searchQuery: "",
    catalogFilter: (saved && saved.catalogFilter) || "all", // "all" | "like" | "dislike" | "completed"
    soundEnabled: saved && typeof saved.soundEnabled === "boolean" ? saved.soundEnabled : true,
    autoPowerSave: saved && typeof saved.autoPowerSave === "boolean" ? saved.autoPowerSave : true,
    idleBlackoutSec: saved && typeof saved.idleBlackoutSec === "number" ? saved.idleBlackoutSec : 300,
    autoDetectMissingImage: saved && typeof saved.autoDetectMissingImage === "boolean" ? saved.autoDetectMissingImage : true,
    weightStepKg: saved && typeof saved.weightStepKg === "number" ? saved.weightStepKg : 2,
    autoCompleteWorkTimer: saved && typeof saved.autoCompleteWorkTimer === "boolean" ? saved.autoCompleteWorkTimer : false,
    bilateralWorkTimer: saved && typeof saved.bilateralWorkTimer === "boolean" ? saved.bilateralWorkTimer : true,
    homePlanDurationMin: saved && [15, 30, 45].includes(Number(saved.homePlanDurationMin)) ? Number(saved.homePlanDurationMin) : 30,
    homePlanUndoBackup:
      saved && saved.homePlanUndoBackup && typeof saved.homePlanUndoBackup === "object" && saved.homePlanUndoBackup.date === today
        ? saved.homePlanUndoBackup
        : null,
    homePlanShuffleCount: saved && typeof saved.homePlanShuffleCount === "number" ? saved.homePlanShuffleCount : 0,
    customExercises: Array.isArray(saved && saved.customExercises) ? saved.customExercises : [],
    todayRoutine: (saved && saved.todayRoutine) || null,
    latestDriveRoutine: (saved && saved.latestDriveRoutine) || null,
    extraTodayIds: Array.isArray(saved && saved.extraTodayIds) ? saved.extraTodayIds : [],
    extraStretchIds: Array.isArray(saved && saved.extraStretchIds) ? saved.extraStretchIds : [],
    workoutExtra: (saved && saved.workoutExtra) || null,
    wellness: (saved && saved.wellness) || null,
    metrics: (saved && saved.metrics) || null,
    bodyCondition:
      saved && saved.bodyCondition && typeof saved.bodyCondition === "object"
        ? {
            status: saved.bodyCondition.status === "pain" && Array.isArray(saved.bodyCondition.painAreas) && saved.bodyCondition.painAreas.length > 0 ? "pain" : "ok",
            painAreas: Array.isArray(saved.bodyCondition.painAreas) ? saved.bodyCondition.painAreas.slice() : [],
            updatedAt: saved.bodyCondition.updatedAt || ""
          }
        : { status: "ok", painAreas: [], updatedAt: "" },
    nextDayPlan: normalizeNextDayPlan(saved && saved.nextDayPlan, today),
    manualRidingLog:
      saved && saved.manualRidingLog && typeof saved.manualRidingLog === "object" && saved.manualRidingLog.date
        ? {
            date: saved.manualRidingLog.date,
            type: saved.manualRidingLog.type === "outdoor" ? "outdoor" : "indoor",
            durationMin: Math.max(1, Math.min(600, Math.round(Number(saved.manualRidingLog.durationMin) || 45))),
            zone: ["Z1", "Z2", "Z3", "Z4"].includes(saved.manualRidingLog.zone) ? saved.manualRidingLog.zone : "Z2",
            updatedAt: saved.manualRidingLog.updatedAt || ""
          }
        : null,
    history: Array.isArray(saved && saved.history) ? saved.history.map(normalizeHistoryEntry) : [],
    dislikedExercises: Array.isArray(saved && saved.dislikedExercises) ? saved.dislikedExercises.slice() : [],
    gasUrl: (saved && saved.gasUrl) || DEFAULT_GAS_URL,
    lastSyncAt: (saved && saved.lastSyncAt) || "",
    pendingSync: Boolean(saved && saved.pendingSync),
    records: (saved && saved.records && typeof saved.records === "object" && !Array.isArray(saved.records)) ? saved.records : {},
    sessionDate: (saved && saved.sessionDate) || today,
    interactedDate: (saved && saved.interactedDate) || ""
  };

  function syncDislikedList() {
    const set = new Set();
    Object.keys(state.records || {}).forEach(k => {
      if (state.records[k] && state.records[k].preference === "dislike") {
        set.add(resolveExerciseId(k));
      }
    });
    state.dislikedExercises = [...set];
    return state.dislikedExercises;
  }
  // Hydrate initial dislikedExercises from both saved array & records
  if (Array.isArray(state.dislikedExercises)) {
    state.dislikedExercises.forEach(id => {
      const resId = resolveExerciseId(id);
      if (!resId) return;
      if (!state.records[resId]) {
        state.records[resId] = { sets: [], isCompleted: false, rpe: null, preference: "dislike", preferenceNote: "", lastUpdatedDate: "" };
      } else if (!state.records[resId].preference) {
        state.records[resId].preference = "dislike";
      }
    });
  }
  syncDislikedList();

  // Validate preset id against known catalog & tag filter presets
  if (
    ![
      "all_catalog",
      "today_ai",
      "warmup",
      "upper_core",
      "lower_core",
      "riding_recovery",
      "custom",
      "tag_quiet",
      "tag_riding",
      "tag_posture",
      "tag_joint_safe"
    ].includes(state.preset)
  ) {
    state.preset = "all_catalog";
  }

  function persistState() {
    if (!storage) return;
    try {
      storage.setItem(
        STORAGE_KEY_V9,
        JSON.stringify({
          activeTab: state.activeTab,
          mode: state.mode,
          preset: state.preset,
          catalogFilter: state.catalogFilter,
          soundEnabled: state.soundEnabled,
          autoPowerSave: state.autoPowerSave,
          idleBlackoutSec: state.idleBlackoutSec,
          autoDetectMissingImage: state.autoDetectMissingImage,
          weightStepKg: state.weightStepKg,
          autoCompleteWorkTimer: state.autoCompleteWorkTimer,
          bilateralWorkTimer: state.bilateralWorkTimer,
          homePlanDurationMin: state.homePlanDurationMin,
          homePlanUndoBackup: state.homePlanUndoBackup,
          homePlanShuffleCount: state.homePlanShuffleCount,
          gasUrl: state.gasUrl,
          lastSyncAt: state.lastSyncAt,
          pendingSync: state.pendingSync,
          records: state.records,
          sessionDate: state.sessionDate,
          interactedDate: state.interactedDate,
          history: state.history,
          customExercises: state.customExercises,
          todayRoutine: state.todayRoutine,
          latestDriveRoutine: state.latestDriveRoutine,
          extraTodayIds: state.extraTodayIds,
          extraStretchIds: state.extraStretchIds,
          workoutExtra: state.workoutExtra,
          wellness: state.wellness,
          metrics: state.metrics,
          bodyCondition: state.bodyCondition,
          nextDayPlan: state.nextDayPlan,
          manualRidingLog: state.manualRidingLog,
          dislikedExercises: state.dislikedExercises
        })
      );
    } catch (e) {}
  }

  function setExercisePreference(exId, nextPref) {
    if (!exId) return false;
    const resId = resolveExerciseId(exId);
    const all = getAllExercises(state.customExercises);
    const ex = all.find(x => x.id === resId) || { id: resId };
    const rec = getRecord(ex);
    rec.preference = nextPref || null;
    syncDislikedList();
    markPendingSync();
    persistState();
    return rec.preference === "dislike";
  }

  function resetExerciseCompletion(newDate = getWorkoutDateStr()) {
    if (!state.records) state.records = {};
    Object.keys(state.records).forEach(k => {
      const r = state.records[k];
      if (r && typeof r === "object") {
        r.isCompleted = false;
        r.skipped = false;
        r.rpe = null;
        if (Array.isArray(r.sets)) {
          r.sets.forEach(s => { s.done = false; });
        }
      }
    });
    state.extraTodayIds = [];
    state.extraStretchIds = [];
    state.homePlanUndoBackup = null;
    state.homePlanShuffleCount = 0;
    if (state.latestDriveRoutine && state.latestDriveRoutine.date && state.latestDriveRoutine.date !== newDate) {
      state.latestDriveRoutine = null;
    }
    state.todayCardIndex = 0;
    state.stretchCardIndex = 0;
    state.sessionDate = newDate;
    state.bodyCondition = { status: "ok", painAreas: [], updatedAt: "" };
    state.nextDayPlan = normalizeNextDayPlan(state.nextDayPlan, newDate);
    if (state.todayRoutine && typeof state.todayRoutine === "object") {
      delete state.todayRoutine.quickBackup;
      delete state.todayRoutine.modeBackup;
    }
    persistState();
  }

  function setBodyCondition(painAreas = []) {
    const clean = Array.isArray(painAreas) ? [...new Set(painAreas.filter(Boolean))] : [];
    state.bodyCondition = {
      status: clean.length > 0 ? "pain" : "ok",
      painAreas: clean,
      updatedAt: new Date().toISOString()
    };
    markUserInteractedToday();
    persistState();
    return state.bodyCondition;
  }

  /**
   * Detects calendar date change both at startup AND if the app stays open across midnight.
   * Returns true if a rollover reset occurred.
   */
  function ensureCurrentSessionDate(currentToday = getTodayStr()) {
    if (state.sessionDate && state.sessionDate !== currentToday) {
      resetExerciseCompletion(currentToday);
      return true;
    }
    state.sessionDate = currentToday;
    const prevPlan = state.nextDayPlan;
    const normPlan = normalizeNextDayPlan(prevPlan, currentToday);
    if (!prevPlan || prevPlan.mode !== normPlan.mode || prevPlan.targetDate !== normPlan.targetDate || prevPlan.note !== normPlan.note) {
      state.nextDayPlan = normPlan;
      persistState();
    }
    return false;
  }

  function markUserInteractedToday(currentToday = getTodayStr()) {
    state.sessionDate = currentToday;
    state.interactedDate = currentToday;
    state.pendingSync = true;
  }

  function markPendingSync() {
    state.pendingSync = true;
    persistState();
  }

  function clearPendingSync() {
    state.pendingSync = false;
    persistState();
  }

  /**
   * Retrieves and reconciles an exercise record so plannedSets & new-day reps
   * never stay permanently stale while preserving progressive-overload weightKg & preferences.
   */
  function getRecord(ex, currentToday = getTodayStr()) {
    if (!ex || !ex.id) return { sets: [], isCompleted: false, rpe: null, preference: null, preferenceNote: "" };
    const isStretch = isWarmupOrStretch(ex);
    const targetSets = Math.max(1, Number(ex.defaultSets) || (isStretch ? 2 : 3));
    const targetReps = ex.defaultReps || (isStretch ? "30초" : "10회");
    const fallbackWeight = isStretch ? 0 : (typeof ex.defaultWeightKg === "number" ? ex.defaultWeightKg : 0);

    let rec = state.records[ex.id];
    if (!rec) {
      const legacyId = getLegacyAliasForNewId(ex.id);
      const legacyRec = legacyId && state.records[legacyId];
      if (legacyRec && Array.isArray(legacyRec.sets) && legacyRec.sets.length > 0) {
        rec = {
          sets: legacyRec.sets.map(s => ({
            weightKg: s.weightKg != null ? s.weightKg : fallbackWeight,
            reps: s.reps || targetReps,
            done: legacyRec.lastUpdatedDate === currentToday ? !!s.done : false
          })),
          isCompleted: legacyRec.lastUpdatedDate === currentToday ? !!legacyRec.isCompleted : false,
          rpe: legacyRec.lastUpdatedDate === currentToday ? (legacyRec.rpe ?? null) : null,
          preference: legacyRec.preference || null,
          preferenceNote: legacyRec.preferenceNote || "",
          lastUpdatedDate: legacyRec.lastUpdatedDate || ""
        };
        state.records[ex.id] = rec;
      }
    }
    if (!rec || !Array.isArray(rec.sets) || rec.sets.length === 0) {
      const sets = [];
      for (let i = 0; i < targetSets; i++) {
        sets.push({ weightKg: fallbackWeight, reps: targetReps, done: false });
      }
      rec = {
        sets,
        isCompleted: false,
        skipped: false,
        rpe: null,
        preference: (rec && rec.preference) || null,
        preferenceNote: (rec && rec.preferenceNote) || "",
        lastUpdatedDate: ""
      };
      state.records[ex.id] = rec;
      return rec;
    }

    const doneCount = rec.sets.filter(s => s && s.done).length;

    // On a new untouched day, align target reps & routine-prescribed weight cleanly to today's prescription
    if (doneCount === 0 && !rec.isCompleted && rec.lastUpdatedDate !== currentToday) {
      rec.sets.forEach(s => {
        s.reps = targetReps;
        if (typeof ex.routineWeightKg === "number") {
          s.weightKg = ex.routineWeightKg;
        } else if (s.weightKg == null || (s.weightKg === 0 && fallbackWeight > 0)) {
          s.weightKg = fallbackWeight;
        }
      });
    }

    // Reconcile set count with current routine prescription without wiping completed sets
    if (rec.sets.length < targetSets) {
      const sample = rec.sets[rec.sets.length - 1] || { weightKg: fallbackWeight, reps: targetReps };
      while (rec.sets.length < targetSets) {
        rec.sets.push({
          weightKg: sample.weightKg != null ? sample.weightKg : fallbackWeight,
          reps: sample.reps || targetReps,
          done: false
        });
      }
      if (rec.isCompleted) rec.isCompleted = rec.sets.every(s => s.done);
    } else if (rec.sets.length > targetSets && doneCount <= targetSets && !rec.isCompleted) {
      // Drop trailing unchecked sets to match plannedSets
      while (rec.sets.length > targetSets && !rec.sets[rec.sets.length - 1].done) {
        rec.sets.pop();
      }
      if (rec.sets.length > 0 && rec.sets.every(s => s.done)) {
        rec.isCompleted = true;
      }
    }

    if (isStretch) {
      rec.rpe = null;
      rec.sets.forEach(s => {
        if (s) s.weightKg = 0;
      });
    }

    return rec;
  }

  function resolveSpecToExercise(it, all) {
    if (!it || !it.id) return null;
    const resolvedId = resolveExerciseId(it.id);
    const found = all.find(x => x.id === resolvedId);
    const hasRoutineWeight = typeof it.weightKg === "number";
    const isFoundStretch = found ? isWarmupOrStretch(found) : false;
    if (found) {
      return Object.assign({}, found, {
        defaultSets: it.sets || found.defaultSets,
        defaultReps: it.reps || found.defaultReps,
        defaultWeightKg: isFoundStretch ? 0 : (hasRoutineWeight ? it.weightKg : found.defaultWeightKg),
        routineWeightKg: isFoundStretch ? null : (hasRoutineWeight ? it.weightKg : null),
        restSec: it.restSec || found.restSec || (isFoundStretch ? 15 : 60),
        reason: it.reason || "",
        isExtra: !!it.isExtra,
        extraReason: it.extraReason || "",
        swappedFrom: it.swappedFrom || null,
        swapReason: it.swapReason || null,
        undoItem: it.undoItem || null,
        doneOffsetSets: it.doneOffsetSets || 0,
        isProgression: Boolean(it.isProgression),
        progressionBadge: typeof it.progressionBadge === "string" ? it.progressionBadge.trim() : "",
        targetRpe: it.targetRpe != null ? String(it.targetRpe).trim() : "",
        ...(it.isDefaultCare ? { isDefaultCare: true } : {})
      });
    }
    const isUnknownStretch = isWarmupOrStretch({ id: resolvedId, category: it.category || "" });
    return {
      id: resolvedId,
      name: it.label || it.name || resolvedId,
      mode: (state.todayRoutine && state.todayRoutine.mode) || "home",
      category: it.category || (isUnknownStretch ? "웜업·이완" : "근력"),
      equipment: it.equipment || "맨몸/소도구",
      targetMuscle: it.targetMuscle || "전신",
      defaultSets: it.sets || (isUnknownStretch ? 2 : 3),
      defaultReps: it.reps || (isUnknownStretch ? "30초" : "10회"),
      defaultWeightKg: isUnknownStretch ? 0 : (hasRoutineWeight ? it.weightKg : 0),
      routineWeightKg: isUnknownStretch ? null : (hasRoutineWeight ? it.weightKg : null),
      restSec: it.restSec || (isUnknownStretch ? 15 : 60),
      reason: it.reason || "",
      isExtra: !!it.isExtra,
      extraReason: it.extraReason || "",
      swappedFrom: it.swappedFrom || null,
      swapReason: it.swapReason || null,
      undoItem: it.undoItem || null,
      doneOffsetSets: it.doneOffsetSets || 0,
      isProgression: Boolean(it.isProgression),
      progressionBadge: typeof it.progressionBadge === "string" ? it.progressionBadge.trim() : "",
      targetRpe: it.targetRpe != null ? String(it.targetRpe).trim() : "",
      ...(it.isDefaultCare ? { isDefaultCare: true } : {})
    };
  }

  function collectResolvedList(specs, extraIds = [], all = getAllExercises(state.customExercises)) {
    const list = [];
    const seen = new Set();
    const pushSpec = it => {
      const ex = resolveSpecToExercise(it, all);
      if (!ex || seen.has(ex.id)) return;
      seen.add(ex.id);
      list.push(ex);
    };
    if (Array.isArray(specs)) specs.forEach(pushSpec);
    if (Array.isArray(extraIds)) extraIds.forEach(eid => pushSpec({ id: eid }));
    return list;
  }

  function getTodayStrengthExercises() {
    const all = getAllExercises(state.customExercises);
    const hasItems = Boolean(state.todayRoutine && Array.isArray(state.todayRoutine.items) && state.todayRoutine.items.length > 0);
    const baseSpecs = hasItems
      ? state.todayRoutine.items
      : all.filter(x => x.mode === "home" && !isWarmupOrStretch(x)).slice(0, 6).map(x => ({ id: x.id }));
    return collectResolvedList(baseSpecs, state.extraTodayIds || [], all).filter(ex => !isWarmupOrStretch(ex));
  }

  function resolveStretchState() {
    const all = getAllExercises(state.customExercises);
    const seen = new Set();
    const explicitList = [];
    const pushIfStretch = it => {
      const ex = resolveSpecToExercise(it, all);
      if (!ex || !isWarmupOrStretch(ex) || seen.has(ex.id)) return;
      seen.add(ex.id);
      explicitList.push(ex);
    };
    if (state.todayRoutine && Array.isArray(state.todayRoutine.stretchItems)) {
      state.todayRoutine.stretchItems.forEach(pushIfStretch);
    }
    if (state.todayRoutine && Array.isArray(state.todayRoutine.items)) {
      state.todayRoutine.items.forEach(pushIfStretch);
    }
    (state.extraStretchIds || []).forEach(eid => pushIfStretch({ id: eid }));
    (state.extraTodayIds || []).forEach(eid => pushIfStretch({ id: eid }));

    if (explicitList.length > 0) {
      return { items: explicitList, isDefaultFallback: false };
    }

    const routineDate = (state.todayRoutine && state.todayRoutine.date) || state.sessionDate || getWorkoutDateStr();
    const rotIds = getDefaultStretchRotationIds(routineDate);
    const fallbackList = [];
    rotIds.forEach(rid => {
      const ex = resolveSpecToExercise(
        { id: rid, reason: "기본 허리·거북목 케어 로테이션", isDefaultCare: true },
        all
      );
      if (ex && !seen.has(ex.id)) {
        seen.add(ex.id);
        fallbackList.push(ex);
      }
    });
    return { items: fallbackList, isDefaultFallback: true };
  }

  function getTodayStretchExercises() {
    return resolveStretchState().items;
  }

  function isUsingDefaultStretchFallback() {
    return resolveStretchState().isDefaultFallback;
  }

  function getTodayRoutineExercises(scope = "all") {
    if (scope === "strength") return getTodayStrengthExercises();
    if (scope === "stretch") return getTodayStretchExercises();
    const all = getAllExercises(state.customExercises);
    const hasItems = Boolean(state.todayRoutine && Array.isArray(state.todayRoutine.items) && state.todayRoutine.items.length > 0);
    const baseSpecs = hasItems
      ? state.todayRoutine.items
      : all.filter(x => x.mode === "home").slice(0, 7).map(x => ({ id: x.id }));
    return collectResolvedList(baseSpecs, state.extraTodayIds || [], all);
  }

  function getAllTodayCombinedExercises({ includeDefaultStretchIfInteracted = false } = {}) {
    const hasExplicitItems = Boolean(state.todayRoutine && Array.isArray(state.todayRoutine.items) && state.todayRoutine.items.length > 0);
    const baseList = hasExplicitItems ? getTodayRoutineExercises("all") : getTodayStrengthExercises();
    const stretchRes = resolveStretchState();
    const seen = new Set(baseList.map(x => x.id));
    const combined = [...baseList];
    const todayDate = getWorkoutDateStr();

    stretchRes.items.forEach(ex => {
      if (seen.has(ex.id)) return;
      if (stretchRes.isDefaultFallback && includeDefaultStretchIfInteracted) {
        const rawRec = state.records && state.records[ex.id];
        const interacted = Boolean(
          rawRec &&
            rawRec.lastUpdatedDate === todayDate &&
            (rawRec.isCompleted || rawRec.skipped || (Array.isArray(rawRec.sets) && rawRec.sets.some(s => s && s.done)))
        );
        if (!interacted) return;
      }
      seen.add(ex.id);
      combined.push(ex);
    });
    return combined;
  }

  function getStrengthEstimatedMinutes() {
    const strength = getTodayStrengthExercises();
    const hero = state.todayRoutine;
    if (hero && Number.isFinite(Number(hero.estimatedMinutes)) && Number(hero.estimatedMinutes) > 0 && !isQuickModeActive()) {
      const rawCount = Array.isArray(hero.items) ? hero.items.length : strength.length;
      const separatedStretchCount = Math.max(0, rawCount - strength.length);
      if (separatedStretchCount > 0 && (!Array.isArray(hero.stretchItems) || hero.stretchItems.length === 0)) {
        return Math.max(10, Math.round(Number(hero.estimatedMinutes) - separatedStretchCount * 3));
      }
      return Math.round(Number(hero.estimatedMinutes));
    }
    if (hero && isQuickModeActive() && Number(hero.estimatedMinutes) > 0) {
      return Math.round(Number(hero.estimatedMinutes));
    }
    const activeSets = strength.reduce((acc, ex) => {
      const r = getRecord(ex);
      if (r.skipped) return acc;
      return acc + (Array.isArray(r.sets) ? r.sets.length : (ex.defaultSets || 3));
    }, 0);
    return Math.max(10, Math.round(activeSets * 1.9));
  }

  function getActiveCardScope() {
    if (state.activeTab === "stretch") return "stretch";
    if (state.activeTab === "today") return "strength";
    return state.cardScope === "stretch" ? "stretch" : "strength";
  }

  function getCardExercises(scope = getActiveCardScope()) {
    return scope === "stretch" ? getTodayStretchExercises() : getTodayStrengthExercises();
  }

  function getActiveCardIndex(scope = getActiveCardScope()) {
    const items = getCardExercises(scope);
    const raw = scope === "stretch" ? (Number(state.stretchCardIndex) || 0) : (Number(state.todayCardIndex) || 0);
    if (!items.length) return 0;
    return Math.max(0, Math.min(items.length - 1, raw));
  }

  function setActiveCardIndex(idx, scope = getActiveCardScope()) {
    const clean = Math.max(0, Number(idx) || 0);
    if (scope === "stretch") state.stretchCardIndex = clean;
    else state.todayCardIndex = clean;
    return clean;
  }

  function toRoutineSpecItem(x, isStretchItem = isWarmupOrStretch(x)) {
    return {
      id: x.id,
      label: x.name,
      sets: x.defaultSets,
      reps: x.defaultReps,
      weightKg: isStretchItem ? undefined : (typeof x.defaultWeightKg === "number" ? x.defaultWeightKg : undefined),
      restSec: x.restSec || (isStretchItem ? 15 : 60),
      reason: x.reason || "",
      ...(x.isProgression ? { isProgression: true, progressionBadge: x.progressionBadge || "" } : {}),
      ...(x.targetRpe ? { targetRpe: x.targetRpe } : {}),
      ...(x.isExtra ? { isExtra: true, extraReason: x.extraReason || "" } : {})
    };
  }

  function ensureMaterializedStretchRoutine() {
    if (!state.todayRoutine) {
      ensureMaterializedRoutine();
    }
    if (!Array.isArray(state.todayRoutine.stretchItems) || state.todayRoutine.stretchItems.length === 0) {
      const legacyInItems = Array.isArray(state.todayRoutine.items)
        ? collectResolvedList(state.todayRoutine.items, []).filter(x => isWarmupOrStretch(x))
        : [];
      const curStretches = legacyInItems.length > 0 ? [] : getTodayStretchExercises();
      state.todayRoutine.stretchItems = curStretches.map(x => toRoutineSpecItem(x, true));
    }
    if (Array.isArray(state.extraStretchIds) && state.extraStretchIds.length > 0) {
      const existing = new Set(state.todayRoutine.stretchItems.map(it => resolveExerciseId(it && it.id)));
      const all = getAllExercises(state.customExercises);
      state.extraStretchIds.forEach(eid => {
        const resId = resolveExerciseId(eid);
        if (existing.has(resId)) return;
        const found = all.find(x => x.id === resId);
        if (found && isWarmupOrStretch(found)) {
          existing.add(resId);
          state.todayRoutine.stretchItems.push(toRoutineSpecItem(found, true));
        }
      });
      state.extraStretchIds = [];
    }
    return state.todayRoutine.stretchItems;
  }

  function addExerciseToTodayRoutine(exId, overrides = null) {
    const all = getAllExercises(state.customExercises);
    const resolvedExId = resolveExerciseId(exId);
    const ex = all.find(x => x.id === resolvedExId || x.id === exId);
    if (!ex) return -1;

    const isStretchTarget = isWarmupOrStretch(ex);
    const hasOverrides =
      overrides &&
      (overrides.sets != null ||
        overrides.reps != null ||
        overrides.weightKg != null ||
        overrides.isExtra != null ||
        overrides.extraReason != null);

    if (isStretchTarget) {
      const existingStretches = getTodayStretchExercises();
      const existingIdx = existingStretches.findIndex(x => x.id === ex.id);
      if (existingIdx !== -1 && !hasOverrides && !isUsingDefaultStretchFallback()) return existingIdx;

      const stretchArr = ensureMaterializedStretchRoutine();
      const nextSets = (overrides && Number(overrides.sets)) || ex.defaultSets || 2;
      const nextReps = (overrides && overrides.reps) || ex.defaultReps || "30초";
      const isExtra = overrides && overrides.isExtra !== undefined ? !!overrides.isExtra : true;
      const extraReason = (overrides && overrides.extraReason) || "";
      const newSpec = {
        id: ex.id,
        label: ex.name,
        sets: nextSets,
        reps: nextReps,
        restSec: ex.restSec || 15,
        reason: (overrides && overrides.reason) || (extraReason ? `${extraReason} 추가 이완` : "스트레칭 탭 추가 종목"),
        ...(isExtra ? { isExtra: true, extraReason: extraReason || "스트레칭 추가" } : {})
      };
      const idxInItems = Array.isArray(state.todayRoutine.items)
        ? state.todayRoutine.items.findIndex(it => resolveExerciseId(it && it.id) === ex.id)
        : -1;
      const idxInStretch = stretchArr.findIndex(it => resolveExerciseId(it && it.id) === ex.id);
      if (idxInStretch !== -1) {
        stretchArr[idxInStretch] = Object.assign({}, stretchArr[idxInStretch], newSpec);
      } else if (idxInItems !== -1) {
        state.todayRoutine.items[idxInItems] = Object.assign({}, state.todayRoutine.items[idxInItems], newSpec);
      } else {
        stretchArr.push(newSpec);
      }

      if (hasOverrides) {
        const curRec = state.records[ex.id];
        const shouldAppendBonus =
          Boolean(overrides && overrides.appendBonus) ||
          (curRec && (curRec.isCompleted || curRec.skipped) && Boolean(overrides && overrides.isExtra));
        if (shouldAppendBonus && curRec && Array.isArray(curRec.sets)) {
          const prevDone = curRec.sets.filter(s => s && s.done);
          const bonus = Array.from({ length: nextSets }, () => ({ weightKg: 0, reps: nextReps, done: false }));
          curRec.sets = [...prevDone, ...bonus];
          curRec.isCompleted = false;
          curRec.skipped = false;
          curRec.rpe = null;
          curRec.lastUpdatedDate = getWorkoutDateStr();
          const targetSlot =
            idxInStretch !== -1
              ? stretchArr[idxInStretch]
              : idxInItems !== -1
                ? state.todayRoutine.items[idxInItems]
                : stretchArr.find(it => resolveExerciseId(it && it.id) === ex.id);
          if (targetSlot) {
            targetSlot.sets = curRec.sets.length;
            targetSlot.reps = nextReps;
            targetSlot.isExtra = true;
            targetSlot.extraReason = extraReason ? `${extraReason} (+${nextSets}라운드 보너스)` : "보너스 라운드 추가";
          }
        } else if (!curRec || (!curRec.isCompleted && (!curRec.sets || curRec.sets.every(s => !s.done)))) {
          state.records[ex.id] = {
            sets: Array.from({ length: nextSets }, () => ({ weightKg: 0, reps: nextReps, done: false })),
            isCompleted: false,
            skipped: false,
            rpe: null,
            preference: (curRec && curRec.preference) || null,
            preferenceNote: (curRec && curRec.preferenceNote) || "",
            lastUpdatedDate: getWorkoutDateStr()
          };
        }
      }
      markUserInteractedToday();
      persistState();
      return getTodayStretchExercises().findIndex(x => x.id === ex.id);
    }

    const existingItems = getTodayRoutineExercises();
    const existingIdx = existingItems.findIndex(x => x.id === ex.id);

    if (existingIdx !== -1 && !hasOverrides) {
      return overrides && overrides.scope === "strength"
        ? getTodayStrengthExercises().findIndex(x => x.id === ex.id)
        : existingIdx;
    }

    if (!state.todayRoutine) {
      state.todayRoutine = {
        date: getWorkoutDateStr(),
        title: "오늘의 맞춤 운동 루틴",
        note: "사용자가 구성한 오늘의 루틴입니다.",
        mode: ex.mode || "home",
        items: existingItems.map(x => ({
          id: x.id,
          label: x.name,
          sets: x.defaultSets,
          reps: x.defaultReps,
          weightKg: typeof x.defaultWeightKg === "number" ? x.defaultWeightKg : undefined,
          restSec: x.restSec || 60,
          ...(x.isExtra ? { isExtra: true, extraReason: x.extraReason || "" } : {})
        }))
      };
    }

    const nextSets = (overrides && Number(overrides.sets)) || ex.defaultSets || 3;
    const nextReps = (overrides && overrides.reps) || ex.defaultReps || "10회";
    const nextWeight =
      overrides && overrides.weightKg != null && !Number.isNaN(Number(overrides.weightKg))
        ? Number(overrides.weightKg)
        : ex.defaultWeightKg;
    const isExtra = overrides && overrides.isExtra !== undefined ? !!overrides.isExtra : true;
    const extraReason = (overrides && overrides.extraReason) || "";

    const newSpec = {
      id: ex.id,
      label: ex.name,
      sets: nextSets,
      reps: nextReps,
      weightKg: typeof nextWeight === "number" ? nextWeight : undefined,
      restSec: ex.restSec || 60,
      reason: (overrides && overrides.reason) || (extraReason ? `${extraReason} 추가 운동` : "오늘 즉석 추가 종목"),
      ...(isExtra ? { isExtra: true, extraReason: extraReason || "직접 선택" } : {})
    };

    if (Array.isArray(state.todayRoutine.items)) {
      const idxInItems = state.todayRoutine.items.findIndex(it => resolveExerciseId(it && it.id) === ex.id);
      if (idxInItems !== -1) {
        state.todayRoutine.items[idxInItems] = Object.assign({}, state.todayRoutine.items[idxInItems], newSpec);
      } else {
        state.todayRoutine.items.push(newSpec);
      }
    } else {
      if (!Array.isArray(state.extraTodayIds)) state.extraTodayIds = [];
      if (!state.extraTodayIds.includes(ex.id)) state.extraTodayIds.push(ex.id);
    }

    if (hasOverrides) {
      const targetW = typeof nextWeight === "number" ? nextWeight : 0;
      const curRec = state.records[ex.id];
      const shouldAppendBonus =
        Boolean(overrides && overrides.appendBonus) ||
        (curRec && (curRec.isCompleted || curRec.skipped) && Boolean(overrides && overrides.isExtra));

      if (shouldAppendBonus && curRec && Array.isArray(curRec.sets)) {
        const prevCompletedSets = curRec.sets.filter(s => s && s.done);
        const bonusSets = [];
        for (let i = 0; i < nextSets; i++) {
          bonusSets.push({ weightKg: targetW, reps: nextReps, done: false });
        }
        curRec.sets = [...prevCompletedSets, ...bonusSets];
        curRec.isCompleted = false;
        curRec.skipped = false;
        curRec.lastUpdatedDate = getWorkoutDateStr();
        if (Array.isArray(state.todayRoutine.items)) {
          const itemSlot = state.todayRoutine.items.find(it => resolveExerciseId(it && it.id) === ex.id);
          if (itemSlot) {
            itemSlot.sets = curRec.sets.length;
            itemSlot.reps = nextReps;
            if (typeof targetW === "number") itemSlot.weightKg = targetW;
            itemSlot.isExtra = true;
            itemSlot.extraReason = extraReason ? `${extraReason} (+${nextSets}세트 보너스)` : "보너스 세트 추가";
          }
        }
      } else if (!curRec || (!curRec.isCompleted && (!curRec.sets || curRec.sets.every(s => !s.done)))) {
        const setsArr = [];
        for (let i = 0; i < nextSets; i++) {
          setsArr.push({ weightKg: targetW, reps: nextReps, done: false });
        }
        state.records[ex.id] = {
          sets: setsArr,
          isCompleted: false,
          skipped: false,
          rpe: null,
          preference: (curRec && curRec.preference) || null,
          preferenceNote: (curRec && curRec.preferenceNote) || "",
          lastUpdatedDate: getWorkoutDateStr()
        };
      }
    }

    markUserInteractedToday();
    persistState();
    return overrides && overrides.scope === "strength"
      ? getTodayStrengthExercises().findIndex(x => x.id === ex.id)
      : getTodayRoutineExercises().findIndex(x => x.id === ex.id);
  }

  function resolveScopedSlot(idx, scope = "all") {
    if (scope === "stretch") {
      const list = getTodayStretchExercises();
      if (idx < 0 || idx >= list.length) return null;
      const ex = list[idx];
      ensureMaterializedRoutine();
      const inStretchArr = Array.isArray(state.todayRoutine.stretchItems)
        ? state.todayRoutine.stretchItems.findIndex(it => resolveExerciseId(it && it.id) === ex.id)
        : -1;
      if (inStretchArr !== -1) {
        return { arr: state.todayRoutine.stretchItems, arrIdx: inStretchArr, ex, scope: "stretch" };
      }
      const inMainItems = Array.isArray(state.todayRoutine.items)
        ? state.todayRoutine.items.findIndex(it => resolveExerciseId(it && it.id) === ex.id)
        : -1;
      if (inMainItems !== -1) {
        return { arr: state.todayRoutine.items, arrIdx: inMainItems, ex, scope: "stretch" };
      }
      const sArr = ensureMaterializedStretchRoutine();
      const sIdx = sArr.findIndex(it => resolveExerciseId(it && it.id) === ex.id);
      if (sIdx !== -1) return { arr: sArr, arrIdx: sIdx, ex, scope: "stretch" };
      return null;
    }

    if (scope === "strength") {
      const list = getTodayStrengthExercises();
      if (idx < 0 || idx >= list.length) return null;
      const ex = list[idx];
      ensureMaterializedRoutine();
      const arrIdx = state.todayRoutine.items.findIndex(it => resolveExerciseId(it && it.id) === ex.id);
      if (arrIdx === -1) return null;
      return { arr: state.todayRoutine.items, arrIdx, ex, scope: "strength" };
    }

    const current = getTodayRoutineExercises();
    if (idx < 0 || idx >= current.length) return null;
    const arr = ensureMaterializedRoutine();
    if (idx < 0 || idx >= arr.length) return null;
    return { arr, arrIdx: idx, ex: current[idx], scope: "all" };
  }

  function removeExtraExercise(idx, scope = "all") {
    const slot = resolveScopedSlot(idx, scope);
    if (!slot || !slot.ex || !slot.ex.isExtra) return false;
    const ex = slot.ex;
    const rec = getRecord(ex);
    if (rec && rec.isCompleted) return false;

    slot.arr.splice(slot.arrIdx, 1);
    if (Array.isArray(state.extraTodayIds)) {
      state.extraTodayIds = state.extraTodayIds.filter(eid => resolveExerciseId(eid) !== ex.id);
    }
    if (Array.isArray(state.extraStretchIds)) {
      state.extraStretchIds = state.extraStretchIds.filter(eid => resolveExerciseId(eid) !== ex.id);
    }
    if (state.records && state.records[ex.id] && !state.records[ex.id].isCompleted) {
      const prevRec = state.records[ex.id];
      state.records[ex.id] = {
        sets: (prevRec.sets || []).map(s => ({
          weightKg: s.weightKg != null ? s.weightKg : 0,
          reps: s.reps || ex.defaultReps || "10회",
          done: false
        })),
        isCompleted: false,
        rpe: null,
        preference: prevRec.preference || null,
        preferenceNote: prevRec.preferenceNote || "",
        lastUpdatedDate: ""
      };
    }

    if (scope === "stretch") {
      const nextLen = getTodayStretchExercises().length;
      if (state.stretchCardIndex >= nextLen) state.stretchCardIndex = Math.max(0, nextLen - 1);
    } else {
      const nextLen = (scope === "strength" ? getTodayStrengthExercises() : getTodayRoutineExercises()).length;
      if (state.todayCardIndex >= nextLen) state.todayCardIndex = Math.max(0, nextLen - 1);
    }
    markUserInteractedToday();
    refreshMetrics();
    persistState();
    return true;
  }

  function ensureMaterializedRoutine() {
    const cur = getTodayRoutineExercises();
    if (!state.todayRoutine || !Array.isArray(state.todayRoutine.items) || state.todayRoutine.items.length === 0) {
      state.todayRoutine = {
        date: getWorkoutDateStr(),
        title: (state.todayRoutine && state.todayRoutine.title) || "오늘의 맞춤 운동 루틴",
        note: (state.todayRoutine && state.todayRoutine.note) || "",
        mode: (state.todayRoutine && state.todayRoutine.mode) || (cur[0] && cur[0].mode) || "home",
        items: cur.map(x => toRoutineSpecItem(x)),
        ...(state.todayRoutine && Array.isArray(state.todayRoutine.stretchItems)
          ? { stretchItems: state.todayRoutine.stretchItems.map(it => Object.assign({}, it)) }
          : {})
      };
      state.extraTodayIds = [];
    } else if (Array.isArray(state.extraTodayIds) && state.extraTodayIds.length > 0) {
      const existing = new Set(state.todayRoutine.items.map(it => resolveExerciseId(it && it.id)));
      const all = getAllExercises(state.customExercises);
      state.extraTodayIds.forEach(eid => {
        const resId = resolveExerciseId(eid);
        if (existing.has(resId)) return;
        const found = all.find(x => x.id === resId);
        if (found) {
          existing.add(resId);
          state.todayRoutine.items.push(toRoutineSpecItem(found));
        }
      });
      state.extraTodayIds = [];
    }
    return state.todayRoutine.items;
  }

  function replaceTodayRoutineExercise(idx, altId, swapReason = "variation", scope = "all") {
    const all = getAllExercises(state.customExercises);
    const resolvedAlt = resolveExerciseId(altId);
    const altEx = all.find(x => x.id === resolvedAlt);
    if (!altEx) return false;

    const slot = resolveScopedSlot(idx, scope);
    if (!slot) return false;
    const oldEx = slot.ex;
    if (oldEx && oldEx.id === altEx.id) return false;

    const prevItem = slot.arr[slot.arrIdx] || { id: oldEx.id, label: oldEx.name };

    // 1. Check partial set completion on old exercise & preserve it in state.records
    const todayDate = getWorkoutDateStr();
    const oldRec = getRecord(oldEx, todayDate);
    const oldDoneCount = Array.isArray(oldRec.sets) ? oldRec.sets.filter(s => s && s.done).length : 0;

    // 2. Determine optimal weight from prior history (or altEx defaults; always 0 for stretches)
    const isAltStretch = isWarmupOrStretch(altEx);
    const prevHist = getLastRecord(altEx.id, altEx.name, todayDate);
    let targetWeight = isAltStretch ? 0 : (typeof altEx.defaultWeightKg === "number" ? altEx.defaultWeightKg : null);
    if (!isAltStretch && prevHist && prevHist.data) {
      const histW = prevHist.data.actualWeightKg ?? prevHist.data.plannedWeightKg;
      if (typeof histW === "number" && histW > 0) targetWeight = histW;
    }

    const baseSets = altEx.defaultSets || (isAltStretch ? 2 : 3);
    const remainingSets = oldDoneCount > 0 ? Math.max(1, baseSets - oldDoneCount) : baseSets;
    const targetReps = (prevHist && prevHist.data && prevHist.data.plannedReps) || altEx.defaultReps || (isAltStretch ? "30초" : "10회");
    const originalId = prevItem.swappedFrom || prevItem.id;
    const undoItem = prevItem.undoItem ? Object.assign({}, prevItem.undoItem) : Object.assign({}, prevItem);
    const reasonTag =
      swapReason === "pain" ? "통증 안전 대체" : swapReason === "gym_switch" ? "장소·기구 전환" : "다른 자극 교체";

    slot.arr[slot.arrIdx] = {
      id: altEx.id,
      label: altEx.name,
      sets: remainingSets,
      reps: targetReps,
      weightKg: isAltStretch ? undefined : (typeof targetWeight === "number" ? targetWeight : undefined),
      restSec: altEx.restSec || (isAltStretch ? 15 : 60),
      reason: reasonTag,
      swappedFrom: originalId,
      swapReason,
      undoItem,
      doneOffsetSets: oldDoneCount
    };

    // Reconcile replacement record cleanly if not yet done today
    const curAltRec = state.records[altEx.id];
    const altAlreadyHasDoneToday = curAltRec && curAltRec.lastUpdatedDate === todayDate && curAltRec.sets && curAltRec.sets.some(s => s.done);
    if (!altAlreadyHasDoneToday) {
      const setsArr = [];
      for (let i = 0; i < remainingSets; i++) {
        setsArr.push({ weightKg: typeof targetWeight === "number" ? targetWeight : 0, reps: targetReps, done: false });
      }
      state.records[altEx.id] = {
        sets: setsArr,
        isCompleted: false,
        skipped: false,
        rpe: null,
        preference: (curAltRec && curAltRec.preference) || null,
        preferenceNote: (curAltRec && curAltRec.preferenceNote) || "",
        lastUpdatedDate: todayDate
      };
    }

    markUserInteractedToday();
    persistState();
    return true;
  }

  function undoRoutineSwap(idx, scope = "all") {
    const slot = resolveScopedSlot(idx, scope);
    if (!slot) return false;
    const item = slot.arr[slot.arrIdx];
    if (!item || !item.undoItem) return false;
    const restored = Object.assign({}, item.undoItem);
    delete restored.swappedFrom;
    delete restored.swapReason;
    delete restored.undoItem;
    delete restored.doneOffsetSets;
    slot.arr[slot.arrIdx] = restored;
    markUserInteractedToday();
    persistState();
    return true;
  }

  function getRoutineEffectiveMode() {
    const items = getTodayRoutineExercises();
    let gymCount = 0;
    let homeCount = 0;
    for (const ex of items) {
      if (isWarmupOrStretch(ex)) continue;
      if (ex.mode === "gym") gymCount++;
      else homeCount++;
    }
    if (gymCount > homeCount) return "gym";
    if (homeCount > gymCount) return "home";
    return (state.todayRoutine && state.todayRoutine.mode === "gym") ? "gym" : "home";
  }

  function toggleRoutineMode() {
    ensureMaterializedRoutine();
    const current = getTodayRoutineExercises();
    const curMode = getRoutineEffectiveMode();
    const targetMode = curMode === "gym" ? "home" : "gym";
    const todayDate = getWorkoutDateStr();

    const findItemSlotIdx = id => state.todayRoutine.items.findIndex(it => resolveExerciseId(it && it.id) === id);

    // Check if we can cleanly revert a prior mode conversion
    const backup = state.todayRoutine && state.todayRoutine.modeBackup;
    if (backup && backup.targetMode === curMode && backup.fromMode === targetMode && Array.isArray(backup.items)) {
      let revertedCount = 0;
      for (let i = 0; i < current.length; i++) {
        const ex = current[i];
        const rec = getRecord(ex, todayDate);
        if (rec.isCompleted || rec.skipped) continue;
        const slotIdx = findItemSlotIdx(ex.id);
        const spec = slotIdx >= 0 ? state.todayRoutine.items[slotIdx] : null;
        if (spec && spec.swapReason === "gym_switch" && spec.undoItem) {
          undoRoutineSwap(slotIdx);
          revertedCount++;
        }
      }
      state.todayRoutine.mode = targetMode;
      delete state.todayRoutine.modeBackup;
      markUserInteractedToday();
      persistState();
      return { convertedCount: revertedCount, targetMode, reverted: true };
    }

    const prevItemsSnapshot = state.todayRoutine.items.map(it => Object.assign({}, it));
    const usedIds = new Set();
    current.forEach(ex => {
      const rec = getRecord(ex, todayDate);
      if (rec.isCompleted || rec.skipped || isWarmupOrStretch(ex) || ex.mode === targetMode) {
        usedIds.add(ex.id);
      }
    });

    let convertedCount = 0;
    for (let i = 0; i < current.length; i++) {
      const ex = current[i];
      const rec = getRecord(ex, todayDate);
      if (rec.isCompleted || rec.skipped || isWarmupOrStretch(ex) || ex.mode === targetMode) continue;
      const targetEx = pickModeConversionTarget(ex, targetMode, usedIds, state.customExercises);
      if (targetEx && !usedIds.has(targetEx.id)) {
        const slotIdx = findItemSlotIdx(ex.id);
        if (slotIdx >= 0 && replaceTodayRoutineExercise(slotIdx, targetEx.id, "gym_switch")) {
          usedIds.add(targetEx.id);
          convertedCount++;
        }
      }
    }

    if (convertedCount === 0) {
      return { convertedCount: 0, targetMode: curMode, reverted: false };
    }

    state.todayRoutine.modeBackup = {
      fromMode: curMode,
      targetMode,
      items: prevItemsSnapshot
    };
    state.todayRoutine.mode = targetMode;
    markUserInteractedToday();
    persistState();
    return { convertedCount, targetMode, reverted: false };
  }

  function bulkReplacePainExercises(painAreas = [], scope = "strength") {
    if (!Array.isArray(painAreas) || painAreas.length === 0) return 0;
    ensureMaterializedRoutine();
    const current = getTodayRoutineExercises(scope);
    const todayDate = getWorkoutDateStr();
    const effMode = getRoutineEffectiveMode();
    const usedIds = new Set(current.map(x => x.id));
    let count = 0;
    for (let i = 0; i < current.length; i++) {
      const ex = current[i];
      const rec = getRecord(ex, todayDate);
      if (rec.isCompleted || rec.skipped) continue;
      const alt = findPainAlertAlternative(ex, painAreas);
      if (!alt || usedIds.has(alt.altId)) continue;
      const altMeta = getAllExercises(state.customExercises).find(x => x.id === resolveExerciseId(alt.altId));
      if (!altMeta || (!isWarmupOrStretch(altMeta) && altMeta.mode !== effMode)) continue;
      if (replaceTodayRoutineExercise(i, alt.altId, "pain", scope)) {
        usedIds.add(altMeta.id);
        count++;
      }
    }
    return count;
  }

  function isQuickModeActive() {
    return Boolean(state.todayRoutine && state.todayRoutine.quickBackup && Array.isArray(state.todayRoutine.quickBackup.items));
  }

  function toggleQuickMode() {
    ensureMaterializedRoutine();
    const todayDate = getWorkoutDateStr();
    const current = getTodayRoutineExercises();
    const itemsArr = state.todayRoutine.items;

    const findItemSlotIdx = id => itemsArr.findIndex(it => resolveExerciseId(it && it.id) === id);

    if (isQuickModeActive()) {
      const backup = state.todayRoutine.quickBackup;
      let restoredCount = 0;
      for (let i = 0; i < current.length; i++) {
        const ex = current[i];
        const rec = getRecord(ex, todayDate);
        if (rec.isCompleted || rec.skipped) continue;

        const byIdx = backup.items[i];
        const origSpec =
          byIdx && resolveExerciseId(byIdx.id) === ex.id
            ? byIdx
            : backup.items.find(b => resolveExerciseId(b && b.id) === ex.id);
        if (!origSpec || !origSpec.sets) continue;

        const doneCount = Array.isArray(rec.sets) ? rec.sets.filter(s => s && s.done).length : 0;
        const targetSets = Math.max(doneCount, Number(origSpec.sets) || 3);
        const slotIdx = findItemSlotIdx(ex.id);
        const it = slotIdx >= 0 ? itemsArr[slotIdx] : null;
        if (it && Number(it.sets) !== targetSets) {
          it.sets = targetSets;
          restoredCount++;
        }
        const sample = (rec.sets && rec.sets[rec.sets.length - 1]) || {
          weightKg: typeof ex.defaultWeightKg === "number" ? ex.defaultWeightKg : 0,
          reps: ex.defaultReps || "10회"
        };
        while (rec.sets.length < targetSets) {
          rec.sets.push({
            weightKg: sample.weightKg != null ? sample.weightKg : 0,
            reps: sample.reps || ex.defaultReps || "10회",
            done: false
          });
        }
      }

      if (backup.estimatedMinutes != null) {
        state.todayRoutine.estimatedMinutes = backup.estimatedMinutes;
      } else {
        delete state.todayRoutine.estimatedMinutes;
      }
      delete state.todayRoutine.quickBackup;
      markUserInteractedToday();
      refreshMetrics();
      persistState();
      return {
        compressedCount: restoredCount,
        active: false,
        reverted: true,
        estimatedMinutes: state.todayRoutine.estimatedMinutes || 30
      };
    }

    const origMins = Number(state.todayRoutine.estimatedMinutes) || 30;
    const origTotalSets = itemsArr.reduce((acc, it, idx) => {
      const ex = current[idx];
      return acc + (Number(it && it.sets) || (ex && ex.defaultSets) || 3);
    }, 0);

    const backupItems = itemsArr.map((it, idx) => {
      const ex = current[idx];
      return {
        id: it.id,
        sets: Number(it.sets) || (ex && ex.defaultSets) || 3
      };
    });

    let compressedCount = 0;
    for (let i = 0; i < current.length; i++) {
      const ex = current[i];
      const rec = getRecord(ex, todayDate);
      const doneCount = Array.isArray(rec.sets) ? rec.sets.filter(s => s && s.done).length : 0;
      if (rec.isCompleted || rec.skipped || isWarmupOrStretch(ex) || doneCount >= 2) continue;

      const slotIdx = findItemSlotIdx(ex.id);
      if (slotIdx < 0) continue;
      const curSets = Number(itemsArr[slotIdx].sets) || Number(ex.defaultSets) || 3;
      if (curSets <= 2) continue;

      itemsArr[slotIdx].sets = 2;
      compressedCount++;
      // Drop trailing unchecked sets first; if a non-trailing set is checked, keep set array consistent
      while (rec.sets.length > 2 && !rec.sets[rec.sets.length - 1].done) {
        rec.sets.pop();
      }
      if (rec.sets.length > 2) {
        itemsArr[slotIdx].sets = rec.sets.length;
      }
    }

    if (compressedCount === 0) {
      return { compressedCount: 0, active: false, reverted: false, estimatedMinutes: origMins };
    }

    const newTotalSets = itemsArr.reduce((acc, it, idx) => {
      const ex = current[idx];
      return acc + (Number(it && it.sets) || (ex && ex.defaultSets) || 2);
    }, 0);

    state.todayRoutine.quickBackup = {
      estimatedMinutes: state.todayRoutine.estimatedMinutes != null ? state.todayRoutine.estimatedMinutes : null,
      items: backupItems
    };
    state.todayRoutine.estimatedMinutes =
      origTotalSets > 0 ? Math.max(10, Math.round(origMins * (newTotalSets / origTotalSets))) : Math.max(10, Math.round(origMins * 0.65));

    markUserInteractedToday();
    refreshMetrics();
    persistState();
    return {
      compressedCount,
      active: true,
      reverted: false,
      estimatedMinutes: state.todayRoutine.estimatedMinutes
    };
  }

  function getFilteredCatalogExercises() {
    let list = getAllExercises(state.customExercises).filter(x => !isEquipmentExcluded(x));

    // 1. Mode filter ("home" | "gym" | "all")
    if (state.mode !== "all") {
      list = list.filter(x => x.mode === state.mode);
    }

    // 2. Preset chip filter (actually wired!)
    const preset = state.preset || "all_catalog";
    if (preset === "today_ai") {
      const todayIds = new Set(getAllTodayCombinedExercises().map(x => x.id));
      list = list.filter(x => todayIds.has(x.id));
    } else if (preset === "warmup") {
      list = list.filter(x => isWarmupOrStretch(x) || (x.presets && x.presets.includes("warmup")));
    } else if (preset === "upper_core") {
      list = list.filter(
        x =>
          (x.presets && x.presets.includes("upper_core")) ||
          (x.category && (x.category.includes("상체") || x.category.includes("밀기") || x.category.includes("당기기") || x.category.includes("코어")))
      );
    } else if (preset === "lower_core") {
      list = list.filter(
        x =>
          (x.presets && x.presets.includes("lower_core")) ||
          (x.category && (x.category.includes("하체") || x.category.includes("코어")))
      );
    } else if (preset === "riding_recovery") {
      list = list.filter(x => x.presets && x.presets.includes("riding_recovery"));
    } else if (preset === "tag_quiet" || preset === "tag_riding" || preset === "tag_posture" || preset === "tag_joint_safe") {
      list = list.filter(x => matchesTagFilter(x, preset));
    } else if (preset === "custom") {
      list = list.filter(x => String(x.id).startsWith("custom_"));
    }

    // 3. Preference / Completion filter
    if (state.catalogFilter === "like") {
      list = list.filter(x => (state.records[x.id] && state.records[x.id].preference) === "like");
    } else if (state.catalogFilter === "dislike") {
      list = list.filter(x => (state.records[x.id] && state.records[x.id].preference) === "dislike");
    } else if (state.catalogFilter === "completed") {
      list = list.filter(x => state.records[x.id] && state.records[x.id].isCompleted);
    }

    // 4. Text search
    if (state.searchQuery && state.searchQuery.trim()) {
      const q = state.searchQuery.trim().toLowerCase();
      list = list.filter(
        x =>
          (x.name || "").toLowerCase().includes(q) ||
          (x.targetMuscle || "").toLowerCase().includes(q) ||
          (x.equipment || "").toLowerCase().includes(q) ||
          (x.category || "").toLowerCase().includes(q) ||
          getExerciseTags(x).some(t => t.toLowerCase().includes(q)) ||
          getExerciseEffect(x).toLowerCase().includes(q)
      );
    }

    return list;
  }

  function getLastRecord(exId, exName = "", beforeDate = getWorkoutDateStr()) {
    if (!Array.isArray(state.history) || state.history.length === 0) return null;
    const legacyId = getLegacyAliasForNewId(exId);
    for (let i = state.history.length - 1; i >= 0; i--) {
      const sess = state.history[i];
      if (!sess || !sess.date) continue;
      if (beforeDate && sess.date >= beforeDate) continue;
      const exArr = sess.exercises || sess.items || [];
      const found = exArr.find(
        item =>
          (item.id === exId || (legacyId && item.id === legacyId) || (exName && item.name === exName)) &&
          (item.isCompleted || (item.completedSets || 0) > 0)
      );
      if (found) return { date: sess.date, data: found };
    }
    return null;
  }

  function cycleWeightStep() {
    const steps = [1, 2, 2.5, 5];
    const idx = steps.indexOf(state.weightStepKg);
    state.weightStepKg = steps[(idx + 1) % steps.length];
    persistState();
    return state.weightStepKg;
  }

  function updateSetsTarget(ex, { weightKg = undefined, reps = undefined, targetSetIdx = null } = {}) {
    if (!ex || !ex.id) return false;
    const rec = getRecord(ex);
    if (!Array.isArray(rec.sets) || rec.sets.length === 0) return false;

    markUserInteractedToday();
    rec.lastUpdatedDate = getTodayStr();

    if (targetSetIdx !== null && targetSetIdx >= 0 && targetSetIdx < rec.sets.length) {
      const s = rec.sets[targetSetIdx];
      if (weightKg !== undefined) s.weightKg = Math.max(0, Number(weightKg) || 0);
      if (reps !== undefined) s.reps = String(reps);
    } else {
      const hasPending = rec.sets.some(s => !s.done);
      rec.sets.forEach((s, idx) => {
        if (hasPending) {
          if (s.done) return; // Preserve already-completed sets verbatim
        } else if (idx !== rec.sets.length - 1) {
          return;
        }
        if (weightKg !== undefined) s.weightKg = Math.max(0, Number(weightKg) || 0);
        if (reps !== undefined) s.reps = String(reps);
      });
    }

    persistState();
    return true;
  }

  function reorderTodayRoutineExercise(idx, direction, scope = "all") {
    const slot = resolveScopedSlot(idx, scope);
    if (!slot) return -1;
    const arr = slot.arr;
    const scopedList = getTodayRoutineExercises(scope);
    const arrIdx = slot.arrIdx;

    if (scope === "strength" || scope === "stretch") {
      if (idx < 0 || idx >= scopedList.length) return -1;
      const activeIdx = getActiveCardIndex(scope);
      const currentActiveId = scopedList[activeIdx] ? scopedList[activeIdx].id : null;
      if (direction === "bottom") {
        if (idx >= scopedList.length - 1) return idx;
        const [moved] = arr.splice(arrIdx, 1);
        const tailId = scopedList[scopedList.length - 1].id;
        const tailArrIdx = arr.findIndex(it => resolveExerciseId(it && it.id) === tailId);
        arr.splice(tailArrIdx >= 0 ? tailArrIdx + 1 : arr.length, 0, moved);
      } else {
        const step = Number(direction) || 0;
        const targetScopedIdx = idx + step;
        if (targetScopedIdx < 0 || targetScopedIdx >= scopedList.length) return idx;
        const targetSlot = resolveScopedSlot(targetScopedIdx, scope);
        if (!targetSlot || targetSlot.arr !== arr) return idx;
        const tmp = arr[targetSlot.arrIdx];
        arr[targetSlot.arrIdx] = arr[arrIdx];
        arr[arrIdx] = tmp;
      }
      if (currentActiveId) {
        const nextScoped = getTodayRoutineExercises(scope);
        const nextActiveIdx = nextScoped.findIndex(x => x.id === currentActiveId);
        if (nextActiveIdx !== -1) setActiveCardIndex(nextActiveIdx, scope);
      }
      markUserInteractedToday();
      persistState();
      return getTodayRoutineExercises(scope).findIndex(x => x.id === slot.ex.id);
    }

    const itemsArr = arr;
    if (!Array.isArray(itemsArr) || idx < 0 || idx >= itemsArr.length) return -1;
    const currentActiveId = itemsArr[state.todayCardIndex] ? resolveExerciseId(itemsArr[state.todayCardIndex].id) : null;
    let targetIdx = idx;
    if (direction === "bottom") {
      if (idx >= itemsArr.length - 1) return idx;
      const [moved] = itemsArr.splice(idx, 1);
      itemsArr.push(moved);
      targetIdx = itemsArr.length - 1;
    } else {
      const step = Number(direction) || 0;
      const swapIdx = idx + step;
      if (swapIdx < 0 || swapIdx >= itemsArr.length) return idx;
      const tmp = itemsArr[swapIdx];
      itemsArr[swapIdx] = itemsArr[idx];
      itemsArr[idx] = tmp;
      targetIdx = swapIdx;
    }

    if (currentActiveId) {
      const nextActiveIdx = itemsArr.findIndex(it => resolveExerciseId(it && it.id) === currentActiveId);
      if (nextActiveIdx !== -1) state.todayCardIndex = nextActiveIdx;
    }

    markUserInteractedToday();
    persistState();
    return targetIdx;
  }

  function toggleSkipTodayExercise(idx, scope = "all") {
    const items = getTodayRoutineExercises(scope);
    if (idx < 0 || idx >= items.length) return null;
    if (scope === "stretch" && isUsingDefaultStretchFallback()) {
      ensureMaterializedStretchRoutine();
    }
    const ex = items[idx];
    const rec = getRecord(ex);
    const nextSkipped = !rec.skipped;
    rec.skipped = nextSkipped;
    rec.lastUpdatedDate = getTodayStr();
    if (nextSkipped) {
      rec.isCompleted = false;
      rec.rpe = null;
      if (Array.isArray(rec.sets)) rec.sets.forEach(s => { s.done = false; });
    }
    markUserInteractedToday();
    refreshMetrics();
    persistState();
    return { ex, skipped: nextSkipped };
  }

  function refreshMetrics() {
    state.metrics = calculateWorkoutMetrics(state.history, state.wellness);
    return state.metrics;
  }

  function setNextDayPlan(mode, note = "") {
    const allowed = new Set(["home_30", "home_15", "gym", "riding_focus"]);
    const tomorrowStr = addDaysLocal(getWorkoutDateStr(), 1);
    const prevMode =
      state.nextDayPlan && state.nextDayPlan.targetDate === tomorrowStr ? state.nextDayPlan.mode : null;
    const nextMode = !mode || !allowed.has(mode) || prevMode === mode ? null : mode;
    state.nextDayPlan = {
      mode: nextMode,
      targetDate: tomorrowStr,
      note: typeof note === "string" ? note : (state.nextDayPlan && state.nextDayPlan.note) || "",
      updatedAt: new Date().toISOString()
    };
    markPendingSync();
    persistState();
    return state.nextDayPlan;
  }

  function setManualRidingLog({ date = null, type = "indoor", durationMin = 45, zone = "Z2" } = {}) {
    const cleanDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : getWorkoutDateStr();
    const cleanType = type === "outdoor" ? "outdoor" : "indoor";
    const cleanDur = Math.max(1, Math.min(600, Math.round(Number(durationMin) || 45)));
    const cleanZone = ["Z1", "Z2", "Z3", "Z4"].includes(zone) ? zone : "Z2";
    state.manualRidingLog = {
      date: cleanDate,
      type: cleanType,
      durationMin: cleanDur,
      zone: cleanZone,
      updatedAt: new Date().toISOString()
    };
    markPendingSync();
    persistState();
    return state.manualRidingLog;
  }

  function clearManualRidingLog() {
    state.manualRidingLog = null;
    markPendingSync();
    persistState();
  }

  function setHomePlanDuration(durationMin) {
    const clean = Number(durationMin) <= 20 ? 15 : Number(durationMin) >= 40 ? 45 : 30;
    state.homePlanDurationMin = clean;
    persistState();
    return clean;
  }

  function applyHomeGoalPlan(goalId, durationMin = state.homePlanDurationMin) {
    const todayStr = getWorkoutDateStr();
    const curStrength = getTodayStrengthExercises();
    const curStretch = getTodayStretchExercises();

    if (!state.homePlanUndoBackup || state.homePlanUndoBackup.date !== todayStr) {
      state.homePlanUndoBackup = {
        date: todayStr,
        todayRoutine: state.todayRoutine ? JSON.parse(JSON.stringify(state.todayRoutine)) : null,
        extraTodayIds: Array.isArray(state.extraTodayIds) ? state.extraTodayIds.slice() : [],
        extraStretchIds: Array.isArray(state.extraStretchIds) ? state.extraStretchIds.slice() : []
      };
    }

    const isKeptRecord = ex => {
      const r = getRecord(ex);
      if (r.skipped) return false;
      return Boolean(r.isCompleted || (Array.isArray(r.sets) && r.sets.some(s => s && s.done)));
    };
    const keptStrength = curStrength.filter(isKeptRecord).map(x => toRoutineSpecItem(x, false));
    const keptStretch = curStretch.filter(isKeptRecord).map(x => toRoutineSpecItem(x, true));

    const prevGoal = state.todayRoutine && state.todayRoutine.generatedGoal;
    const isRetap = prevGoal === goalId;
    const nextSeed = isRetap ? (Number(state.homePlanShuffleCount) || 0) + 1 : 0;
    const avoidIds = isRetap
      ? curStrength.filter(x => !isKeptRecord(x)).map(x => x.id)
      : [];

    const painAreas =
      state.bodyCondition && Array.isArray(state.bodyCondition.painAreas)
        ? state.bodyCondition.painAreas
        : [];
    const built = buildHomeGoalPlan({
      goalId,
      durationMin,
      allExercises: getAllExercises(state.customExercises),
      customExercises: state.customExercises,
      records: state.records,
      history: state.history,
      wellness: state.wellness,
      painAreas,
      keptStrengthItems: keptStrength,
      keptStretchItems: keptStretch,
      avoidIds,
      shuffleSeed: nextSeed,
      todayStr
    });

    const prevHero = state.todayRoutine || {};
    state.homePlanDurationMin = built.durationMin;
    state.homePlanShuffleCount = nextSeed;
    state.todayRoutine = {
      date: todayStr,
      mode: "home",
      title: built.title,
      note: built.note,
      estimatedMinutes: built.estimatedMinutes,
      yesterdayRecap: prevHero.yesterdayRecap || "",
      cyclingGuide: prevHero.cyclingGuide || "",
      bonusTip: prevHero.bonusTip || "",
      generatedBy: "one_click_plan",
      generatedGoal: built.goalId,
      generatedDurationMin: built.durationMin,
      items: built.items,
      stretchItems: built.stretchItems
    };
    state.extraTodayIds = [];
    state.extraStretchIds = [];
    state.todayCardIndex = 0;
    state.stretchCardIndex = 0;

    const syncUncompletedSets = (specList, isStretchList) => {
      for (const spec of specList) {
        if (!spec || !spec.id) continue;
        const existing = state.records[spec.id];
        const hasDone = Boolean(
          existing &&
          (existing.isCompleted || (Array.isArray(existing.sets) && existing.sets.some(s => s && s.done)))
        );
        if (hasDone) continue;
        const nSets = Math.max(1, Number(spec.sets) || (isStretchList ? 2 : 3));
        const reps = spec.reps || (isStretchList ? "45초" : "10회");
        const wKg = isStretchList ? 0 : (typeof spec.weightKg === "number" ? spec.weightKg : 0);
        const pref = (existing && existing.preference) || null;
        const prefNote = (existing && existing.preferenceNote) || "";
        state.records[spec.id] = {
          sets: Array.from({ length: nSets }, () => ({ weightKg: wKg, reps, done: false })),
          isCompleted: false,
          skipped: false,
          rpe: null,
          preference: pref,
          preferenceNote: prefNote,
          lastUpdatedDate: ""
        };
      }
    };
    syncUncompletedSets(built.items, false);
    syncUncompletedSets(built.stretchItems, true);

    markUserInteractedToday(todayStr);
    persistState();
    return { ...built, isRetap };
  }

  function restoreHomePlanUndo() {
    const todayStr = getWorkoutDateStr();
    const bak = state.homePlanUndoBackup;
    if (!bak || bak.date !== todayStr) return false;
    state.todayRoutine = bak.todayRoutine ? JSON.parse(JSON.stringify(bak.todayRoutine)) : null;
    state.extraTodayIds = Array.isArray(bak.extraTodayIds) ? bak.extraTodayIds.slice() : [];
    state.extraStretchIds = Array.isArray(bak.extraStretchIds) ? bak.extraStretchIds.slice() : [];
    state.homePlanUndoBackup = null;
    state.homePlanShuffleCount = 0;
    state.todayCardIndex = 0;
    state.stretchCardIndex = 0;
    markUserInteractedToday(todayStr);
    persistState();
    return true;
  }

  function restoreDriveRoutine() {
    const todayStr = getWorkoutDateStr();
    const src = state.latestDriveRoutine;
    if (!src || src.date !== todayStr || !Array.isArray(src.items) || src.items.length === 0) {
      return { ok: false, reason: "no_drive_routine" };
    }
    state.homePlanUndoBackup = {
      date: todayStr,
      todayRoutine: state.todayRoutine ? JSON.parse(JSON.stringify(state.todayRoutine)) : null,
      extraTodayIds: Array.isArray(state.extraTodayIds) ? state.extraTodayIds.slice() : [],
      extraStretchIds: Array.isArray(state.extraStretchIds) ? state.extraStretchIds.slice() : []
    };
    state.todayRoutine = JSON.parse(JSON.stringify(src));
    state.extraTodayIds = [];
    state.extraStretchIds = [];
    state.homePlanShuffleCount = 0;
    state.todayCardIndex = 0;
    state.stretchCardIndex = 0;
    markUserInteractedToday(todayStr);
    persistState();
    return {
      ok: true,
      title: src.title || "오늘 AI 추천 루틴",
      itemCount: src.items.length,
      stretchCount: Array.isArray(src.stretchItems) ? src.stretchItems.length : 0
    };
  }

  const issueReports = createIssueReportStore(storage);

  // Run rollover check immediately upon store creation
  ensureCurrentSessionDate(today);

  return {
    state,
    issueReports,
    persistState,
    resetExerciseCompletion,
    ensureCurrentSessionDate,
    markUserInteractedToday,
    markPendingSync,
    clearPendingSync,
    setBodyCondition,
    setNextDayPlan,
    setHomePlanDuration,
    applyHomeGoalPlan,
    restoreHomePlanUndo,
    restoreDriveRoutine,
    setManualRidingLog,
    clearManualRidingLog,
    syncDislikedList,
    setExercisePreference,
    cycleWeightStep,
    updateSetsTarget,
    reorderTodayRoutineExercise,
    toggleSkipTodayExercise,
    getRecord,
    getTodayRoutineExercises,
    getTodayStrengthExercises,
    getTodayStretchExercises,
    getAllTodayCombinedExercises,
    isUsingDefaultStretchFallback,
    getStrengthEstimatedMinutes,
    getActiveCardScope,
    getCardExercises,
    getActiveCardIndex,
    setActiveCardIndex,
    addExerciseToTodayRoutine,
    removeExtraExercise,
    replaceTodayRoutineExercise,
    undoRoutineSwap,
    getRoutineEffectiveMode,
    toggleRoutineMode,
    isQuickModeActive,
    toggleQuickMode,
    bulkReplacePainExercises,
    getFilteredCatalogExercises,
    getLastRecord,
    refreshMetrics
  };
}
