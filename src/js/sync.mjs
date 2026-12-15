/**
 * Bidirectional Google Drive Sync, Payload Builder, and Anti-Midnight Contamination Guard.
 */
import { getTodayStr, getWorkoutDateStr, addDaysLocal, formatLocalTimeHHMM } from "./date.mjs";
import { hasGasBridge, syncNativeSyncInProgress } from "./bridge.mjs";
import { calculateWorkoutMetrics } from "./metrics.mjs";
import { ENRICHED_DB } from "./data.mjs";

export function buildWorkoutLogPayload(store, targetDate = getWorkoutDateStr()) {
  const state = store.state;
  const items =
    typeof store.getAllTodayCombinedExercises === "function"
      ? store.getAllTodayCombinedExercises({ includeDefaultStretchIfInteracted: true })
      : store.getTodayRoutineExercises();
  const nowIso = new Date().toISOString();

  const routineItems = items.map(ex => {
    const rec = store.getRecord(ex, targetDate);
    const setsArr = Array.isArray(rec.sets) ? rec.sets : [];
    const doneSets = setsArr.filter(s => s && s.done).length;
    const totalSets = setsArr.length || ex.defaultSets || 3;
    const w =
      setsArr[0] && typeof setsArr[0].weightKg === "number"
        ? setsArr[0].weightKg
        : ex.defaultWeightKg != null
          ? ex.defaultWeightKg
          : null;
    const r = (setsArr[0] && setsArr[0].reps) ? setsArr[0].reps : (ex.defaultReps || "10회");
    const isComp = !rec.skipped && (!!rec.isCompleted || (doneSets >= totalSets && totalSets > 0));
    const effectiveDoneSets = rec.skipped ? 0 : doneSets;

    return {
      id: ex.id,
      name: ex.name,
      mode: ex.mode || "home",
      category: ex.category || "근력",
      equipment: ex.equipment || "맨몸/소도구",
      targetMuscle: ex.targetMuscle || "전신",
      plannedSets: ex.defaultSets || totalSets,
      plannedReps: ex.defaultReps || r,
      plannedWeightKg: ex.defaultWeightKg != null ? ex.defaultWeightKg : null,
      completedSets: effectiveDoneSets,
      actualWeightKg: w,
      rpe: rec.skipped ? null : (rec.rpe != null ? rec.rpe : null),
      isCompleted: isComp,
      skipped: !!rec.skipped,
      preference: rec.preference || "neutral",
      preferenceNote: rec.preferenceNote || "",
      ...(ex.isExtra ? { isExtra: true, extraReason: ex.extraReason || "" } : {}),
      ...(ex.swappedFrom ? { swappedFrom: ex.swappedFrom, swapReason: ex.swapReason || "variation" } : {}),
      setLogs: setsArr.map((s, idx) => ({
        set: idx + 1,
        weightKg: s.weightKg != null ? s.weightKg : w,
        reps: s.reps || r,
        done: rec.skipped ? false : !!s.done
      }))
    };
  });

  const routineDate = (state.todayRoutine && state.todayRoutine.date) || targetDate;
  const activeItems = routineItems.filter(e => !e.skipped);
  const tomorrowStr = addDaysLocal(targetDate, 1);
  const nextDayPlan =
    state.nextDayPlan && typeof state.nextDayPlan === "object"
      ? {
          mode: ["home_30", "home_15", "gym", "riding_focus"].includes(state.nextDayPlan.mode)
            ? state.nextDayPlan.mode
            : null,
          targetDate: state.nextDayPlan.targetDate || tomorrowStr,
          note: typeof state.nextDayPlan.note === "string" ? state.nextDayPlan.note : "",
          updatedAt: state.nextDayPlan.updatedAt || ""
        }
      : { mode: null, targetDate: tomorrowStr, note: "", updatedAt: "" };
  const manualRidingLog =
    state.manualRidingLog && typeof state.manualRidingLog === "object" && state.manualRidingLog.date
      ? {
          date: state.manualRidingLog.date,
          type: state.manualRidingLog.type === "outdoor" ? "outdoor" : "indoor",
          durationMin: Math.max(1, Math.min(600, Math.round(Number(state.manualRidingLog.durationMin) || 45))),
          zone: ["Z1", "Z2", "Z3", "Z4"].includes(state.manualRidingLog.zone) ? state.manualRidingLog.zone : "Z2",
          updatedAt: state.manualRidingLog.updatedAt || ""
        }
      : null;

  return {
    savedAt: nowIso,
    date: targetDate,
    routineDate,
    timestamp: nowIso,
    mode: state.todayRoutine ? state.todayRoutine.mode : "home",
    preset: state.preset,
    routineTitle: state.todayRoutine ? state.todayRoutine.title : "오늘의 추천 루틴",
    bodyCondition: state.bodyCondition || { status: "ok", painAreas: [], updatedAt: "" },
    nextDayPlan,
    ...(manualRidingLog ? { manualRidingLog } : {}),
    dislikedExercises: Array.isArray(state.dislikedExercises) ? state.dislikedExercises.slice() : [],
    summary: {
      totalExercises: activeItems.length,
      completedExercises: activeItems.filter(e => e.isCompleted).length,
      skippedExercises: routineItems.length - activeItems.length,
      totalSets: activeItems.reduce((a, e) => a + (e.plannedSets || (e.setLogs && e.setLogs.length) || 0), 0),
      completedSets: activeItems.reduce((a, e) => a + e.completedSets, 0)
    },
    exercises: routineItems,
    items: routineItems
  };
}

/**
 * Safely updates today's history entry without ever duplicating yesterday's routine
 * into a new calendar day before today's workout actually starts.
 */
export function upsertTodayHistory(store, today = getTodayStr()) {
  const state = store.state;
  if (!Array.isArray(state.history)) state.history = [];

  const routineDate = state.todayRoutine && state.todayRoutine.date ? state.todayRoutine.date : "";
  const userInteractedToday = state.interactedDate === today;

  // Guard 1: If routineDate is strictly older than today AND user hasn't explicitly interacted today,
  // do NOT synthesize a fake history entry for today out of yesterday's routine.
  if (routineDate && routineDate < today && !userInteractedToday) {
    return buildWorkoutLogPayload(store, routineDate);
  }

  const payloadLog = buildWorkoutLogPayload(store, today);
  const currentExercises = payloadLog.exercises || [];

  const idx = state.history.findIndex(h => h && h.date === today);
  if (idx >= 0) {
    const existing = state.history[idx] || {};
    if (currentExercises.length === 0 && Array.isArray(existing.exercises) && existing.exercises.length > 0) {
      payloadLog.exercises = existing.exercises;
      payloadLog.items = existing.exercises;
      if (existing.summary) payloadLog.summary = existing.summary;
    }
    state.history[idx] = Object.assign({}, existing, payloadLog, {
      date: today,
      routineDate: payloadLog.routineDate,
      timestamp: payloadLog.timestamp,
      savedAt: payloadLog.savedAt,
      exercises: payloadLog.exercises,
      items: payloadLog.exercises
    });
  } else if (currentExercises.length > 0) {
    state.history.push(
      Object.assign({}, payloadLog, {
        date: today,
        routineDate: payloadLog.routineDate,
        timestamp: payloadLog.timestamp,
        savedAt: payloadLog.savedAt,
        exercises: currentExercises,
        items: currentExercises
      })
    );
  }

  return payloadLog;
}

/**
 * Merges incoming Drive payload into local store without re-polluting reset today sets
 * with yesterday's completion flags.
 */
export function applyLoadedDriveData(store, data, options = {}) {
  const { silent = false, onUpdated = null, onBadge = null, onStatus = null, onToast = null, today = getTodayStr() } = options;
  const state = store.state;

  if (!data || !data.ok) {
    if (onStatus) onStatus("❌ 드라이브 데이터가 올바르지 않습니다.", true);
    if (!silent && onToast) onToast("❌ 드라이브 불러오기 실패: 유효하지 않은 데이터");
    return false;
  }

  // First ensure local session date reflects today before merging
  store.ensureCurrentSessionDate(today);

  // Merge history cleanly (preserve richer/newer local today if Drive hasn't caught up)
  if (Array.isArray(data.history)) {
    const localToday = state.history.find(h => h && h.date === today);
    const incomingToday = data.history.find(h => h && h.date === today);
    const merged = data.history.slice();

    if (localToday && state.interactedDate === today) {
      const localSets = (localToday.summary && localToday.summary.completedSets) || 0;
      const incSets = (incomingToday && incomingToday.summary && incomingToday.summary.completedSets) || 0;
      const localTime = localToday.savedAt ? new Date(localToday.savedAt).getTime() : 0;
      const incTime = incomingToday && incomingToday.savedAt ? new Date(incomingToday.savedAt).getTime() : 0;
      const preferLocal =
        !incomingToday ||
        (localTime && incTime && localTime >= incTime) ||
        (!localTime && !incTime && localSets > incSets) ||
        (localSets > incSets && (!incTime || localTime >= incTime));
      if (preferLocal) {
        const repIdx = merged.findIndex(h => h && h.date === today);
        if (repIdx >= 0) merged[repIdx] = localToday;
        else merged.push(localToday);
      }
    }
    state.history = merged;
  }

  if (Array.isArray(data.customExercises) && !state.pendingSync) {
    state.customExercises = data.customExercises;
  } else if (Array.isArray(data.customExercises) && data.customExercises.length > 0 && state.customExercises.length === 0) {
    state.customExercises = data.customExercises;
  }

  // Apply todayRoutine before checking records so we know today's routine date & items
  const mergeRoutineSlotList = (localList = [], incList = []) => {
    const seenActiveIds = new Set();
    const seenOriginIds = new Set();
    const merged = (Array.isArray(localList) ? localList : []).map((localIt, idx) => {
      if (!localIt) return localIt;
      const localId = localIt.id;
      const localRec = localId && state.records ? state.records[localId] : null;
      const hasLocalProgress = Boolean(
        localRec &&
          localRec.lastUpdatedDate === today &&
          (localRec.isCompleted || localRec.skipped || (Array.isArray(localRec.sets) && localRec.sets.some(s => s && s.done)))
      );
      const hasLocalCustomization = Boolean(
        localIt.swappedFrom || localIt.isExtra || localIt.undoItem || localIt.doneOffsetSets
      );

      let chosen = Object.assign({}, localIt);
      const incByIdx = incList[idx];
      const incMatch =
        incByIdx && ((incByIdx.swappedFrom || incByIdx.id) === (localIt.swappedFrom || localId) || incByIdx.id === localId)
          ? incByIdx
          : incList.find(x => x && ((x.swappedFrom || x.id) === (localIt.swappedFrom || localId) || x.id === localId));

      if (!hasLocalCustomization && !hasLocalProgress && incMatch) {
        chosen = Object.assign({}, incMatch);
      } else if (incMatch && incMatch.id === chosen.id) {
        if (!chosen.progressionBadge && incMatch.progressionBadge) chosen.progressionBadge = incMatch.progressionBadge;
        if (chosen.isProgression == null && incMatch.isProgression != null) chosen.isProgression = incMatch.isProgression;
        if (!chosen.targetRpe && incMatch.targetRpe) chosen.targetRpe = incMatch.targetRpe;
      }

      if (chosen && chosen.id) seenActiveIds.add(chosen.id);
      if (chosen && (chosen.swappedFrom || chosen.id)) seenOriginIds.add(chosen.swappedFrom || chosen.id);
      return chosen;
    });

    (Array.isArray(incList) ? incList : []).forEach(incIt => {
      if (!incIt || !incIt.id) return;
      const origId = incIt.swappedFrom || incIt.id;
      if (incIt.isExtra && !seenActiveIds.has(incIt.id) && !seenOriginIds.has(origId)) {
        seenActiveIds.add(incIt.id);
        seenOriginIds.add(origId);
        merged.push(Object.assign({}, incIt));
      }
    });
    return merged;
  };

  let routineChangedToNewerDate = false;
  if (data.todayRoutine && data.todayRoutine.date) {
    const curRoutine = state.todayRoutine;
    const curDate = curRoutine && curRoutine.date ? curRoutine.date : "";
    const hasLocalItems = Boolean(curRoutine && Array.isArray(curRoutine.items) && curRoutine.items.length > 0);
    if (!curDate || data.todayRoutine.date > curDate || !hasLocalItems) {
      if (curDate && data.todayRoutine.date > curDate) {
        routineChangedToNewerDate = true;
      }
      state.todayRoutine = Object.assign({}, data.todayRoutine, {
        items: Array.isArray(data.todayRoutine.items)
          ? data.todayRoutine.items.map(it => (it ? Object.assign({}, it) : it))
          : [],
        ...(Array.isArray(data.todayRoutine.stretchItems)
          ? { stretchItems: data.todayRoutine.stretchItems.map(it => (it ? Object.assign({}, it) : it)) }
          : {})
      });
    } else if (data.todayRoutine.date === curDate) {
      // Same date: preserve user-swapped, extra, undoable, or locally progressed/completed slots
      const incItems = Array.isArray(data.todayRoutine.items) ? data.todayRoutine.items : [];
      const mergedItems = mergeRoutineSlotList(curRoutine.items, incItems);
      const localStretches = Array.isArray(curRoutine.stretchItems) ? curRoutine.stretchItems : null;
      const incStretches = Array.isArray(data.todayRoutine.stretchItems) ? data.todayRoutine.stretchItems : null;
      const mergedStretches =
        localStretches && localStretches.length > 0
          ? mergeRoutineSlotList(localStretches, incStretches || [])
          : incStretches
            ? incStretches.map(it => (it ? Object.assign({}, it) : it))
            : undefined;

      state.todayRoutine = Object.assign({}, data.todayRoutine, curRoutine, {
        items: mergedItems,
        ...(mergedStretches !== undefined ? { stretchItems: mergedStretches } : {})
      });
    }
  }

  // Reconcile records safely:
  // Always inherit progressive-overload weights, reps, preference, preferenceNote from Drive,
  // but ONLY inherit `done` / `isCompleted` / `rpe` if those flags genuinely belong to TODAY!
  if (data.records && typeof data.records === "object") {
    const todayHist = (state.history || []).find(h => h && h.date === today);
    const todayHistExMap = {};
    if (todayHist && Array.isArray(todayHist.exercises)) {
      todayHist.exercises.forEach(e => {
        if (e && e.id) todayHistExMap[e.id] = e;
      });
    }

    Object.keys(data.records).forEach(exId => {
      const inc = data.records[exId];
      if (!inc || typeof inc !== "object") return;
      const cur = state.records[exId];

      const histEx = todayHistExMap[exId];
      const driveBelongsToToday =
        inc.lastUpdatedDate === today ||
        Boolean(histEx && (histEx.isCompleted || (histEx.completedSets || 0) > 0));

      const localHasTodayProgress =
        cur && cur.lastUpdatedDate === today && (((cur.sets && cur.sets.some(s => s.done)) || cur.isCompleted || cur.skipped));

      if (localHasTodayProgress && !driveBelongsToToday) {
        // Keep local today progress, just adopt preference metadata if missing
        cur.preference = cur.preference || inc.preference || null;
        cur.preferenceNote = cur.preferenceNote || inc.preferenceNote || "";
        return;
      }

      if (driveBelongsToToday && !routineChangedToNewerDate) {
        const curDone = cur && Array.isArray(cur.sets) ? cur.sets.filter(s => s.done).length : 0;
        const incDone = Array.isArray(inc.sets) ? inc.sets.filter(s => s.done).length : 0;
        const curCompleted = Boolean(cur && cur.isCompleted);
        const incCompleted = Boolean(inc.isCompleted);
        if (!localHasTodayProgress || incDone > curDone || (incDone === curDone && incCompleted && !curCompleted)) {
          state.records[exId] = Object.assign({}, inc, {
            sets: Array.isArray(inc.sets) ? inc.sets.map(s => Object.assign({}, s)) : []
          });
        }
      } else {
        // Stale completion from a prior day -> preserve weights/reps/preference, reset done/isCompleted/rpe!
        const nextSets = Array.isArray(inc.sets)
          ? inc.sets.map(s => ({ weightKg: s.weightKg != null ? s.weightKg : 0, reps: s.reps || "10회", done: false }))
          : [];
        if (!cur || cur.lastUpdatedDate !== today) {
          state.records[exId] = {
            sets: nextSets.length > 0 ? nextSets : (cur && cur.sets) || [],
            isCompleted: false,
            skipped: false,
            rpe: null,
            preference: inc.preference || (cur && cur.preference) || null,
            preferenceNote: inc.preferenceNote || (cur && cur.preferenceNote) || "",
            lastUpdatedDate: (cur && cur.lastUpdatedDate) || ""
          };
        }
      }
    });
  }

  if (routineChangedToNewerDate) {
    store.resetExerciseCompletion(today);
  }

  if (data.workoutExtra !== undefined) state.workoutExtra = data.workoutExtra;
  if (data.wellness) state.wellness = data.wellness;
  if (data.bodyCondition && typeof data.bodyCondition === "object" && !routineChangedToNewerDate) {
    const localTs = (state.bodyCondition && state.bodyCondition.updatedAt) || "";
    const incTs = data.bodyCondition.updatedAt || "";
    if (!localTs || incTs >= localTs) {
      state.bodyCondition = {
        status: data.bodyCondition.status === "pain" && Array.isArray(data.bodyCondition.painAreas) && data.bodyCondition.painAreas.length > 0 ? "pain" : "ok",
        painAreas: Array.isArray(data.bodyCondition.painAreas) ? data.bodyCondition.painAreas.slice() : [],
        updatedAt: incTs
      };
    }
  }
  if (data.nextDayPlan && typeof data.nextDayPlan === "object") {
    const localTs = (state.nextDayPlan && state.nextDayPlan.updatedAt) || "";
    const incTs = data.nextDayPlan.updatedAt || "";
    if (!localTs || incTs >= localTs) {
      state.nextDayPlan = {
        mode: ["home_30", "home_15", "gym", "riding_focus"].includes(data.nextDayPlan.mode)
          ? data.nextDayPlan.mode
          : null,
        targetDate: data.nextDayPlan.targetDate || addDaysLocal(today, 1),
        note: typeof data.nextDayPlan.note === "string" ? data.nextDayPlan.note : "",
        updatedAt: incTs
      };
    }
  }
  if (data.manualRidingLog && typeof data.manualRidingLog === "object" && data.manualRidingLog.date) {
    const localTs = (state.manualRidingLog && state.manualRidingLog.updatedAt) || "";
    const incTs = data.manualRidingLog.updatedAt || "";
    if (!localTs || incTs >= localTs) {
      state.manualRidingLog = {
        date: data.manualRidingLog.date,
        type: data.manualRidingLog.type === "outdoor" ? "outdoor" : "indoor",
        durationMin: Math.max(1, Math.min(600, Math.round(Number(data.manualRidingLog.durationMin) || 45))),
        zone: ["Z1", "Z2", "Z3", "Z4"].includes(data.manualRidingLog.zone) ? data.manualRidingLog.zone : "Z2",
        updatedAt: incTs
      };
    }
  }
  if (Array.isArray(data.dislikedExercises)) {
    data.dislikedExercises.forEach(eid => {
      if (!state.records[eid]) state.records[eid] = { sets: [], isCompleted: false, rpe: null, preference: "dislike", preferenceNote: "", lastUpdatedDate: "" };
      else if (!state.records[eid].preference) state.records[eid].preference = "dislike";
    });
  }
  if (typeof store.syncDislikedList === "function") store.syncDislikedList();
  if (data.issueReports && store.issueReports && typeof store.issueReports.applyServerData === "function") {
    store.issueReports.applyServerData(data.issueReports);
  }
  if (data.enrichedExercises && data.enrichedExercises.exercises && typeof data.enrichedExercises.exercises === "object") {
    Object.entries(data.enrichedExercises.exercises).forEach(([id, remoteEx]) => {
      if (!remoteEx || typeof remoteEx !== "object") return;
      const localEx = ENRICHED_DB[id];
      if (!localEx) {
        ENRICHED_DB[id] = remoteEx;
      } else {
        ENRICHED_DB[id] = {
          ...remoteEx,
          ...localEx,
          frameCount: typeof localEx.frameCount === "number" ? localEx.frameCount : remoteEx.frameCount,
          phases: Array.isArray(localEx.phases) && localEx.phases.length > 0 ? localEx.phases : remoteEx.phases,
          tags: Array.isArray(localEx.tags) && localEx.tags.length > 0 ? localEx.tags : remoteEx.tags,
          effect: localEx.effect || remoteEx.effect
        };
      }
    });
  }

  // Always compute crisp metrics locally from reconciled history + preserved cycling wellness
  state.metrics = calculateWorkoutMetrics(state.history, state.wellness, { today });
  const hhmm = formatLocalTimeHHMM(new Date());
  state.lastSyncAt = hhmm;
  store.persistState();

  if (onBadge) onBadge(`자동 동기화 ${hhmm}`);
  if (onStatus) onStatus(`☁️ Google Drive 자동 동기화됨 · ${hhmm}`, false);
  if (!silent && onToast) {
    onToast(`📥 ${(state.todayRoutine && state.todayRoutine.date) || "오늘"} 루틴 및 기록 불러오기 완료!`);
  }
  if (onUpdated) onUpdated();
  return true;
}

export function createSyncService(store, uiHooks = {}) {
  let autoPushTimer = null;
  let activeAutoSyncPromise = null;
  let issueReportPushTimer = null;
  let activeIssueReportPromise = null;
  let inFlightSyncCount = 0;

  function beginSyncActivity() {
    inFlightSyncCount += 1;
    if (inFlightSyncCount === 1) syncNativeSyncInProgress(true);
  }

  function endSyncActivity() {
    inFlightSyncCount = Math.max(0, inFlightSyncCount - 1);
    if (inFlightSyncCount === 0) syncNativeSyncInProgress(false);
  }

  async function withSyncTracking(fn) {
    beginSyncActivity();
    try {
      return await fn();
    } finally {
      endSyncActivity();
    }
  }

  async function pushIssueReportsNow() {
    if (!store || !store.issueReports) return false;
    const snap = store.issueReports.getSyncPayload();
    if (!snap.dirty && snap.removeIds.length === 0) return true;
    if (activeIssueReportPromise) return activeIssueReportPromise;

    activeIssueReportPromise = (async () => {
      const state = store.state || {};
      const payload = {
        action: "saveIssueReports",
        items: snap.items,
        removeIds: snap.removeIds
      };

      if (hasGasBridge()) {
        return new Promise(resolve => {
          window.google.script.run
            .withSuccessHandler(res => {
              if (res && res.ok) {
                store.issueReports.markSynced(snap, res);
                if (uiHooks.onIssueReportsSynced) uiHooks.onIssueReportsSynced(res);
                resolve(true);
              } else {
                resolve(false);
              }
            })
            .withFailureHandler(() => resolve(false))
            .saveWorkoutDataFromClient(payload);
        });
      }

      if (!state.gasUrl) return false;
      return await withSyncTracking(async () => {
        try {
          const res = await fetch(state.gasUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const resData = await res.json();
          if (resData && resData.ok) {
            store.issueReports.markSynced(snap, resData);
            if (uiHooks.onIssueReportsSynced) uiHooks.onIssueReportsSynced(resData);
            return true;
          }
          return false;
        } catch (err) {
          return false;
        }
      });
    })();

    try {
      return await activeIssueReportPromise;
    } finally {
      activeIssueReportPromise = null;
    }
  }

  function scheduleIssueReportSync(delay = 3000) {
    if (issueReportPushTimer) clearTimeout(issueReportPushTimer);
    issueReportPushTimer = setTimeout(() => {
      issueReportPushTimer = null;
      pushIssueReportsNow();
    }, delay);
  }

  async function pushToGoogleDrive(silent = true) {
    store.ensureCurrentSessionDate();
    const state = store.state;
    const payloadLog = upsertTodayHistory(store);
    const metrics = store.refreshMetrics();
    store.persistState();

    if (uiHooks.onMetricsUpdated) uiHooks.onMetricsUpdated(metrics);

    if ((!payloadLog.exercises || payloadLog.exercises.length === 0) && Array.isArray(state.history)) {
      const hToday = state.history.find(h => h && h.date === getTodayStr());
      if (hToday && Array.isArray(hToday.exercises) && hToday.exercises.length > 0) {
        payloadLog.exercises = hToday.exercises;
        payloadLog.items = hToday.exercises;
      }
    }

    const issueSnap =
      store.issueReports && typeof store.issueReports.getSyncPayload === "function"
        ? store.issueReports.getSyncPayload()
        : null;

    const bodyObj = {
      updatedAt: new Date().toISOString(),
      history: state.history,
      records: state.records,
      customExercises: state.customExercises,
      todayRoutine: state.todayRoutine,
      metrics: state.metrics,
      bodyCondition: state.bodyCondition || { status: "ok", painAreas: [], updatedAt: "" },
      nextDayPlan: payloadLog.nextDayPlan,
      ...(payloadLog.manualRidingLog ? { manualRidingLog: payloadLog.manualRidingLog } : {}),
      dislikedExercises: Array.isArray(state.dislikedExercises) ? state.dislikedExercises.slice() : [],
      log: payloadLog,
      ...(issueSnap && (issueSnap.dirty || issueSnap.removeIds.length > 0)
        ? { issueReports: { items: issueSnap.items, removeIds: issueSnap.removeIds } }
        : {})
    };

    if (uiHooks.onBadge) uiHooks.onBadge("동기화 중...");

    const markSuccess = (resData = null) => {
      const hhmm = formatLocalTimeHHMM(new Date());
      state.lastSyncAt = hhmm;
      store.clearPendingSync();
      if (issueSnap && (issueSnap.dirty || issueSnap.removeIds.length > 0) && store.issueReports) {
        store.issueReports.markSynced(issueSnap, (resData && resData.issueReports) || null);
      }
      if (uiHooks.onBadge) uiHooks.onBadge(`자동 동기화 ${hhmm}`);
      if (uiHooks.onStatus) uiHooks.onStatus(`☁️ Google Drive 자동 동기화됨 · ${hhmm}`, false);
    };

    if (hasGasBridge()) {
      return new Promise(resolve => {
        window.google.script.run
          .withSuccessHandler(res => {
            if (res && res.ok) {
              markSuccess(res);
              resolve(true);
            } else {
              if (uiHooks.onBadge) uiHooks.onBadge("동기화 실패");
              resolve(false);
            }
          })
          .withFailureHandler(() => {
            if (uiHooks.onBadge) uiHooks.onBadge("동기화 실패");
            resolve(false);
          })
          .saveWorkoutDataFromClient(bodyObj);
      });
    }

    if (!state.gasUrl) {
      if (uiHooks.onBadge) uiHooks.onBadge("URL 미설정");
      return false;
    }

    return await withSyncTracking(async () => {
      try {
        const res = await fetch(state.gasUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(bodyObj)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const resData = await res.json();
        if (resData && resData.ok) {
          markSuccess(resData);
          return true;
        }
        if (uiHooks.onBadge) uiHooks.onBadge("동기화 실패");
        return false;
      } catch (err) {
        if (uiHooks.onBadge) uiHooks.onBadge("동기화 오류");
        if (uiHooks.onStatus) uiHooks.onStatus(`❌ 드라이브 저장 오류: ${err.message}`, true);
        return false;
      }
    });
  }

  function scheduleAutoPush(delay = 800) {
    store.markPendingSync();
    if (autoPushTimer) clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => {
      autoPushTimer = null;
      pushToGoogleDrive(true);
    }, delay);
  }

  /**
   * Silent 2-way auto-sync on app launch and foreground resume:
   * 1) Upload any unsynced local changes first if `pendingSync` is set.
   * 2) Pull latest Drive state (todayRoutine, history, wellness, enrichedExercises).
   */
  async function runAutoSync() {
    if (activeAutoSyncPromise) return activeAutoSyncPromise;
    activeAutoSyncPromise = (async () => {
      try {
        store.ensureCurrentSessionDate();
        if (store.state.pendingSync) {
          await pushToGoogleDrive(true);
        }
        if (store.issueReports && store.issueReports.getSyncPayload().dirty) {
          await pushIssueReportsNow();
        }
        return await pullFromGoogleDrive(true);
      } finally {
        activeAutoSyncPromise = null;
      }
    })();
    return activeAutoSyncPromise;
  }

  async function pullFromGoogleDrive(silent = false) {
    if (!silent && uiHooks.onToast) uiHooks.onToast("📥 드라이브에서 최신 루틴 불러오는 중...");
    const state = store.state;

    if (hasGasBridge()) {
      return new Promise(resolve => {
        window.google.script.run
          .withSuccessHandler(data => {
            const ok = applyLoadedDriveData(store, data, {
              silent,
              onUpdated: uiHooks.onLoaded,
              onBadge: uiHooks.onBadge,
              onStatus: uiHooks.onStatus,
              onToast: uiHooks.onToast
            });
            resolve(ok);
          })
          .withFailureHandler(err => {
            const msg = (err && err.message) || "불러오기 오류";
            if (uiHooks.onStatus) uiHooks.onStatus(`❌ 드라이브 불러오기 실패: ${msg}`, true);
            if (!silent && uiHooks.onToast) uiHooks.onToast("❌ 드라이브 불러오기 실패");
            resolve(false);
          })
          .loadWorkoutDataForClient();
      });
    }

    if (!state.gasUrl) {
      if (!silent && uiHooks.onToast) uiHooks.onToast("⚠️ Apps Script URL을 먼저 설정해 주세요.");
      return false;
    }

    return await withSyncTracking(async () => {
      try {
        const res = await fetch(`${state.gasUrl}?action=load`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return applyLoadedDriveData(store, data, {
          silent,
          onUpdated: uiHooks.onLoaded,
          onBadge: uiHooks.onBadge,
          onStatus: uiHooks.onStatus,
          onToast: uiHooks.onToast
        });
      } catch (err) {
        if (uiHooks.onStatus) uiHooks.onStatus(`❌ 드라이브 불러오기 실패: ${err.message}`, true);
        if (!silent && uiHooks.onToast) uiHooks.onToast("❌ 드라이브 불러오기에 실패했습니다.");
        return false;
      }
    });
  }

  function commitTodayHistory(today = getTodayStr()) {
    upsertTodayHistory(store, today);
    const metrics = store.refreshMetrics();
    store.persistState();
    if (uiHooks.onMetricsUpdated) uiHooks.onMetricsUpdated(metrics);
    return metrics;
  }

  async function fetchIssueReportsFromDrive() {
    if (!store || !store.issueReports) return null;
    const state = store.state || {};
    if (hasGasBridge()) {
      return new Promise(resolve => {
        window.google.script.run
          .withSuccessHandler(res => {
            if (res && res.ok) store.issueReports.applyServerData(res);
            resolve(res || null);
          })
          .withFailureHandler(() => resolve(null))
          .getIssueReportsForClient();
      });
    }
    if (!state.gasUrl) return null;
    try {
      const res = await fetch(`${state.gasUrl}?action=getIssueReports`);
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.ok) {
        store.issueReports.applyServerData(data);
        return data;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  return {
    pushToGoogleDrive,
    scheduleAutoPush,
    pushIssueReportsNow,
    scheduleIssueReportSync,
    fetchIssueReportsFromDrive,
    pullFromGoogleDrive,
    runAutoSync,
    commitTodayHistory,
    isSyncInFlight: () => inFlightSyncCount > 0
  };
}
