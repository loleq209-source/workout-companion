/**
 * One-Click Goal-Based Home Workout Plan Generator (v14.11).
 * Builds balanced, pain-safe, freshness-aware home strength + stretch plans in 1 click.
 */
import {
  getAllExercises,
  getMuscleGroup,
  isWarmupOrStretch,
  getExerciseTags,
  getExerciseEffect,
  findPainAlertAlternative,
  isEquipmentExcluded
} from "./data.mjs";
import { mapExerciseToMuscleRegions } from "./muscleMap.mjs";
import { calculateWorkoutMetrics } from "./metrics.mjs";

export const HOME_PLAN_GOALS = [
  { id: "balanced", icon: "🎯", label: "맞춤 균형", title: "맞춤 균형 홈트", desc: "회복도·주간 볼륨 기반 균형 구성" },
  { id: "riding", icon: "🚴", label: "라이딩 파워", title: "라이딩 파워 홈트", desc: "둔근·햄스트링·코어·페달 안정화" },
  { id: "lower", icon: "🦵", label: "하체 강화", title: "하체 집중 홈트", desc: "스쿼트·힌지·런지·종아리 밸런스" },
  { id: "upper", icon: "💪", label: "상체·등·어깨", title: "상체 집중 홈트", desc: "밀기·당기기·후면어깨 균형" },
  { id: "posture", icon: "🧘", label: "코어·체형교정", title: "코어·체형교정 홈트", desc: "견갑·흉추·코어 안정화" },
  { id: "quiet", icon: "🔇", label: "무소음·회복", title: "무소음·회복 홈트", desc: "층간소음 0 · 저부담 홈 케어" }
];

export const HOME_PLAN_DURATIONS = [15, 30, 45];

const DURATION_CONFIG = {
  15: { strengthCount: 3, stretchCount: 2, sets: 2, compoundSets: 2, restSec: 45, stretchRounds: 1, stretchSec: 30 },
  30: { strengthCount: 5, stretchCount: 2, sets: 3, compoundSets: 3, restSec: 60, stretchRounds: 2, stretchSec: 45 },
  45: { strengthCount: 6, stretchCount: 2, sets: 3, compoundSets: 4, restSec: 70, stretchRounds: 2, stretchSec: 45 }
};

const GOAL_STRETCH_POOLS = {
  balanced: ["home_smr_glute", "home_smr_thoracic", "home_smr_suboccipital", "home_smr_chest_open", "home_hip_90_90", "home_downdog_calf"],
  riding: ["home_hip_flexor_stretch", "home_smr_quad_itb", "home_calf_stretch", "home_smr_glute", "home_hip_90_90", "home_downdog_calf"],
  lower: ["home_smr_glute", "home_smr_quad_itb", "home_hip_90_90", "home_downdog_calf", "home_calf_stretch", "home_hip_flexor_stretch"],
  upper: ["home_smr_chest_open", "home_smr_thoracic", "home_dead_hang", "home_thoracic_rot", "home_smr", "home_smr_suboccipital"],
  posture: ["home_smr_suboccipital", "home_smr_chest_open", "home_smr_thoracic", "home_thoracic_rot", "home_smr_glute", "home_dead_hang"],
  quiet: ["home_smr_glute", "home_smr_suboccipital", "home_hip_90_90", "home_smr_chest_open", "home_smr_thoracic", "home_calf_stretch"]
};

const QUIET_SAFE_IDS = new Set([
  "home_deadbug", "home_bird_dog", "home_forearm_plank", "home_side_plank", "home_hollow_hold",
  "home_prone_ytw", "home_pushup_scapula", "home_kb_glute_bridge", "home_kb_hip_thrust",
  "home_side_lying_abduction", "home_band_rdl", "home_band_good_morning", "home_kb_calf_raise",
  "home_kb_single_calf_raise", "home_kb_curl", "home_kb_triceps", "home_kb_halo",
  "home_gyro_ball", "home_side_bend", "home_wall_sit", "home_scapular_pullup", "home_deep_pushup",
  "home_kb_floor_2arm", "home_kb_row"
]);

const COMPOUND_IDS = new Set([
  "home_goblet_squat", "home_kb_pause_goblet_squat", "home_kb_heel_elevated_squat",
  "home_kb_b_stance_squat", "home_bulgarian", "home_kb_sumo_deadlift",
  "home_kb_single_rdl", "home_kb_stiff_rdl", "home_band_squat", "home_band_rdl",
  "home_band_pullup", "home_band_chinup", "home_negative_pullup", "home_inverted_row",
  "home_kb_row", "home_deep_pushup", "home_dips",
  "home_pike_pushup", "home_kb_press", "home_kb_clean_press", "home_kb_hip_thrust"
]);

const SLOT_RULES = {
  balanced: [
    { key: "legs", groups: ["legs"], label: "하체 핵심" },
    { key: "push", groups: ["push"], label: "상체 밀기" },
    { key: "pull", groups: ["pull"], label: "등·당기기" },
    { key: "core", groups: ["core"], label: "코어 안정화" },
    { key: "legs_or_pull", groups: ["legs", "pull"], label: "밸런스 보강" },
    { key: "push_or_core", groups: ["push", "core"], label: "마무리 자극" }
  ],
  riding: [
    { key: "hinge", groups: ["legs"], regions: ["glutes", "hamstrings"], label: "둔근·후면사슬" },
    { key: "single_leg", groups: ["legs"], regions: ["quads_hip", "glutes"], preferUnilateral: true, label: "페달 편측 파워" },
    { key: "core", groups: ["core"], label: "페달링 코어 안정" },
    { key: "posture_pull", groups: ["pull"], regions: ["traps_rear_delts", "lats"], label: "드롭바 자세 유지" },
    { key: "calf_or_glute", groups: ["legs"], regions: ["calves", "glutes"], label: "발목·둔근 보강" },
    { key: "upper_push", groups: ["push"], label: "상체 지지 균형" }
  ],
  lower: [
    { key: "quad", groups: ["legs"], regions: ["quads_hip"], label: "대퇴사두 메인" },
    { key: "hinge", groups: ["legs"], regions: ["hamstrings", "glutes"], label: "후면사슬 힌지" },
    { key: "lunge", groups: ["legs"], preferUnilateral: true, label: "편측 균형 강화" },
    { key: "glute", groups: ["legs"], regions: ["glutes"], label: "둔근 집중" },
    { key: "calf", groups: ["legs"], regions: ["calves"], label: "종아리·발목 지지" },
    { key: "core", groups: ["core"], label: "하체 지지 코어" }
  ],
  upper: [
    { key: "pull1", groups: ["pull"], regions: ["lats"], label: "등·광배 메인" },
    { key: "push1", groups: ["push"], regions: ["chest"], label: "가슴 메인" },
    { key: "pull2", groups: ["pull"], regions: ["traps_rear_delts"], label: "후면어깨·견갑" },
    { key: "push2", groups: ["push"], regions: ["front_delts"], label: "어깨 집중" },
    { key: "arm_pull", groups: ["pull", "push"], regions: ["biceps", "triceps", "forearms"], label: "팔·악력 보강" },
    { key: "core", groups: ["core"], label: "상체 연결 코어" }
  ],
  posture: [
    { key: "rear", groups: ["pull"], regions: ["traps_rear_delts"], label: "거북목·후면어깨 교정" },
    { key: "core1", groups: ["core"], label: "심부 코어·허리 중립" },
    { key: "pull", groups: ["pull"], regions: ["lats", "traps_rear_delts"], label: "등 정렬 강화" },
    { key: "glute_act", groups: ["legs"], regions: ["glutes"], label: "골반·둔근 안정" },
    { key: "scap_push", groups: ["push"], label: "견갑·흉추 지지" },
    { key: "core2", groups: ["core"], label: "측면 코어 밸런스" }
  ],
  quiet: [
    { key: "core1", groups: ["core"], label: "무소음 코어" },
    { key: "glute", groups: ["legs"], regions: ["glutes", "hamstrings"], label: "저충격 둔근" },
    { key: "pull", groups: ["pull"], label: "무소음 등·자세" },
    { key: "push", groups: ["push"], label: "저부담 밀기" },
    { key: "legs2", groups: ["legs"], label: "저충격 하체" },
    { key: "core2", groups: ["core"], label: "이완 연결 코어" }
  ]
};

function pseudoNoise(id, seed) {
  let h = seed * 2654435761;
  const s = String(id || "");
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 1597334677);
  }
  return ((h >>> 0) % 1000) / 1000;
}

function isQuietExercise(ex) {
  if (!ex) return false;
  if (QUIET_SAFE_IDS.has(ex.id)) return true;
  const tags = getExerciseTags(ex);
  return tags.some(t => t.includes("무소음"));
}

function isUnilateralName(ex) {
  const txt = `${ex.name || ""} ${ex.defaultReps || ""} ${ex.targetMuscle || ""}`;
  return /싱글|편측|원암|불가리안|런지|스플릿|B-스탠스|킥스탠드|슈림프|사이드/.test(txt);
}

function getRecentDoneIds(history, todayStr) {
  const recent = new Set();
  const sorted = (Array.isArray(history) ? history : [])
    .filter(h => h && h.date && h.date < todayStr)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (sorted.length > 0) {
    for (const item of sorted[0].exercises || sorted[0].items || []) {
      if (item && item.id && (item.isCompleted || Number(item.completedSets) > 0)) {
        recent.add(item.id);
      }
    }
  }
  return recent;
}

function normalizeDuration(durationMin) {
  const n = Number(durationMin);
  if (n <= 20) return 15;
  if (n >= 40) return 45;
  return 30;
}

function adaptStretchReps(defaultReps, targetSec, rounds) {
  const raw = String(defaultReps || "45초");
  if (!raw.includes("초")) return raw;
  const hasBilateral = raw.includes("좌우") || raw.includes("각");
  if (rounds <= 1) {
    return hasBilateral ? `좌우 각 ${targetSec}초` : `${targetSec}초`;
  }
  return raw;
}

/**
 * Generates a balanced goal-based home workout plan while preserving today's completed exercises.
 */
export function buildHomeGoalPlan({
  goalId = "balanced",
  durationMin = 30,
  allExercises = null,
  customExercises = [],
  records = {},
  history = [],
  wellness = null,
  painAreas = [],
  keptStrengthItems = [],
  keptStretchItems = [],
  avoidIds = [],
  shuffleSeed = 0,
  todayStr = ""
} = {}) {
  const goal = HOME_PLAN_GOALS.find(g => g.id === goalId) || HOME_PLAN_GOALS[0];
  const dur = normalizeDuration(durationMin);
  const cfg = DURATION_CONFIG[dur];
  const catalog = Array.isArray(allExercises) && allExercises.length > 0
    ? allExercises
    : getAllExercises(customExercises);
  const homePoolAll = catalog.filter(ex => ex && ex.mode === "home" && !isEquipmentExcluded(ex));
  const strengthPoolAll = homePoolAll.filter(ex => !isWarmupOrStretch(ex));
  const stretchPoolAll = homePoolAll.filter(ex => isWarmupOrStretch(ex));

  const metrics = calculateWorkoutMetrics(history, wellness, todayStr ? { today: todayStr } : {});
  const freshness = metrics.muscleFreshness || { push: 100, pull: 100, legs: 100, core: 100 };
  const weekly = metrics.weeklyHardSets || { push: 0, pull: 0, legs: 0, core: 0 };
  const cyclingTsb = metrics.cycling && typeof metrics.cycling.tsb === "number" ? metrics.cycling.tsb : null;
  const fatiguedRider = Boolean(
    goal.id === "riding" && ((cyclingTsb !== null && cyclingTsb < -15) || (freshness.legs || 100) < 45)
  );

  const recentIds = getRecentDoneIds(history, todayStr || "9999-12-31");
  const avoidSet = new Set(Array.isArray(avoidIds) ? avoidIds : []);
  const painList = Array.isArray(painAreas) ? painAreas.filter(Boolean) : [];
  const dislikedIds = new Set(
    Object.entries(records || {})
      .filter(([, r]) => r && r.preference === "dislike")
      .map(([id]) => id)
  );
  const likedIds = new Set(
    Object.entries(records || {})
      .filter(([, r]) => r && r.preference === "like")
      .map(([id]) => id)
  );

  // Filter strength pool strictly first, tracking how many were filtered for pain
  let painFilteredCount = 0;
  const usedIds = new Set(keptStrengthItems.map(it => it.id));
  const strictCandidates = strengthPoolAll.filter(ex => {
    if (usedIds.has(ex.id)) return false;
    if (dislikedIds.has(ex.id)) return false;
    if (painList.length > 0 && findPainAlertAlternative(ex, painList)) {
      painFilteredCount++;
      return false;
    }
    if (goal.id === "quiet" && !isQuietExercise(ex)) return false;
    return true;
  });

  // Fallback pool if strict filtering (e.g., quiet + many pain areas) leaves too few options
  const relaxedCandidates = strengthPoolAll.filter(ex => {
    if (usedIds.has(ex.id)) return false;
    if (painList.length > 0 && findPainAlertAlternative(ex, painList)) return false;
    return true;
  });

  const baseCandidates = strictCandidates.length >= cfg.strengthCount ? strictCandidates : relaxedCandidates;

  const slotDefs = fatiguedRider
    ? [
        { key: "core1", groups: ["core"], label: "피로 낮은 코어" },
        { key: "glute_act", groups: ["legs"], regions: ["glutes"], label: "저피로 둔근 활성" },
        { key: "posture_pull", groups: ["pull"], regions: ["traps_rear_delts", "lats"], label: "상체 자세 유지" },
        { key: "push_light", groups: ["push"], label: "상체 균형" },
        { key: "core2", groups: ["core"], label: "안정화 마무리" },
        { key: "pull2", groups: ["pull"], label: "등 보조" }
      ]
    : (SLOT_RULES[goal.id] || SLOT_RULES.balanced);

  function scoreExercise(ex, slot) {
    const grp = getMuscleGroup(ex);
    const mapped = mapExerciseToMuscleRegions(ex);
    const tags = getExerciseTags(ex);
    const effect = getExerciseEffect(ex);
    let score = 0;

    // 1. Slot group match
    if (slot.groups && grp && slot.groups.includes(grp)) score += 38;
    else if (goal.id === "balanced") score += 12;
    else score -= 8;

    // 2. Slot region match
    if (Array.isArray(slot.regions) && slot.regions.length > 0) {
      const hitPrimary = mapped.primary.some(r => slot.regions.includes(r));
      const hitSecondary = mapped.secondary.some(r => slot.regions.includes(r));
      if (hitPrimary) score += 26;
      else if (hitSecondary) score += 10;
    }

    // 3. Goal-specific affinity
    if (goal.id === "riding") {
      if (tags.some(t => t.includes("라이딩")) || effect.includes("라이딩")) score += 20;
      if (fatiguedRider && COMPOUND_IDS.has(ex.id) && grp === "legs") score -= 24;
    } else if (goal.id === "posture") {
      if (tags.some(t => /자세|교정|거북목|흉추|견갑|척추|코어/.test(t)) || /자세|거북목|흉추|견갑|척추/.test(effect)) score += 22;
    } else if (goal.id === "quiet") {
      if (isQuietExercise(ex)) score += 24;
      if (tags.some(t => t.includes("무소음"))) score += 14;
    } else if (goal.id === "balanced" && grp) {
      const f = freshness[grp] ?? 100;
      const w = weekly[grp] ?? 0;
      score += Math.round((f - 50) * 0.45);
      score += Math.max(0, 14 - w) * 1.1;
    } else if (COMPOUND_IDS.has(ex.id)) {
      score += 10;
    }

    if (slot.preferUnilateral && isUnilateralName(ex)) score += 14;
    if (likedIds.has(ex.id)) score += 12;
    if (dislikedIds.has(ex.id)) score -= 40;
    if (recentIds.has(ex.id)) score -= 12;

    // Freshness light tie-breaker across non-balanced goals too
    if (goal.id !== "balanced" && grp) {
      score += Math.round(((freshness[grp] ?? 100) - 60) * 0.12);
    }

    // Strong penalty against previously shown uncompleted exercises when re-tapping same goal
    if (shuffleSeed > 0 && avoidSet.has(ex.id)) {
      score -= 36;
    }

    // Deterministic jitter driven by shuffleSeed so re-tapping produces genuine variety
    score += pseudoNoise(ex.id, shuffleSeed + 1) * (shuffleSeed > 0 ? 18 : 6);
    return score;
  }

  const pickedStrength = [];
  const needStrength = Math.max(0, cfg.strengthCount - keptStrengthItems.length);
  const keptGroups = new Set(
    keptStrengthItems
      .map(it => {
        const found = catalog.find(x => x.id === it.id);
        return found ? getMuscleGroup(found) : null;
      })
      .filter(Boolean)
  );

  for (let i = 0; i < needStrength; i++) {
    const slot = slotDefs[(i + (keptStrengthItems.length % slotDefs.length)) % slotDefs.length];
    let ranked = baseCandidates
      .filter(ex => !usedIds.has(ex.id))
      .map(ex => {
        let s = scoreExercise(ex, slot);
        if (goal.id === "balanced") {
          const g = getMuscleGroup(ex);
          if (g && keptGroups.has(g)) s -= 9;
        }
        return { ex, score: s };
      })
      .sort((a, b) => b.score - a.score);

    if (ranked.length === 0) {
      ranked = strengthPoolAll
        .filter(ex => !usedIds.has(ex.id))
        .map(ex => ({ ex, score: scoreExercise(ex, slot) }))
        .sort((a, b) => b.score - a.score);
    }
    if (ranked.length === 0) break;

    const chosen = ranked[0].ex;
    usedIds.add(chosen.id);
    const g = getMuscleGroup(chosen);
    if (g) keptGroups.add(g);

    const isCompound = COMPOUND_IDS.has(chosen.id);
    const itemSets = isCompound ? cfg.compoundSets : cfg.sets;
    const grpFresh = g ? (freshness[g] ?? 100) : 100;
    const reasonParts = [slot.label];
    if (goal.id === "balanced" && g) reasonParts.push(`회복도 ${grpFresh}%`);
    else if (fatiguedRider) reasonParts.push("피로 고려 저부담");
    else if (goal.id === "quiet") reasonParts.push("무소음");

    pickedStrength.push({
      id: chosen.id,
      label: chosen.name,
      sets: itemSets,
      reps: chosen.defaultReps || "10회",
      weightKg: typeof chosen.defaultWeightKg === "number" ? chosen.defaultWeightKg : undefined,
      restSec: goal.id === "quiet" ? Math.min(cfg.restSec, 45) : (chosen.restSec ? Math.min(chosen.restSec, cfg.restSec + 15) : cfg.restSec),
      reason: reasonParts.join(" · ")
    });
  }

  // Pick goal-matched stretches (preserving completed stretches today)
  const usedStretchIds = new Set(keptStretchItems.map(it => it.id));
  const stretchOrder = GOAL_STRETCH_POOLS[goal.id] || GOAL_STRETCH_POOLS.balanced;
  const needStretch = Math.max(0, cfg.stretchCount - keptStretchItems.length);
  const pickedStretch = [];

  const stretchCandidates = [
    ...stretchOrder.map(id => stretchPoolAll.find(x => x.id === id)).filter(Boolean),
    ...stretchPoolAll.filter(x => !stretchOrder.includes(x.id))
  ].filter(ex => !usedStretchIds.has(ex.id) && !dislikedIds.has(ex.id) && !(painList.length > 0 && findPainAlertAlternative(ex, painList)));

  const offset = shuffleSeed > 0 ? (shuffleSeed * 2) % Math.max(1, stretchCandidates.length) : 0;
  for (let k = 0; k < stretchCandidates.length && pickedStretch.length < needStretch; k++) {
    const ex = stretchCandidates[(k + offset) % stretchCandidates.length];
    if (usedStretchIds.has(ex.id)) continue;
    usedStretchIds.add(ex.id);
    pickedStretch.push({
      id: ex.id,
      label: ex.name,
      sets: cfg.stretchRounds,
      reps: adaptStretchReps(ex.defaultReps, cfg.stretchSec, cfg.stretchRounds),
      restSec: 15,
      reason: `${goal.label} 연계 이완`
    });
  }

  const finalItems = [...keptStrengthItems, ...pickedStrength];
  const finalStretches = [...keptStretchItems, ...pickedStretch];
  const totalSets = finalItems.reduce((acc, it) => acc + (Number(it.sets) || 3), 0);
  const estMins = Math.max(10, Math.round(totalSets * 2.15 + 1));

  const noteParts = [goal.desc];
  if (fatiguedRider) noteParts.push("하체/라이딩 피로 감지 → 저부담 전환");
  if (painList.length > 0 && painFilteredCount > 0) noteParts.push(`${painList.join("·")} 주의 ${painFilteredCount}종 제외`);
  if (keptStrengthItems.length > 0) noteParts.push(`완료 종목 ${keptStrengthItems.length}개 유지`);

  return {
    goalId: goal.id,
    goalLabel: goal.label,
    goalIcon: goal.icon,
    durationMin: dur,
    title: `${goal.icon} ${goal.title} (${dur}분)`,
    note: noteParts.join(" · "),
    estimatedMinutes: estMins,
    painFilteredCount,
    keptStrengthCount: keptStrengthItems.length,
    keptStretchCount: keptStretchItems.length,
    fatiguedRider,
    items: finalItems,
    stretchItems: finalStretches
  };
}
