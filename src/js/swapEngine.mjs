/**
 * Smart Exercise Swap & 1:1 Home <-> Gym Machine Conversion Engine.
 */
import { ENRICHED_DB, getAllExercises, getMuscleGroup, isWarmupOrStretch, findPainAlertAlternative } from "./data.mjs";

export const HOME_TO_GYM_MAP = {
  // 상체 밀기 (가슴)
  home_deep_pushup: ["gym_chest_press", "gym_bench_press"],
  home_decline_pushup: ["gym_bench_press", "gym_chest_press"],
  home_kb_floor_2arm: ["gym_chest_press", "gym_bench_press"],
  home_kb_floor_1arm: ["gym_chest_press", "gym_bench_press"],
  home_close_pushup: ["gym_pec_deck", "gym_chest_press"],
  home_pushup_scapula: ["gym_pec_deck", "gym_chest_press"],
  home_dips: ["gym_chest_press", "gym_pec_deck"],
  home_kb_triceps: ["gym_pec_deck", "gym_chest_press"],
  home_kb_skull_crusher: ["gym_pec_deck", "gym_chest_press"],

  // 상체 밀기 (어깨)
  home_kb_press: ["gym_shoulder_press"],
  home_kb_clean_press: ["gym_shoulder_press", "gym_chest_press"],
  home_pike_pushup: ["gym_shoulder_press"],
  home_kb_halo: ["gym_shoulder_press"],

  // 상체 당기기 (수직)
  home_band_pullup: ["gym_high_pulley", "gym_long_pull"],
  home_band_chinup: ["gym_high_pulley", "gym_long_pull"],
  home_scapular_pullup: ["gym_high_pulley", "gym_long_pull"],
  home_negative_pullup: ["gym_high_pulley", "gym_long_pull"],

  // 상체 당기기 (수평·상부)
  home_kb_row: ["gym_long_pull", "gym_reverse_pec_deck", "gym_high_pulley"],
  home_inverted_row: ["gym_long_pull", "gym_reverse_pec_deck", "gym_high_pulley"],
  home_kb_upright_row: ["gym_reverse_pec_deck", "gym_shoulder_press", "gym_long_pull"],
  home_prone_ytw: ["gym_reverse_pec_deck", "gym_long_pull", "gym_high_pulley"],
  home_kb_pullover: ["gym_high_pulley", "gym_long_pull"],

  // 팔 (이두·악력)
  home_kb_curl: ["gym_arm_curl"],
  home_gyro_ball: ["gym_arm_curl"],

  // 하체 (전면·복합·종아리)
  home_goblet_squat: ["gym_leg_press", "gym_leg_ext"],
  home_bulgarian: ["gym_leg_press", "gym_leg_ext"],
  home_kb_reverse_lunge: ["gym_leg_press", "gym_leg_ext"],
  home_kb_sumo_deadlift: ["gym_inner_thigh", "gym_leg_press"],
  home_kb_calf_raise: ["gym_leg_curl", "gym_leg_press"],
  home_kb_step_up: ["gym_leg_press", "gym_leg_ext"],
  home_kb_lateral_lunge: ["gym_inner_thigh", "gym_leg_press"],
  home_kb_curtsy_lunge: ["gym_leg_press", "gym_inner_thigh"],
  home_kb_cossack_squat: ["gym_inner_thigh", "gym_leg_press"],
  home_kb_squat_15: ["gym_leg_press", "gym_leg_ext"],
  home_wall_sit: ["gym_leg_ext", "gym_leg_press"],
  home_kb_single_calf_raise: ["gym_leg_curl", "gym_leg_press"],
  home_kb_front_rack_squat: ["gym_leg_press", "gym_leg_ext"],
  home_kb_pause_goblet_squat: ["gym_leg_press", "gym_leg_ext"],
  home_kb_b_stance_squat: ["gym_leg_press", "gym_leg_ext"],
  home_kb_split_squat: ["gym_leg_press", "gym_leg_ext"],
  home_kb_forward_lunge: ["gym_leg_press", "gym_leg_ext"],
  home_kb_rack_reverse_lunge: ["gym_leg_press", "gym_inner_thigh"],
  home_kb_single_leg_box_squat: ["gym_leg_press", "gym_leg_ext"],
  home_shrimp_squat: ["gym_leg_press", "gym_leg_ext"],
  home_kb_15_sumo_deadlift: ["gym_inner_thigh", "gym_leg_press"],
  home_kb_tempo_kickstand_rdl: ["gym_leg_curl", "gym_inner_thigh"],
  home_kb_sumo_pulse_squat: ["gym_inner_thigh", "gym_leg_press"],
  home_band_squat: ["gym_leg_press", "gym_leg_ext"],
  home_band_good_morning: ["gym_leg_curl", "gym_inner_thigh"],
  home_kb_hip_thrust: ["gym_leg_curl", "gym_inner_thigh"],
  home_side_lying_abduction: ["gym_inner_thigh", "gym_leg_curl"],
  home_band_rdl: ["gym_leg_curl", "gym_leg_press"],
  home_kb_heel_elevated_squat: ["gym_leg_ext", "gym_leg_press"],

  // 하체 (후면·둔근)
  home_kickstand_rdl: ["gym_leg_curl", "gym_inner_thigh"],
  home_kb_single_rdl: ["gym_leg_curl", "gym_inner_thigh"],
  home_kb_stiff_rdl: ["gym_leg_curl", "gym_leg_press"],
  home_kb_glute_bridge: ["gym_leg_curl", "gym_inner_thigh"],
  home_kb_swing: ["gym_leg_curl", "gym_leg_press"],

  // 코어
  home_forearm_plank: ["gym_plank"],
  home_side_plank: ["gym_plank"],
  home_bird_dog: ["gym_plank"],
  home_deadbug: ["gym_plank"],
  home_hanging_knee: ["gym_plank"],
  home_side_bend: ["gym_plank"],
  home_core_twist: ["gym_plank"],
  home_kb_suitcase_carry: ["gym_plank"],
  home_hollow_hold: ["gym_plank"],
  home_dip_l_sit: ["gym_plank"]
};

export const GYM_TO_HOME_MAP = {
  gym_chest_press: ["home_deep_pushup", "home_kb_floor_2arm", "home_dips"],
  gym_bench_press: ["home_decline_pushup", "home_deep_pushup", "home_kb_floor_2arm"],
  gym_pec_deck: ["home_close_pushup", "home_pushup_scapula", "home_kb_floor_2arm"],
  gym_reverse_pec_deck: ["home_prone_ytw", "home_inverted_row", "home_kb_row"],
  gym_shoulder_press: ["home_kb_press", "home_kb_clean_press", "home_pike_pushup", "home_kb_upright_row"],
  gym_high_pulley: ["home_band_pullup", "home_band_chinup", "home_scapular_pullup"],
  gym_long_pull: ["home_kb_row", "home_inverted_row", "home_band_pullup"],
  gym_arm_curl: ["home_kb_curl"],
  gym_leg_press: ["home_goblet_squat", "home_kb_reverse_lunge", "home_bulgarian"],
  gym_leg_ext: ["home_bulgarian", "home_kb_reverse_lunge", "home_goblet_squat"],
  gym_leg_curl: ["home_kickstand_rdl", "home_kb_glute_bridge", "home_kb_swing"],
  gym_inner_thigh: ["home_kb_sumo_deadlift", "home_kb_glute_bridge", "home_goblet_squat"],
  gym_plank: ["home_forearm_plank", "home_side_plank", "home_bird_dog", "home_deadbug"]
};

export function pickModeConversionTarget(ex, targetMode, usedIds, customExercises = []) {
  if (!ex || !ex.id) return null;
  if (isWarmupOrStretch(ex)) return null; // Warmup & foam roller stretches stay untouched
  if (ex.mode === targetMode) return null;

  const allEx = getAllExercises(customExercises);
  const directList = targetMode === "gym" ? HOME_TO_GYM_MAP[ex.id] : GYM_TO_HOME_MAP[ex.id];
  if (Array.isArray(directList) && directList.length > 0) {
    const unused = directList.find(id => !usedIds.has(id) && allEx.some(x => x.id === id));
    if (unused) return allEx.find(x => x.id === unused) || null;
    const firstValid = directList.find(id => allEx.some(x => x.id === id));
    if (firstValid) return allEx.find(x => x.id === firstValid) || null;
  }

  // Fallback by muscle group
  const grp = getMuscleGroup(ex);
  const sameGrp = allEx.filter(
    x => x.mode === targetMode && !isWarmupOrStretch(x) && getMuscleGroup(x) === grp && !usedIds.has(x.id)
  );
  if (sameGrp.length > 0) return sameGrp[0];

  const anySameGrp = allEx.filter(x => x.mode === targetMode && !isWarmupOrStretch(x) && getMuscleGroup(x) === grp);
  return anySameGrp[0] || null;
}

/**
 * Returns ranked swap candidates (max 5) for a given exercise & targetMode ("home" | "gym"):
 * 1) Pain-safe recommendations (matching active painAreas first, then other painAlternatives)
 * 2) Target-matched equivalents (1:1 mode counterparts + same muscle group alternatives)
 */
export function getSwapCandidates(ex, targetMode, painAreas = [], customExercises = [], dislikedIds = []) {
  if (!ex) return [];
  const allEx = getAllExercises(customExercises);
  const byId = new Map(allEx.map(x => [x.id, x]));
  const dislikedSet = new Set(Array.isArray(dislikedIds) ? dislikedIds : []);
  const seen = new Set([ex.id]);
  const results = [];

  const pushCandidate = (candEx, badgeType, tagText, reasonText = "") => {
    if (!candEx || seen.has(candEx.id)) return;
    if (candEx.mode !== targetMode) return;
    seen.add(candEx.id);
    results.push({
      ex: candEx,
      badgeType, // "pain_active" | "pain_alt" | "target"
      tagText,
      reasonText,
      isDisliked: dislikedSet.has(candEx.id)
    });
  };

  // 1a. Active pain-area match first
  const activeAlert = findPainAlertAlternative(ex, painAreas);
  if (activeAlert && byId.has(activeAlert.altId)) {
    const c = byId.get(activeAlert.altId);
    if (c.mode === targetMode) {
      pushCandidate(c, "pain_active", `🩹 ${activeAlert.matchedArea} 안전 추천`, activeAlert.reason || "");
    }
  }

  // 1b. Other painAlternatives defined in ENRICHED_DB for targetMode
  const enriched = ENRICHED_DB[ex.id];
  const painAlts = enriched && Array.isArray(enriched.painAlternatives) ? enriched.painAlternatives : [];
  for (const alt of painAlts) {
    if (!alt || !alt.altId || !byId.has(alt.altId)) continue;
    const c = byId.get(alt.altId);
    if (c.mode !== targetMode) continue;
    const isActivePain = Array.isArray(painAreas) && painAreas.some(p => alt.area.includes(p) || p.includes(alt.area));
    pushCandidate(
      c,
      isActivePain ? "pain_active" : "pain_alt",
      isActivePain ? `🩹 ${alt.area} 안전 추천` : `🩹 ${alt.area} 불편 시`,
      alt.reason || ""
    );
  }

  // 2a. Direct 1:1 Home<->Gym mapped equivalents (when converting to opposite mode)
  const directList = targetMode === "gym" ? HOME_TO_GYM_MAP[ex.id] : GYM_TO_HOME_MAP[ex.id];
  if (Array.isArray(directList)) {
    for (const tid of directList) {
      if (byId.has(tid)) {
        pushCandidate(byId.get(tid), "target", "🎯 1:1 기구/홈트 대응");
      }
    }
  }

  // 2b. Exercises in targetMode sharing muscle group & overlapping targetMuscle keywords
  const grp = getMuscleGroup(ex);
  const srcStretch = isWarmupOrStretch(ex);
  const srcTokens = String(ex.targetMuscle || "")
    .split(/[·,\s()]+/)
    .filter(t => t.length >= 2);

  const pool = allEx
    .filter(x => x.mode === targetMode && !seen.has(x.id))
    .map(x => {
      let score = 0;
      if (srcStretch && isWarmupOrStretch(x)) score += 10;
      else if (!srcStretch && !isWarmupOrStretch(x) && getMuscleGroup(x) === grp) score += 10;
      else if (!srcStretch && getMuscleGroup(x) !== grp) score -= 5;
      for (const tok of srcTokens) {
        if ((x.targetMuscle || "").includes(tok)) score += 3;
      }
      if (x.category === ex.category) score += 2;
      return { ex: x, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const item of pool) {
    pushCandidate(item.ex, "target", "🎯 동일 타깃 부위");
  }

  // If pain_active existed only in opposite mode, allow showing it cleanly if targetMode has few candidates
  if (activeAlert && !results.some(r => r.badgeType === "pain_active") && byId.has(activeAlert.altId)) {
    const opp = byId.get(activeAlert.altId);
    if (!seen.has(opp.id)) {
      seen.add(opp.id);
      results.unshift({
        ex: opp,
        badgeType: "pain_active",
        tagText: `🩹 ${activeAlert.matchedArea} 안전 추천 (${opp.mode === "gym" ? "기구" : "홈트"})`,
        reasonText: activeAlert.reason || "",
        isDisliked: dislikedSet.has(opp.id)
      });
    }
  }

  // Push disliked exercises to the bottom without blocking explicit selection
  results.sort((a, b) => Number(a.isDisliked) - Number(b.isDisliked));
  return results.slice(0, 5);
}
