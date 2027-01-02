import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { formatLocalDate, addDaysLocal, parseLocalDateNoon, getWorkoutDateStr } from "../src/js/date.mjs";
import { EXERCISES, ENRICHED_DB, VIDEO_GUIDE_IDS, getGuideMedia, getMuscleGroup, isWarmupOrStretch, resolveAssetBase, parseTimedSeconds, isBilateralTimedExercise, getExerciseTags, getExerciseEffect, getTagTone, renderTagBadgesHtml, matchesTagFilter, getTrainingProfile, summarizeBreathFlow, hasDistinctTipText, renderExerciseThumbHtml, LIGHT_RPE, DEFAULT_MODERATE_RPE, HARD_RPE, resolveStrengthCompletionRpe, getIntensityMeta, getAnimationTimingProfile, getAnimationKindLabel, sampleAnimationPhase, escHtml, resolveExerciseId } from "../src/js/data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const enrichedJson = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8"));
Object.assign(ENRICHED_DB, enrichedJson.exercises || {});
import { calculateWorkoutMetrics, computeSessionStss, computeHistoryAnalytics } from "../src/js/metrics.mjs";
import { createStore, getDefaultStretchRotationIds, normalizeHistoryEntry, normalizeNextDayPlan } from "../src/js/store.mjs";
import { createSyncService, buildWorkoutLogPayload, upsertTodayHistory, applyLoadedDriveData } from "../src/js/sync.mjs";
import {
  ISSUE_REPORTS_STORAGE_KEY,
  ISSUE_TAG_META,
  normalizeIssueTypes,
  createIssueReportStore
} from "../src/js/issueReports.mjs";
import { createTimerController, createWorkTimerController, resolveWarmupAutoFlowTransition } from "../src/js/timer.mjs";
import { computeUnifiedHubState } from "../src/js/ui/card.mjs";
import { buildReportCopyText } from "../src/js/ui/report.mjs";
import { mapExerciseToMuscleRegions, buildTodayReportData, MUSCLE_REGIONS, BODY_MAP_PICKER_ORDER, REGION_ELLIPSES } from "../src/js/muscleMap.mjs";
import { getSwapCandidates, pickModeConversionTarget, HOME_TO_GYM_MAP, GYM_TO_HOME_MAP } from "../src/js/swapEngine.mjs";
import { getVolumePresetsForExercise, recommendExtraExercises, recommendExercisesByMuscleRegion } from "../src/js/recommendEngine.mjs";
import { HOME_PLAN_GOALS, HOME_PLAN_DURATIONS, buildHomeGoalPlan } from "../src/js/homePlanEngine.mjs";
import { createUiHistory } from "../src/js/uiHistory.mjs";
import { playTapSound, triggerNativeHaptic, playCountdownBeep, triggerCompletionFeedback, playRestCompleteSound, triggerRestCompletionFeedback, syncNativeSoundEnabled, syncNativePowerSave, syncNativeScreenDim, buildRideMateIndoorUri } from "../src/js/bridge.mjs";
import { evaluateShouldKeepScreenOn, evaluatePowerSaveStage, IDLE_BLACKOUT_PRESETS, DEFAULT_TIMER_ZOMBIE_CAP_MS, createPowerSaveController } from "../src/js/powerSave.mjs";

function makeMemoryStorage(initial = null) {
  const map = new Map();
  if (initial) map.set("workout_companion_state_v9", JSON.stringify(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v)
  };
}

test("Date helpers perform local arithmetic without UTC shift", () => {
  const d = new Date(2026, 10, 25, 0, 15, 0); // 2026-11-25 00:15 local
  assert.equal(formatLocalDate(d), "2026-11-25");
  assert.equal(addDaysLocal("2026-11-25", -1), "2026-11-24");
  assert.equal(addDaysLocal("2026-11-25", -6), "2026-11-19");
});

test("Data mapping classifies all 93 exercises cleanly & preserves legacy aliases", () => {
  assert.equal(EXERCISES.length, 93);
  assert.equal(EXERCISES.filter(x => x.mode === "home").length, 80);
  assert.equal(EXERCISES.filter(x => x.mode === "gym").length, 13);
  const legPress = EXERCISES.find(x => x.id === "gym_leg_press");
  const legCurl = EXERCISES.find(x => x.id === "gym_leg_curl");
  const bandPullup = EXERCISES.find(x => x.id === "home_band_pullup");
  const bandChinup = EXERCISES.find(x => x.id === "home_band_chinup");
  const pushup = EXERCISES.find(x => x.id === "home_deep_pushup");
  const smrGlute = EXERCISES.find(x => x.id === "home_smr_glute");
  const hipStretch = EXERCISES.find(x => x.id === "home_hip_flexor_stretch");
  const plank = EXERCISES.find(x => x.id === "home_forearm_plank");
  const deadbug = EXERCISES.find(x => x.id === "home_deadbug");

  assert.equal(getMuscleGroup(legPress), "legs");
  assert.equal(getMuscleGroup(legCurl), "legs");
  assert.equal(getMuscleGroup(bandPullup), "pull");
  assert.equal(getMuscleGroup(bandChinup), "pull");
  assert.equal(getMuscleGroup(pushup), "push");
  assert.equal(getMuscleGroup(plank), "core");
  assert.equal(getMuscleGroup(deadbug), "core");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_prone_ytw")), "pull");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_negative_pullup")), "pull");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_kb_pullover")), "pull");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_kb_skull_crusher")), "push");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_hollow_hold")), "core");
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_dip_l_sit")), "core");
  assert.equal(isWarmupOrStretch(EXERCISES.find(x => x.id === "home_hip_90_90")), true);
  assert.equal(isWarmupOrStretch(EXERCISES.find(x => x.id === "home_downdog_calf")), true);
  assert.equal(getMuscleGroup(smrGlute), null);
  assert.equal(isWarmupOrStretch(smrGlute), true);
  assert.equal(isWarmupOrStretch(hipStretch), true);
  assert.equal(getMuscleGroup({ id: "custom_1", category: "상체 밀기" }), "push");
  assert.equal(getMuscleGroup({ id: "custom_2", category: "하체" }), "legs");
  // Legacy history IDs remain classified accurately
  assert.equal(getMuscleGroup({ id: "home_pullup", category: "상체 당기기" }), "pull");
  assert.equal(isWarmupOrStretch({ id: "home_smr_back", category: "웜업·이완" }), true);
});

test("Routine briefing overrides (sets, reps, weightKg, restSec, reason) & legacy alias resolution", () => {
  const store = createStore(makeMemoryStorage({
    sessionDate: "2026-11-27",
    todayRoutine: {
      date: "2026-11-27",
      title: "AI 브리핑 테스트 루틴",
      yesterdayRecap: "11/26 라이딩 45km 회복 필요",
      cyclingGuide: "존2 40분 가벼운 회전",
      bonusTip: "수분·전해질 보충",
      items: [
        { id: "home_band_pullup", sets: 4, reps: "8회", restSec: 75, reason: "11/24 RPE 6 달성 → 8회 증량" },
        { id: "home_kb_row", sets: 3, reps: "12회", weightKg: 16, restSec: 60, reason: "증량 테스트" },
        { id: "home_hip_calf", sets: 2, reps: "35초", restSec: 30 }
      ]
    },
    records: {
      home_kb_row: {
        sets: [{ weightKg: 14, reps: "10회", done: false }],
        isCompleted: false,
        lastUpdatedDate: "2026-11-26"
      }
    },
    history: [
      {
        date: "2026-11-24",
        exercises: [{ id: "home_pullup", name: "치닝디핑 밴드 풀업 & 친업", completedSets: 3, rpe: 6, isCompleted: true }]
      }
    ]
  }));

  const items = store.getTodayRoutineExercises();
  assert.equal(items.length, 3);
  assert.equal(items[0].id, "home_band_pullup");
  assert.equal(items[0].defaultSets, 4);
  assert.equal(items[0].defaultReps, "8회");
  assert.equal(items[0].restSec, 75);
  assert.equal(items[0].reason, "11/24 RPE 6 달성 → 8회 증량");

  // Routine weightKg overrides stale previous-day weight on untouched day
  const rowRec = store.getRecord(items[1], "2026-11-27");
  assert.equal(rowRec.sets.length, 3);
  assert.equal(rowRec.sets[0].weightKg, 16);
  assert.equal(rowRec.sets[0].reps, "12회");

  // Legacy routine ID resolves cleanly without breaking
  assert.equal(items[2].id, "home_hip_flexor_stretch");

  // Legacy history lookup works for split IDs
  const lastPullup = store.getLastRecord("home_band_pullup");
  assert.ok(lastPullup);
  assert.equal(lastPullup.date, "2026-11-24");

  // Tab switch safety: completed routine item with fewer sets than raw catalog defaultSets stays completed
  const deepPushupRaw = EXERCISES.find(x => x.id === "home_deep_pushup");
  store.state.todayRoutine.items.push({ id: "home_deep_pushup", sets: 3, reps: "10회" });
  const pushupEffective = store.getTodayRoutineExercises().find(x => x.id === "home_deep_pushup");
  const pushupRec = store.getRecord(pushupEffective, "2026-11-27");
  pushupRec.sets.forEach(s => { s.done = true; });
  pushupRec.isCompleted = true;
  pushupRec.lastUpdatedDate = "2026-11-27";

  const todayById = new Map(store.getTodayRoutineExercises().map(x => [x.id, x]));
  const catalogViewRec = store.getRecord(todayById.get(deepPushupRaw.id) || deepPushupRaw, "2026-11-27");
  assert.equal(catalogViewRec.sets.length, 3);
  assert.equal(catalogViewRec.isCompleted, true);
});

test("Metrics calculation preserves cycling wellness & includes today sTSS in local EWMA", () => {
  const wellness = { ctl: 23.7, atl: 1.3, tsb: 22.4 };
  const nowMs = parseLocalDateNoon("2026-11-25").getTime();
  const history = [
    {
      date: "2026-11-24",
      timestamp: "2026-11-24T12:00:00+09:00",
      exercises: [
        { id: "home_smr", category: "웜업·이완", completedSets: 2, rpe: null },
        { id: "home_pullup", category: "상체 당기기", completedSets: 3, rpe: 6 },
        { id: "home_deep_pushup", category: "상체 밀기·어깨", completedSets: 4, rpe: 6 }
      ]
    },
    {
      date: "2026-11-25",
      timestamp: "2026-11-25T11:30:00+09:00",
      exercises: [
        { id: "home_bulgarian", category: "하체·파워", completedSets: 3, rpe: 7 }
      ]
    }
  ];

  const m = calculateWorkoutMetrics(history, wellness, { today: "2026-11-25", nowMs });
  assert.equal(m.cycling.ctl, 23.7);
  assert.equal(m.cycling.atl, 1.3);
  assert.equal(m.cycling.tsb, 22.4);
  // 2026-11-25 leg workout: 3 * (0.7)^2 * 3.5 = 5.145 -> 5.1
  assert.equal(m.todayStss, 5.1);
  assert.ok(m.strengthAtl7d > 0);
  assert.equal(m.totalAtl, Math.round((1.3 + m.strengthAtl7d) * 10) / 10);
  assert.equal(m.weeklyHardSets.pull, 3);
  assert.equal(m.weeklyHardSets.push, 4);
  assert.equal(m.weeklyHardSets.legs, 3);
});

test("Midnight rollover & Drive sync never leak yesterday done flags into today", () => {
  const today = getWorkoutDateStr();
  const yesterday = addDaysLocal(today, -1);

  const store = createStore(
    makeMemoryStorage({
      sessionDate: yesterday,
      todayRoutine: {
        date: yesterday,
        title: "Yesterday Routine",
        mode: "home",
        items: [{ id: "home_band_pullup", sets: 3, reps: "2회" }]
      },
      records: {
        home_band_pullup: {
          sets: [
            { weightKg: 0, reps: "2회", done: true },
            { weightKg: 0, reps: "2회", done: true },
            { weightKg: 0, reps: "2회", done: true }
          ],
          isCompleted: true,
          rpe: 7,
          preference: "like",
          lastUpdatedDate: yesterday
        }
      }
    })
  );

  // Upon creation for `today`, completion flags must reset while weight & preference persist
  assert.equal(store.state.sessionDate, today);
  assert.equal(store.state.records.home_band_pullup.isCompleted, false);
  assert.equal(store.state.records.home_band_pullup.rpe, null);
  assert.equal(store.state.records.home_band_pullup.preference, "like");
  assert.ok(store.state.records.home_band_pullup.sets.every(s => s.done === false));

  // Before today's routine arrives or user taps sets, upsertTodayHistory must NOT fabricate today's history from yesterday's routine
  upsertTodayHistory(store, today);
  assert.equal(store.state.history.find(h => h.date === today), undefined);

  // Simulate Drive pull returning today's new routine alongside stale yesterday `done: true` in Drive `records`
  applyLoadedDriveData(
    store,
    {
      ok: true,
      todayRoutine: {
        date: today,
        title: "Today New Routine",
        note: "Test note",
        mode: "home",
        items: [{ id: "home_band_pullup", sets: 2, reps: "5회" }]
      },
      history: [{ date: yesterday, exercises: [{ id: "home_band_pullup", completedSets: 3, isCompleted: true, rpe: 7 }] }],
      records: {
        home_band_pullup: {
          sets: [
            { weightKg: 5, reps: "2회", done: true },
            { weightKg: 5, reps: "2회", done: true },
            { weightKg: 5, reps: "2회", done: true }
          ],
          isCompleted: true,
          rpe: 7,
          preference: "like",
          lastUpdatedDate: yesterday
        }
      }
    },
    { silent: true, today }
  );

  // Drive's yesterday `done: true` must NOT pollute today, while weight=5 & new plannedSets=2 & reps=5회 apply!
  const ex = store.getTodayRoutineExercises()[0];
  const reconciled = store.getRecord(ex, today);
  assert.equal(reconciled.isCompleted, false);
  assert.equal(reconciled.sets.length, 2);
  assert.equal(reconciled.sets[0].done, false);
  assert.equal(reconciled.sets[0].weightKg, 5);
  assert.equal(reconciled.sets[0].reps, "5회");
});

test("Catalog filters accurately by preset, mode, preference, and query", () => {
  const store = createStore(makeMemoryStorage());
  store.state.mode = "all";
  store.state.preset = "warmup";
  const warmups = store.getFilteredCatalogExercises();
  assert.ok(warmups.length > 0);
  assert.ok(warmups.every(x => isWarmupOrStretch(x) || (x.presets && x.presets.includes("warmup"))));

  store.state.preset = "all_catalog";
  store.state.searchQuery = "자이로볼";
  const searched = store.getFilteredCatalogExercises();
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, "home_gyro_ball");
});

test("Wall-clock timer syncs elapsed time accurately across background sleep", () => {
  const store = createStore(makeMemoryStorage());
  let completed = false;
  const ctrl = createTimerController(store, {
    onComplete: () => { completed = true; }
  });

  ctrl.start(60, "휴식", "home_pullup");
  assert.equal(ctrl.timer.running, true);
  assert.equal(ctrl.timer.remaining, 60);

  // Simulate 62 seconds elapsed while screen locked
  ctrl.timer.endTimestamp = Date.now() - 2000;
  ctrl.syncWithClock();
  assert.equal(ctrl.timer.running, false);
  assert.equal(ctrl.timer.remaining, 0);
  assert.equal(completed, true);
});

test("Muscle heatmap maps all 48 exercises & builds today completion report accurately", () => {
  for (const ex of EXERCISES) {
    const mapped = mapExerciseToMuscleRegions(ex);
    const total = mapped.primary.length + mapped.secondary.length + mapped.stretch.length;
    assert.ok(total > 0, `Expected muscle mapping for ${ex.id}`);
  }

  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      title: "리포트 테스트",
      mode: "home",
      items: [
        { id: "home_smr_glute", sets: 2, reps: "45초" },
        { id: "home_band_pullup", sets: 3, reps: "3회" },
        { id: "home_deep_pushup", sets: 3, reps: "13회" },
        { id: "home_forearm_plank", sets: 3, reps: "50초" }
      ]
    },
    records: {
      home_smr_glute: { sets: [{ done: true }, { done: true }], isCompleted: true, rpe: null, lastUpdatedDate: today },
      home_band_pullup: { sets: [{ done: true }, { done: true }, { done: true }], isCompleted: true, rpe: 6, lastUpdatedDate: today },
      home_deep_pushup: { sets: [{ done: true }, { done: true }, { done: true }], isCompleted: true, rpe: 5, lastUpdatedDate: today },
      home_forearm_plank: { sets: [{ done: true }, { done: true }, { done: true }], isCompleted: true, rpe: 4, lastUpdatedDate: today }
    }
  }));

  const report = buildTodayReportData(store);
  assert.equal(report.completedExercises, 4);
  assert.equal(report.totalExercises, 4);
  assert.equal(report.totalSetsDone, 11);
  assert.equal(report.avgRpe, 5);
  assert.equal(report.regionStats.lats.level, "primary");
  assert.equal(report.regionStats.chest.level, "primary");
  assert.equal(report.regionStats.glutes.level, "stretch");
  assert.equal(report.regionStats.hamstrings.level, "rest");
  assert.ok(report.stretchedOnly.includes("둔근"));
  assert.ok(report.recoveryGuide.includes("권장 회복"));
});

test("04:00 KST workout date boundary prevents midnight-to-04:00 double rollover", () => {
  assert.equal(getWorkoutDateStr(new Date(2026, 10, 27, 23, 30, 0)), "2026-11-27");
  assert.equal(getWorkoutDateStr(new Date(2026, 10, 28, 0, 30, 0)), "2026-11-27");
  assert.equal(getWorkoutDateStr(new Date(2026, 10, 28, 3, 59, 0)), "2026-11-27");
  assert.equal(getWorkoutDateStr(new Date(2026, 10, 28, 4, 0, 0)), "2026-11-28");
});

test("Quick-add exercise & bodyCondition check-in sync into history, sTSS, and heatmap", () => {
  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      title: "테스트 루틴",
      mode: "home",
      items: [{ id: "home_kb_rdl", sets: 3, reps: "10회", weightKg: 14 }]
    },
    history: [
      {
        date: addDaysLocal(today, -2),
        exercises: [{ id: "home_kb_swing", name: "14kg 케틀벨 스윙", completedSets: 5, actualWeightKg: 14, plannedReps: "15회", rpe: 6, isCompleted: true }]
      }
    ]
  }));

  // 1. Body condition check-in
  store.setBodyCondition(["허리"]);
  assert.equal(store.state.bodyCondition.status, "pain");
  assert.deepEqual(store.state.bodyCondition.painAreas, ["허리"]);

  // 2. Quick-add kettlebell swing 10x10
  const idx = store.addExerciseToTodayRoutine("home_kb_swing", { sets: 10, reps: "10회", weightKg: 14 });
  assert.equal(idx, 1);
  const items = store.getTodayRoutineExercises();
  assert.equal(items.length, 2);
  const swingRec = store.getRecord(items[1], today);
  assert.equal(swingRec.sets.length, 10);
  swingRec.sets.forEach(s => { s.done = true; });
  swingRec.isCompleted = true;
  swingRec.rpe = 7;

  // 3. Payload & history include bodyCondition & added exercise
  const payload = upsertTodayHistory(store, today);
  assert.equal(payload.bodyCondition.status, "pain");
  assert.equal(payload.exercises.length, 2);

  // 4. Previous record lookup strictly excludes today & finds 2 days ago
  const prevSwing = store.getLastRecord("home_kb_swing", items[1].name, today);
  assert.ok(prevSwing);
  assert.equal(prevSwing.date, addDaysLocal(today, -2));

  // 5. Report heatmap & sTSS reflect the 10-set swing
  const report = buildTodayReportData(store);
  assert.equal(report.totalSetsDone, 10);
  assert.ok(report.todayStss > 0);
  assert.equal(report.regionStats.glutes.level, "primary");
});

test("Smart swap, 1:1 Home<->Gym conversion, partial set preservation, Undo & bulk pain replace", () => {
  const today = getWorkoutDateStr();
  const prevDate = addDaysLocal(today, -3);
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      title: "홈트 루틴",
      mode: "home",
      items: [
        { id: "home_smr_glute", sets: 2, reps: "45초" },
        { id: "home_deep_pushup", sets: 3, reps: "13회" },
        { id: "home_kb_row", sets: 3, reps: "10회", weightKg: 14 },
        { id: "home_kb_swing", sets: 3, reps: "15회", weightKg: 14 },
        { id: "home_forearm_plank", sets: 3, reps: "50초" }
      ]
    },
    history: [
      {
        date: prevDate,
        exercises: [
          { id: "gym_chest_press", name: "시티드 체스트프레스", completedSets: 3, plannedSets: 3, plannedReps: "12회", actualWeightKg: 45, rpe: 6, isCompleted: true },
          { id: "gym_long_pull", name: "롱 풀 (시티드 로우)", completedSets: 3, plannedSets: 3, plannedReps: "12회", actualWeightKg: 40, rpe: 6, isCompleted: true }
        ]
      }
    ],
    records: {
      // Simulate 1st warmup item already completed before conversion
      home_smr_glute: { sets: [{ done: true }, { done: true }], isCompleted: true, lastUpdatedDate: today },
      // Simulate 1 set already done on home_kb_row before swapping
      home_kb_row: { sets: [{ weightKg: 14, reps: "10회", done: true }, { weightKg: 14, reps: "10회", done: false }, { weightKg: 14, reps: "10회", done: false }], isCompleted: false, lastUpdatedDate: today }
    }
  }));

  // 1. Partial set preservation when swapping home_kb_row mid-exercise -> gym_long_pull
  assert.equal(store.replaceTodayRoutineExercise(2, "gym_long_pull", "variation"), true);
  let items = store.getTodayRoutineExercises();
  assert.equal(items[2].id, "gym_long_pull");
  assert.equal(items[2].swappedFrom, "home_kb_row");
  assert.equal(items[2].swapReason, "variation");
  // Old 1 completed set preserved in state.records.home_kb_row, remaining sets = 3 - 1 = 2!
  assert.equal(store.state.records.home_kb_row.sets.filter(s => s.done).length, 1);
  assert.equal(items[2].defaultSets, 2);
  assert.equal(items[2].defaultWeightKg, 40); // inherited from prev gym_long_pull history!

  // Check payload includes swappedFrom & swapReason
  const logPayload = upsertTodayHistory(store, today);
  assert.equal(logPayload.exercises[2].swappedFrom, "home_kb_row");
  assert.equal(logPayload.exercises[2].swapReason, "variation");

  // 2. Undo restores home_kb_row & clears swappedFrom
  assert.equal(store.undoRoutineSwap(2), true);
  items = store.getTodayRoutineExercises();
  assert.equal(items[2].id, "home_kb_row");
  assert.equal(items[2].swappedFrom, null);

  // 3. Home -> Gym batch toggle (preserves warmup/completed, sets previous weights, converts rest)
  const convRes = store.toggleRoutineMode();
  assert.equal(convRes.targetMode, "gym");
  assert.equal(convRes.convertedCount, 4);
  items = store.getTodayRoutineExercises();
  assert.equal(items[0].id, "home_smr_glute"); // warmup untouched
  assert.equal(items[1].id, "gym_chest_press");
  assert.equal(items[1].defaultWeightKg, 45); // inherited from prev gym_chest_press history!
  assert.equal(items[2].id, "gym_long_pull");
  assert.equal(items[3].id, "gym_leg_curl");
  assert.equal(items[4].id, "gym_plank");

  // Toggle back Gym -> Home restores original home exercises
  const revertRes = store.toggleRoutineMode();
  assert.equal(revertRes.targetMode, "home");
  assert.equal(revertRes.reverted, true);
  items = store.getTodayRoutineExercises();
  assert.equal(items[1].id, "home_deep_pushup");
  assert.equal(items[2].id, "home_kb_row");

  // 4. Pain candidates prioritization & 1-tap bulk pain switch ("허리" on home_kb_swing)
  const swingEx = items[3];
  const homeCands = getSwapCandidates(swingEx, "home", ["허리"]);
  assert.ok(homeCands.length >= 2);
  assert.equal(homeCands[0].ex.id, "home_kickstand_rdl");
  assert.equal(homeCands[0].badgeType, "pain_active");
  const gymCands = getSwapCandidates(swingEx, "gym", ["허리"]);
  assert.ok(gymCands.some(c => c.ex.id === "gym_leg_curl"));

  const bulkCount = store.bulkReplacePainExercises(["허리"]);
  assert.equal(bulkCount, 2);
  items = store.getTodayRoutineExercises();
  assert.equal(items[2].id, "home_inverted_row");
  assert.equal(items[2].swapReason, "pain");
  assert.equal(items[3].id, "home_kickstand_rdl");
  assert.equal(items[3].swapReason, "pain");
});

test("Dislike toggle syncs dislikedExercises, pushes to bottom of candidates, & home_smr maps upper back/lats only", () => {
  const smr = EXERCISES.find(x => x.id === "home_smr");
  assert.equal(smr.name, "폼롤러 등 상부·광배근 이완 (SMR)");
  assert.equal(smr.restSec, 20);
  const smrMap = mapExerciseToMuscleRegions(smr);
  assert.deepEqual(smrMap.stretch, ["traps_rear_delts", "lats"]);

  // Calibrated restSec & unilateral labels
  assert.equal(EXERCISES.find(x => x.id === "home_band_pullup").restSec, 90);
  assert.equal(EXERCISES.find(x => x.id === "home_band_pullup").defaultReps, "4회");
  assert.equal(EXERCISES.find(x => x.id === "home_dips").restSec, 75);
  assert.equal(EXERCISES.find(x => x.id === "gym_leg_press").restSec, 90);
  assert.equal(EXERCISES.find(x => x.id === "gym_leg_curl").restSec, 60);
  assert.equal(EXERCISES.find(x => x.id === "home_kb_glute_bridge").restSec, 45);
  assert.equal(EXERCISES.find(x => x.id === "home_kb_row").defaultReps, "좌우 각 10회");

  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({ sessionDate: today }));
  assert.equal(store.setExercisePreference("home_kb_floor_2arm", "dislike"), true);
  assert.ok(store.state.dislikedExercises.includes("home_kb_floor_2arm"));

  const cands = getSwapCandidates(EXERCISES.find(x => x.id === "home_deep_pushup"), "home", [], [], store.state.dislikedExercises);
  const disIdx = cands.findIndex(c => c.ex.id === "home_kb_floor_2arm");
  if (disIdx !== -1) {
    assert.equal(cands[disIdx].isDisliked, true);
    assert.ok(cands.slice(0, disIdx).every(c => !c.isDisliked));
  }

  // Toggle off removes from dislikedExercises
  assert.equal(store.setExercisePreference("home_kb_floor_2arm", null), false);
  assert.equal(store.state.dislikedExercises.includes("home_kb_floor_2arm"), false);
});

test("New 10 home exercises (total 58) map cleanly across groups, heatmap, timers & Home<->Gym swaps", () => {
  const newIds = [
    "home_kb_sumo_deadlift",
    "home_kb_reverse_lunge",
    "home_kb_calf_raise",
    "home_kb_clean_press",
    "home_pushup_scapula",
    "home_kb_upright_row",
    "home_inverted_row",
    "home_side_plank",
    "home_bird_dog",
    "home_smr_quad_itb"
  ];
  for (const id of newIds) {
    const ex = EXERCISES.find(x => x.id === id);
    assert.ok(ex, `Missing exercise ${id}`);
    assert.ok(
      ENRICHED_DB[id] &&
      Array.isArray(ENRICHED_DB[id].phases) &&
      ENRICHED_DB[id].phases.length >= 1 &&
      ENRICHED_DB[id].phases.length <= 8 &&
      (typeof ENRICHED_DB[id].frameCount !== "number" || (ENRICHED_DB[id].frameCount >= 1 && ENRICHED_DB[id].frameCount <= 8)),
      `Missing phases/frameCount for ${id}`
    );
    const hm = mapExerciseToMuscleRegions(ex);
    assert.ok(hm.primary.length + hm.stretch.length > 0, `Missing heatmap for ${id}`);
  }
  assert.equal(isWarmupOrStretch(EXERCISES.find(x => x.id === "home_smr_quad_itb")), true);
  assert.equal(getMuscleGroup(EXERCISES.find(x => x.id === "home_smr_quad_itb")), null);
  assert.equal(parseTimedSeconds("좌우 각 35초"), 35);
  assert.equal(HOME_TO_GYM_MAP.home_inverted_row[0], "gym_long_pull");
  assert.equal(HOME_TO_GYM_MAP.home_kb_sumo_deadlift[0], "gym_inner_thigh");
  assert.equal(HOME_TO_GYM_MAP.home_kb_reverse_lunge[0], "gym_leg_press");
  assert.equal(HOME_TO_GYM_MAP.home_kb_clean_press[0], "gym_shoulder_press");
});

test("Smart extra recommendations filter pain/dislike/completed, expose volume presets & delete uncompleted extra", () => {
  const today = getWorkoutDateStr();
  const routineItems = [
    EXERCISES.find(x => x.id === "home_deep_pushup"),
    EXERCISES.find(x => x.id === "home_smr_glute")
  ];
  const records = {
    home_deep_pushup: { sets: [{ done: true }, { done: true }], isCompleted: true, rpe: 6, lastUpdatedDate: today },
    home_smr_glute: { sets: [{ done: true }, { done: true }], isCompleted: true, rpe: null, lastUpdatedDate: today }
  };
  const metrics = {
    muscleFreshness: { push: 65, pull: 92, legs: 88, core: 95 },
    weeklyHardSets: { push: 12, pull: 2, legs: 8, core: 1 }
  };

  // 1. Custom mode favors high-recovery (>=80%) + low weeklyHardSets (core/pull), excludes completed/pain/dislike
  const customRecs = recommendExtraExercises({
    mode: "custom",
    routineItems,
    records,
    metrics,
    painAreas: ["허리"],
    dislikedExercises: ["home_band_chinup"],
    routineMode: "home",
    limit: 4
  });
  assert.equal(customRecs.length, 4);
  const customIds = customRecs.map(r => r.ex.id);
  assert.equal(customIds.includes("home_deep_pushup"), false);
  assert.equal(customIds.includes("home_band_chinup"), false);
  assert.equal(customIds.includes("home_kb_row"), false); // lumbar pain conflict
  assert.equal(customIds.includes("home_kb_swing"), false); // lumbar pain conflict
  assert.ok(customRecs.every(r => r.freshnessPct >= 80));
  assert.ok(customRecs.some(r => r.muscleGroup === "core" || r.muscleGroup === "pull"));
  assert.ok(customRecs[0].reason.includes("회복"));

  // 2. Burning / TV / Spine-care modes exclude pain & disliked cleanly
  const burningSafe = recommendExtraExercises({
    mode: "burning",
    routineItems,
    records,
    metrics,
    painAreas: ["허리"],
    dislikedExercises: ["home_goblet_squat"],
    limit: 4
  });
  assert.ok(burningSafe.length > 0);
  assert.equal(burningSafe.some(r => r.ex.id === "home_kb_swing"), false);
  assert.equal(burningSafe.some(r => r.ex.id === "home_goblet_squat"), false);

  const tvRecs = recommendExtraExercises({ mode: "tv", routineItems, records, metrics, limit: 4 });
  assert.ok(tvRecs.some(r => r.ex.id === "home_gyro_ball" || r.ex.id === "home_kb_calf_raise" || r.ex.id === "home_side_plank"));

  const careRecs = recommendExtraExercises({ mode: "care", routineItems, records, metrics, limit: 4 });
  assert.ok(careRecs.some(r => r.ex.id === "home_smr_thoracic" || r.ex.id === "home_dead_hang" || r.ex.id === "home_deadbug"));

  // 3. Volume presets: 10x10 challenge appears exclusively for home_kb_swing
  const swingPresets = getVolumePresetsForExercise(EXERCISES.find(x => x.id === "home_kb_swing"));
  assert.equal(swingPresets.length, 4);
  assert.equal(swingPresets[3].label, "챌린지 10×10");
  assert.equal(swingPresets[3].sets, 10);
  const plankPresets = getVolumePresetsForExercise(EXERCISES.find(x => x.id === "home_side_plank"));
  assert.equal(plankPresets.length, 3);

  // 4. Store add/remove extra exercise + sTSS/report/log preservation
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      title: "본 루틴 완료",
      mode: "home",
      items: [{ id: "home_deep_pushup", sets: 2, reps: "10회" }]
    },
    records: {
      home_deep_pushup: { sets: [{ weightKg: 0, reps: "10회", done: true }, { weightKg: 0, reps: "10회", done: true }], isCompleted: true, rpe: 6, lastUpdatedDate: today }
    }
  }));

  const extraIdx = store.addExerciseToTodayRoutine("home_kb_swing", {
    sets: 10,
    reps: "10회",
    weightKg: 14,
    isExtra: true,
    extraReason: "칼로리 버닝"
  });
  assert.equal(extraIdx, 1);
  let items = store.getTodayRoutineExercises();
  assert.equal(items[1].isExtra, true);
  assert.equal(items[1].extraReason, "칼로리 버닝");
  assert.equal(items[0].isExtra, false);

  // Can delete uncompleted extra exercise; cannot delete main routine exercise
  assert.equal(store.removeExtraExercise(0), false);
  assert.equal(store.removeExtraExercise(1), true);
  assert.equal(store.getTodayRoutineExercises().length, 1);

  // Re-add extra, complete it -> reflected in payload, report heatmap, & cannot delete once completed
  const idx2 = store.addExerciseToTodayRoutine("home_inverted_row", {
    sets: 2,
    reps: "8회",
    weightKg: 0,
    isExtra: true,
    extraReason: "맞춤 추천"
  });
  const rowEx = store.getTodayRoutineExercises()[idx2];
  const rowRec = store.getRecord(rowEx, today);
  rowRec.sets.forEach(s => { s.done = true; });
  rowRec.isCompleted = true;
  rowRec.rpe = 7;
  assert.equal(store.removeExtraExercise(idx2), false);

  const payload = upsertTodayHistory(store, today);
  assert.equal(payload.exercises[1].isExtra, true);
  assert.equal(payload.exercises[1].extraReason, "맞춤 추천");
  const report = buildTodayReportData(store);
  assert.equal(report.completedExercises, 2);
  assert.ok(report.todayStss > 0);
  assert.equal(report.regionStats.lats.level, "primary");
});

test("Quick 2-set mode compresses/restores safely, timer skip resets without chime & uiHistory tracks layers", () => {
  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      title: "퀵 모드 테스트",
      mode: "home",
      estimatedMinutes: 36,
      items: [
        { id: "home_smr_glute", sets: 2, reps: "45초" },
        { id: "home_deep_pushup", sets: 4, reps: "10회" },
        { id: "home_band_pullup", sets: 3, reps: "4회" },
        { id: "home_goblet_squat", sets: 4, reps: "10회", weightKg: 14 }
      ]
    },
    records: {
      // Completed 2 sets on home_deep_pushup -> must NOT shrink below already-completed sets!
      home_deep_pushup: {
        sets: [
          { weightKg: 0, reps: "10회", done: true },
          { weightKg: 0, reps: "10회", done: true },
          { weightKg: 0, reps: "10회", done: false },
          { weightKg: 0, reps: "10회", done: false }
        ],
        isCompleted: false,
        lastUpdatedDate: today
      },
      // 1 set done on home_band_pullup -> shrinks from 3 to 2 preserving set 1 done
      home_band_pullup: {
        sets: [
          { weightKg: 0, reps: "4회", done: true },
          { weightKg: 0, reps: "4회", done: false },
          { weightKg: 0, reps: "4회", done: false }
        ],
        isCompleted: false,
        lastUpdatedDate: today
      }
    }
  }));

  assert.equal(store.isQuickModeActive(), false);
  const resOn = store.toggleQuickMode();
  assert.equal(resOn.active, true);
  assert.equal(resOn.compressedCount, 2); // band_pullup + goblet_squat (deep_pushup >=2 done & smr skipped!)
  assert.ok(resOn.estimatedMinutes < 36);
  assert.equal(store.isQuickModeActive(), true);

  let items = store.getTodayRoutineExercises();
  assert.equal(items[0].defaultSets, 2);
  assert.equal(items[1].defaultSets, 4); // preserved >=2 done
  assert.equal(items[2].defaultSets, 2); // compressed 3 -> 2
  assert.equal(store.getRecord(items[2], today).sets.filter(s => s.done).length, 1); // preserved 1 done set
  assert.equal(items[3].defaultSets, 2); // compressed 4 -> 2

  // Toggle again -> restores original sets and estimatedMinutes verbatim
  const resOff = store.toggleQuickMode();
  assert.equal(resOff.active, false);
  assert.equal(resOff.reverted, true);
  assert.equal(resOff.estimatedMinutes, 36);
  assert.equal(store.isQuickModeActive(), false);
  items = store.getTodayRoutineExercises();
  assert.equal(items[2].defaultSets, 3);
  assert.equal(items[3].defaultSets, 4);

  // Timer skip cancels countdown silently & resets remaining to restSec
  let completedFired = false;
  const ctrl = createTimerController(store, { onComplete: () => { completedFired = true; } });
  ctrl.start(60, "휴식", "home_goblet_squat");
  assert.equal(ctrl.timer.running, true);
  ctrl.skip(60);
  assert.equal(ctrl.timer.running, false);
  assert.equal(ctrl.timer.remaining, 60);
  assert.equal(completedFired, false);

  // uiHistory tracks layers cleanly even without window
  const popped = [];
  const uh = createUiHistory(tag => popped.push(tag));
  uh.push("card");
  uh.push("reportModal");
  uh.replace("reportModal", "quickAddModal");
  assert.equal(uh.getDepth(), 2);
  uh.pop("quickAddModal");
  assert.equal(uh.getDepth(), 1);
  uh.clearTag("card");
  assert.equal(uh.getDepth(), 0);
});

test("Full 93-exercise catalog audit invariants hold (variable 1-8 frame assets, bilateral reps, pain alts, swap maps & muscle map)", () => {
  const exIds = new Set(EXERCISES.map(x => x.id));
  assert.equal(Object.keys(ENRICHED_DB).length, 93);

  const guidesDir = path.resolve(__dirname, "../assets/guides");
  const guideFiles = fs.readdirSync(guidesDir);
  const expectedFiles = new Set();

  for (const ex of EXERCISES) {
    const en = ENRICHED_DB[ex.id];
    assert.ok(en, `Missing ENRICHED_DB entry for ${ex.id}`);
    assert.ok(Array.isArray(en.phases) && en.phases.length >= 1 && en.phases.length <= 8, `Invalid phases length on ${ex.id}`);
    const frameCount = typeof en.frameCount === "number" ? en.frameCount : en.phases.length;
    assert.equal(frameCount, en.phases.length, `frameCount mismatch on ${ex.id}`);

    const media = getGuideMedia(ex.id);
    assert.ok(media && media.frameCount === frameCount && Array.isArray(media.frames) && media.frames.length === frameCount, `Missing/mismatched getGuideMedia for ${ex.id}`);
    expectedFiles.add(`${ex.id}_full.webp`);
    assert.ok(guideFiles.includes(`${ex.id}_full.webp`), `Missing ${ex.id}_full.webp on disk`);
    if (frameCount > 1) {
      expectedFiles.add(`${ex.id}_anim.webp`);
      assert.ok(guideFiles.includes(`${ex.id}_anim.webp`), `Missing ${ex.id}_anim.webp on disk`);
      assert.equal(media.anim, `./assets/guides/${ex.id}_anim.webp`);
    } else {
      assert.equal(media.anim, null);
    }
    if (VIDEO_GUIDE_IDS.has(ex.id)) {
      assert.equal(media.video, `./assets/videos/${ex.id}.mp4`);
    } else {
      assert.equal(media.video, null);
    }
    for (let s = 1; s <= frameCount; s++) {
      expectedFiles.add(`${ex.id}_${s}.webp`);
      assert.ok(guideFiles.includes(`${ex.id}_${s}.webp`), `Missing ${ex.id}_${s}.webp on disk`);
    }
    const repsStr = String(ex.defaultReps || "");
    const hasBilateralLabel = repsStr.includes("좌우") || repsStr.includes("각");
    assert.equal(Boolean(en.unilateral), hasBilateralLabel, `Bilateral mismatch for ${ex.id}: reps="${repsStr}", unilateral=${en.unilateral}`);

    for (const pa of en.painAlternatives || []) {
      assert.ok(exIds.has(pa.altId), `Broken pain alt ${pa.altId} on ${ex.id}`);
      assert.notEqual(pa.altId, ex.id);
    }

    const hm = mapExerciseToMuscleRegions(ex);
    assert.ok(hm.primary.length + hm.secondary.length + hm.stretch.length > 0, `Missing heatmap for ${ex.id}`);
    if (ex.mode === "home" && !isWarmupOrStretch(ex)) assert.ok(HOME_TO_GYM_MAP[ex.id], `Missing H2G swap for ${ex.id}`);
    if (ex.mode === "gym" && !isWarmupOrStretch(ex)) assert.ok(GYM_TO_HOME_MAP[ex.id], `Missing G2H swap for ${ex.id}`);
  }

  for (const [k, arr] of Object.entries(HOME_TO_GYM_MAP)) {
    assert.ok(exIds.has(k), `Invalid H2G key ${k}`);
    for (const v of arr) assert.ok(exIds.has(v), `Invalid H2G target ${v}`);
  }
  for (const [k, arr] of Object.entries(GYM_TO_HOME_MAP)) {
    assert.ok(exIds.has(k), `Invalid G2H key ${k}`);
    for (const v of arr) assert.ok(exIds.has(v), `Invalid G2H target ${v}`);
  }

  assert.equal(EXERCISES.find(x => x.id === "home_smr_quad_itb").defaultReps, "좌우 각 45초");
  assert.equal(ENRICHED_DB.gym_plank.tempo, "등척성 50초 유지");
  assert.equal(ENRICHED_DB.home_kb_floor_2arm.painAlternatives[0].altId, "home_pushup_scapula");
  assert.equal(ENRICHED_DB.gym_leg_curl.painAlternatives[0].altId, "gym_leg_ext");
  assert.equal(ENRICHED_DB.gym_inner_thigh.painAlternatives[0].altId, "home_kb_glute_bridge");
  assert.equal(ENRICHED_DB.home_gyro_ball.painAlternatives[0].altId, "home_smr");
  assert.deepEqual(mapExerciseToMuscleRegions(EXERCISES.find(x => x.id === "home_pushup_scapula")).primary, ["front_delts"]);

  // Verify zero orphan guide WebPs (74 x 4-cut + 19 x 6-cut Option B = 596 files) & hybrid media priority
  assert.equal(guideFiles.length, expectedFiles.size);
  assert.equal(expectedFiles.size, 922);
  assert.equal(VIDEO_GUIDE_IDS.size, 0);
  assert.equal(getGuideMedia("home_kb_squat_15").video, null);
  assert.equal(getGuideMedia("home_kb_squat_15").anim, "./assets/guides/home_kb_squat_15_anim.webp");
  assert.equal(getGuideMedia("home_kb_step_up").video, null);
  assert.equal(getGuideMedia("home_kb_step_up").anim, "./assets/guides/home_kb_step_up_anim.webp");
  assert.equal(getGuideMedia("home_wall_sit").frameCount, 8);
  assert.equal(getGuideMedia("home_wall_sit").anim, "./assets/guides/home_wall_sit_anim.webp");
  // Hybrid opt-in: adding an ID to VIDEO_GUIDE_IDS automatically exposes video URL while retaining anim fallback
  VIDEO_GUIDE_IDS.add("home_kb_squat_15");
  try {
    const withVideo = getGuideMedia("home_kb_squat_15");
    assert.equal(withVideo.video, "./assets/videos/home_kb_squat_15.mp4");
    assert.equal(withVideo.anim, "./assets/guides/home_kb_squat_15_anim.webp");
  } finally {
    VIDEO_GUIDE_IDS.delete("home_kb_squat_15");
  }
  assert.equal(getGuideMedia("home_dead_hang").frameCount, 8);
  assert.equal(getGuideMedia("home_dip_l_sit").frameCount, 8);
  assert.equal(getGuideMedia("home_hollow_hold").frameCount, 8);
  assert.equal(getGuideMedia("home_wall_sit").frameCount, 8);
  assert.equal(getGuideMedia("home_forearm_plank").frameCount, 8);
  assert.equal(getGuideMedia("home_kb_clean_press").frameCount, 8);
  assert.equal(getGuideMedia("gym_bench_press").frameCount, 4);
  const newLower11Ids = [
    "home_kb_front_rack_squat",
    "home_kb_pause_goblet_squat",
    "home_kb_b_stance_squat",
    "home_kb_split_squat",
    "home_kb_forward_lunge",
    "home_kb_rack_reverse_lunge",
    "home_kb_single_leg_box_squat",
    "home_shrimp_squat",
    "home_kb_15_sumo_deadlift",
    "home_kb_tempo_kickstand_rdl",
    "home_kb_sumo_pulse_squat"
  ];
  for (const id of newLower11Ids) {
    const ex = EXERCISES.find(x => x.id === id);
    assert.ok(ex, `Missing exercise ${id}`);
    assert.equal(ex.mode, "home");
    assert.equal(getMuscleGroup(ex), "legs");
    const m = getGuideMedia(id);
    const expectedFrames = 8;
    assert.equal(m.frameCount, expectedFrames);
    assert.equal(m.anim, `./assets/guides/${id}_anim.webp`);
  }
  assert.equal(getGuideMedia("home_deadbug").frameCount, 8);
  assert.equal(getGuideMedia("home_kb_squat_15").frameCount, 8);
  assert.equal(getGuideMedia("home_kb_cossack_squat").frameCount, 8);
});

test("Bilateral 2-stage work timer, per-set preservation, skip/reorder, bonus append, empty custom sync & history analytics", () => {
  // 1. Bilateral timed exercise detection & 2-stage state machine
  assert.equal(isBilateralTimedExercise(EXERCISES.find(x => x.id === "home_side_plank"), "좌우 각 35초"), true);
  assert.equal(isBilateralTimedExercise(EXERCISES.find(x => x.id === "home_forearm_plank"), "50초"), false);

  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    customExercises: [{ id: "custom_1", name: "테스트 종목", mode: "home", category: "코어" }],
    todayRoutine: {
      date: today,
      title: "고도화 검증 루틴",
      mode: "home",
      items: [
        { id: "home_kb_swing", sets: 3, reps: "10회", weightKg: 14 },
        { id: "home_deep_pushup", sets: 3, reps: "12회" }
      ]
    },
    history: [
      {
        date: addDaysLocal(today, -2),
        exercises: [{ id: "home_kb_swing", name: "14kg 케틀벨 스윙", completedSets: 3, actualWeightKg: 12, plannedReps: "12회", rpe: 6, isCompleted: true }]
      },
      {
        date: addDaysLocal(today, -1),
        exercises: [{ id: "home_kb_swing", name: "14kg 케틀벨 스윙", completedSets: 3, actualWeightKg: 14, plannedReps: "12회", rpe: 7, isCompleted: true }]
      }
    ]
  }));

  let workDoneCount = 0;
  const wtCtrl = createWorkTimerController(store, { onComplete: () => { workDoneCount++; } });
  wtCtrl.startWithPrep(35, "사이드 플랭크", "home_side_plank", { bilateral: true, switchSec: 5 });
  assert.equal(wtCtrl.workTimer.phase, "prep");
  assert.equal(wtCtrl.workTimer.totalSides, 2);

  // Prep ends -> Side 1 running
  wtCtrl.workTimer.endTimestamp = Date.now() - 50;
  wtCtrl.syncWithClock();
  assert.equal(wtCtrl.workTimer.phase, "running");
  assert.equal(wtCtrl.workTimer.sideIndex, 1);

  // Side 1 ends -> 5s switch_prep (must NOT fire onComplete yet)
  wtCtrl.workTimer.endTimestamp = Date.now() - 50;
  wtCtrl.syncWithClock();
  assert.equal(wtCtrl.workTimer.phase, "switch_prep");
  assert.equal(workDoneCount, 0);

  // Switch ends -> Side 2 running
  wtCtrl.workTimer.endTimestamp = Date.now() - 50;
  wtCtrl.syncWithClock();
  assert.equal(wtCtrl.workTimer.phase, "running");
  assert.equal(wtCtrl.workTimer.sideIndex, 2);

  // Side 2 ends -> done & onComplete fired once!
  wtCtrl.workTimer.endTimestamp = Date.now() - 50;
  wtCtrl.syncWithClock();
  assert.equal(wtCtrl.workTimer.phase, "done");
  assert.equal(workDoneCount, 1);

  // Also check cancelIfExercise stops matching rest timer cleanly
  let restFired = false;
  const restCtrl = createTimerController(store, { onComplete: () => { restFired = true; } });
  restCtrl.start(60, "휴식", "home_kb_swing");
  assert.equal(restCtrl.cancelIfExercise("home_deep_pushup"), false);
  assert.equal(restCtrl.cancelIfExercise("home_kb_swing"), true);
  assert.equal(restCtrl.timer.running, false);
  assert.equal(restFired, false);

  // 2. Per-set weight/reps update preserves Set 1 when done=true
  const swingEx = store.getTodayRoutineExercises()[0];
  const swingRec = store.getRecord(swingEx, today);
  swingRec.sets[0].done = true;
  store.updateSetsTarget(swingEx, { weightKg: 16, reps: "15회" });
  assert.equal(swingRec.sets[0].weightKg, 14);
  assert.equal(swingRec.sets[0].reps, "10회");
  assert.equal(swingRec.sets[1].weightKg, 16);
  assert.equal(swingRec.sets[1].reps, "15회");

  // Finish morning swing -> append 5 bonus sets at night -> total 8 sets with 3 done & 5 pending
  swingRec.sets.forEach(s => { s.done = true; });
  swingRec.isCompleted = true;
  swingRec.rpe = 7;
  const bonusIdx = store.addExerciseToTodayRoutine("home_kb_swing", { sets: 5, reps: "10회", weightKg: 14, isExtra: true, extraReason: "칼로리 버닝", appendBonus: true });
  assert.equal(bonusIdx, 0);
  const afterBonusRec = store.getRecord(store.getTodayRoutineExercises()[0], today);
  assert.equal(afterBonusRec.sets.length, 8);
  assert.equal(afterBonusRec.sets.filter(s => s.done).length, 3);
  assert.equal(afterBonusRec.isCompleted, false);

  // 3. Reorder & Skip exclude skipped items from report/sTSS
  store.state.todayCardIndex = 1; // home_deep_pushup
  const movedIdx = store.reorderTodayRoutineExercise(1, -1);
  assert.equal(movedIdx, 0);
  assert.equal(store.getTodayRoutineExercises()[0].id, "home_deep_pushup");
  assert.equal(store.state.todayCardIndex, 0);

  const skipRes = store.toggleSkipTodayExercise(0);
  assert.equal(skipRes.skipped, true);
  const rep = buildTodayReportData(store);
  assert.equal(rep.skippedExercises, 1);
  assert.equal(rep.totalExercises, 1);

  // 4. Empty customExercises deletion sync from Drive clears stale custom item when !pendingSync
  store.clearPendingSync();
  applyLoadedDriveData(store, { ok: true, customExercises: [] }, { silent: true, today });
  assert.equal(store.state.customExercises.length, 0);

  // 5. History analytics streak, 28d calendar, and PR delta
  upsertTodayHistory(store, today);
  const analytics = computeHistoryAnalytics(store.state.history, EXERCISES, today);
  assert.equal(analytics.streakDays, 3);
  assert.equal(analytics.activeLast7Days, 3);
  assert.equal(analytics.calendarDays.length, 28);
  const swingPr = analytics.exercisePrs.find(p => p.id === "home_kb_swing");
  assert.ok(swingPr);
  assert.equal(swingPr.maxWeightKg, 16);
  assert.equal(swingPr.weightDelta, 2); // 16kg today vs 14kg yesterday
});

test("All feedback routes strictly through sound instead of vibration when soundEnabled=true/false", () => {
  const events = [];
  const prevWindow = globalThis.window;
  const prevNavigator = globalThis.navigator;
  try {
    globalThis.window = {
      AndroidBridge: {
        setSoundEnabled: v => events.push(["setSoundEnabled", v]),
        playClickSound: () => events.push(["playClickSound"]),
        playCountdownSound: go => events.push(["playCountdownSound", go]),
        playCompletionSound: () => events.push(["playCompletionSound"]),
        vibrateClick: () => events.push(["FORBIDDEN_vibrateClick"]),
        vibrateShort: () => events.push(["FORBIDDEN_vibrateShort"]),
        vibrateCompletion: () => events.push(["FORBIDDEN_vibrateCompletion"])
      }
    };
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        vibrate: pattern => {
          events.push(["FORBIDDEN_navigator_vibrate", pattern]);
          return true;
        }
      }
    });

    syncNativeSoundEnabled(true);
    playTapSound(true);
    triggerNativeHaptic(true);
    playCountdownBeep(true, false);
    playCountdownBeep(true, true);
    triggerCompletionFeedback(true);

    // Muted mode must remain quiet and STILL never vibrate
    syncNativeSoundEnabled(false);
    playTapSound(false);
    triggerNativeHaptic(false);
    playCountdownBeep(false, true);
    triggerCompletionFeedback(false);

    assert.deepEqual(events, [
      ["setSoundEnabled", true],
      ["playClickSound"],
      ["playClickSound"],
      ["playCountdownSound", false],
      ["playCountdownSound", true],
      ["playCompletionSound"],
      ["setSoundEnabled", false]
    ]);

    // Also verify Web Audio API path uses singleton AudioContext, schedules exact frequencies,
    // avoids double native fallback when Web Audio plays, and still never calls navigator.vibrate
    const oscLog = [];
    let ctxCreateCount = 0;
    let resumeCount = 0;
    globalThis.window.AudioContext = class MockAudioContext {
      constructor() {
        ctxCreateCount++;
        this.currentTime = 1.0;
        this.state = "suspended";
        this.destination = {};
      }
      resume() {
        resumeCount++;
        this.state = "running";
        return Promise.resolve();
      }
      createOscillator() {
        const rec = { type: "sine", freqStart: null, freqEnd: null, started: false };
        return {
          set type(v) { rec.type = v; },
          frequency: {
            setValueAtTime: (f) => { rec.freqStart = f; },
            exponentialRampToValueAtTime: (f) => { rec.freqEnd = f; }
          },
          connect: () => {},
          start: () => { rec.started = true; oscLog.push(rec); },
          stop: () => {}
        };
      }
      createGain() {
        return {
          gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
          connect: () => {}
        };
      }
    };

    events.length = 0;
    playTapSound(true);
    playCountdownBeep(true, false);
    playCountdownBeep(true, true);
    triggerCompletionFeedback(true);

    assert.equal(ctxCreateCount, 1);
    assert.ok(resumeCount >= 1);
    assert.equal(events.length, 0); // Web Audio succeeded -> no duplicate native fallback or vibrate
    assert.deepEqual(
      oscLog.map(o => [o.freqStart, o.freqEnd]),
      [
        [660, 990],
        [660, null],
        [1046.5, null],
        [880, null],
        [1174.66, null],
        [1318.51, null]
      ]
    );

    // Muted mode schedules zero oscillators
    oscLog.length = 0;
    playTapSound(false);
    playCountdownBeep(false, true);
    triggerCompletionFeedback(false);
    assert.equal(oscLog.length, 0);

    // Verify zero runtime vibration API calls remain in source modules
    const bridgeCode = fs.readFileSync(path.resolve(__dirname, "../src/js/bridge.mjs"), "utf8");
    const timerCode = fs.readFileSync(path.resolve(__dirname, "../src/js/timer.mjs"), "utf8");
    const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
    for (const code of [bridgeCode, timerCode, cardCode]) {
      assert.equal(/navigator\.vibrate|vibrateClick|vibrateShort|vibrateCompletion/.test(code), false);
    }
  } finally {
    globalThis.window = prevWindow;
    if (prevNavigator === undefined) {
      delete globalThis.navigator;
    } else {
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: prevNavigator });
    }
  }
});


test("All 93 exercises carry 3-axis tags, concise 1-line effect, tight home cues, and catalog tag filtering", () => {
  const validTypes = new Set(["SMR이완", "스트레칭", "가동성", "등척성", "컴파운드", "고립", "밸런스", "탄성파워"]);
  const validSafety = new Set([
    "🔇 무소음",
    "🛡️ 관절친화",
    "⚠️ 어깨주의",
    "⚠️ 무릎주의",
    "⚠️ 허리주의",
    "⚠️ 손목주의",
    "⚠️ 팔꿈치주의"
  ]);
  const lower9Ids = new Set([
    "home_kb_step_up",
    "home_kb_lateral_lunge",
    "home_kb_curtsy_lunge",
    "home_kb_cossack_squat",
    "home_kb_single_rdl",
    "home_kb_stiff_rdl",
    "home_kb_squat_15",
    "home_wall_sit",
    "home_kb_single_calf_raise",
    "home_kb_front_rack_squat",
    "home_kb_pause_goblet_squat",
    "home_kb_b_stance_squat",
    "home_kb_split_squat",
    "home_kb_forward_lunge",
    "home_kb_rack_reverse_lunge",
    "home_kb_single_leg_box_squat",
    "home_shrimp_squat",
    "home_kb_15_sumo_deadlift",
    "home_kb_tempo_kickstand_rdl",
    "home_kb_sumo_pulse_squat",
    "home_band_squat",
    "home_band_good_morning",
    "home_kb_hip_thrust",
    "home_side_lying_abduction",
    "home_band_rdl",
    "home_kb_heel_elevated_squat"
  ]);

  assert.equal(EXERCISES.length, 93);
  for (const ex of EXERCISES) {
    const entry = ENRICHED_DB[ex.id];
    assert.ok(entry, `Missing ENRICHED_DB entry for ${ex.id}`);
    const tags = getExerciseTags(ex);
    const effect = getExerciseEffect(ex);

    assert.equal(tags.length, 3, `${ex.id} should have exactly 3 tags`);
    assert.ok(tags[0].startsWith("#"), `${ex.id} tag[0] must start with #`);
    if (ex.id === "gym_reverse_pec_deck") {
      assert.deepEqual(tags, ["#후면어깨", "#거북목교정", "🛡️ 관절친화"]);
      assert.ok(effect.length >= 20 && effect.length <= 34, `${ex.id} effect length ${effect.length} out of range`);
    } else if (lower9Ids.has(ex.id)) {
      assert.ok(tags[1] && tags[2], `${ex.id} should have non-empty tag[1] and tag[2]`);
      assert.ok(effect.length >= 20 && effect.length <= 55, `${ex.id} effect length ${effect.length} out of range`);
    } else {
      assert.ok(validTypes.has(tags[1]), `${ex.id} tag[1] unexpected movement type: ${tags[1]}`);
      assert.ok(validSafety.has(tags[2]), `${ex.id} tag[2] unexpected env/safety tag: ${tags[2]}`);
      assert.ok(effect.length >= 20 && effect.length <= 34, `${ex.id} effect length ${effect.length} out of range`);
      assert.equal(getTagTone(tags[0]), "focus");
      assert.equal(getTagTone(tags[1]), "type");
      assert.equal(getTagTone(tags[2]), tags[2].startsWith("⚠️") ? "caution" : "safe");
      if (ex.mode === "home") {
        for (const p of entry.phases || []) {
          assert.ok((p.cue || "").length <= 39, `${ex.id} cue exceeds 39 chars: ${p.cue}`);
        }
      }
    }
  }

  // Legacy alias & custom fallback support
  const legacyTags = getExerciseTags("home_pullup");
  assert.deepEqual(legacyTags, ENRICHED_DB.home_band_pullup.tags);
  assert.equal(getExerciseEffect("home_pullup"), ENRICHED_DB.home_band_pullup.effect);

  const customEx = { id: "custom_wall_angel", mode: "home", category: "상체 스트레칭", targetMuscle: "견갑골 주변" };
  assert.deepEqual(getExerciseTags(customEx), ["#상체스트레칭", "스트레칭", "🔇 무소음"]);
  assert.ok(getExerciseEffect(customEx).includes("견갑골 주변"));
  assert.ok(renderTagBadgesHtml(legacyTags).includes("tone-caution"));

  // Quick tag filter chips & search query matching tags/effect
  const store = createStore(makeMemoryStorage());
  store.state.mode = "all";

  for (const presetId of ["tag_quiet", "tag_riding", "tag_posture", "tag_joint_safe"]) {
    store.state.preset = presetId;
    const filtered = store.getFilteredCatalogExercises();
    assert.ok(filtered.length >= 10, `${presetId} should return useful subset (>=10), got ${filtered.length}`);
    assert.ok(filtered.every(x => matchesTagFilter(x, presetId)));
  }

  store.state.preset = "tag_quiet";
  const quiet = store.getFilteredCatalogExercises();
  assert.ok(quiet.every(x => getExerciseTags(x).includes("🔇 무소음")));

  store.state.preset = "tag_joint_safe";
  const jointSafe = store.getFilteredCatalogExercises();
  assert.ok(jointSafe.every(x => !getExerciseTags(x).some(t => t.startsWith("⚠️"))));

  // Search matches tag keywords & effect text
  store.state.preset = "all_catalog";
  store.state.searchQuery = "거북목";
  const turtleSearch = store.getFilteredCatalogExercises();
  assert.ok(turtleSearch.some(x => x.id === "home_smr_suboccipital"));
  assert.ok(turtleSearch.some(x => x.id === "home_smr_thoracic"));

  store.state.searchQuery = "페달링";
  const pedalSearch = store.getFilteredCatalogExercises();
  assert.ok(pedalSearch.some(x => x.id === "home_goblet_squat"));
  assert.ok(pedalSearch.some(x => x.id === "gym_leg_press"));
});

test("Drive sync preserves newer built-in tags, effect, and cues when remote enriched payload is stale", () => {
  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({ sessionDate: today }));
  const origForearm = { ...ENRICHED_DB.home_forearm_plank };

  applyLoadedDriveData(
    store,
    {
      ok: true,
      enrichedExercises: {
        version: "8.1",
        exercises: {
          home_forearm_plank: {
            frameCount: 3,
            doCue: "old remote cue",
            phases: [
              { step: 1, title: "old1", cue: "legacy cue 1" },
              { step: 2, title: "old2", cue: "legacy cue 2" },
              { step: 3, title: "old3", cue: "legacy cue 3" }
            ]
          },
          custom_remote_future: {
            tags: ["#테스트", "고립", "🔇 무소음"],
            effect: "원격 신규 운동 설명 보존 테스트"
          }
        }
      }
    },
    { silent: true, today }
  );

  // Built-in tags, effect, and cues remain intact despite stale remote payload
  assert.deepEqual(getExerciseTags("home_forearm_plank"), origForearm.tags);
  assert.equal(getExerciseEffect("home_forearm_plank"), origForearm.effect);
  assert.equal(ENRICHED_DB.home_forearm_plank.doCue, origForearm.doCue);
  assert.equal(ENRICHED_DB.home_forearm_plank.frameCount, origForearm.frameCount);
  assert.equal(ENRICHED_DB.home_forearm_plank.phases.length, origForearm.phases.length);
  // Unknown/future remote exercise entry is still imported
  assert.deepEqual(getExerciseTags("custom_remote_future"), ["#테스트", "고립", "🔇 무소음"]);
  delete ENRICHED_DB.custom_remote_future;
});

test("Separate training methodology rules apply cleanly between stretches/SMR and strength/core exercises", () => {
  // 1. getTrainingProfile separates stretches/decompression vs strength/stability exercises
  const gluteStretch = EXERCISES.find(x => x.id === "home_smr_glute");
  const deadHang = EXERCISES.find(x => x.id === "home_dead_hang");
  const kbHalo = EXERCISES.find(x => x.id === "home_kb_halo");
  const pushup = EXERCISES.find(x => x.id === "home_deep_pushup");

  const stretchProf = getTrainingProfile(gluteStretch);
  assert.equal(stretchProf.type, "stretch");
  assert.equal(stretchProf.isStretch, true);
  assert.equal(stretchProf.unitLabel, "라운드");
  assert.equal(stretchProf.badgeLabel, "스트레칭·이완");
  assert.equal(stretchProf.usesRestTimer, false);
  assert.equal(stretchProf.usesWeight, false);
  assert.equal(stretchProf.usesRpe, false);
  assert.equal(stretchProf.countsTowardStrengthLoad, false);

  const deadHangProf = getTrainingProfile(deadHang);
  assert.equal(deadHangProf.type, "stretch");
  assert.equal(deadHangProf.badgeLabel, "척추 감압·이완");
  assert.equal(deadHangProf.defaultRestSec, 45);
  assert.equal(deadHangProf.usesWeight, false);

  // Active warmups/stability movements remain strength exercises
  const haloProf = getTrainingProfile(kbHalo);
  assert.equal(haloProf.type, "strength");
  assert.equal(haloProf.unitLabel, "세트");
  assert.equal(haloProf.usesRestTimer, true);
  assert.equal(haloProf.usesWeight, true);
  assert.equal(haloProf.usesRpe, true);

  assert.equal(getTrainingProfile(pushup).type, "strength");

  // 2. Stretch thoracic rotation avoids numeric weightlifting tempo notation
  assert.notEqual(ENRICHED_DB.home_thoracic_rot.tempo, "2-2-2");
  assert.ok(ENRICHED_DB.home_thoracic_rot.tempo.includes("호흡"));

  // 3. Volume presets separate round/hold presets (0kg) for stretches from hypertrophy sets for strength
  const thoracicStretch = EXERCISES.find(x => x.id === "home_smr_thoracic");
  const stretchPresets = getVolumePresetsForExercise(gluteStretch);
  assert.equal(stretchPresets.length, 3);
  assert.ok(stretchPresets.every(p => p.weightKg === 0 && p.label.includes("라운드")));
  assert.equal(stretchPresets[0].sets, 1);
  assert.equal(stretchPresets[0].reps, "좌우 각 30초");
  assert.equal(stretchPresets[2].sets, 3);
  assert.equal(stretchPresets[2].reps, "좌우 각 60초");

  assert.equal(getVolumePresetsForExercise(thoracicStretch)[2].reps, "60초");

  const hangPresets = getVolumePresetsForExercise(deadHang);
  assert.equal(hangPresets[2].reps, "45초");

  const strengthPresets = getVolumePresetsForExercise(pushup);
  assert.ok(strengthPresets.every(p => p.label.includes("세트")));

  // 4. Store enforces weightKg=0, rpe=null on stretches and retains tag presets across reload
  const today = getWorkoutDateStr();
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    preset: "tag_quiet",
    todayRoutine: {
      date: today,
      title: "혼합 루틴",
      mode: "home",
      items: [
        { id: "home_smr_glute", sets: 2, reps: "45초", weightKg: 20 },
        { id: "home_deep_pushup", sets: 3, reps: "10회" }
      ]
    },
    records: {
      home_smr_glute: {
        sets: [{ weightKg: 15, reps: "45초", done: true }, { weightKg: 15, reps: "45초", done: true }],
        isCompleted: true,
        rpe: 8,
        lastUpdatedDate: today
      }
    }
  }));
  assert.equal(store.state.preset, "tag_quiet");
  const routineEx = store.getTodayRoutineExercises();
  assert.equal(routineEx[0].defaultWeightKg, 0);
  const normalizedStretchRec = store.getRecord(routineEx[0], today);
  assert.equal(normalizedStretchRec.rpe, null);
  assert.ok(normalizedStretchRec.sets.every(s => s.weightKg === 0));

  // 5. History analytics excludes stretches from strength PRs and marks recovery-only days distinctly
  const recoveryDay = addDaysLocal(today, -1);
  const strengthDay = today;
  const analytics = computeHistoryAnalytics(
    [
      {
        date: recoveryDay,
        exercises: [
          { id: "home_smr_glute", name: "폼롤러 4자 둔근·이상근 이완", completedSets: 10, plannedSets: 10, plannedReps: "45초", isCompleted: true },
          { id: "home_dead_hang", name: "치닝디핑 데드행", completedSets: 3, plannedSets: 3, plannedReps: "30초", isCompleted: true }
        ]
      },
      {
        date: strengthDay,
        exercises: [
          { id: "home_smr_thoracic", name: "폼롤러 흉추 신전", completedSets: 2, plannedSets: 2, plannedReps: "45초", isCompleted: true },
          { id: "home_goblet_squat", name: "케틀벨 고블릿 스쿼트", completedSets: 4, plannedSets: 4, actualWeightKg: 14, plannedReps: "12회", rpe: 7, isCompleted: true }
        ]
      }
    ],
    EXERCISES,
    today
  );

  // Stretches never appear in strength PR selector
  assert.equal(analytics.exercisePrs.some(p => isWarmupOrStretch(EXERCISES.find(x => x.id === p.id) || p)), false);
  assert.equal(analytics.exercisePrs.some(p => p.id === "home_goblet_squat"), true);

  const recCal = analytics.calendarDays.find(d => d.date === recoveryDay);
  assert.ok(recCal);
  assert.equal(recCal.isRecoveryOnly, true);
  assert.equal(recCal.completedStrengthSets, 0);
  assert.equal(recCal.completedStretchRounds, 13);
  assert.equal(recCal.level, 1); // Recovery-only day stays level 1 regardless of round count

  const strCal = analytics.calendarDays.find(d => d.date === strengthDay);
  assert.ok(strCal);
  assert.equal(strCal.isRecoveryOnly, false);
  assert.equal(strCal.completedStrengthSets, 4);
  assert.equal(strCal.completedStretchRounds, 2);
});

test("Hardware auto power-save acquires browser wakeLock only during timers & releases native keepScreenOn after idle timeout", async () => {
  // 1. Default store autoPowerSave=true & idleBlackoutSec=300 (5 min) persist cleanly
  const mem = makeMemoryStorage();
  const s1 = createStore(mem);
  assert.equal(s1.state.autoPowerSave, true);
  assert.equal(s1.state.idleBlackoutSec, 300);
  s1.state.autoPowerSave = false;
  s1.persistState();
  const s2 = createStore(mem);
  assert.equal(s2.state.autoPowerSave, false);

  // 2. Pure policy evaluation across hardware sleep stages (no fake dim/blackout)
  assert.equal(evaluateShouldKeepScreenOn({ autoPowerSave: true, isVisible: true, hasRunningTimer: false, elapsedSinceInteractionMs: 60_000, idleBlackoutSec: 300 }), true);
  assert.equal(evaluateShouldKeepScreenOn({ autoPowerSave: true, isVisible: true, hasRunningTimer: false, elapsedSinceInteractionMs: 300_000, idleBlackoutSec: 300 }), false);
  assert.equal(evaluateShouldKeepScreenOn({ autoPowerSave: true, isVisible: true, hasRunningTimer: true, elapsedSinceInteractionMs: 300_000, idleBlackoutSec: 300 }), true);
  assert.equal(evaluateShouldKeepScreenOn({ autoPowerSave: false, isVisible: true, elapsedSinceInteractionMs: 999_999, idleBlackoutSec: 300 }), true);
  assert.equal(evaluateShouldKeepScreenOn({ autoPowerSave: false, isVisible: false, hasRunningTimer: true }), false);

  // 3. Bridge + navigator.wakeLock strict timer-only lifecycle
  const bridgeCalls = [];
  let wakeLockAcquireCount = 0;
  let wakeLockReleaseCount = 0;
  let sleepToasts = 0;
  let now = 1000;
  let runningTimer = false;
  const prevWindow = globalThis.window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  try {
    globalThis.window = {
      AndroidBridge: {
        setPowerSaveConfig: (keepOn, autoSave) => bridgeCalls.push(["setPowerSaveConfig", keepOn, autoSave]),
        setPowerSaveIdleTimeoutSec: sec => bridgeCalls.push(["setPowerSaveIdleTimeoutSec", sec]),
        setTimerActive: active => bridgeCalls.push(["setTimerActive", active]),
        reportUserInteraction: () => bridgeCalls.push(["reportUserInteraction"])
      }
    };
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        wakeLock: {
          request: async type => {
            assert.equal(type, "screen");
            wakeLockAcquireCount += 1;
            return {
              release: async () => {
                wakeLockReleaseCount += 1;
              }
            };
          }
        }
      }
    });

    const store = createStore(makeMemoryStorage({ idleBlackoutSec: 1 }));
    const ctrl = createPowerSaveController(store, {
      nowFn: () => now,
      getRuntimeContext: () => ({
        isVisible: true,
        hasRunningTimer: runningTimer
      }),
      onAutoSleepTransition: () => {
        sleepToasts++;
      }
    });

    // Init without running timer: Android keepScreenOn=true initially, browser wakeLock NOT acquired!
    ctrl.sync({ reason: "init" });
    await new Promise(r => setTimeout(r, 10));
    assert.deepEqual(bridgeCalls.filter(c => c[0] === "setTimerActive").at(-1), ["setTimerActive", false]);
    assert.deepEqual(bridgeCalls.filter(c => c[0] === "setPowerSaveConfig").at(-1), ["setPowerSaveConfig", true, true]);
    assert.equal(wakeLockAcquireCount, 0);

    // Start running timer -> navigator.wakeLock acquired & setTimerActive(true)
    runningTimer = true;
    ctrl.sync({ reason: "timer" });
    await new Promise(r => setTimeout(r, 10));
    assert.equal(wakeLockAcquireCount, 1);
    assert.equal(wakeLockReleaseCount, 0);
    assert.deepEqual(bridgeCalls.filter(c => c[0] === "setTimerActive").at(-1), ["setTimerActive", true]);

    // Stop timer -> navigator.wakeLock released immediately & setTimerActive(false)
    runningTimer = false;
    ctrl.sync({ reason: "timer_stop" });
    await new Promise(r => setTimeout(r, 10));
    assert.equal(wakeLockReleaseCount, 1);
    assert.deepEqual(bridgeCalls.filter(c => c[0] === "setTimerActive").at(-1), ["setTimerActive", false]);

    // Wait out Stage 1 idle timeout (1s) -> native keepScreenOn=false so system turns screen off
    now += 1_200;
    ctrl.sync({ reason: "idle_timeout" });
    assert.deepEqual(bridgeCalls.filter(c => c[0] === "setPowerSaveConfig").at(-1), ["setPowerSaveConfig", false, true]);
    assert.equal(sleepToasts, 1);

    ctrl.destroy();
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevNavDesc) Object.defineProperty(globalThis, "navigator", prevNavDesc);
    else delete globalThis.navigator;
  }
});

test("Rest timer end sound plays dedicated chime cleanly & body-diagram region picker covers all 13 regions", () => {
  // 1. Rest completion sound routes through AndroidBridge.playRestCompleteSound (or fallback) & 3-2-1 warning ticks
  const soundEvents = [];
  const prevWindow = globalThis.window;
  try {
    globalThis.window = {
      AndroidBridge: {
        startTimerWithKind: (s, l, k) => soundEvents.push(["startTimerWithKind", s, l, k]),
        cancelRestTimer: () => soundEvents.push(["cancelRestTimer"]),
        playCountdownSound: go => soundEvents.push(["playCountdownSound", go]),
        playRestCompleteSound: () => soundEvents.push(["playRestCompleteSound"])
      }
    };

    const store = createStore(makeMemoryStorage());
    let doneLabel = "";
    const restCtrl = createTimerController(store, {
      onComplete: lbl => {
        doneLabel = lbl;
      }
    });
    restCtrl.start(5, "케틀벨 스윙 휴식", "home_kb_swing");

    // Simulate 3s left -> 2s left -> 0s end
    restCtrl.timer.endTimestamp = Date.now() + 2600;
    restCtrl.syncWithClock();
    restCtrl.timer.endTimestamp = Date.now() + 1600;
    restCtrl.syncWithClock();
    restCtrl.timer.endTimestamp = Date.now() - 100;
    assert.equal(restCtrl.syncWithClock(), true);
    assert.equal(doneLabel, "케틀벨 스윙 휴식");
    assert.deepEqual(soundEvents.filter(e => e[0] === "playCountdownSound"), [
      ["playCountdownSound", false],
      ["playCountdownSound", false]
    ]);
    assert.ok(soundEvents.some(e => e[0] === "playRestCompleteSound"));

    // Muted mode suppresses rest completion chime & countdown
    const beforeCount = soundEvents.length;
    playRestCompleteSound(false);
    triggerRestCompletionFeedback(false);
    assert.equal(soundEvents.length, beforeCount);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }

  // 2. Anatomical body-map picker covers all 13 MUSCLE_REGIONS with shared SVG ellipses & matches exercises cleanly
  assert.equal(BODY_MAP_PICKER_ORDER.length, 13);
  for (const rid of BODY_MAP_PICKER_ORDER) {
    assert.ok(MUSCLE_REGIONS[rid], `Missing MUSCLE_REGIONS entry for ${rid}`);
    assert.ok(Array.isArray(REGION_ELLIPSES[rid]) && REGION_ELLIPSES[rid].length > 0, `Missing REGION_ELLIPSES for ${rid}`);
    const list = recommendExercisesByMuscleRegion({ regionId: rid, typeFilter: "all" });
    assert.ok(list.length > 0, `Expected at least 1 exercise for region ${rid}`);
  }

  const latsAll = recommendExercisesByMuscleRegion({
    regionId: "lats",
    painAreas: ["허리"],
    dislikedExercises: ["home_band_chinup"]
  });
  assert.ok(latsAll.some(r => r.ex.id === "home_band_pullup"));
  // Disliked / pain-burdened items are pushed behind safe options
  const unsafeIdx = latsAll.findIndex(r => r.painAlert || r.isDisliked);
  if (unsafeIdx > 0) {
    assert.ok(latsAll.slice(0, unsafeIdx).every(r => !r.painAlert && !r.isDisliked));
  }

  const gluteStretches = recommendExercisesByMuscleRegion({ regionId: "glutes", typeFilter: "stretch" });
  assert.ok(gluteStretches.length > 0);
  assert.ok(gluteStretches.every(r => r.isStretch && isWarmupOrStretch(r.ex)));

  const chestStrength = recommendExercisesByMuscleRegion({ regionId: "chest", typeFilter: "strength" });
  assert.ok(chestStrength.length > 0);
  assert.ok(chestStrength.every(r => !r.isStretch && !isWarmupOrStretch(r.ex)));
});

test("Issue reports support quick save, duplicate union merge, needs_check cleanup, unreport, auto-detect, and offline retry", async () => {
  const storage = makeMemoryStorage();
  const store = createStore(storage);
  assert.equal(store.state.autoDetectMissingImage, true);
  assert.equal(ISSUE_TAG_META.length, 4);

  const sq = EXERCISES.find(x => x.id === "home_goblet_squat");
  const bp = EXERCISES.find(x => x.id === "home_deep_pushup");
  assert.ok(sq && bp);

  // 1. Short tap on unreported item saves ["needs_check"] with full unified schema in wc_issue_reports_v1
  const quickRes = store.issueReports.reportQuickNeedsCheck(sq, { screen: "card" });
  assert.equal(quickRes.alreadyReported, false);
  assert.deepEqual(quickRes.item.issueTypes, ["needs_check"]);
  assert.equal(quickRes.item.exerciseId, sq.id);
  assert.equal(quickRes.item.exerciseName, sq.name);
  assert.equal(quickRes.item.resolved, false);
  assert.equal(quickRes.item.resolvedAt, null);
  assert.equal(quickRes.item.autoDetected, false);
  assert.ok(quickRes.item.reportedAt);
  assert.ok(quickRes.item.appVersion);

  const persisted1 = JSON.parse(storage.getItem(ISSUE_REPORTS_STORAGE_KEY));
  assert.equal(persisted1.dirty, true);
  assert.equal(persisted1.items.length, 1);

  // Calling quick tap again does not duplicate & signals alreadyReported
  const quickDup = store.issueReports.reportQuickNeedsCheck(sq, { screen: "catalog" });
  assert.equal(quickDup.alreadyReported, true);
  assert.equal(store.issueReports.state.items.length, 1);

  // 2. Selecting >= 1 quick tag automatically strips temporary "needs_check" & clips note to 120 chars
  assert.deepEqual(normalizeIssueTypes(["needs_check", "text_error", "text_error"]), ["text_error"]);
  const longNote = "A".repeat(140);
  store.issueReports.saveDetailedReport(sq, {
    issueTypes: ["image_mismatch", "text_error"],
    note: longNote,
    screen: "card"
  });
  const sqItem = store.issueReports.getActiveReport(sq.id);
  assert.equal(sqItem.issueTypes.includes("needs_check"), false);
  assert.deepEqual(sqItem.issueTypes, ["image_mismatch", "text_error"]);
  assert.equal(sqItem.note.length, 120);

    // Merging active duplicate unions issueTypes & preserves manual note when auto-detect triggers
  const autoMerge = store.issueReports.recordMissingImage(sq, {
    screen: "detail_modal",
    imageUrlOrPath: "./assets/guides/home_goblet_squat_full.webp"
  });
  assert.equal(autoMerge.added, true);
  const sqMerged = store.issueReports.getActiveReport(sq.id);
  assert.equal(store.issueReports.state.items.length, 1);
  assert.deepEqual(sqMerged.issueTypes, ["image_mismatch", "text_error", "image_missing"]);
  assert.equal(sqMerged.note.length, 120);

  // Duplicate auto-detection of "image_missing" for the same exerciseId is ignored without duplication
  const autoDup = store.issueReports.recordMissingImage(sq, {
    screen: "card",
    imageUrlOrPath: "./assets/guides/home_goblet_squat_full.webp"
  });
  assert.equal(autoDup.added, false);
  assert.equal(autoDup.duplicate, true);
  assert.equal(store.issueReports.state.items.length, 1);

  // 3. Auto-detection on fresh exercise records autoDetected: true & imageKey
  const bpAuto = store.issueReports.recordMissingImage(bp, {
    screen: "card",
    imageUrlOrPath: "./assets/guides/home_deep_pushup_full.webp"
  });
  assert.equal(bpAuto.added, true);
  assert.equal(bpAuto.item.autoDetected, true);
  assert.deepEqual(bpAuto.item.issueTypes, ["image_missing"]);
  assert.equal(bpAuto.item.imageKey, "home_deep_pushup_full");

  // 4. Unreporting queues removal in pendingRemoveIds; re-reporting clears from pendingRemoveIds
  assert.equal(store.issueReports.removeReport(sq.id), true);
  assert.equal(store.issueReports.isReported(sq.id), false);
  assert.deepEqual(store.issueReports.state.pendingRemoveIds, [sq.id]);

  // 5. Offline queue keeps dirty=true on network failure & bundles/retries on recovery
  const sync = createSyncService(store, {});
  const prevFetch = globalThis.fetch;
  const requests = [];
  let failNetwork = true;
  globalThis.fetch = async (url, init = {}) => {
    requests.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
    if (failNetwork) {
      throw new Error("Offline");
    }
    return {
      ok: true,
      async json() {
        if (init.body) {
          return { ok: true, savedAt: new Date().toISOString(), items: store.issueReports.state.items };
        }
        return { ok: true, history: [], records: {} };
      }
    };
  };

  try {
    // Offline saveIssueReports fails cleanly -> dirty stays true & pendingRemoveIds intact
    const okOffline = await sync.pushIssueReportsNow();
    assert.equal(okOffline, false);
    assert.equal(store.issueReports.state.dirty, true);
    assert.deepEqual(store.issueReports.state.pendingRemoveIds, [sq.id]);
    assert.equal(requests[0].body.action, "saveIssueReports");
    assert.deepEqual(requests[0].body.removeIds, [sq.id]);

    // Back online -> regular workout_log sync co-bundles unsent issueReports & clears dirty + removeIds
    failNetwork = false;
    const okBundled = await sync.pushToGoogleDrive(true);
    assert.equal(okBundled, true);
    const bundledReq = requests[1].body;
    assert.ok(bundledReq.issueReports);
    assert.deepEqual(bundledReq.issueReports.removeIds, [sq.id]);
    assert.equal(bundledReq.issueReports.items.length, 1);
    assert.equal(bundledReq.issueReports.items[0].exerciseId, bp.id);
    assert.equal(store.issueReports.state.dirty, false);
    assert.deepEqual(store.issueReports.state.pendingRemoveIds, []);

    // Reopening a resolved item pulled from server flips resolved back to false
    store.issueReports.applyServerData({
      items: [
        {
          exerciseId: bp.id,
          exerciseName: bp.name,
          issueTypes: ["image_missing"],
          reportedAt: "2026-12-01T00:00:00.000Z",
          resolved: true,
          resolvedAt: "2026-12-02T00:00:00.000Z"
        }
      ]
    });
    assert.equal(store.issueReports.isReported(bp.id), false);
    store.issueReports.saveReport(bp, { issueTypes: ["text_error"], note: "설명 재확인", screen: "card" });
    const reopenedBp = store.issueReports.getActiveReport(bp.id);
    assert.equal(reopenedBp.resolved, false);
    assert.equal(reopenedBp.resolvedAt, null);
    assert.deepEqual(reopenedBp.issueTypes, ["text_error"]);

    // Reloading from same storage preserves wc_issue_reports_v1 across restarts
    const storeReloaded = createStore(storage);
    assert.equal(storeReloaded.issueReports.isReported(bp.id), true);
    assert.equal(storeReloaded.issueReports.state.dirty, true);
  } finally {
    if (prevFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = prevFetch;
  }
});

test("Apps Script Code.gs upserts, merges, reopens, removes, co-bundles, and queries issue_reports.json", () => {
  const codeGsPath = path.resolve(__dirname, "../../workout-drive-sync/Code.gs");
  assert.ok(fs.existsSync(codeGsPath), `Expected ${codeGsPath} to exist`);
  const src = fs.readFileSync(codeGsPath, "utf8");

  const driveFiles = new Map();
  const makeMockFile = (id, name, initialText) => {
    let text = initialText;
    let trashed = false;
    return {
      getId: () => id,
      getName: () => name,
      setContent: c => { text = String(c); },
      setTrashed: v => { trashed = Boolean(v); },
      isTrashed: () => trashed,
      getLastUpdated: () => new Date(),
      getBlob: () => ({
        getDataAsString: () => text,
        getBytes: () => Buffer.from(text, "utf8")
      })
    };
  };
  let nextFid = 1;
  const makeIter = arr => {
    let idx = 0;
    return { hasNext: () => idx < arr.length, next: () => arr[idx++] };
  };
  const mockFolder = {
    getFiles: () => makeIter([...driveFiles.values()].filter(f => !f.isTrashed())),
    getFilesByName: name => makeIter([...driveFiles.values()].filter(f => !f.isTrashed() && f.getName() === name)),
    getFolders: () => makeIter([]),
    getFoldersByName: () => makeIter([]),
    createFile: (name, content) => {
      const f = makeMockFile(`f_${nextFid++}`, typeof name === "string" ? name : name.getName(), content || "");
      driveFiles.set(f.getName(), f);
      return f;
    }
  };
  const ctx = {
    Logger: { log: () => {} },
    DriveApp: {
      getFolderById: () => mockFolder,
      getFileById: id => [...driveFiles.values()].find(f => f.getId() === id)
    },
    ContentService: {
      MimeType: { JSON: "JSON", TEXT: "TEXT" },
      createTextOutput: str => ({ setMimeType: () => str })
    },
    MimeType: {
      JSON: "application/json",
      PLAIN_TEXT: "text/plain"
    },
    Utilities: {
      formatDate: () => "2026-12-05"
    },
    HtmlService: {},
    ScriptApp: {},
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) }
  };
  vm.runInNewContext(src, ctx);

  // 1. saveIssueReports creates issue_reports.json with sorted items & unresolvedCount
  const res1 = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: "saveIssueReports",
        items: [
          {
            exerciseId: "home_smr",
            exerciseName: "폼롤러",
            issueTypes: ["needs_check"],
            note: "",
            reportedAt: "2026-12-05T01:00:00.000Z"
          },
          {
            exerciseId: "home_deep_pushup",
            exerciseName: "딥 푸시업",
            issueTypes: ["image_missing"],
            autoDetected: true,
            reportedAt: "2026-12-05T02:00:00.000Z"
          }
        ],
        removeIds: []
      })
    }
  }));
  assert.equal(res1.ok, true);
  assert.equal(res1.unresolvedCount, 2);
  assert.equal(res1.items[0].exerciseId, "home_deep_pushup");

  // 2. Union-merge & automatic removal of needs_check
  const res2 = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        action: "saveIssueReports",
        items: [
          {
            exerciseId: "home_smr",
            exerciseName: "폼롤러",
            issueTypes: ["text_error", "image_mismatch"],
            note: "설명 수정 필요",
            reportedAt: "2026-12-05T03:00:00.000Z"
          }
        ],
        removeIds: []
      })
    }
  }));
  assert.equal(res2.unresolvedCount, 2);
  const smr = res2.items.find(x => x.exerciseId === "home_smr");
  assert.deepEqual(smr.issueTypes, ["text_error", "image_mismatch"]);
  assert.equal(smr.note, "설명 수정 필요");
  assert.equal(res2.items[0].exerciseId, "home_smr");

  // 3. Resolved item reopened when re-reported & co-bundled via workout_log POST
  const storedFile = driveFiles.get("issue_reports.json");
  const parsedStored = JSON.parse(storedFile.getBlob().getDataAsString());
  parsedStored.items = parsedStored.items.map(it =>
    it.exerciseId === "home_deep_pushup" ? Object.assign({}, it, { resolved: true, resolvedAt: "2026-12-05T03:30:00.000Z" }) : it
  );
  storedFile.setContent(JSON.stringify(parsedStored));

  const resBundled = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        updatedAt: "2026-12-05T04:00:00.000Z",
        log: { date: "2026-12-05", exercises: [{ id: "home_smr", name: "폼롤러" }] },
        issueReports: {
          items: [
            {
              exerciseId: "home_deep_pushup",
              exerciseName: "딥 푸시업",
              issueTypes: ["app_bug"],
              reportedAt: "2026-12-05T04:00:00.000Z"
            }
          ],
          removeIds: ["home_smr"]
        }
      })
    }
  }));
  assert.equal(resBundled.ok, true);
  assert.equal(resBundled.issueReports.unresolvedCount, 1);

  // 4. doGet action=getIssueReports verifies persisted reopened state & removal
  const fetched = JSON.parse(ctx.doGet({ parameter: { action: "getIssueReports" } }));
  assert.equal(fetched.ok, true);
  assert.equal(fetched.unresolvedCount, 1);
  assert.equal(fetched.items.length, 1);
  assert.equal(fetched.items[0].exerciseId, "home_deep_pushup");
  assert.equal(fetched.items[0].resolved, false);
  assert.equal(fetched.items[0].resolvedAt, null);
  assert.deepEqual(fetched.items[0].issueTypes, ["app_bug"]);
});

test("Real screen-off presets (5m default, 0=off), zero fake dim/blackout, 10-min zombie timer cap & sync tracking bridge", async () => {
  assert.deepEqual(IDLE_BLACKOUT_PRESETS, [60, 120, 180, 300, 0]);
  assert.equal(DEFAULT_TIMER_ZOMBIE_CAP_MS, 600_000);

  // 1. Default 300s (5m): Active (0~299s -> keepScreenOn=true), Sleep Allowed (>=300s -> keepScreenOn=false), zero fake dim/blackout
  const sActive = evaluatePowerSaveStage({ autoPowerSave: true, idleBlackoutSec: 300, elapsedSinceInteractionMs: 299_000 });
  assert.equal(sActive.stage, "active");
  assert.equal(sActive.keepScreenOn, true);
  assert.equal(sActive.wakeLockActive, false);
  assert.equal(sActive.dimmed, false);
  assert.equal(sActive.blackout, false);

  const sSleep = evaluatePowerSaveStage({ autoPowerSave: true, idleBlackoutSec: 300, elapsedSinceInteractionMs: 300_000 });
  assert.equal(sSleep.stage, "sleep_allowed");
  assert.equal(sSleep.keepScreenOn, false);
  assert.equal(sSleep.wakeLockActive, false);
  assert.equal(sSleep.dimmed, false);
  assert.equal(sSleep.blackout, false);

  // 2. Preset 60s & 0 (off)
  assert.equal(evaluatePowerSaveStage({ autoPowerSave: true, idleBlackoutSec: 60, elapsedSinceInteractionMs: 60_000 }).stage, "sleep_allowed");
  const sOffPreset = evaluatePowerSaveStage({ autoPowerSave: true, idleBlackoutSec: 0, elapsedSinceInteractionMs: 999_999 });
  assert.equal(sOffPreset.stage, "active");
  assert.equal(sOffPreset.keepScreenOn, true);
  assert.equal(sOffPreset.dimmed, false);
  assert.equal(sOffPreset.blackout, false);

  // 3. Running timer stays awake with wakeLockActive=true under 10m, then triggers Zombie pause at 10m (600,000ms)
  const sTimerOk = evaluatePowerSaveStage({ autoPowerSave: true, hasRunningTimer: true, elapsedSinceInteractionMs: 599_000 });
  assert.equal(sTimerOk.stage, "timer_active");
  assert.equal(sTimerOk.keepScreenOn, true);
  assert.equal(sTimerOk.wakeLockActive, true);
  assert.equal(sTimerOk.zombieTriggered, false);

  const sZombie = evaluatePowerSaveStage({ autoPowerSave: true, hasRunningTimer: true, elapsedSinceInteractionMs: 600_000 });
  assert.equal(sZombie.stage, "sleep_allowed");
  assert.equal(sZombie.keepScreenOn, false);
  assert.equal(sZombie.wakeLockActive, false);
  assert.equal(sZombie.zombieTriggered, true);

  // 4. Controller never emits setScreenDim(true) & sync service reports setSyncInProgress(true/false) around network calls
  const bridgeEvents = [];
  const prevWindow = globalThis.window;
  const prevFetch = globalThis.fetch;
  try {
    globalThis.window = {
      AndroidBridge: {
        setPowerSaveConfig: (keep, auto) => bridgeEvents.push(["setPowerSaveConfig", keep, auto]),
        setPowerSaveIdleTimeoutSec: sec => bridgeEvents.push(["setPowerSaveIdleTimeoutSec", sec]),
        setTimerActive: active => bridgeEvents.push(["setTimerActive", active]),
        reportUserInteraction: () => bridgeEvents.push(["reportUserInteraction"]),
        setSyncInProgress: inProg => bridgeEvents.push(["setSyncInProgress", inProg]),
        setScreenDim: dimmed => bridgeEvents.push(["setScreenDim", dimmed])
      }
    };

    const storage = makeMemoryStorage();
    const store = createStore(storage);
    let fakeNow = 10_000;
    let timerRunning = false;
    let zombiePaused = 0;

    const ctrl = createPowerSaveController(store, {
      nowFn: () => fakeNow,
      getRuntimeContext: () => ({
        isVisible: true,
        hasRunningTimer: timerRunning
      }),
      onZombieTimerPause: () => {
        zombiePaused += 1;
        timerRunning = false;
      }
    });

    ctrl.sync({ reason: "init" });
    fakeNow += 305_000;
    ctrl.sync({ reason: "idle_timeout" });
    assert.equal(ctrl.getState().stage, "sleep_allowed");
    assert.equal(ctrl.getState().keepScreenOn, false);
    assert.equal(bridgeEvents.some(e => e[0] === "setScreenDim" && e[1] === true), false);

    // Interaction restores active state
    ctrl.markInteraction({ force: true });
    assert.equal(ctrl.getState().stage, "active");
    assert.equal(ctrl.getState().keepScreenOn, true);

    // Zombie timer pause at 10m
    timerRunning = true;
    ctrl.markInteraction({ force: true });
    fakeNow += 600_000;
    ctrl.sync({ reason: "idle_timeout" });
    assert.equal(zombiePaused, 1);
    assert.equal(timerRunning, false);

    // Sync service notifies setSyncInProgress(true -> false) around fetch
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, todayRoutine: store.state.todayRoutine, records: {}, history: [] })
    });
    const syncSvc = createSyncService(store);
    assert.equal(syncSvc.isSyncInFlight(), false);
    const pullOk = await syncSvc.pullFromGoogleDrive(true);
    assert.equal(pullOk, true);
    assert.equal(syncSvc.isSyncInFlight(), false);
    assert.deepEqual(
      bridgeEvents.filter(e => e[0] === "setSyncInProgress"),
      [["setSyncInProgress", true], ["setSyncInProgress", false]]
    );

    ctrl.destroy();
  } finally {
    globalThis.fetch = prevFetch;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test("Swap history overwrite, nextDayPlan, progressionBadge/targetRpe & manualRidingLog sync cleanly across log/history/Code.gs", () => {
  const today = getWorkoutDateStr();
  const tomorrow = addDaysLocal(today, 1);

  const store = createStore(
    makeMemoryStorage({
      sessionDate: today,
      todayRoutine: {
        date: today,
        mode: "home",
        title: "테스트 루틴",
        items: [
          {
            id: "home_deep_pushup",
            sets: 3,
            reps: "12회",
            isProgression: true,
            progressionBadge: "🔥 증량 도전 (+2회)",
            targetRpe: "7~8"
          },
          { id: "home_smr_glute", sets: 2, reps: "45초" }
        ]
      }
    })
  );

  // Task 3 (#5): progression & targetRpe fields propagate cleanly and omit safely when absent
  const routineItems = store.getTodayRoutineExercises();
  assert.equal(routineItems[0].isProgression, true);
  assert.equal(routineItems[0].progressionBadge, "🔥 증량 도전 (+2회)");
  assert.equal(routineItems[0].targetRpe, "7~8");
  assert.equal(routineItems[1].isProgression, false);
  assert.equal(routineItems[1].progressionBadge, "");
  assert.equal(routineItems[1].targetRpe, "");

  // Task 1 (#1): Complete 2 sets on pushup, then swap -> completedSets drops from 2 to 0, yet swapped exercise MUST overwrite history
  const firstRec = store.getRecord(routineItems[0], today);
  firstRec.sets[0].done = true;
  firstRec.sets[1].done = true;
  store.markUserInteractedToday();
  const initialLog = upsertTodayHistory(store, today);
  assert.equal(initialLog.summary.completedSets, 2);

  const swapped = store.replaceTodayRoutineExercise(0, "home_kb_floor_2arm", "variation");
  assert.equal(swapped, true);
  const swappedLog = upsertTodayHistory(store, today);
  assert.equal(swappedLog.exercises[0].id, "home_kb_floor_2arm");
  assert.equal(swappedLog.exercises[0].swappedFrom, "home_deep_pushup");
  assert.equal(swappedLog.exercises[0].swapReason, "variation");

  const histToday = store.state.history.find(h => h.date === today);
  assert.equal(histToday.exercises.length, 2);
  assert.equal(histToday.exercises[0].id, "home_kb_floor_2arm");
  assert.equal(histToday.exercises.some(x => x.id === "home_deep_pushup"), false);

  // Task 2 (#3): nextDayPlan toggle & deselect
  const planGym = store.setNextDayPlan("gym");
  assert.equal(planGym.mode, "gym");
  assert.equal(planGym.targetDate, tomorrow);
  assert.ok(planGym.updatedAt);

  const planCleared = store.setNextDayPlan("gym");
  assert.equal(planCleared.mode, null);
  assert.equal(planCleared.targetDate, tomorrow);

  const planRiding = store.setNextDayPlan("riding_focus");
  assert.equal(planRiding.mode, "riding_focus");

  // Task 4 (#6): manualRidingLog quick save
  const rLog = store.setManualRidingLog({ date: today, type: "indoor", durationMin: 60, zone: "Z2" });
  assert.deepEqual(
    { date: rLog.date, type: rLog.type, durationMin: rLog.durationMin, zone: rLog.zone },
    { date: today, type: "indoor", durationMin: 60, zone: "Z2" }
  );
  assert.ok(rLog.updatedAt);

  const builtLog = buildWorkoutLogPayload(store, today);
  assert.equal(builtLog.nextDayPlan.mode, "riding_focus");
  assert.equal(builtLog.nextDayPlan.targetDate, tomorrow);
  assert.equal(builtLog.manualRidingLog.durationMin, 60);
  assert.equal(builtLog.manualRidingLog.type, "indoor");
  assert.equal(builtLog.manualRidingLog.zone, "Z2");

  // Verify Apps Script Code.gs overwrites swapped exercise in workout_history.json even when pre-swap had higher completedSets
  const codePath = path.resolve(__dirname, "../../workout-drive-sync/Code.gs");
  const src = fs.readFileSync(codePath, "utf8");
  const driveFiles = new Map();
  const makeMockFile = (id, name, initialText = "") => {
    let text = initialText;
    return {
      getId: () => id,
      getName: () => name,
      isTrashed: () => false,
      setTrashed: () => {},
      setContent: s => { text = s; },
      getLastUpdated: () => new Date(),
      getBlob: () => ({ getDataAsString: () => text, getBytes: () => Buffer.from(text, "utf8") })
    };
  };
  let fid = 1;
  const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  const folder = {
    getFiles: () => iter([...driveFiles.values()]),
    getFilesByName: name => iter([...driveFiles.values()].filter(f => f.getName() === name)),
    getFolders: () => iter([]),
    getFoldersByName: () => iter([]),
    createFile: (name, content) => {
      const f = makeMockFile(`f_${fid++}`, name, content);
      driveFiles.set(name, f);
      return f;
    }
  };
  const ctx = {
    Logger: { log: () => {} },
    DriveApp: { getFolderById: () => folder, getFileById: () => null },
    ContentService: { MimeType: { JSON: "JSON", TEXT: "TEXT" }, createTextOutput: s => ({ setMimeType: () => s }) },
    MimeType: { JSON: "application/json", PLAIN_TEXT: "text/plain" },
    Utilities: { formatDate: () => today },
    HtmlService: {},
    ScriptApp: {},
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) }
  };
  vm.runInNewContext(src, ctx);

  // Seed stale server history with pre-swap pushup having 2 completed sets & older savedAt
  folder.createFile(
    "workout_history.json",
    JSON.stringify({
      history: [{
        date: today,
        savedAt: new Date(Date.now() - 60_000).toISOString(),
        summary: { totalExercises: 2, completedExercises: 0, skippedExercises: 0, totalSets: 5, completedSets: 2 },
        exercises: [{ id: "home_deep_pushup", name: "푸시업 바 딥 푸시업", completedSets: 2 }]
      }]
    })
  );

  // Post newer swapped workout_log & history
  const postRes = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        updatedAt: new Date().toISOString(),
        history: store.state.history,
        nextDayPlan: store.state.nextDayPlan,
        manualRidingLog: store.state.manualRidingLog,
        log: builtLog
      })
    }
  }));
  assert.equal(postRes.ok, true);

  const savedLogFile = JSON.parse(driveFiles.get("workout_log.json").getBlob().getDataAsString());
  const savedHistFile = JSON.parse(driveFiles.get("workout_history.json").getBlob().getDataAsString());
  assert.equal(savedLogFile.nextDayPlan.mode, "riding_focus");
  assert.equal(savedLogFile.manualRidingLog.durationMin, 60);
  assert.equal(savedHistFile.nextDayPlan.mode, "riding_focus");
  assert.equal(savedHistFile.manualRidingLog.durationMin, 60);

  const histDay = savedHistFile.history.find(h => h.date === today);
  assert.equal(histDay.exercises.length, 2);
  assert.equal(histDay.exercises[0].id, "home_kb_floor_2arm");
  assert.equal(histDay.exercises[0].swappedFrom, "home_deep_pushup");
  assert.equal(histDay.exercises.some(e => e.id === "home_deep_pushup"), false);
});

test("Swapped exercise stays swapped & completed across same-date Drive pull and Code.gs GET load", () => {
  const today = getWorkoutDateStr();
  const tomorrow = addDaysLocal(today, 1);

  const rawTodayRoutine = {
    date: today,
    mode: "home",
    items: [
      { id: "home_deep_pushup", label: "푸시업 바 딥 푸시업", sets: 3, reps: "12회" },
      { id: "home_kb_goblet_squat", label: "케틀벨 고블릿 스쿼트", sets: 3, reps: "10회" }
    ]
  };
  const store = createStore(
    makeMemoryStorage({
      sessionDate: today,
      todayRoutine: JSON.parse(JSON.stringify(rawTodayRoutine))
    })
  );

  // 1. Swap exercise A (home_deep_pushup) -> B (home_kb_floor_2arm)
  const swapped = store.replaceTodayRoutineExercise(0, "home_kb_floor_2arm", "variation");
  assert.equal(swapped, true);

  let items = store.getTodayRoutineExercises();
  assert.equal(items[0].id, "home_kb_floor_2arm");
  assert.equal(items[0].swappedFrom, "home_deep_pushup");

  const altRecAfterSwap = store.state.records.home_kb_floor_2arm;
  assert.equal(altRecAfterSwap.lastUpdatedDate, today);
  assert.equal(altRecAfterSwap.skipped, false);
  assert.equal(altRecAfterSwap.sets.length, items[0].defaultSets);

  // 2. Complete all sets of replacement exercise B
  const rec = store.getRecord(items[0], today);
  rec.sets.forEach(s => { s.done = true; });
  rec.isCompleted = true;
  rec.rpe = 8;
  rec.lastUpdatedDate = today;
  upsertTodayHistory(store, today);
  store.persistState();

  // 3. Same-date Drive pull returning raw today_routine (still holding original A) + stale record for B
  const pullRes = applyLoadedDriveData(
    store,
    {
      ok: true,
      todayRoutine: JSON.parse(JSON.stringify(rawTodayRoutine)),
      records: {
        home_kb_floor_2arm: {
          sets: [
            { weightKg: 16, reps: "10회", done: false },
            { weightKg: 16, reps: "10회", done: false },
            { weightKg: 16, reps: "10회", done: false }
          ],
          isCompleted: false,
          rpe: null,
          lastUpdatedDate: "2025-01-01"
        },
        home_deep_pushup: {
          sets: [{ weightKg: 0, reps: "12회", done: false }],
          isCompleted: false,
          lastUpdatedDate: today
        }
      },
      history: []
    },
    { today, silent: true }
  );
  assert.equal(pullRes, true);

  // Assert B stays swapped and completed after same-date merge
  items = store.getTodayRoutineExercises();
  assert.equal(items[0].id, "home_kb_floor_2arm");
  assert.equal(items[0].swappedFrom, "home_deep_pushup");
  assert.equal(items.length, 2);
  const recAfterPull = store.getRecord(items[0], today);
  assert.equal(recAfterPull.isCompleted, true);
  assert.equal(recAfterPull.sets.every(s => s.done), true);
  assert.equal(recAfterPull.rpe, 8);

  // 4. Verify Apps Script Code.gs preserves swapped todayRoutine even when raw today_routine_YYYY-MM-DD.json exists
  const codePath = path.resolve(__dirname, "../../workout-drive-sync/Code.gs");
  const src = fs.readFileSync(codePath, "utf8");
  const driveFiles = new Map();
  const makeMockFile = (id, name, initialText = "") => {
    let text = initialText;
    return {
      getId: () => id,
      getName: () => name,
      isTrashed: () => false,
      setTrashed: () => {},
      setContent: s => { text = s; },
      getLastUpdated: () => new Date(),
      getBlob: () => ({ getDataAsString: () => text, getBytes: () => Buffer.from(text, "utf8") })
    };
  };
  let fid = 1;
  const iter = arr => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  const folder = {
    getFiles: () => iter([...driveFiles.values()]),
    getFilesByName: name => iter([...driveFiles.values()].filter(f => f.getName() === name)),
    getFolders: () => iter([]),
    getFoldersByName: () => iter([]),
    createFile: (name, content) => {
      const f = makeMockFile(`f_${fid++}`, name, content);
      driveFiles.set(name, f);
      return f;
    }
  };
  const ctx = {
    Logger: { log: () => {} },
    DriveApp: { getFolderById: () => folder, getFileById: () => null },
    ContentService: { MimeType: { JSON: "JSON", TEXT: "TEXT" }, createTextOutput: s => ({ setMimeType: () => s }) },
    MimeType: { JSON: "application/json", PLAIN_TEXT: "text/plain" },
    Utilities: { formatDate: () => today },
    HtmlService: {},
    ScriptApp: {},
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) }
  };
  vm.runInNewContext(src, ctx);

  // Put raw unswapped today_routine_YYYY-MM-DD.json in Drive
  folder.createFile(`today_routine_${today}.json`, JSON.stringify(rawTodayRoutine));

  const postRes = JSON.parse(ctx.doPost({
    postData: {
      contents: JSON.stringify({
        updatedAt: new Date().toISOString(),
        todayRoutine: store.state.todayRoutine,
        records: store.state.records,
        history: store.state.history,
        log: buildWorkoutLogPayload(store, today)
      })
    }
  }));
  assert.equal(postRes.ok, true);

  const loadRes = JSON.parse(ctx.doGet({ parameter: { action: "load" } }));
  assert.equal(loadRes.ok, true);
  assert.equal(loadRes.todayRoutine.date, today);
  assert.equal(loadRes.todayRoutine.items[0].id, "home_kb_floor_2arm");
  assert.equal(loadRes.todayRoutine.items[0].swappedFrom, "home_deep_pushup");
  assert.equal(loadRes.records.home_kb_floor_2arm.isCompleted, true);

  // 5. Verify newer-date todayRoutine DOES advance when date increases
  applyLoadedDriveData(
    store,
    {
      ok: true,
      todayRoutine: { date: tomorrow, mode: "home", items: [{ id: "home_deep_pushup", label: "푸시업 바 딥 푸시업", sets: 3, reps: "12회" }] },
      records: {},
      history: []
    },
    { today: tomorrow, silent: true }
  );
  assert.equal(store.state.todayRoutine.date, tomorrow);
  assert.equal(store.getTodayRoutineExercises()[0].id, "home_deep_pushup");
});

test("v13.0 Unified Timer Hub state machine, 3-2-1 countdown feedback & Warmup Auto-Flow transitions", () => {
  const store = createStore(makeMemoryStorage({
    sessionDate: getWorkoutDateStr(),
    todayRoutine: {
      date: getWorkoutDateStr(),
      mode: "home",
      items: [
        { id: "home_smr", sets: 2, reps: "45초" },
        { id: "home_hip_flexor_stretch", sets: 2, reps: "좌우 각 30초" },
        { id: "home_deep_pushup", sets: 3, reps: "10회" }
      ]
    }
  }));

  // 1. computeUnifiedHubState switches cleanly between work -> rest -> idle(timed / rep)
  const items = store.getTodayRoutineExercises();
  const smrEx = items[0];
  const pushEx = items[2];

  const idleRepSnap = computeUnifiedHubState({
    t: { exerciseId: pushEx.id, running: false, duration: 60, remaining: 60 },
    wt: null,
    ex: pushEx,
    timedSec: 0,
    isStretch: false
  });
  assert.equal(idleRepSnap.mode, "idle");
  assert.equal(idleRepSnap.stateClass, "is-idle-reps");
  assert.equal(idleRepSnap.restSec, pushEx.restSec || 60);

  const restSnap = computeUnifiedHubState({
    t: { exerciseId: pushEx.id, running: true, duration: 60, remaining: 30 },
    wt: null,
    ex: pushEx,
    timedSec: 0,
    isStretch: false
  });
  assert.equal(restSnap.mode, "rest");
  assert.equal(restSnap.stateClass, "is-rest-running");
  assert.equal(restSnap.pct, 50);
  assert.ok(restSnap.statusLabel.includes("00:30"));

  const workSwitchSnap = computeUnifiedHubState({
    t: { exerciseId: smrEx.id, running: true, duration: 15, remaining: 15 },
    wt: { exerciseId: smrEx.id, phase: "switch_prep", duration: 30, remaining: 30, prepRemaining: 4, switchDuration: 5, totalSides: 2, sideIndex: 1 },
    ex: smrEx,
    timedSec: 30,
    isStretch: true
  });
  assert.equal(workSwitchSnap.mode, "work");
  assert.equal(workSwitchSnap.stateClass, "is-work-switch_prep");
  assert.equal(workSwitchSnap.pct, 80);
  assert.equal(workSwitchSnap.canSkipSide, true);

  // 2. Rest timer 3-2-1 countdown triggers countdown chime 3 times + completion feedback + addSeconds(-15) clamp
  const audioEvents = [];
  const prevWindow = globalThis.window;
  let completedCalled = 0;
  try {
    globalThis.window = {
      AndroidBridge: {
        playCountdownSound: isGo => audioEvents.push(["countdown", isGo]),
        playRestCompleteSound: () => audioEvents.push(["rest_complete"])
      }
    };
    const restCtrl = createTimerController(store, {
      onComplete: () => { completedCalled += 1; }
    });
    restCtrl.start(20, "휴식", pushEx.id);
    restCtrl.addSeconds(-15);
    assert.ok(restCtrl.timer.remaining >= 4 && restCtrl.timer.remaining <= 6);
    restCtrl.addSeconds(-15); // clamped to >= 1 instead of dropping <= 0 immediately
    assert.equal(restCtrl.timer.remaining, 1);

    // Simulate 3 -> 2 -> 1 -> 0 wall clock ticks
    restCtrl.start(5, "3초테스트", pushEx.id);
    restCtrl.timer.endTimestamp = Date.now() + 2500; // ceil -> 3
    restCtrl.syncWithClock();
    restCtrl.timer.endTimestamp = Date.now() + 1500; // ceil -> 2
    restCtrl.syncWithClock();
    restCtrl.timer.endTimestamp = Date.now() + 500; // ceil -> 1
    restCtrl.syncWithClock();
    assert.deepEqual(audioEvents, [
      ["countdown", false],
      ["countdown", false],
      ["countdown", false]
    ]);

    restCtrl.timer.endTimestamp = Date.now() - 10; // complete -> 0
    const finished = restCtrl.syncWithClock();
    assert.equal(finished, true);
    assert.equal(completedCalled, 1);
    assert.equal(restCtrl.timer.running, false);
    assert.deepEqual(audioEvents[3], ["rest_complete"]);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }

  // 3. Warmup Auto-Flow 3-branch progression:
  // (a) Set 1 of home_smr done -> Branch 1: next_set with 8s short rest on same card
  const rec0 = store.getRecord(items[0]);
  rec0.sets[0].done = true;
  const t1 = resolveWarmupAutoFlowTransition({
    items,
    currentIndex: 0,
    getRecord: store.getRecord,
    isWarmupOrStretch,
    parseTimedSeconds
  });
  assert.equal(t1.action, "next_set");
  assert.equal(t1.nextIndex, 0);
  assert.equal(t1.nextSetIdx, 1);
  assert.equal(t1.waitSec, 8);
  assert.equal(t1.nextSec, 45);

  // (b) Set 2 of home_smr done -> Branch 2: next_warmup_exercise advancing to home_hip_flexor_stretch (8s prep)
  rec0.sets[1].done = true;
  rec0.isCompleted = true;
  const t2 = resolveWarmupAutoFlowTransition({
    items,
    currentIndex: 0,
    getRecord: store.getRecord,
    isWarmupOrStretch,
    parseTimedSeconds
  });
  assert.equal(t2.action, "next_warmup_exercise");
  assert.equal(t2.nextIndex, 1);
  assert.equal(t2.nextEx.id, "home_hip_flexor_stretch");
  assert.equal(t2.waitSec, 8);
  assert.equal(t2.nextSec, 30);

  // (c) Last warmup done -> next is strength exercise (home_deep_pushup) -> Branch 3: stop_strength_reached
  const rec1 = store.getRecord(items[1]);
  rec1.sets.forEach(s => { s.done = true; });
  rec1.isCompleted = true;
  const t3 = resolveWarmupAutoFlowTransition({
    items,
    currentIndex: 1,
    getRecord: store.getRecord,
    isWarmupOrStretch,
    parseTimedSeconds
  });
  assert.equal(t3.action, "stop_strength_reached");
  assert.equal(t3.nextIndex, 2);
  assert.equal(t3.nextEx.id, "home_deep_pushup");
});

test("v13.1 Seated leg curl update & bidirectional pec deck split", () => {
  const legCurl = EXERCISES.find(x => x.id === "gym_leg_curl");
  assert.equal(legCurl.name, "레그컬 (시티드 타입)");
  assert.equal(legCurl.equipment, "시티드 레그컬 머신");
  const legCurlEn = ENRICHED_DB.gym_leg_curl;
  assert.equal(legCurlEn.phases.length, 8);
  assert.ok(legCurlEn.phases.every(p => p.title && p.cue && p.cue.length <= 39));
  assert.ok(legCurlEn.doCue.includes("허벅지 패드"));
  assert.ok(legCurlEn.dontCue.includes("시트에서 뜨거나"));

  const pecDeck = EXERCISES.find(x => x.id === "gym_pec_deck");
  assert.equal(pecDeck.name, "팩덱플라이 (정방향 · 가슴)");
  assert.equal(getMuscleGroup(pecDeck), "push");

  const revPecDeck = EXERCISES.find(x => x.id === "gym_reverse_pec_deck");
  assert.ok(revPecDeck);
  assert.equal(revPecDeck.name, "리버스 팩덱플라이 (역방향 · 후면어깨)");
  assert.equal(getMuscleGroup(revPecDeck), "pull");
  assert.deepEqual(mapExerciseToMuscleRegions(revPecDeck), { primary: ["traps_rear_delts"], secondary: ["lats"], stretch: [] });

  const revEn = ENRICHED_DB.gym_reverse_pec_deck;
  assert.equal(revEn.frameCount, 8);
  assert.equal(revEn.unilateral, false);
  assert.deepEqual(revEn.tags, ["#후면어깨", "#거북목교정", "🛡️ 관절친화"]);
  assert.equal(revEn.phases.length, 8);
  const media = getGuideMedia("gym_reverse_pec_deck");
  assert.equal(media.frameCount, 8);
  assert.equal(media.anim, "./assets/guides/gym_reverse_pec_deck_anim.webp");
  assert.equal(media.full, "./assets/guides/gym_reverse_pec_deck_full.webp");
  assert.ok(GYM_TO_HOME_MAP.gym_reverse_pec_deck.length >= 2);
  assert.ok(HOME_TO_GYM_MAP.home_prone_ytw.includes("gym_reverse_pec_deck"));
});

test("v13.1 Home lower 6 new ROM exercises registration & metadata", () => {
  const expected = [
    { id: "home_band_squat", unilateral: false, tags: ["#고부하하체", "#밴드저항", "#라이딩파워"], primary: ["quads_hip", "glutes"] },
    { id: "home_band_good_morning", unilateral: false, tags: ["#후면사슬", "#밴드저항", "🛡️ 관절친화"], primary: ["hamstrings", "glutes"] },
    { id: "home_kb_hip_thrust", unilateral: false, tags: ["#둔근집중", "#라이딩파워", "🔇 무소음"], primary: ["glutes", "hamstrings"] },
    { id: "home_side_lying_abduction", unilateral: true, tags: ["#중둔근안정", "고립", "🔇 무소음"], primary: ["glutes"] },
    { id: "home_band_rdl", unilateral: false, tags: ["#햄스트링집중", "#밴드저항", "🔇 무소음"], primary: ["hamstrings", "glutes"] },
    { id: "home_kb_heel_elevated_squat", unilateral: false, tags: ["#앞허벅지집중", "#고부하하체", "#라이딩파워"], primary: ["quads_hip", "glutes"] }
  ];
  for (const spec of expected) {
    const ex = EXERCISES.find(x => x.id === spec.id);
    assert.ok(ex, `Missing EXERCISES entry: ${spec.id}`);
    assert.equal(ex.mode, "home");
    assert.equal(getMuscleGroup(ex), "legs");
    const en = ENRICHED_DB[spec.id];
    assert.ok(en, `Missing ENRICHED_DB entry: ${spec.id}`);
    assert.ok(en.frameCount >= 4 && en.frameCount <= 8);
    assert.equal(en.phases.length, en.frameCount);
    assert.equal(en.unilateral, spec.unilateral);
    assert.deepEqual(en.tags, spec.tags);
    const hm = mapExerciseToMuscleRegions(ex);
    for (const p of spec.primary) {
      assert.ok(hm.primary.includes(p), `${spec.id} primary missing ${p}`);
    }
    const media = getGuideMedia(spec.id);
    assert.equal(media.frameCount, en.frameCount);
    assert.equal(media.anim, `./assets/guides/${spec.id}_anim.webp`);
    assert.equal(media.full, `./assets/guides/${spec.id}_full.webp`);
    assert.ok(HOME_TO_GYM_MAP[spec.id]?.length >= 2);
  }
});

test("v13.2/v13.13 Full-width hero animation (no right rail) & Option B clean view (no Option A mini muscle overlay)", () => {
  const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const cssCode = fs.readFileSync(path.resolve(__dirname, "../src/styles/main.css"), "utf8");

  // 1. Right thumbnail rail (.hero-anim-rail) removed & single-column full-width grid enforced
  assert.equal(cardCode.includes("hero-anim-rail"), false);
  assert.equal(cardCode.includes("railHtml"), false);
  assert.equal(cssCode.includes(".hero-anim-rail"), false);
  assert.match(cssCode, /\.hero-anim-split\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s);

  // 2. Option A mini muscle overlay & dedicated CSS removed cleanly in v13.13
  assert.equal(cardCode.includes("renderHeroMiniMuscleHtml"), false);
  assert.equal(cardCode.includes("data-hero-mini-muscle"), false);
  assert.equal(cardCode.includes("hero-muscle-mini"), false);
  assert.equal(cssCode.includes(".hero-muscle-mini"), false);
  assert.equal(cssCode.includes("muscleLoadCycle"), false);
});

test("v13.3 Consolidated card briefing box & deduplicated guide modal", () => {
  // 1. Breath flow deduplication & distinct tip filtering
  assert.equal(
    summarizeBreathFlow([
      { breath: "들이마시기" },
      { breath: "들이마시기" },
      { breath: "내쉬기" },
      { breath: "들이마시기" }
    ]),
    "들이마시기 → 내쉬기 → 들이마시기"
  );
  assert.equal(
    hasDistinctTipText("골반을 패드에 고정해 당기기", "허벅지 패드로 골반을 고정하고 등받이에 등을 붙인 채 당기기", ""),
    false
  );
  assert.equal(
    hasDistinctTipText("페달링 무릎 흔들림을 잡아주는 핵심 보조 운동입니다", "등을 패드에 붙이고 천천히 모으기", "반동으로 부딪히지 않기"),
    true
  );

  // 2. Card & Modals source structure verification
  const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const modalCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  const cssCode = fs.readFileSync(path.resolve(__dirname, "../src/styles/main.css"), "utf8");

  assert.equal(cardCode.includes("card-tag-strip"), false);
  assert.equal(cardCode.includes("card-multi-step-tabs"), false);
  assert.equal(cardCode.includes("card-coach-ox"), false);
  assert.equal(cardCode.includes("training-criteria-pill"), false);
  assert.ok(cardCode.includes("card-briefing-box"));
  assert.ok(cardCode.includes("card-briefing-step"));
  assert.ok(cardCode.includes("card-briefing-meta"));
  assert.ok(cardCode.includes("card-briefing-dont"));
  assert.ok(cardCode.includes("card-utility-bar"));
  assert.match(cardCode, /ex\.reason\s*\?\s*`<div class="card-reason-pill">/);
  assert.match(cardCode, /if\s*\(\s*cardStepIdx\s*>=\s*0\s*\)\s*cardGuideMode\s*=\s*"still"/);

  const guideModalSlice = modalCode.slice(
    modalCode.indexOf("function renderGuideModalBody"),
    modalCode.indexOf("function openExerciseGuideModal")
  );
  assert.ok(modalCode.includes("summarizeBreathFlow"));
  assert.ok(modalCode.includes("hasDistinctTipText"));
  assert.equal(guideModalSlice.includes("modal-rule-hint"), false);
  assert.equal(guideModalSlice.includes("renderTagBadgesHtml"), false);
  assert.ok(cssCode.includes(".card-briefing-box"));
});

test("v13.6 Representative exercise card thumbnails render cleanly on dashboard and catalog", () => {
  const squatThumb = renderExerciseThumbHtml(EXERCISES.find(x => x.id === "home_goblet_squat"), "dash");
  assert.ok(squatThumb.includes("ex-thumb-dash"));
  assert.ok(squatThumb.includes("./assets/guides/home_goblet_squat_1.webp"));
  assert.ok(squatThumb.includes('loading="lazy"'));

  const customStretchThumb = renderExerciseThumbHtml({ id: "custom_stretch_1", category: "스트레칭" }, "cat");
  assert.ok(customStretchThumb.includes("ex-thumb-cat"));
  assert.ok(customStretchThumb.includes("is-fallback"));
  assert.ok(customStretchThumb.includes("🧘"));

  const dashCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/dashboard.mjs"), "utf8");
  const catCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/catalog.mjs"), "utf8");
  assert.ok(dashCode.includes('renderExerciseThumbHtml(ex, "dash")'));
  assert.ok(catCode.includes('renderExerciseThumbHtml(ex, "cat")'));
});

test("v13.7 Optional light/hard intensity buttons & default moderate (적당함) auto-completion", () => {
  assert.equal(LIGHT_RPE, 5);
  assert.equal(DEFAULT_MODERATE_RPE, 7);
  assert.equal(HARD_RPE, 9);

  // Unselected feedback resolves to moderate RPE 7
  assert.equal(resolveStrengthCompletionRpe(null), 7);
  assert.equal(resolveStrengthCompletionRpe(0), 7);
  assert.equal(resolveStrengthCompletionRpe(undefined), 7);
  assert.equal(resolveStrengthCompletionRpe(LIGHT_RPE), 5);
  assert.equal(resolveStrengthCompletionRpe(HARD_RPE), 9);

  assert.deepEqual(getIntensityMeta(null), { code: "moderate", label: "적당함", rpe: 7, isCustom: false });
  assert.deepEqual(getIntensityMeta(5), { code: "light", label: "약함", rpe: 5, isCustom: true });
  assert.deepEqual(getIntensityMeta(7), { code: "moderate", label: "적당함", rpe: 7, isCustom: false });
  assert.deepEqual(getIntensityMeta(9), { code: "hard", label: "강함", rpe: 9, isCustom: true });

  // Card, modal & direct-finish handlers must no longer trigger inline RPE prompt or bottom sheet on completion
  const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const modalCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  const mainCode = fs.readFileSync(path.resolve(__dirname, "../src/js/main.mjs"), "utf8");

  assert.equal(cardCode.includes("inlineRpeBar"), false);
  assert.equal(cardCode.includes("openRpeBottomSheet"), false);
  assert.ok(cardCode.includes('data-card-action="toggle-rpe-quick"'));
  assert.ok(cardCode.includes("🪶 약함"));
  assert.ok(cardCode.includes("🔥 강함"));
  assert.ok(cardCode.includes("modals.directFinishExercise"));
  assert.ok(modalCode.includes("resolveStrengthCompletionRpe(rec.rpe)"));
  assert.equal(mainCode.includes("openRpeBottomSheet"), false);
  assert.ok(mainCode.includes("modals.directFinishExercise(ex, store.getRecord(ex))"));
});

test("v14.0 Dedicated Stretch tab separation, care fallback rotation, scoped mutators & 15 audited guides", () => {
  const today = getWorkoutDateStr();

  // 1. Explicit stretchItems separates cleanly from strength items
  const store1 = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      mode: "home",
      title: "상체 + 스트레칭 분리 테스트",
      estimatedMinutes: 28,
      items: [
        { id: "home_deep_pushup", sets: 3, reps: "12회" },
        { id: "home_kb_row", sets: 3, reps: "10회", weightKg: 14 }
      ],
      stretchItems: [
        { id: "home_smr_chest_open", sets: 2, reps: "45초" },
        { id: "home_smr_suboccipital", sets: 2, reps: "30초" }
      ]
    }
  }));
  const str1 = store1.getTodayStrengthExercises();
  const stc1 = store1.getTodayStretchExercises();
  assert.deepEqual(str1.map(x => x.id), ["home_deep_pushup", "home_kb_row"]);
  assert.deepEqual(stc1.map(x => x.id), ["home_smr_chest_open", "home_smr_suboccipital"]);
  assert.equal(store1.isUsingDefaultStretchFallback(), false);
  assert.equal(store1.getStrengthEstimatedMinutes(), 28);

  // Completing stretch items logs into workout_log/history without polluting strength sTSS
  const chestRec = store1.getRecord(stc1[0], today);
  chestRec.sets.forEach(s => { s.done = true; });
  chestRec.isCompleted = true;
  chestRec.lastUpdatedDate = today;
  store1.markUserInteractedToday(today);
  const logPayload = upsertTodayHistory(store1, today);
  assert.equal(logPayload.exercises.length, 4);
  assert.equal(logPayload.exercises.find(x => x.id === "home_smr_chest_open").isCompleted, true);
  const metrics = calculateWorkoutMetrics(store1.state.history, null, { today });
  assert.equal(metrics.todayStss, 0); // only stretch completed -> strength sTSS remains 0

  // 2. Legacy mixed `items` JSON without stretchItems auto-separates strength vs stretch
  const storeMixed = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      mode: "home",
      estimatedMinutes: 35,
      items: [
        { id: "home_smr_glute", sets: 2, reps: "45초" },
        { id: "home_deep_pushup", sets: 3, reps: "10회" },
        { id: "home_hip_flexor_stretch", sets: 2, reps: "30초" },
        { id: "home_goblet_squat", sets: 3, reps: "10회", weightKg: 14 }
      ]
    }
  }));
  assert.deepEqual(storeMixed.getTodayStrengthExercises().map(x => x.id), ["home_deep_pushup", "home_goblet_squat"]);
  assert.deepEqual(storeMixed.getTodayStretchExercises().map(x => x.id), ["home_smr_glute", "home_hip_flexor_stretch"]);
  // Scoped index 0 on strength targets home_deep_pushup (NOT home_smr_glute at raw index 0!)
  const skipStr0 = storeMixed.toggleSkipTodayExercise(0, "strength");
  assert.equal(skipStr0.ex.id, "home_deep_pushup");
  assert.equal(storeMixed.getRecord(storeMixed.getTodayStretchExercises()[0], today).skipped, false);

  // 3. Empty stretchItems triggers deterministic 2-item lumbar/neck care rotation
  const storeFallback = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: {
      date: today,
      mode: "home",
      items: [{ id: "home_deep_pushup", sets: 3, reps: "10회" }],
      stretchItems: []
    }
  }));
  assert.equal(storeFallback.isUsingDefaultStretchFallback(), true);
  const fallbackStretches = storeFallback.getTodayStretchExercises();
  assert.equal(fallbackStretches.length, 2);
  assert.deepEqual(fallbackStretches.map(x => x.id), getDefaultStretchRotationIds(today));
  assert.ok(
    (fallbackStretches[0].id === "home_smr_glute" && fallbackStretches[1].id === "home_smr_thoracic") ||
      (fallbackStretches[0].id === "home_smr_suboccipital" && fallbackStretches[1].id === "home_smr_chest_open")
  );
  // Adding a stretch from Stretch tab materializes fallback + appends stretch cleanly without touching strength list
  const addedStretchIdx = storeFallback.addExerciseToTodayRoutine("home_downdog_calf", {
    sets: 2,
    reps: "좌우 각 30초",
    isExtra: true,
    scope: "stretch"
  });
  assert.equal(addedStretchIdx, 2);
  assert.equal(storeFallback.getTodayStrengthExercises().length, 1);
  assert.equal(storeFallback.getTodayStretchExercises().length, 3);
  assert.equal(storeFallback.isUsingDefaultStretchFallback(), false);

  // 4. applyLoadedDriveData preserves local customized/completed stretchItems on same date
  const pulledOk = applyLoadedDriveData(
    store1,
    {
      ok: true,
      todayRoutine: {
        date: today,
        mode: "home",
        items: [
          { id: "home_deep_pushup", sets: 3, reps: "12회" },
          { id: "home_kb_row", sets: 3, reps: "10회", weightKg: 14 }
        ],
        stretchItems: [
          { id: "home_smr_chest_open", sets: 2, reps: "45초" },
          { id: "home_smr_thoracic", sets: 2, reps: "45초" }
        ]
      }
    },
    { today, silent: true }
  );
  assert.equal(pulledOk, true);
  assert.equal(store1.getRecord(store1.getTodayStretchExercises()[0], today).isCompleted, true);

  // 5. Template, sw.js v14.0 & 15 audited guide assets check
  const tpl = fs.readFileSync(path.resolve(__dirname, "../src/template.html"), "utf8");
  const swSrc = fs.readFileSync(path.resolve(__dirname, "../sw.js"), "utf8");
  assert.ok(tpl.includes('id="navStretchBtn"'));
  assert.ok(tpl.includes('data-tab="stretch"'));
  assert.ok(tpl.includes('id="tabStretch"'));
  assert.ok(tpl.indexOf("navTodayBtn") < tpl.indexOf("navStretchBtn"));
  assert.ok(tpl.indexOf("navStretchBtn") < tpl.indexOf("navCatalogBtn"));
  assert.ok(swSrc.includes("workout-companion-v14.62"));

  const audited15 = [
    "home_pike_pushup", "home_kb_press", "home_core_twist", "home_dips",
    "home_decline_pushup", "home_pushup_scapula", "home_wall_sit", "home_kb_single_calf_raise",
    "home_kb_rack_reverse_lunge", "home_shrimp_squat", "gym_leg_curl", "home_smr_quad_itb",
    "home_kb_curtsy_lunge", "home_dip_l_sit", "home_kb_b_stance_squat"
  ];
  for (const id of audited15) {
    for (const suf of ["_1.webp", "_2.webp", "_3.webp", "_4.webp", "_full.webp", "_anim.webp"]) {
      const p = path.resolve(__dirname, `../assets/guides/${id}${suf}`);
      assert.ok(fs.existsSync(p), `Missing audited asset ${id}${suf}`);
    }
  }
});

test("v14.3 audit remediation: escaping, P0 sync guards, cross-scope safety, Code.gs auth, and Android hardening", async () => {
  // 1. escHtml escapes all 5 HTML metacharacters
  assert.equal(escHtml(`<img src="x" onerror='alert(1)'>&`), "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;");

  // 2. P0-1: pushToGoogleDrive must NOT overwrite Drive log/records/history when sessionDate < today
  const today = getWorkoutDateStr();
  const yesterday = addDaysLocal(today, -1);
  const storeRollover = createStore(makeMemoryStorage({
    sessionDate: yesterday,
    pendingSync: true,
    gasUrl: "https://script.google.com/macros/s/test/exec",
    records: {
      home_deep_pushup: { sets: [{ weightKg: 0, reps: "10회", done: true }], isCompleted: true, rpe: 7, lastUpdatedDate: yesterday }
    },
    history: [],
    nextDayPlan: { mode: "home_30", targetDate: today, note: "test", updatedAt: new Date().toISOString() },
    manualRidingLog: null
  }));
  // Simulate pre-rollover stale sessionState
  storeRollover.state.sessionDate = yesterday;
  storeRollover.state.pendingSync = true;
  storeRollover.state.gasUrl = "https://script.google.com/macros/s/test/exec";
  let postedBody = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, opts) => {
    postedBody = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ ok: true }) };
  };
  try {
    const syncSvc = createSyncService(storeRollover, {});
    const ok = await syncSvc.pushToGoogleDrive(true);
    assert.equal(ok, true);
    assert.ok(postedBody, "POST body should be sent for metadata");
    assert.equal(postedBody.log, undefined, "stale log must not be posted after rollover");
    assert.equal(postedBody.records, undefined, "stale records must not be posted after rollover");
    assert.equal(postedBody.history, undefined, "stale history must not be posted after rollover");
    assert.equal(postedBody.manualRidingLog, null, "explicit null manualRidingLog must propagate");
    assert.equal(postedBody.nextDayPlan.mode, "home_30");
  } finally {
    globalThis.fetch = origFetch;
  }

  // 3. applyLoadedDriveData clears manualRidingLog when Drive sends null and !pendingSync, preserves local-only history dates & canonicalizes IDs
  const storeMerge = createStore(makeMemoryStorage({
    sessionDate: today,
    pendingSync: false,
    manualRidingLog: { date: today, type: "indoor", durationMin: 45, zone: "Z2", updatedAt: new Date().toISOString() },
    history: [{ date: "2026-11-01", mode: "home", exercises: [], summary: { completedSets: 3, plannedSets: 3 } }],
    records: {},
    dislikedExercises: []
  }));
  storeMerge.state.pendingSync = false;
  applyLoadedDriveData(storeMerge, {
    ok: true,
    manualRidingLog: null,
    history: [{ date: "2026-11-02", mode: "home", exercises: [], summary: { completedSets: 4, plannedSets: 4 } }],
    dislikedExercises: ["home_deep_pushup"]
  }, { today, silent: true });
  assert.equal(storeMerge.state.manualRidingLog, null);
  assert.ok(storeMerge.state.history.some(h => h.date === "2026-11-01"), "local-only history date must survive pull");
  assert.ok(storeMerge.state.history.some(h => h.date === "2026-11-02"), "remote history date must merge in");
  assert.ok(storeMerge.state.dislikedExercises.includes(resolveExerciseId("home_deep_pushup")));

  // 4. store cross-scope guard + Array records rejection + stretch bonus sets update
  const storeBadRec = createStore(makeMemoryStorage({ sessionDate: today, records: ["bad"] }));
  assert.equal(Array.isArray(storeBadRec.state.records), false);

  const storeScope = createStore(makeMemoryStorage({
    sessionDate: today,
    todayRoutine: { date: today, mode: "home", items: [{ id: "home_deep_pushup", sets: 3, reps: "10회" }], stretchItems: [{ id: "home_smr_glute", sets: 2, reps: "30초" }] }
  }));
  const strIdx = storeScope.addExerciseToTodayRoutine("home_kb_row", { scope: "stretch", sets: 3, reps: "10회" });
  assert.ok(strIdx >= 0);
  assert.equal(storeScope.getTodayStretchExercises().some(x => x.id === "home_kb_row"), false);
  assert.equal(storeScope.getTodayStrengthExercises().some(x => x.id === "home_kb_row"), true);
  // Bonus round on completed stretch updates slot sets
  const gluteEx = storeScope.getTodayStretchExercises()[0];
  const gluteRec = storeScope.getRecord(gluteEx, today);
  gluteRec.sets.forEach(s => { s.done = true; });
  gluteRec.isCompleted = true;
  storeScope.addExerciseToTodayRoutine("home_smr_glute", { scope: "stretch", appendBonus: true, sets: 1, reps: "30초" });
  assert.equal(storeScope.state.todayRoutine.stretchItems[0].sets, 3);
  const updatedGluteEx = storeScope.getTodayStretchExercises()[0];
  assert.equal(storeScope.getRecord(updatedGluteEx, today).sets.length, 3);

  // 5. swapEngine refuses duplicate mode conversion targets
  const dupTarget = pickModeConversionTarget(
    EXERCISES.find(x => x.id === "home_deep_pushup"),
    "gym",
    new Set(EXERCISES.filter(x => x.mode === "gym").map(x => x.id))
  );
  assert.equal(dupTarget, null);

  // 6. timer skip clears exerciseId; addSeconds syncs expired timer
  const tStore = createStore(makeMemoryStorage({ sessionDate: today }));
  const tCtrl = createTimerController(tStore, {});
  tCtrl.start(60, "test", "home_deep_pushup");
  tCtrl.skip(60);
  assert.equal(tCtrl.timer.exerciseId, null);

  // 7. issueReports replaceTags persisted & removeReport returns false for missing ID
  const issueStore = createIssueReportStore(makeMemoryStorage());
  assert.equal(issueStore.removeReport("nonexistent_ex_id"), false);
  issueStore.saveDetailedReport(
    { id: "home_deep_pushup", name: "푸시업" },
    { issueTypes: ["image_mismatch"], replaceTags: true, note: "fixed", screen: "card" }
  );
  assert.equal(issueStore.getActiveReport("home_deep_pushup").replaceTags, true);

  // 8. Code.gs security, locking, cleanup exemption & stretch merge checks
  const codePath = path.resolve(__dirname, "../../workout-drive-sync/Code.gs");
  const codeSrc = fs.readFileSync(codePath, "utf8");
  assert.ok(codeSrc.includes("function isAdminAuthorized(e, body)"));
  assert.ok(codeSrc.includes("LockService.getScriptLock()"));
  assert.ok(codeSrc.includes("today_routine"));
  assert.ok(codeSrc.includes("WorkoutCompanion"));
  assert.ok(codeSrc.includes("inc.replaceTags && isIncNewer"));
  assert.ok(codeSrc.includes("stretchItems"));
  assert.ok(!codeSrc.includes("maximum-scale=1"));
  const updateEnrichedHits = codeSrc.match(/body\.action\s*===\s*"update_enriched"\s*&&/g) || [];
  assert.equal(updateEnrichedHits.length, 1);

  // 9. template.html & manifest.json counts + accessibility
  const tpl = fs.readFileSync(path.resolve(__dirname, "../src/template.html"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../manifest.json"), "utf8"));
  assert.ok(tpl.includes("홈트 (79)"));
  assert.ok(tpl.includes("헬스장 (12)"));
  assert.ok(tpl.includes("전체 (91)"));
  assert.ok(tpl.includes("93종"));
  assert.ok(!tpl.includes("maximum-scale=1.0"));
  assert.equal(manifest.id, "./");
  assert.equal(manifest.lang, "ko");
  assert.equal(manifest.scope, "./");

  // 10. Android wrapper security & lifecycle checks
  const manifestXmlPath = path.resolve(__dirname, "../../WorkoutCompanionApp/app/src/main/AndroidManifest.xml");
  const mainKtPath = path.resolve(__dirname, "../../WorkoutCompanionApp/app/src/main/kotlin/com/workout/companion/MainActivity.kt");
  if (fs.existsSync(manifestXmlPath) && fs.existsSync(mainKtPath)) {
    const manifestXml = fs.readFileSync(manifestXmlPath, "utf8");
    const mainKt = fs.readFileSync(mainKtPath, "utf8");
    assert.ok(!manifestXml.includes('usesCleartextTraffic="true"'));
    assert.ok(mainKt.includes("MIXED_CONTENT_NEVER_ALLOW"));
    assert.ok(mainKt.includes('host == "loleq209-source.github.io"'));
    assert.ok(!mainKt.includes('host.contains("loleq209-source.github.io")'));
    assert.ok(mainKt.includes("window.__workoutCompanionIsSyncInFlight"));
    assert.ok(mainKt.includes("playedNativeChime"));
    assert.ok(mainKt.includes("WorkoutCompanionApp/3.21"));
    assert.ok(mainKt.includes("getRideMateContextJson"));
    assert.ok(mainKt.includes("openRideMate"));
    assert.ok(!mainKt.includes("MotionEvent.ACTION_MOVE"));
  }
});

test("v14.7 audit & RideMate schemaVer=1 contract: src backport, report CTA, zero stale painAlternatives & Y-T-W alignment", () => {
  // 1. RideMate buildRideMateIndoorUri rules (case-insensitive z1/z2, 10-min snap, priority)
  assert.equal(
    buildRideMateIndoorUri("Z2 지구력 40분"),
    "ridemate://indoor?mode=workout&goal=ENDURANCE&minutes=40&source=workout_companion"
  );
  assert.equal(
    buildRideMateIndoorUri("z1 회복 18분"),
    "ridemate://indoor?mode=workout&goal=RECOVERY&minutes=20&source=workout_companion"
  );
  assert.equal(
    buildRideMateIndoorUri("인터벌(VO2) 18분"),
    "ridemate://indoor?mode=workout&goal=VO2_MAX&minutes=20&source=workout_companion"
  );
  assert.equal(
    buildRideMateIndoorUri("스위트스팟(SST) 35분"),
    "ridemate://indoor?mode=workout&goal=SWEET_SPOT&minutes=40&source=workout_companion"
  );
  assert.equal(
    buildRideMateIndoorUri("역치(Threshold) 25분"),
    "ridemate://indoor?mode=workout&goal=THRESHOLD&minutes=30&source=workout_companion"
  );

  // 2. Zero stale painAlternatives altName entries vs live EXERCISES catalog
  const nameMap = Object.fromEntries(EXERCISES.map(e => [e.id, e.name]));
  const db = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const [eid, ex] of Object.entries(db)) {
    for (const a of (ex.painAlternatives || [])) {
      assert.equal(nameMap[a.altId], a.altName, `Stale altName on ${eid} -> ${a.altId}`);
    }
  }

  // 3. Key v14.7 content fixes preserved
  assert.ok(db.home_prone_ytw.phases[1].title.includes("Y자"));
  assert.ok(db.home_prone_ytw.phases[3].title.includes("T자"));
  assert.ok(db.home_prone_ytw.phases[5].title.includes("W자"));
  assert.ok(!db.home_kb_press.phases[0].title.includes("더블 랙"));
  assert.equal(db.gym_inner_thigh.tempo, "1-2-2");

  // 4. src/ backport + reportModal RideMate CTA present in source modules
  const dashSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/dashboard.mjs"), "utf8");
  const syncTabSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/syncTab.mjs"), "utf8");
  const reportSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/report.mjs"), "utf8");
  const mainSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/main.mjs"), "utf8");
  assert.ok(dashSrc.includes("btnJumpRideMateGuide"));
  assert.ok(dashSrc.includes("extra.summary && typeof extra.summary === \"object\""));
  assert.ok(syncTabSrc.includes("btnJumpRideMateMetrics"));
  assert.ok(reportSrc.includes("reportOpenRideMateBtn"));
  assert.ok(mainSrc.includes("window.onRideMateContext"));
  assert.ok(mainSrc.includes("window.__workoutCompanionBuildLog"));
});

test("v14.9 Enhanced optical-flow animations, tempo-synced timing profiles, and live briefing step sync", () => {
  // 1. Tempo profile classification matches Python build_guide_animations.py rules
  const squat = getAnimationTimingProfile("home_goblet_squat", 4);
  assert.equal(squat.kind, "tempo_ecc");
  assert.ok(squat.transMs[1] > squat.transMs[2], "3-1-1 descent should take longer than concentric drive");

  const legCurl = getAnimationTimingProfile("gym_leg_curl", 4);
  assert.equal(legCurl.kind, "tempo_con");
  assert.ok(legCurl.transMs[2] > legCurl.transMs[0], "1-1-3 eccentric return should take longer than pull");

  const pauseSq = getAnimationTimingProfile("home_kb_pause_goblet_squat", 4);
  assert.equal(pauseSq.kind, "pause");
  assert.ok(pauseSq.holdMs[2] >= 1000, "Pause squat P3 bottom hold must be clearly extended");

  const swing = getAnimationTimingProfile("home_kb_swing", 4);
  assert.equal(swing.kind, "explosive");
  assert.ok(swing.transMs[1] < swing.transMs[2], "Swing snap should be faster than controlled hinge return");

  const negPull = getAnimationTimingProfile("home_negative_pullup", 4);
  assert.equal(negPull.kind, "slow_neg");
  assert.ok(negPull.transMs[1] >= 500, "4s negative pullup eccentric drop must be slow");

  const smr = getAnimationTimingProfile("home_smr_glute", 4);
  assert.equal(smr.kind, "stretch");
  assert.ok(smr.cycleMs >= 4000, "Stretch/SMR cycle should be calm and unhurried");

  const plank = getAnimationTimingProfile("home_forearm_plank", 4);
  assert.equal(plank.kind, "isometric");
  assert.ok(plank.cycleMs >= 4500, "Isometric hold cadence should breathe calmly");

  // 2. Phase sampler wraps cleanly & exposes smooth transition progress
  const s0 = sampleAnimationPhase(smr, 0);
  assert.equal(s0.phaseIdx, 0);
  assert.equal(s0.isTransition, false);
  const sHold = sampleAnimationPhase(smr, smr.holdMs[0] + Math.round(smr.transMs[0] / 2));
  assert.equal(sHold.phaseIdx, 0);
  assert.equal(sHold.isTransition, true);
  assert.ok(sHold.transProgress > 0.4 && sHold.transProgress < 0.6);
  const sWrap = sampleAnimationPhase(smr, smr.cycleMs + smr.segStartMs[2] + 50);
  assert.equal(sWrap.phaseIdx, 2);
  assert.equal(getAnimationKindLabel("stretch"), "이완 리듬");

  // 3. UI modules wire live progress bar, speed/pause controls, and briefing step sync
  const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const modalCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  const mainCode = fs.readFileSync(path.resolve(__dirname, "../src/js/main.mjs"), "utf8");
  const cssCode = fs.readFileSync(path.resolve(__dirname, "../src/styles/main.css"), "utf8");
  assert.ok(cardCode.includes("startAnimPhaseSync"));
  assert.ok(cardCode.includes("data-card-hero-speed"));
  assert.ok(cardCode.includes("data-card-hero-pause"));
  assert.ok(cardCode.includes("renderAnimProgressBarHtml"));
  assert.ok(modalCode.includes("startAnimPhaseSync"));
  assert.ok(modalCode.includes("toggle-speed"));
  assert.ok(mainCode.includes("syncAnimPhaseVisibility"));
  assert.ok(cssCode.includes(".hero-anim-progress"));
  assert.ok(cssCode.includes(".card-briefing-step.is-anim-active"));

  // 4. All 93 _anim.webp assets exist and contain upgraded multi-frame ANMF chunks (>= 20 frames)
  const animDir = path.resolve(__dirname, "../assets/guides");
  const animFiles = fs.readdirSync(animDir).filter(f => f.endsWith("_anim.webp"));
  assert.equal(animFiles.length, 93);
  for (const fn of animFiles) {
    const buf = fs.readFileSync(path.join(animDir, fn));
    let anmfCount = 0;
    let off = 12;
    while (off + 8 <= buf.length) {
      const tag = buf.toString("ascii", off, off + 4);
      const sz = buf.readUInt32LE(off + 4);
      if (tag === "ANMF") anmfCount++;
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmfCount >= 30, `Expected >=30 2x-fps frames in ${fn}, got ${anmfCount}`);
  }
});

test("v14.10 Upgraded post-workout completion report: live freshness, PR/volume delta, copy text & next-day plan wiring", () => {
  const today = getWorkoutDateStr();
  const d3 = addDaysLocal(today, -3);
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    interactedDate: today,
    todayRoutine: {
      date: today,
      mode: "home",
      title: "하체 파워 테스트",
      items: [
        { id: "home_goblet_squat", sets: 3, reps: "12회", weightKg: 14 },
        { id: "home_deep_pushup", sets: 3, reps: "12회", weightKg: 0 }
      ],
      stretchItems: [
        { id: "home_smr_glute", sets: 2, reps: "45초" }
      ]
    },
    records: {
      home_goblet_squat: { isCompleted: true, rpe: 9, lastUpdatedDate: today, sets: [{ weightKg: 14, reps: "12회", done: true }, { weightKg: 14, reps: "12회", done: true }, { weightKg: 14, reps: "12회", done: true }] },
      home_deep_pushup: { isCompleted: true, rpe: 7, lastUpdatedDate: today, sets: [{ weightKg: 0, reps: "12회", done: true }, { weightKg: 0, reps: "12회", done: true }, { weightKg: 0, reps: "12회", done: true }] },
      home_smr_glute: { isCompleted: true, rpe: null, lastUpdatedDate: today, sets: [{ weightKg: 0, reps: "45초", done: true }, { weightKg: 0, reps: "45초", done: true }] }
    },
    history: [
      {
        date: d3,
        exercises: [
          { id: "home_goblet_squat", name: "14kg 케틀벨 고블릿 스쿼트", completedSets: 3, plannedSets: 3, actualWeightKg: 14, plannedReps: "10회", rpe: 7, isCompleted: true, setLogs: [{ weightKg: 14, reps: "10회", done: true }, { weightKg: 14, reps: "10회", done: true }, { weightKg: 14, reps: "10회", done: true }] }
        ]
      }
    ]
  }));

  const rep = buildTodayReportData(store);
  assert.equal(rep.completionPct, 100);
  assert.equal(rep.strengthSetsDone, 6);
  assert.equal(rep.stretchRoundsDone, 2);
  assert.equal(rep.totalVolumeKg, 504);
  assert.equal(rep.prevSessionVolumeKg, 420);
  assert.equal(rep.volumeDeltaKg, 84);
  assert.equal(rep.prCount, 1);
  assert.equal(rep.intensityCounts.hard, 1);
  assert.equal(rep.intensityCounts.moderate, 1);
  assert.equal(rep.exerciseSummaries.length, 3);
  assert.equal(rep.exerciseSummaries[0].isPr, true);
  // Live freshness reflects today's push & legs immediately (NOT 100% stale)
  assert.ok(rep.muscleFreshness.push < 100, "Push freshness should drop after today's pushups");
  assert.ok(rep.muscleFreshness.legs < 100, "Legs freshness should drop after today's squats");
  assert.equal(rep.muscleFreshness.pull, 100);

  const summaryText = buildReportCopyText(rep);
  assert.ok(summaryText.includes("하체 파워 테스트"));
  assert.ok(summaryText.includes("근력 6세트 · 이완 2R"));
  assert.ok(summaryText.includes("[PR]"));

  const modalSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  const reportSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/report.mjs"), "utf8");
  assert.ok(modalSrc.includes("r.id || r.regionId"), "Fix RideMate legsHeavy region lookup bug");
  assert.ok(modalSrc.includes("data-report-region"));
  assert.ok(modalSrc.includes("data-report-next-plan"));
  assert.ok(reportSrc.includes("reportCopySummaryBtn"));
  assert.ok(reportSrc.includes("reportOpenExtraBtn"));
  assert.ok(reportSrc.includes("reportOpenRideMateBtn"));
});

test("v14.11 One-click goal-based home workout plan builder: 6 goals, durations, pain safety, preserve completed, shuffle & Undo", () => {
  assert.equal(HOME_PLAN_GOALS.length, 6);
  assert.deepEqual(HOME_PLAN_DURATIONS, [15, 30, 45]);

  const today = getWorkoutDateStr();
  const originalRoutine = {
    date: today,
    mode: "home",
    title: "기존 AI 루틴",
    yesterdayRecap: "어제 라이딩 30km",
    cyclingGuide: "Z2 지구력 40분",
    bonusTip: "수분 보충",
    items: [
      { id: "home_goblet_squat", sets: 3, reps: "10회", weightKg: 14 },
      { id: "home_kb_row", sets: 3, reps: "10회", weightKg: 14 }
    ],
    stretchItems: [
      { id: "home_smr_glute", sets: 2, reps: "45초" }
    ]
  };
  const store = createStore(makeMemoryStorage({
    sessionDate: today,
    interactedDate: today,
    bodyCondition: { status: "pain", painAreas: ["허리"], updatedAt: new Date().toISOString() },
    todayRoutine: originalRoutine,
    records: {
      home_goblet_squat: { isCompleted: true, rpe: 7, lastUpdatedDate: today, sets: [{ weightKg: 14, reps: "10회", done: true }, { weightKg: 14, reps: "10회", done: true }, { weightKg: 14, reps: "10회", done: true }] }
    }
  }));

  // 1. All 6 goals build home-only non-empty strength + 2 stretch items
  for (const g of HOME_PLAN_GOALS) {
    const plan = buildHomeGoalPlan({ goalId: g.id, durationMin: 30, todayStr: today });
    assert.equal(plan.items.length, 5, `${g.id} 30m should generate 5 strength items`);
    assert.equal(plan.stretchItems.length, 2, `${g.id} 30m should generate 2 stretch items`);
    for (const it of plan.items) {
      const ex = EXERCISES.find(x => x.id === it.id);
      assert.ok(ex && ex.mode === "home" && !isWarmupOrStretch(ex));
    }
    for (const st of plan.stretchItems) {
      const ex = EXERCISES.find(x => x.id === st.id);
      assert.ok(ex && ex.mode === "home" && isWarmupOrStretch(ex));
    }
  }

  // 2. Duration scaling (15m=3 items/2 sets, 45m=6 items)
  assert.equal(buildHomeGoalPlan({ goalId: "lower", durationMin: 15, todayStr: today }).items.length, 3);
  assert.equal(buildHomeGoalPlan({ goalId: "lower", durationMin: 15, todayStr: today }).items[0].sets, 2);
  assert.equal(buildHomeGoalPlan({ goalId: "upper", durationMin: 45, todayStr: today }).items.length, 6);

  // 3. Fatigued rider auto-switches riding plan to lower-fatigue
  const fatiguedPlan = buildHomeGoalPlan({ goalId: "riding", durationMin: 30, wellness: { ctl: 40, atl: 62, tsb: -22 }, todayStr: today });
  assert.equal(fatiguedPlan.fatiguedRider, true);

  // 4. applyHomeGoalPlan preserves today's completed exercise, keeps AI briefing fields, filters pain, & aligns uncompleted sets
  const r1 = store.applyHomeGoalPlan("lower", 30);
  assert.equal(r1.keptStrengthCount, 1);
  assert.equal(store.state.todayRoutine.items[0].id, "home_goblet_squat");
  assert.equal(store.state.todayRoutine.items.length, 5);
  assert.equal(store.state.todayRoutine.stretchItems.length, 2);
  assert.equal(store.state.todayRoutine.cyclingGuide, "Z2 지구력 40분");
  assert.equal(store.state.todayRoutine.yesterdayRecap, "어제 라이딩 30km");

  const firstNewIds = store.state.todayRoutine.items.slice(1).map(x => x.id);

  // 5. Re-tapping same goal shuffles to a genuinely fresh combination while still keeping completed item
  const r2 = store.applyHomeGoalPlan("lower", 30);
  assert.equal(r2.isRetap, true);
  assert.equal(store.state.todayRoutine.items[0].id, "home_goblet_squat");
  const secondNewIds = store.state.todayRoutine.items.slice(1).map(x => x.id);
  const changed = secondNewIds.filter(id => !firstNewIds.includes(id)).length;
  assert.ok(changed >= 2, `Expected re-tap shuffle to change >=2 items, got ${changed}`);

  // 6. Undo restores exact original routine
  assert.equal(store.restoreHomePlanUndo(), true);
  assert.equal(store.state.todayRoutine.title, "기존 AI 루틴");
  assert.equal(store.state.todayRoutine.items.length, 2);
  assert.equal(store.state.homePlanUndoBackup, null);

  // 7. Dashboard template & script wiring check
  const tpl = fs.readFileSync(path.resolve(__dirname, "../src/template.html"), "utf8");
  const dashSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/dashboard.mjs"), "utf8");
  assert.ok(tpl.includes('id="dashHomePlanBar"'));
  assert.ok(dashSrc.includes("applyHomeGoalPlan"));
  assert.ok(dashSrc.includes("restoreHomePlanUndo"));
});

test("v14.15 Flexible 1-8 cut media resolver, generalized tempo parser & compact 2x3 briefing grid", () => {
  const fakeOrig = ENRICHED_DB.home_kb_swing;
  ENRICHED_DB.home_kb_swing = { ...fakeOrig, frameCount: 6 };
  try {
    const m6 = getGuideMedia("home_kb_swing");
    assert.equal(m6.frameCount, 6);
    assert.equal(m6.frames.length, 6);
    assert.ok(m6.frames[5].endsWith("home_kb_swing_6.webp"));

    ENRICHED_DB.home_kb_swing = { ...fakeOrig, frameCount: 8 };
    const m8 = getGuideMedia("home_kb_swing");
    assert.equal(m8.frameCount, 8);
    assert.equal(m8.frames.length, 8);
  } finally {
    ENRICHED_DB.home_kb_swing = fakeOrig;
  }

  const sw6 = getAnimationTimingProfile("home_kb_swing", 6);
  assert.equal(sw6.kind, "explosive");
  assert.equal(sw6.segMs.length, 6);
  assert.equal(sw6.segPct.length, 6);
  assert.ok(sw6.transMs[1] < sw6.transMs[4], "6-cut explosive swing snap should stay faster than hinge return");

  const smr6 = getAnimationTimingProfile("home_smr_quad_itb", 6);
  assert.equal(smr6.kind, "stretch");
  assert.equal(smr6.segMs.length, 6);

  const sq6 = getAnimationTimingProfile("home_kb_squat_15", 6);
  assert.equal(sq6.kind, "pause");
  assert.ok(Math.max(...sq6.holdMs) > sq6.holdMs[0], "6-cut pause squat keeps distinct peak hold");

  const cardCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const animCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/animPlayer.mjs"), "utf8");
  const modalCode = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  const cssCode = fs.readFileSync(path.resolve(__dirname, "../src/styles/main.css"), "utf8");
  assert.ok(cardCode.includes("phases.length >= 5"));
  assert.ok(cardCode.includes("is-compact-grid"));
  assert.ok(cardCode.includes("data-anim-active-cue"));
  assert.ok(animCode.includes("activeCueEl"));
  assert.ok(modalCode.includes("frameCount >= 5"));
  assert.ok(cssCode.includes(".card-briefing-list.is-compact-grid"));
  assert.ok(cssCode.includes(".card-briefing-active-cue"));
});

test("v14.16 12 core exercises upgraded to 6-cut (3x2) assets, phases & DIS optical-flow anims", () => {
  const expanded12 = [
    "home_kb_clean_press", "home_kb_15_sumo_deadlift", "home_kb_squat_15",
    "home_kb_sumo_pulse_squat", "home_prone_ytw", "home_deadbug",
    "home_bird_dog", "home_hip_90_90", "home_downdog_calf",
    "home_kb_halo", "home_smr_quad_itb", "home_kb_swing"
  ];
  const db = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of expanded12) {
    assert.ok(db[id].frameCount >= 6, `${id} frameCount must be >=6`);
    assert.ok(db[id].phases.length >= 6, `${id} phases must have >=6 steps`);
    const m = getGuideMedia(id);
    assert.ok(m.frameCount >= 6);
    assert.ok(m.frames.length >= 6);
    for (let i = 1; i <= 6; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)), `Missing ${id}_${i}.webp`);
    }
    assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_full.webp`)), `Missing ${id}_full.webp`);
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0;
    let off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 2x-fps frames in 6-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.17 gym_leg_press phases match 1->2->3->4 artwork flow", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const lp = enriched.gym_leg_press;
  assert.equal(lp.tempo, "1-1-3");
  assert.equal(lp.phases.length, 8);
  assert.ok(lp.phases.every(p => p.title && p.cue && p.cue.length <= 39));
});

test("v14.18 7 more exercises upgraded to 6-cut (total 19) & 6 pose-corrected 4-cut guides", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const newSix = [
    "home_thoracic_rot", "home_kb_suitcase_carry", "home_core_twist",
    "home_side_bend", "home_side_plank", "home_kb_cossack_squat", "home_kb_lateral_lunge",
  ];
  for (const id of newSix) {
    assert.ok(enriched[id].frameCount >= 6, `${id} should have frameCount>=6`);
    assert.ok(enriched[id].phases.length >= 6, `${id} should have >=6 phases`);
    assert.ok(getGuideMedia(id).frameCount >= 6, `${id} getGuideMedia frameCount should be >=6`);
    for (let i = 1; i <= 6; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)), `Missing ${id}_${i}.webp`);
    }
  }
  const fixedFour = [
    "home_smr", "home_smr_thoracic", "home_kb_press",
    "home_dip_l_sit", "home_wall_sit", "gym_leg_curl",
  ];
  for (const id of fixedFour) {
    assert.ok(enriched[id].frameCount >= 4, `${id} should have >=4 cuts`);
    assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_full.webp`)), `Missing ${id}_full.webp`);
    assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`)), `Missing ${id}_anim.webp`);
  }
});

test("v14.19 restoreDriveRoutine recovers Drive AI recommendation while preserving progress & startup sync overlay exists", () => {
  const store = createStore();
  const today = getWorkoutDateStr();
  // Simulate today's Drive AI routine shadowed by a one-click home plan
  store.state.latestDriveRoutine = {
    date: today,
    title: "AI 추천 루틴",
    mode: "home",
    items: [{ id: "home_deep_pushup", sets: 3, reps: "14회", weightKg: 0, restSec: 60 }],
    stretchItems: [{ id: "home_smr_thoracic", sets: 1, reps: "60초", weightKg: 0, restSec: 15 }]
  };
  store.state.todayRoutine = {
    date: today,
    title: "💪 상체 집중 홈트 (30분)",
    mode: "home",
    generatedBy: "one_click_plan",
    items: [{ id: "home_negative_pullup", sets: 3, reps: "4회", weightKg: 0, restSec: 60 }],
    stretchItems: []
  };
  store.state.records.home_negative_pullup = {
    sets: [{ weightKg: 0, reps: "4회", done: true }, { weightKg: 0, reps: "4회", done: false }, { weightKg: 0, reps: "4회", done: false }],
    isCompleted: false,
    rpe: null,
    preference: "neutral",
    preferenceNote: "",
    lastUpdatedDate: today
  };

  const res = store.restoreDriveRoutine();
  assert.equal(res.ok, true);
  assert.equal(store.state.todayRoutine.title, "AI 추천 루틴");
  assert.equal(store.state.todayRoutine.items[0].id, "home_deep_pushup");
  // Completed set on previous plan is safely preserved
  assert.equal(store.state.records.home_negative_pullup.sets[0].done, true);
  // Undo switches back cleanly
  assert.equal(store.restoreHomePlanUndo(), true);
  assert.equal(store.state.todayRoutine.title, "💪 상체 집중 홈트 (30분)");

  const tpl = fs.readFileSync(path.resolve(__dirname, "../src/template.html"), "utf8");
  assert.ok(tpl.includes('id="startupSyncOverlay"'));
  assert.ok(tpl.includes('id="startupSyncSkipBtn"'));
  const codeGs = fs.readFileSync(path.resolve(__dirname, "../../workout-drive-sync/Code.gs"), "utf8");
  assert.ok(codeGs.includes("payload.latestDriveRoutine = latestRoutine || null;"));
});

test("v14.21 direct bench exercises excluded from home plans, recommendations, swaps & default catalog", () => {
  const excluded = ["gym_bench_press", "home_decline_pushup"];
  const store = createStore();
  // Default catalog hides direct bench exercises
  store.state.mode = "all";
  store.state.preset = "all_catalog";
  const catIds = store.getFilteredCatalogExercises().map(x => x.id);
  for (const id of excluded) {
    assert.ok(!catIds.includes(id), `Catalog should exclude ${id}`);
  }
  // One-click home plans across all 6 goals never pick home_decline_pushup
  for (const g of ["balanced", "riding", "lower", "upper", "core", "quiet"]) {
    const plan = buildHomeGoalPlan({ goalId: g, durationMin: 45, allExercises: EXERCISES });
    const ids = [...plan.items, ...plan.stretchItems].map(x => x.id);
    assert.ok(!ids.includes("home_decline_pushup"), `Home plan (${g}) should exclude home_decline_pushup`);
  }
  // Swap maps redirect away from direct bench exercises
  assert.ok(!HOME_TO_GYM_MAP.home_deep_pushup.includes("gym_bench_press"));
  assert.ok(!GYM_TO_HOME_MAP.gym_bench_press.includes("home_decline_pushup"));
  const conv = pickModeConversionTarget(EXERCISES.find(x => x.id === "home_deep_pushup"), "gym", new Set());
  assert.notEqual(conv && conv.id, "gym_bench_press");
  // home_kb_row cue has no bench wording
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  assert.ok(!JSON.stringify(enriched.home_kb_row).includes("벤치"));
});

test("v14.23 power-tower core exercises renewed for armrest/backrest captain's chair", () => {
  const hk = EXERCISES.find(x => x.id === "home_hanging_knee");
  const ls = EXERCISES.find(x => x.id === "home_dip_l_sit");
  assert.ok(hk.name.includes("캡틴스 체어"));
  assert.ok(hk.equipment.includes("팔걸이"));
  assert.ok(ls.name.includes("캡틴스 체어"));
  assert.ok(ls.equipment.includes("팔걸이"));
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  assert.ok(enriched.home_kb_row.phases[0].cue.includes("팔걸이"));
});

test("v14.30 rolls back to smooth DIS optical-flow _anim.webp default at 1x while keeping 0.5x/pause stack", () => {
  const cardSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/card.mjs"), "utf8");
  const modalSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  assert.ok(cardSrc.includes("const useSlowStack = !media.video && (cardAnimSpeed < 1 || cardAnimPaused) && frameCount > 1;"));
  assert.ok(modalSrc.includes("const useModalSlowStack = isAnimMode && !media.video && (guideAnimSpeed < 1 || guideAnimPaused) && frameCount > 1;"));
});

test("v14.33 home_kb_pullover upgraded to 8-cut arrow-free pilot with 8 compact phases & 100f anim", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  assert.equal(enriched.home_kb_pullover.frameCount, 8);
  assert.equal(enriched.home_kb_pullover.phases.length, 8);
  for (let i = 1; i <= 8; i++) {
    assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/home_kb_pullover_${i}.webp`)));
  }
  const animBuf = fs.readFileSync(path.resolve(__dirname, "../assets/guides/home_kb_pullover_anim.webp"));
  let anmf = 0, off = 12;
  while (off + 8 <= animBuf.length) {
    if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
    const sz = animBuf.readUInt32LE(off + 4);
    off += 8 + sz + (sz % 2);
  }
  assert.ok(anmf >= 80, `Expected >=80 ANMF frames in 8-cut home_kb_pullover_anim.webp, got ${anmf}`);
});

test("v14.34 home_kb_hip_thrust & home_kb_sumo_deadlift upgraded to 8-cut arrow-free & modal uses compact grid", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const modalSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  assert.ok(modalSrc.includes('phases.length >= 5 ? " is-compact-grid" : ""'));
  for (const id of ["home_kb_hip_thrust", "home_kb_sumo_deadlift"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 75, `Expected >=75 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.35 Batch 1 complete: deep pushup, bench-free kb row & side abduction 8-cut arrow-free", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_deep_pushup", "home_kb_row", "home_side_lying_abduction"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 75, `Expected >=75 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.36 home_kb_glute_bridge & home_pike_pushup upgraded to 8-cut arrow-free", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_kb_glute_bridge", "home_pike_pushup"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 75, `Expected >=75 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.37 home_goblet_squat, home_bulgarian, home_kickstand_rdl upgraded to 8-cut arrow-free", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_goblet_squat", "home_bulgarian", "home_kickstand_rdl"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 75, `Expected >=75 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.38 batch 3 (home_band_pullup, home_kb_reverse_lunge, home_kb_single_rdl) upgraded to 8-cut arrow-free", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_band_pullup", "home_kb_reverse_lunge", "home_kb_single_rdl"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 75, `Expected >=75 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.40 batches 4-5 (6 Melkin power-tower exercises) upgraded to 8-cut arrow-free", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_band_chinup", "home_dips", "home_inverted_row", "home_hanging_knee", "home_negative_pullup", "home_scapular_pullup"]) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (const p of enriched[id].phases) {
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 85, `Expected >=85 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.42 8 KB/core exercises upgraded to 8-cut arrow-free (1:1 aspect restored, watermark-free)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_kb_curl", "home_kb_halo", "home_kb_floor_1arm", "home_kb_floor_2arm",
    "home_kb_swing", "home_core_twist", "home_side_bend", "home_kb_triceps",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8);
    assert.equal(enriched[id].phases.length, 8);
    for (const p of enriched[id].phases) {
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 65, `Expected >=65 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.43 16 exercises from v14_41 packs upgraded to 8-cut arrow-free (bench-free, sparkle-cleaned)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_band_good_morning", "home_band_rdl", "home_band_squat", "home_close_pushup",
    "home_dead_hang", "home_dip_l_sit", "home_kb_press", "home_pushup_scapula",
    "home_kb_clean_press", "home_kb_skull_crusher", "home_kb_suitcase_carry", "home_kb_upright_row",
    "gym_plank", "home_deadbug", "home_forearm_plank", "home_side_plank",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.44 Batch 1 (home_lower1) 3 KB squat exercises upgraded to 8-cut arrow-free (sparkle-cleaned)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_kb_pause_goblet_squat",
    "home_kb_heel_elevated_squat",
    "home_kb_front_rack_squat",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.48 Batches 2-5 (10 home lower + 3 SMR) upgraded to 8-cut arrow-free (sparkle-cleaned)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_kb_b_stance_squat", "home_kb_split_squat", "home_kb_forward_lunge",
    "home_kb_curtsy_lunge", "home_kb_rack_reverse_lunge", "home_kb_stiff_rdl",
    "home_kb_tempo_kickstand_rdl", "home_kb_step_up", "home_kb_single_leg_box_squat", "home_shrimp_squat",
    "home_smr_glute", "home_smr_thoracic", "home_smr_chest_open",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
});

test("v14.53 Batches 6-10 (2 home SMR + 11 gym machines) complete 93/93 rollout (73 8-cut, 11 6-cut, 7 keep-4, 2 bench-excluded)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_smr_suboccipital", "home_smr",
    "gym_leg_press", "gym_leg_ext", "gym_leg_curl",
    "gym_inner_thigh", "gym_chest_press", "gym_pec_deck",
    "gym_reverse_pec_deck", "gym_shoulder_press", "gym_high_pulley",
    "gym_long_pull", "gym_arm_curl",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.ok(counts[8] >= 73);
  assert.ok((counts[6] || 0) <= 11);
  assert.ok(counts[4] <= 6); // 4 remaining low-motion + 2 bench-excluded
});

test("v14.55 optional 6->8-cut Batches A-B (5 KB exercises) upgraded to 8-cut arrow-free (sparkle-cleaned)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = [
    "home_kb_15_sumo_deadlift", "home_kb_squat_15", "home_kb_sumo_pulse_squat",
    "home_kb_cossack_squat", "home_kb_lateral_lunge",
  ];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.ok(counts[8] >= 78);
  assert.ok((counts[6] || 0) <= 6);
  assert.ok(counts[4] <= 9);
});

test("v14.56 optional 6->8-cut Batch C (bird dog, prone Y-T-W, thoracic rot) upgraded to 8-cut arrow-free (sparkle-cleaned)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = ["home_bird_dog", "home_prone_ytw", "home_thoracic_rot"];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.ok(counts[8] >= 81);
  assert.ok((counts[6] || 0) <= 3);
  assert.ok(counts[4] <= 9);
});

test("v14.57 optional 6->8-cut Batch D (downdog calf, hip 90/90, SMR quad/ITB) completes 100% 8-cut unification (84 8-cut, 0 6-cut)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  const ids = ["home_downdog_calf", "home_hip_90_90", "home_smr_quad_itb"];
  for (const id of ids) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.title.length > 0, `${id} missing phase title`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
    const animBuf = fs.readFileSync(path.resolve(__dirname, `../assets/guides/${id}_anim.webp`));
    let anmf = 0, off = 12;
    while (off + 8 <= animBuf.length) {
      if (animBuf.toString("ascii", off, off + 4) === "ANMF") anmf++;
      const sz = animBuf.readUInt32LE(off + 4);
      off += 8 + sz + (sz % 2);
    }
    assert.ok(anmf >= 60, `Expected >=60 ANMF frames in 8-cut ${id}_anim.webp, got ${anmf}`);
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.ok(counts[8] >= 84);
  assert.equal(counts[6] || 0, 0);
  assert.ok(counts[4] <= 9);
});

test("v14.58 full 93-exercise tablet QA fixes: concise breath flow, modal fit, mode-switch reset, 27 phase labels & bulgarian equipment", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  // 1. Breath flow stays concise on verbose 8-cut exercises
  const thoracicFlow = summarizeBreathFlow(enriched.home_smr_thoracic.phases);
  assert.ok(thoracicFlow.length > 0 && thoracicFlow.length <= 36, `breath flow too long: ${thoracicFlow}`);
  assert.ok(!thoracicFlow.includes("→ →"));

  // 2. Zero bottom/top mismatches or generic template titles across all 93 exercises
  for (const [id, ex] of Object.entries(enriched)) {
    const ph = ex.phases || [];
    for (const p of ph) {
      assert.ok(p.title && !["초반 이동", "중반 이동"].includes(p.title), `Generic phase title left in ${id}: ${p.title}`);
      assert.ok(p.cue.length <= 39, `${id} cue > 39 chars: ${p.cue}`);
    }
    if (ph.length === 8) {
      const t4 = ph[3].title || "";
      const t5 = ph[4].title || "";
      if (t4.includes("최저점") || t4.includes("최하단")) {
        assert.ok(!t5.includes("정점"), `Bottom/top mismatch in ${id}: p4=${t4} vs p5=${t5}`);
      }
    }
  }
  assert.equal(enriched.gym_inner_thigh.phases[4].title, "정점 2초 정지");
  assert.equal(enriched.home_kb_single_leg_box_squat.phases[4].title, "최저점 0.5초 터치");
  assert.equal(enriched.home_shrimp_squat.phases[4].title, "최하단 0.5초 정지");
  assert.equal(enriched.home_smr_thoracic.phases[4].title, "최대 신전 3초 정지");
  assert.equal(enriched.home_smr_suboccipital.phases[4].title, "좌우 3초 교대 이완");
  assert.ok(EXERCISES.find(x => x.id === "home_bulgarian").equipment.includes("스텝"));

  // 3. Mode-switch auto-reset & compact modal media height present
  const mainSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/main.mjs"), "utf8");
  const modalSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/modals.mjs"), "utf8");
  assert.ok(mainSrc.includes('store.state.preset = "all"'));
  assert.ok(modalSrc.includes('height:min(240px, 28vh)'));
  assert.ok(modalSrc.includes('height:min(340px, 40vh)'));
});

test("v14.59 set-complete CTA sits clearly above floating bottom nav on tablet & phone", () => {
  const cssSrc = fs.readFileSync(path.resolve(__dirname, "../src/styles/main.css"), "utf8");
  assert.ok(cssSrc.includes("padding-bottom: calc(var(--nav-height) + 28px + env(safe-area-inset-bottom, 0px));"));
  assert.ok(cssSrc.includes("padding-bottom: 12px;"));
  assert.ok(cssSrc.includes("height: 278px;"));
  assert.ok(cssSrc.includes("height: 248px;"));
  assert.ok(cssSrc.includes("height: 46px;"));
  assert.ok(!cssSrc.includes("height: 364px;"));
  assert.ok(!cssSrc.includes("height: 332px;"));
  assert.ok(cssSrc.includes("@media (min-width: 560px) and (max-height: 1020px)"));
  assert.ok(cssSrc.includes("height: 188px;"));
});

test("v14.60 visual polish batch (hip flexor, calf stretch cyan-mint, hollow hold, sofa hip thrust) & UI refinements", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_hip_flexor_stretch", "home_calf_stretch", "home_hollow_hold", "home_kb_hip_thrust"]) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.cue && p.cue.length <= 39, `${id} bad phase`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.ok(counts[8] >= 87);
  assert.equal(counts[6] || 0, 0);
  assert.ok(counts[4] <= 6); // 4 remaining low-motion + 2 bench-excluded

  // Breath summary includes exhale when inhale+exhale+end present
  assert.equal(summarizeBreathFlow(enriched.home_smr_thoracic.phases), "들이마시기 → 내쉬기 → 호흡 정리");
  // Catalog excludes bench IDs from mode badge counts & wraps parenthesized title cleanly
  const catSrc = fs.readFileSync(path.resolve(__dirname, "../src/js/ui/catalog.mjs"), "utf8");
  assert.ok(catSrc.includes("!EXCLUDED_BENCH_IDS.has(x.id)"));
  assert.ok(catSrc.includes("formatExerciseTitleHtml"));
});

test("v14.61 completes 91/91 active exercises 8-cut arrow-free unification (0 6-cut, 0 active 4-cut, 2 bench-excluded)", () => {
  const enriched = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/exercises_enriched_34.json"), "utf8")).exercises;
  for (const id of ["home_wall_sit", "home_kb_calf_raise", "home_kb_single_calf_raise", "home_gyro_ball"]) {
    assert.equal(enriched[id].frameCount, 8, `${id} frameCount must be 8`);
    assert.equal(enriched[id].phases.length, 8, `${id} phases must be 8`);
    for (const p of enriched[id].phases) {
      assert.ok(p.title && p.cue && p.cue.length <= 39, `${id} bad phase`);
    }
    for (let i = 1; i <= 8; i++) {
      assert.ok(fs.existsSync(path.resolve(__dirname, `../assets/guides/${id}_${i}.webp`)));
    }
  }
  const counts = Object.values(enriched).reduce((acc, ex) => {
    const fc = ex.frameCount || 4;
    acc[fc] = (acc[fc] || 0) + 1;
    return acc;
  }, {});
  assert.equal(counts[8], 91);
  assert.equal(counts[6] || 0, 0);
  assert.equal(counts[4], 2); // ONLY bench-excluded: gym_bench_press, home_decline_pushup
});

test("v14.62 history items deduplication, legacy fallback, expired nextDayPlan cleanup & Code.gs alignment", () => {
  const today = getWorkoutDateStr();
  const pastDate = addDaysLocal(today, -12);
  const tomorrow = addDaysLocal(today, 1);

  // 1. Legacy items-only history entry converts to exercises-only
  const legacyOnly = normalizeHistoryEntry({
    date: "2026-12-10",
    items: [{ id: "home_goblet_squat", completedSets: 3, isCompleted: true }]
  });
  assert.equal(legacyOnly.exercises.length, 1);
  assert.equal("items" in legacyOnly, false);

  // 2. Expired nextDayPlan resets automatically; future/today stays intact
  const expired = normalizeNextDayPlan(
    { mode: "gym", targetDate: pastDate, note: "old", updatedAt: "2026-12-20T00:00:00Z" },
    today
  );
  assert.deepEqual(expired, { mode: null, targetDate: "", note: "", updatedAt: "" });
  const future = normalizeNextDayPlan(
    { mode: "riding_focus", targetDate: tomorrow, note: "indoor Z2", updatedAt: new Date().toISOString() },
    today
  );
  assert.equal(future.mode, "riding_focus");
  assert.equal(future.targetDate, tomorrow);

  // 3. Store init strips duplicate items & clears expired nextDayPlan
  const mem = new Map();
  const storage = {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: k => mem.delete(k)
  };
  storage.setItem(
    "workout_companion_state_v9",
    JSON.stringify({
      sessionDate: today,
      nextDayPlan: { mode: "home_15", targetDate: pastDate, note: "stale", updatedAt: "2026-12-20T00:00:00Z" },
      history: [
        {
          date: "2026-12-15",
          exercises: [{ id: "home_goblet_squat", completedSets: 3, isCompleted: true }],
          items: [{ id: "home_goblet_squat", completedSets: 3, isCompleted: true }]
        }
      ],
      todayRoutine: { date: today, mode: "home", title: "테스트", items: [{ id: "home_goblet_squat", sets: 3, reps: "10회" }] }
    })
  );
  const store = createStore(storage);
  assert.deepEqual(store.state.nextDayPlan, { mode: null, targetDate: "", note: "", updatedAt: "" });
  assert.equal("items" in store.state.history[0], false);
  assert.equal(store.state.history[0].exercises.length, 1);

  // 4. buildWorkoutLogPayload & upsertTodayHistory omit duplicate items while keeping exercises
  const built = buildWorkoutLogPayload(store, today);
  assert.ok(Array.isArray(built.exercises) && built.exercises.length === 1);
  assert.equal("items" in built, false);
  store.markUserInteractedToday(today);
  upsertTodayHistory(store, today);
  const todayEntry = store.state.history.find(h => h.date === today);
  assert.ok(todayEntry && Array.isArray(todayEntry.exercises) && todayEntry.exercises.length === 1);
  assert.equal("items" in todayEntry, false);

  // 5. applyLoadedDriveData strips incoming duplicate items & resets incoming expired nextDayPlan
  applyLoadedDriveData(
    store,
    {
      ok: true,
      history: [
        {
          date: "2026-12-18",
          savedAt: "2026-12-18T10:00:00Z",
          items: [{ id: "home_deadbug", completedSets: 2, isCompleted: true }]
        },
        {
          date: "2026-12-19",
          savedAt: "2026-12-19T10:00:00Z",
          exercises: [{ id: "home_kb_row", completedSets: 3, isCompleted: true }],
          items: [{ id: "home_kb_row", completedSets: 3, isCompleted: true }]
        }
      ],
      nextDayPlan: { mode: "gym", targetDate: pastDate, note: "expired", updatedAt: "2026-12-20T00:00:00Z" }
    },
    { silent: true, today }
  );
  for (const h of store.state.history) {
    assert.equal("items" in h, false, `Expected items stripped on ${h.date}`);
    assert.ok(Array.isArray(h.exercises));
  }
  assert.equal(store.state.history.find(h => h.date === "2026-12-18").exercises[0].id, "home_deadbug");
  assert.deepEqual(store.state.nextDayPlan, { mode: null, targetDate: "", note: "", updatedAt: "" });

  // 6. ensureCurrentSessionDate clears an expired reservation even on same calendar day
  store.state.nextDayPlan = { mode: "home_30", targetDate: pastDate, note: "old", updatedAt: "2026-12-20T00:00:00Z" };
  store.ensureCurrentSessionDate(today);
  assert.deepEqual(store.state.nextDayPlan, { mode: null, targetDate: "", note: "", updatedAt: "" });

  // 7. Code.gs mergeHistoryByDate strips duplicate items while reading legacy items-only entries
  const gsPath = path.resolve(__dirname, "../../workout-drive-sync/Code.gs");
  if (fs.existsSync(gsPath)) {
    const gsSrc = fs.readFileSync(gsPath, "utf8");
    const sandbox = { console, Date, Object, Array, Math, JSON };
    vm.runInNewContext(
      `${gsSrc.slice(gsSrc.indexOf("function stripHistoryItems"), gsSrc.indexOf("function cleanupUnusedDriveFiles"))}; globalThis.__merge = mergeHistoryByDate;`,
      sandbox
    );
    const merged = sandbox.__merge(
      [{ date: "2026-12-11", savedAt: "2026-12-11T10:00:00Z", items: [{ id: "home_smr" }], exercises: [{ id: "home_smr" }] }],
      [{ date: "2026-12-12", savedAt: "2026-12-12T10:00:00Z", items: [{ id: "home_deadbug" }] }],
      null
    );
    assert.equal(merged.length, 2);
    assert.equal("items" in merged[0], false);
    assert.equal("items" in merged[1], false);
    assert.equal(merged[1].exercises[0].id, "home_deadbug");
  }
});
