/**
 * RideMate Aerobic & Strength Integrated Fatigue Engine.
 * Preserves cycling CTL/ATL/TSB verbatim; computes local-date sTSS, Strength ATL,
 * Total ATL, 4-part Muscle Freshness %, and Weekly Hard Sets.
 */
import { addDaysLocal, getTodayStr, parseLocalDateNoon } from "./date.mjs";
import { getMuscleGroup, isWarmupOrStretch } from "./data.mjs";

const RECOVERY_HOURS = { push: 48, pull: 72, legs: 72, core: 36 };
const ATL_ALPHA = 1 - Math.exp(-1 / 7); // ~0.13312

export function computeExerciseLoad(sets, rpe) {
  const s = Number(sets) || 0;
  const r = rpe != null ? Number(rpe) : 0;
  if (s <= 0 || r <= 0) return 0;
  return s * Math.pow(r / 10, 2) * 3.5;
}

export function computeSessionStss(session) {
  if (!session) return 0;
  const exList = session.exercises || session.items || [];
  let sum = 0;
  for (const ex of exList) {
    if (!ex || ex.skipped) continue;
    if (!getMuscleGroup(ex)) continue;
    sum += computeExerciseLoad(ex.completedSets, ex.rpe);
  }
  return Math.round(sum * 10) / 10;
}

export function calculateWorkoutMetrics(history = [], wellness = null, options = {}) {
  const today = options.today || getTodayStr();
  const nowMs = options.nowMs != null ? options.nowMs : Date.now();

  const cyclingAtl = wellness && typeof wellness.atl === "number" ? wellness.atl : 0;
  const cyclingCtl = wellness && typeof wellness.ctl === "number" ? wellness.ctl : null;
  const cyclingTsb =
    wellness && typeof wellness.tsb === "number"
      ? wellness.tsb
      : cyclingCtl !== null
        ? Math.round((cyclingCtl - cyclingAtl) * 10) / 10
        : null;

  const weeklyHardSets = { push: 0, pull: 0, legs: 0, core: 0 };
  const groupFatigue = { push: 0, pull: 0, legs: cyclingAtl * 0.8, core: 0 };
  const dailyLoads = {}; // YYYY-MM-DD (local) -> total load

  const historyArr = Array.isArray(history) ? history : [];
  for (const session of historyArr) {
    if (!session || !session.date) continue;
    const sDate = session.date;

    // Use logical workout date for historical sessions so re-saving an older log never resets fatigue age to 0
    const rawTs = session.timestamp || session.savedAt;
    const rawTsDate = rawTs ? new Date(rawTs) : null;
    const rawTsMs = rawTsDate && !Number.isNaN(rawTsDate.getTime()) ? rawTsDate.getTime() : NaN;
    const dateNoonMs = parseLocalDateNoon(sDate).getTime();
    const safeSessionMs =
      sDate === today && !Number.isNaN(rawTsMs) ? rawTsMs : dateNoonMs;
    const hoursElapsed = Math.max(0, (nowMs - safeSessionMs) / (1000 * 3600));

    if (!dailyLoads[sDate]) dailyLoads[sDate] = 0;

    const exList = session.exercises || session.items || [];
    for (const ex of exList) {
      if (!ex || ex.skipped) continue;
      const grp = getMuscleGroup(ex);
      if (!grp) continue;
      const sets = Number(ex.completedSets) || 0;
      const rpe = ex.rpe != null && ex.rpe > 0 ? Number(ex.rpe) : null;
      if (sets <= 0 || rpe === null) continue;

      const load = computeExerciseLoad(sets, rpe);
      dailyLoads[sDate] += load;

      // Weekly hard sets: past 7 days (<= 168h) & RPE >= 6
      if (hoursElapsed <= 7 * 24 && rpe >= 6) {
        weeklyHardSets[grp] += sets;
      }

      // Exponential recovery decay
      const tau = RECOVERY_HOURS[grp] || 48;
      groupFatigue[grp] += load * Math.exp(-hoursElapsed / tau);
    }
  }

  const todayStss = dailyLoads[today] ? Math.round(dailyLoads[today] * 10) / 10 : 0;

  // 7-day exponential decay EWMA over local YYYY-MM-DD dates up to `today`
  let strengthAtl = 0;
  const sortedDates = Object.keys(dailyLoads).filter(d => d <= today).sort();
  if (sortedDates.length > 0) {
    const earliestClamped = addDaysLocal(today, -28);
    let curStr = sortedDates[0] < earliestClamped ? earliestClamped : sortedDates[0];
    // Safety guard max 35 iterations
    for (let guard = 0; guard < 35 && curStr <= today; guard++) {
      const dayLoad = dailyLoads[curStr] || 0;
      strengthAtl = strengthAtl * (1 - ATL_ALPHA) + dayLoad * ATL_ALPHA;
      curStr = addDaysLocal(curStr, 1);
    }
  } else {
    strengthAtl = todayStss * ATL_ALPHA;
  }

  const strengthAtl7d = Math.round(strengthAtl * 10) / 10;
  const totalAtl = Math.round((cyclingAtl + strengthAtl7d) * 10) / 10;

  const muscleFreshness = {};
  for (const grp of ["push", "pull", "legs", "core"]) {
    const fat = groupFatigue[grp] || 0;
    muscleFreshness[grp] = Math.max(15, Math.min(100, Math.round(100 - fat * 2.2)));
  }

  return {
    updatedAt: new Date().toISOString(),
    todayStss,
    strengthAtl7d,
    totalAtl,
    muscleFreshness,
    weeklyHardSets,
    cycling: {
      ctl: cyclingCtl,
      atl: cyclingAtl,
      tsb: cyclingTsb
    }
  };
}

/**
 * Computes workout streaks, 28-day activity calendar heatmap, weekly active count,
 * and per-exercise PR / progressive-overload history across all stored sessions.
 */
export function computeHistoryAnalytics(history = [], allExercises = [], today = getTodayStr()) {
  const historyArr = Array.isArray(history) ? history : [];
  const activeDateMap = new Map();
  const prMap = new Map();
  const catalogById = new Map((Array.isArray(allExercises) ? allExercises : []).map(x => [x.id, x]));

  const sortedSessions = historyArr
    .filter(h => h && h.date && h.date <= today)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const sess of sortedSessions) {
    const exList = sess.exercises || sess.items || [];
    let completedCount = 0;
    let totalSetsDone = 0;
    let totalStrengthSetsDone = 0;
    let totalStretchRoundsDone = 0;
    for (const ex of exList) {
      if (!ex || ex.skipped) continue;
      const meta = ex.id ? catalogById.get(ex.id) : null;
      const isStretch = isWarmupOrStretch(meta || ex);
      const setsDone = Number(ex.completedSets) || 0;
      if (ex.isCompleted || setsDone > 0) {
        completedCount++;
        const resolvedSets = setsDone || Number(ex.plannedSets) || 1;
        totalSetsDone += resolvedSets;
        if (isStretch) totalStretchRoundsDone += resolvedSets;
        else totalStrengthSetsDone += resolvedSets;
      }
      if (!ex.id || (!ex.isCompleted && setsDone <= 0) || isStretch) continue;

      // Aggregate per-exercise PRs across sessions (strength/core exercises only)
      const setsLogs = Array.isArray(ex.setLogs) ? ex.setLogs.filter(s => !ex.setLogs.some(x => x.done) || s.done) : [];
      let sessMaxW = setsLogs.length > 0 ? 0 : (Number(ex.actualWeightKg ?? ex.plannedWeightKg) || 0);
      let sessBestReps = 0;
      let sessEst1Rm = 0;
      const parseRepsNum = str => {
        const m = String(str || "").match(/(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
      };
      if (setsLogs.length > 0) {
        for (const s of setsLogs) {
          const sw = Number(s.weightKg) || 0;
          const sr = String(s.reps || "").includes("초") || String(s.reps || "").includes("분") ? 0 : parseRepsNum(s.reps);
          if (sw > sessMaxW) sessMaxW = sw;
          if (sr > sessBestReps) sessBestReps = sr;
          const set1Rm = sw > 0 && sr > 1 ? Math.round(sw * (1 + sr / 30) * 10) / 10 : sw;
          if (set1Rm > sessEst1Rm) sessEst1Rm = set1Rm;
        }
      } else {
        const prStr = String(ex.plannedReps || "");
        if (!prStr.includes("초") && !prStr.includes("분")) sessBestReps = parseRepsNum(prStr);
        sessEst1Rm =
          sessMaxW > 0 && sessBestReps > 1 ? Math.round(sessMaxW * (1 + sessBestReps / 30) * 10) / 10 : sessMaxW;
      }

      const entry = prMap.get(ex.id) || {
        id: ex.id,
        name: (meta && meta.name) || ex.name || ex.id,
        mode: (meta && meta.mode) || ex.mode || "home",
        maxWeightKg: 0,
        bestEst1Rm: 0,
        bestReps: 0,
        lastWeightKg: 0,
        prevWeightKg: null,
        lastReps: "",
        lastDate: "",
        sessionsCount: 0
      };
      entry.sessionsCount += 1;
      entry.prevWeightKg = entry.sessionsCount > 1 ? entry.lastWeightKg : null;
      entry.lastWeightKg = sessMaxW;
      entry.lastReps = ex.plannedReps || "";
      entry.lastDate = sess.date;
      if (sessMaxW > entry.maxWeightKg) entry.maxWeightKg = sessMaxW;
      if (sessBestReps > entry.bestReps) entry.bestReps = sessBestReps;
      if (sessEst1Rm > entry.bestEst1Rm) entry.bestEst1Rm = sessEst1Rm;
      prMap.set(ex.id, entry);
    }

    const stss = computeSessionStss(sess);
    if (completedCount > 0 || totalSetsDone > 0) {
      activeDateMap.set(sess.date, {
        date: sess.date,
        stss,
        completedExercises: completedCount,
        completedSets: totalSetsDone,
        completedStrengthSets: totalStrengthSetsDone,
        completedStretchRounds: totalStretchRoundsDone
      });
    }
  }

  // Consecutive day streak ending today or yesterday
  let streakDays = 0;
  let cursor = activeDateMap.has(today) ? today : addDaysLocal(today, -1);
  if (activeDateMap.has(cursor)) {
    for (let i = 0; i < 365; i++) {
      if (!activeDateMap.has(cursor)) break;
      streakDays++;
      cursor = addDaysLocal(cursor, -1);
    }
  }

  // Rolling 7-day active days & 28-day heatmap grid
  let activeLast7Days = 0;
  const calendarDays = [];
  for (let offset = -27; offset <= 0; offset++) {
    const dStr = addDaysLocal(today, offset);
    const info = activeDateMap.get(dStr) || null;
    if (info && offset >= -6) activeLast7Days++;
    const isRecoveryOnly = Boolean(info && info.completedStrengthSets === 0 && info.completedStretchRounds > 0);
    let level = 0;
    if (info) {
      if (isRecoveryOnly) level = 1;
      else if (info.stss >= 14 || info.completedStrengthSets >= 18) level = 3;
      else if (info.stss >= 6 || info.completedStrengthSets >= 9) level = 2;
      else level = 1;
    }
    calendarDays.push({
      date: dStr,
      isToday: dStr === today,
      active: Boolean(info),
      level,
      isRecoveryOnly,
      stss: info ? info.stss : 0,
      completedSets: info ? info.completedSets : 0,
      completedStrengthSets: info ? info.completedStrengthSets : 0,
      completedStretchRounds: info ? info.completedStretchRounds : 0,
      completedExercises: info ? info.completedExercises : 0
    });
  }

  const exercisePrs = [...prMap.values()]
    .map(p => ({
      ...p,
      weightDelta: p.prevWeightKg != null && p.lastWeightKg > 0 && p.prevWeightKg > 0 ? Math.round((p.lastWeightKg - p.prevWeightKg) * 10) / 10 : null
    }))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || b.maxWeightKg - a.maxWeightKg || b.sessionsCount - a.sessionsCount);

  return {
    streakDays,
    activeLast7Days,
    totalActiveDays: activeDateMap.size,
    calendarDays,
    exercisePrs
  };
}
