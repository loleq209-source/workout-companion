/**
 * Canonical exercise catalog, presets, enriched coaching DB, and media resolver.
 */
import { EXERCISES } from "./exercisesData.mjs";

export { EXERCISES };

/** Direct bench exercises excluded from recommendations, swaps, and default catalog (no bench available). */
export const EXCLUDED_BENCH_IDS = new Set([
  "gym_bench_press",
  "home_decline_pushup"
]);

export function isEquipmentExcluded(exOrId) {
  const id = typeof exOrId === "string" ? exOrId : (exOrId && exOrId.id) || "";
  return Boolean(id && EXCLUDED_BENCH_IDS.has(id));
}

/** Populated by build pipeline (or pre-injected ENRICHED_DB global). */
export const ENRICHED_DB =
  typeof __INJECTED_ENRICHED_DB__ !== "undefined" ? __INJECTED_ENRICHED_DB__ : {};

export const PRESETS = [
  { id: "all_catalog", name: "전체 보기" },
  { id: "today_ai", name: "⭐ 오늘 추천" },
  { id: "warmup", name: "🧘 웜업·이완" },
  { id: "upper_core", name: "💪 상체·코어" },
  { id: "lower_core", name: "🦵 하체·코어" },
  { id: "riding_recovery", name: "🚴 라이딩 회복" },
  { id: "tag_quiet", name: "🔇 무소음" },
  { id: "tag_riding", name: "⚡ 라이딩보강" },
  { id: "tag_posture", name: "🧘 체형교정" },
  { id: "tag_joint_safe", name: "🛡️ 관절안전" },
  { id: "custom", name: "✨ 내 종목" }
];

export function resolveAssetBase() {
  if (typeof location !== "undefined" && location.hostname) {
    const host = location.hostname.toLowerCase();
    if (host.includes("google.com") || host.includes("googleusercontent.com")) {
      return "https://loleq209-source.github.io/workout-companion/";
    }
  }
  return "./";
}

export const VIDEO_GUIDE_IDS = new Set();

export function getGuideMedia(exId) {
  const base = resolveAssetBase();
  // Custom exercises have no built-in WebP illustrations
  if (!exId || String(exId).startsWith("custom_")) return null;
  if (!EXERCISES.some(x => x.id === exId)) return null;
  const enriched = ENRICHED_DB[exId] || null;
  const rawCount =
    enriched && typeof enriched.frameCount === "number" && enriched.frameCount >= 1
      ? enriched.frameCount
      : enriched && Array.isArray(enriched.phases) && enriched.phases.length > 0
        ? enriched.phases.length
        : 3;
  const frameCount = Math.max(1, Math.min(8, Math.round(rawCount)));
  const frames = [];
  for (let i = 1; i <= frameCount; i++) {
    frames.push(`${base}assets/guides/${exId}_${i}.webp`);
  }
  return {
    frameCount,
    full: frameCount === 1 ? frames[0] : `${base}assets/guides/${exId}_full.webp`,
    frames,
    anim: frameCount > 1 ? `${base}assets/guides/${exId}_anim.webp` : null,
    video: VIDEO_GUIDE_IDS.has(exId) ? `${base}assets/videos/${exId}.mp4` : null
  };
}

const STRETCH_IDS = new Set([
  "home_smr",
  "home_thoracic_rot",
  "home_hip_calf",
  "home_hip_flexor_stretch",
  "home_calf_stretch",
  "home_smr_neck",
  "home_smr_suboccipital",
  "home_smr_chest_open",
  "home_smr_back",
  "home_smr_glute",
  "home_smr_thoracic",
  "home_smr_quad_itb",
  "home_dead_hang",
  "home_hip_90_90",
  "home_downdog_calf"
]);

/**
 * Legacy bundled exercise IDs mapped to their split single-action IDs
 * so historical workout_history.json lookups and legacy routine specs remain intact.
 */
export const LEGACY_EXERCISE_ALIASES = {
  home_plank_deadbug: ["home_forearm_plank", "home_deadbug"],
  home_hip_calf: ["home_hip_flexor_stretch", "home_calf_stretch"],
  home_pullup: ["home_band_pullup", "home_band_chinup"],
  home_smr_back: ["home_smr_glute", "home_smr_thoracic"],
  home_smr_neck: ["home_smr_suboccipital", "home_smr_chest_open"]
};

export function resolveExerciseId(exId) {
  if (!exId) return exId;
  const mapped = LEGACY_EXERCISE_ALIASES[exId];
  return mapped ? mapped[0] : exId;
}

export function getLegacyAliasForNewId(newId) {
  for (const [oldId, targets] of Object.entries(LEGACY_EXERCISE_ALIASES)) {
    if (targets.includes(newId)) return oldId;
  }
  return null;
}

export function isWarmupOrStretch(ex) {
  if (!ex) return false;
  const cat = ex.category || "";
  const id = ex.id || "";
  if (cat.includes("웜업") || cat.includes("이완") || cat.includes("스트레칭")) return true;
  if (STRETCH_IDS.has(id)) return true;
  return false;
}

/**
 * Maps an exercise into one of the 4 tracked muscle groups ("push" | "pull" | "legs" | "core")
 * or returns null for warmup/stretching/cardio exercises.
 */
export function getMuscleGroup(ex) {
  if (!ex) return null;
  if (isWarmupOrStretch(ex)) return null;

  const cat = ex.category || "";
  const id = ex.id || "";

  if (cat.includes("유산소")) return null;

  // Legs first (because gym_leg_press / gym_leg_curl contain "press"/"curl")
  if (
    cat.includes("하체") ||
    id.startsWith("gym_leg_") ||
    id === "gym_inner_thigh" ||
    id.includes("squat") ||
    id.includes("bulgarian") ||
    id.includes("lunge") ||
    id.includes("deadlift") ||
    id.includes("calf_raise") ||
    id.includes("rdl") ||
    id.includes("swing") ||
    id.includes("glute_bridge")
  ) {
    return "legs";
  }

  // Push: 상체 밀기, 상체 밀기·어깨, pushups, dips, chest/shoulder presses
  if (
    cat.includes("밀기") ||
    id.includes("pushup") ||
    id.includes("dips") ||
    id === "gym_chest_press" ||
    id === "gym_bench_press" ||
    id === "gym_pec_deck" ||
    id === "gym_shoulder_press" ||
    id === "home_kb_press" ||
    id === "home_kb_clean_press" ||
    id === "home_kb_halo" ||
    id === "home_kb_triceps" ||
    id.includes("floor_1arm") ||
    id.includes("floor_2arm")
  ) {
    return "push";
  }

  // Pull: 상체 당기기, pullups, chinups, rows, curls, gyro ball, reverse pec deck
  if (
    cat.includes("당기기") ||
    id.includes("pull") ||
    id.includes("chinup") ||
    id.includes("row") ||
    id.includes("curl") ||
    id === "home_gyro_ball" ||
    id === "gym_reverse_pec_deck"
  ) {
    return "pull";
  }

  // Core
  if (
    cat.includes("코어") ||
    id.includes("plank") ||
    id.includes("deadbug") ||
    id.includes("bird_dog") ||
    id.includes("knee") ||
    id.includes("twist") ||
    id.includes("side_bend") ||
    id.includes("suitcase_carry")
  ) {
    return "core";
  }

  return null;
}

export function getAllExercises(customExercises = []) {
  return [...EXERCISES, ...(Array.isArray(customExercises) ? customExercises : [])];
}

export function parseTimedSeconds(repsStr) {
  const s = String(repsStr || "").trim();
  if (!s.includes("초")) return null;
  const m = s.match(/(\d+)/);
  if (!m) return 30;
  return Math.max(5, parseInt(m[1], 10));
}

export function isBilateralTimedExercise(ex, repsStr = null) {
  if (!ex) return false;
  const effectiveReps = repsStr != null ? repsStr : ex.defaultReps || "";
  if (parseTimedSeconds(effectiveReps) === null) return false;
  const enriched = ENRICHED_DB[ex.id];
  if (enriched && enriched.unilateral) return true;
  const s = String(effectiveReps);
  return s.includes("좌우") || s.includes("각");
}

export function findPainAlertAlternative(ex, painAreas = []) {
  if (!ex || !Array.isArray(painAreas) || painAreas.length === 0) return null;
  const enriched = ENRICHED_DB[ex.id];
  const alts = enriched && Array.isArray(enriched.painAlternatives) ? enriched.painAlternatives : [];
  for (const alt of alts) {
    if (!alt || !alt.area || !alt.altId) continue;
    const matched = painAreas.find(p => alt.area.includes(p) || p.includes(alt.area));
    if (matched) return { ...alt, matchedArea: matched };
  }
  return null;
}

export function getExerciseTags(ex) {
  const rawId = typeof ex === "string" ? ex : ex && ex.id;
  const canonicalId = rawId ? resolveExerciseId(rawId) : null;
  const enriched = (rawId && ENRICHED_DB[rawId]) || (canonicalId && ENRICHED_DB[canonicalId]) || null;
  if (enriched && Array.isArray(enriched.tags) && enriched.tags.length > 0) {
    return [...enriched.tags];
  }
  const obj = typeof ex === "object" && ex ? ex : null;
  const isStretch = obj ? isWarmupOrStretch(obj) : false;
  const catTag = obj && obj.category ? "#" + obj.category.replace(/[·\s]+/g, "") : "#맞춤운동";
  const typeTag = isStretch ? "스트레칭" : obj && obj.mode === "gym" ? "머신·보강" : "자유운동";
  const safeTag = (obj && obj.mode === "home") || isStretch ? "🔇 무소음" : "🛡️ 관절친화";
  return [catTag, typeTag, safeTag];
}

export function getExerciseEffect(ex) {
  const rawId = typeof ex === "string" ? ex : ex && ex.id;
  const canonicalId = rawId ? resolveExerciseId(rawId) : null;
  const enriched = (rawId && ENRICHED_DB[rawId]) || (canonicalId && ENRICHED_DB[canonicalId]) || null;
  if (enriched && enriched.effect) {
    return enriched.effect;
  }
  const obj = typeof ex === "object" && ex ? ex : null;
  const muscle = (obj && obj.targetMuscle) || "전신 근력";
  return `${muscle} 집중 자극 및 체력·컨디션 보강`;
}

export function getTagTone(tag) {
  const text = String(tag || "");
  if (text.startsWith("#")) return "focus";
  if (text.startsWith("⚠️")) return "caution";
  if (text.includes("무소음") || text.includes("관절친화")) return "safe";
  return "type";
}

export function escHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderTagBadgesHtml(tags, className = "card-tag-pill") {
  return (tags || [])
    .map(tag => `<span class="${escHtml(className)} tone-${getTagTone(tag)}">${escHtml(tag)}</span>`)
    .join("");
}

export function matchesTagFilter(ex, filterId) {
  const tags = getExerciseTags(ex);
  const effect = getExerciseEffect(ex);
  if (filterId === "tag_quiet") {
    return tags.includes("🔇 무소음");
  }
  if (filterId === "tag_riding") {
    return Boolean(
      (ex && Array.isArray(ex.presets) && ex.presets.includes("riding_recovery")) ||
        tags.some(t => t.includes("라이딩")) ||
        effect.includes("라이딩")
    );
  }
  if (filterId === "tag_posture") {
    return Boolean(
      tags.some(t => /자세|교정|거북목|라운드|흉추|척추|견갑|코어|요추|외복사근|측면코어/.test(t)) ||
        /자세|거북목|라운드숄더|흉추|척추|견갑/.test(effect)
    );
  }
  if (filterId === "tag_joint_safe") {
    return !tags.some(t => t.startsWith("⚠️")) && tags.some(t => t.includes("무소음") || t.includes("관절친화"));
  }
  return true;
}

/**
 * Returns separated training methodology profile for stretches/SMR/decompression
 * vs. main strength/core/conditioning movements.
 */
export function getTrainingProfile(ex) {
  const isStretch = isWarmupOrStretch(ex);
  const id = (ex && ex.id) || "";
  const restSec =
    ex && typeof ex.restSec === "number" && ex.restSec > 0
      ? ex.restSec
      : isStretch
        ? 15
        : 60;
  if (isStretch) {
    const isDecompression = id === "home_dead_hang";
    return {
      type: "stretch",
      isStretch: true,
      badgeIcon: "🧘",
      badgeLabel: isDecompression ? "척추 감압·이완" : "스트레칭·이완",
      unitLabel: "라운드",
      criteriaShort: isDecompression
        ? "감압·심호흡 · 반동 금지 · RPE 제외"
        : "호흡·무반동 · 통증 전 범위 · RPE 제외",
      progressionRule: isDecompression
        ? "악력 한계 전 안전 착지 · 호흡 유지 시간 점진 연장"
        : "반동 없이 호흡에 맞춰 30~60초 유지 · 통증 시 즉시 중단",
      defaultRestSec: restSec,
      usesRestTimer: false,
      usesWeight: false,
      usesRpe: false,
      countsTowardStrengthLoad: false
    };
  }
  return {
    type: "strength",
    isStretch: false,
    badgeIcon: "💪",
    badgeLabel: "근력·코어 운동",
    unitLabel: "세트",
    criteriaShort: `자세·템포 통제 · 휴식 ${restSec}초 · RPE 기록`,
    progressionRule: "안정적 템포·가동범위 우선 · 목표 달성 시 중량·세트 점진 과부하",
    defaultRestSec: restSec,
    usesRestTimer: true,
    usesWeight: true,
    usesRpe: true,
    countsTowardStrengthLoad: true
  };
}

/**
 * Collapses consecutive duplicate breath cues into a single concise arrow summary.
 */
export function summarizeBreathFlow(phases = []) {
  if (!Array.isArray(phases) || phases.length === 0) return "";
  const deduped = [];
  for (const p of phases) {
    const b = String((p && p.breath) || "").trim();
    if (!b) continue;
    if (deduped.length === 0 || deduped[deduped.length - 1] !== b) {
      deduped.push(b);
    }
  }
  if (deduped.length === 0) return "";
  const fullJoined = deduped.join(" → ");
  if (deduped.length <= 4 && fullJoined.length <= 42) return fullJoined;

  const simplify = s => {
    if (/정리/.test(s)) return "호흡 정리";
    if (/복압|멈춤|호흡\s*유지/.test(s)) return "복압·호흡 유지";
    if (/들이마시.*내쉬/.test(s)) return "깊게 들숨·날숨";
    if (/들이마시/.test(s)) return "들이마시기";
    if (/내쉬/.test(s)) return "내쉬기";
    if (/편안|자연스럽|천천히\s*복식|호흡/.test(s)) return "편안한 호흡";
    return s.length > 10 ? s.slice(0, 10) : s;
  };
  const compact = [];
  for (const raw of deduped) {
    const s = simplify(raw);
    if (compact.length === 0 || compact[compact.length - 1] !== s) {
      compact.push(s);
    }
  }
  if (compact.length <= 4) return compact.join(" → ");
  const hasInhale = compact.some(x => x === "들이마시기" || x === "깊게 들숨·날숨");
  const hasExhale = compact.some(x => x === "내쉬기");
  const hasEnd = compact[compact.length - 1] === "호흡 정리";
  if (hasInhale && hasExhale && hasEnd) return "들이마시기 → 내쉬기 → 호흡 정리";
  const anchors = [compact[0], compact[Math.floor(compact.length / 2)], compact[compact.length - 1]];
  const finalList = [];
  for (const a of anchors) {
    if (finalList.length === 0 || finalList[finalList.length - 1] !== a) finalList.push(a);
  }
  return finalList.join(" → ");
}

/**
 * Returns true when ex.tips adds non-redundant information beyond doCue/dontCue.
 */
export function hasDistinctTipText(tipText, doCue = "", dontCue = "") {
  const tip = String(tipText || "").trim();
  if (!tip) return false;
  const norm = s =>
    String(s || "")
      .replace(/[^가-힣a-zA-Z0-9]/g, "")
      .toLowerCase();
  const nTip = norm(tip);
  const nDo = norm(doCue);
  const nDont = norm(dontCue);
  if (!nTip) return false;
  if (nDo && (nDo.includes(nTip) || nTip.includes(nDo))) return false;
  if (nDont && (nDont.includes(nTip) || nTip.includes(nDont))) return false;
  const combinedNorm = `${nDo}${nDont}`;
  if (nTip.length >= 6 && combinedNorm.length >= 6) {
    let hits = 0;
    const total = nTip.length - 1;
    for (let i = 0; i < total; i++) {
      if (combinedNorm.includes(nTip.slice(i, i + 2))) hits++;
    }
    if (hits / total >= 0.45) return false;
  }
  return true;
}

export const LIGHT_RPE = 5;
export const DEFAULT_MODERATE_RPE = 7;
export const HARD_RPE = 9;

export function resolveStrengthCompletionRpe(existingRpe) {
  const n = Number(existingRpe);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_MODERATE_RPE;
}

export function getIntensityMeta(rpe) {
  const n = Number(rpe);
  if (!Number.isFinite(n) || n <= 0) {
    return { code: "moderate", label: "적당함", rpe: DEFAULT_MODERATE_RPE, isCustom: false };
  }
  if (n <= LIGHT_RPE) {
    return { code: "light", label: "약함", rpe: n, isCustom: true };
  }
  if (n >= HARD_RPE) {
    return { code: "hard", label: "강함", rpe: n, isCustom: true };
  }
  if (n === DEFAULT_MODERATE_RPE) {
    return { code: "moderate", label: "적당함", rpe: n, isCustom: false };
  }
  return { code: n < 7 ? "light" : "hard", label: n < 7 ? "약함" : "강함", rpe: n, isCustom: true };
}

const ISOMETRIC_IDS = new Set([
  "home_wall_sit",
  "home_forearm_plank",
  "gym_plank",
  "home_dead_hang",
  "home_hollow_hold",
  "home_dip_l_sit",
  "home_side_plank"
]);

/**
 * Deterministic tempo-synced animation timing profile matching scripts/build_guide_animations.py.
 */
export function getAnimationTimingProfile(exId, frameCount = 4, enriched = null) {
  const count = Math.max(1, Math.min(8, Math.round(Number(frameCount) || 4)));
  const info = enriched || ENRICHED_DB[exId] || null;
  const tempo = String((info && info.tempo) || "").trim();
  const isStretch =
    STRETCH_IDS.has(exId) ||
    tempo.includes("롤링") ||
    tempo.includes("정적 이완") ||
    tempo.includes("열기") ||
    tempo.includes("교차");
  const isIso =
    ISOMETRIC_IDS.has(exId) ||
    tempo.includes("등척성") ||
    tempo.includes("정적 유지") ||
    tempo.includes("정지 유지");

  function finalize(kind, hold, steps, stepDurs) {
    const holdMs = [];
    const fadeSteps = [];
    const stepMs = [];
    const transMs = [];
    const segMs = [];
    const segStartMs = [];
    let acc = 0;
    for (let i = 0; i < count; i++) {
      const h = Math.round(hold[i] != null ? hold[i] : 620);
      const fs = Math.round(steps[i] != null ? steps[i] : 6) * 2;
      const sm = Math.max(16, Math.floor((stepDurs[i] != null ? stepDurs[i] : 48) / 2 + 0.5));
      const tr = fs * sm;
      holdMs.push(h);
      fadeSteps.push(fs);
      stepMs.push(sm);
      transMs.push(tr);
      segStartMs.push(acc);
      segMs.push(h + tr);
      acc += h + tr;
    }
    const segPct = segMs.map(v => (acc > 0 ? Math.round((v / acc) * 10000) / 100 : 100 / count));
    return { kind, holdMs, fadeSteps, stepMs, transMs, segMs, segStartMs, segPct, cycleMs: acc };
  }

  function resampleArray(arr4, n) {
    if (n === 4) return arr4.slice();
    const out = [];
    for (let i = 0; i < n; i++) {
      const pos = (i / Math.max(1, n - 1)) * 3;
      const lo = Math.floor(pos);
      const hi = Math.min(3, Math.ceil(pos));
      const frac = pos - lo;
      out.push(Math.round(arr4[lo] * (1 - frac) + arr4[hi] * frac));
    }
    return out;
  }

  if (count <= 2) {
    return finalize(
      isStretch ? "stretch" : "standard",
      new Array(count).fill(950),
      new Array(count).fill(6),
      new Array(count).fill(52)
    );
  }
  const make = (kind, h4, s4, d4) => {
    if (count === 4) return finalize(kind, h4, s4, d4);
    // Keep 5-8 cut loops snappy & watchable while preserving exact relative rhythm
    const scale = count > 4 ? Math.max(0.72, 4 / count * 1.15) : 1;
    const h = resampleArray(h4, count).map(v => Math.max(240, Math.round(v * scale)));
    const fs = resampleArray(s4, count).map(v => Math.max(3, Math.min(7, v)));
    const sm = resampleArray(d4, count).map(v => Math.max(36, Math.round(v * (count > 4 ? 0.9 : 1))));
    return finalize(kind, h, fs, sm);
  };

  if (isIso) {
    return make("isometric", [900, 820, 1020, 820], [6, 6, 6, 6], [60, 60, 62, 60]);
  }
  if (isStretch) {
    return make("stretch", [700, 660, 960, 700], [6, 6, 6, 6], [56, 58, 62, 58]);
  }
  if (tempo.includes("폭발적") || tempo.includes("스냅")) {
    return make("explosive", [460, 260, 520, 360], [4, 4, 6, 6], [40, 40, 54, 52]);
  }
  if (
    (tempo.includes("4초") && (tempo.includes("네거티브") || tempo.includes("하강") || tempo.includes("신장성"))) ||
    String(exId || "").includes("negative")
  ) {
    return make("slow_neg", [520, 600, 700, 540], [6, 7, 6, 5], [52, 82, 68, 44]);
  }
  if ((tempo.includes("3초") && tempo.includes("정지")) || tempo.includes("펄스") || tempo.includes("1.5")) {
    return make("pause", [480, 460, 1120, 440], [6, 6, 5, 5], [54, 56, 48, 44]);
  }
  if (tempo.includes("회전") || tempo.includes("행진")) {
    return make("rhythm", [520, 480, 560, 480], [6, 6, 6, 6], [50, 50, 50, 50]);
  }

  const mDash = tempo.match(/^(\d)\s*-\s*(\d)\s*-\s*(\d)$/);
  if (mDash) {
    const a = Number(mDash[1]);
    const b = Number(mDash[2]);
    const c = Number(mDash[3]);
    if (b >= 2) return make("tempo_pause", [480, 420, 980, 420], [5, 5, 6, 6], [44, 44, 56, 52]);
    if (a > c) return make("tempo_ecc", [480, 500, 720, 420], [6, 7, 5, 5], [64, 68, 42, 42]);
    if (c > a) return make("tempo_con", [460, 380, 740, 500], [5, 5, 7, 6], [42, 42, 68, 62]);
    return make("tempo_bal", [500, 460, 680, 460], [6, 6, 6, 6], [52, 52, 52, 52]);
  }

  const mDown = tempo.match(/(\d+(?:\.\d+)?)\s*초\s*(?:하강|제어\s*하강|전진\s*하강|신장성|뻗기|모으기|수축|당기기|상승)/);
  const mHold = tempo.match(/(\d+(?:\.\d+)?)\s*초\s*(?:하단\s*정지|하단\s*고정|바닥\s*터치|정지|정점|터치)/);
  if (mDown || mHold) {
    const downS = mDown ? Number(mDown[1]) : 2.0;
    const holdS = mHold ? Number(mHold[1]) : 1.0;
    if (tempo.includes("1초 수축") || tempo.includes("1초 상승") || tempo.includes("1초 당기기")) {
      return make("tempo_con", [460, 380, 760, 480], [5, 5, 6, 6], [42, 42, 62, 58]);
    }
    if (downS >= 2.8) {
      return make("tempo_ecc", [480, 500, holdS >= 1 ? 760 : 620, 420], [6, 7, 5, 5], [64, 68, 42, 42]);
    }
    if (holdS >= 1.8) {
      return make("tempo_pause", [480, 440, 960, 420], [6, 6, 6, 6], [50, 50, 52, 50]);
    }
    return make("tempo_bal", [500, 460, 700, 460], [6, 6, 6, 6], [50, 52, 50, 50]);
  }

  return make("standard", [520, 460, 720, 460], [6, 6, 6, 6], [48, 50, 48, 48]);
}

export function getAnimationKindLabel(kind) {
  switch (kind) {
    case "isometric": return "등척 호흡";
    case "stretch": return "이완 리듬";
    case "explosive": return "폭발 템포";
    case "slow_neg": return "4초 하강";
    case "pause":
    case "tempo_pause": return "정지 강화";
    case "tempo_ecc": return "느린 하강";
    case "tempo_con": return "느린 복귀";
    case "rhythm": return "리듬 템포";
    default: return "";
  }
}

export function sampleAnimationPhase(profile, elapsedMs) {
  if (!profile || !profile.cycleMs || profile.cycleMs <= 0) {
    return { phaseIdx: 0, phasePct: 0, cyclePct: 0, isTransition: false, nextPhaseIdx: 0, transProgress: 0 };
  }
  const n = profile.segMs.length;
  const mod = ((elapsedMs % profile.cycleMs) + profile.cycleMs) % profile.cycleMs;
  let phaseIdx = 0;
  for (let i = 0; i < n; i++) {
    const start = profile.segStartMs[i];
    if (mod >= start && mod < start + profile.segMs[i]) {
      phaseIdx = i;
      break;
    }
  }
  const localMs = mod - profile.segStartMs[phaseIdx];
  const segDur = Math.max(1, profile.segMs[phaseIdx]);
  const holdDur = profile.holdMs[phaseIdx];
  const transDur = Math.max(1, profile.transMs[phaseIdx]);
  const isTransition = localMs >= holdDur;
  const rawTrans = isTransition ? Math.min(1, Math.max(0, (localMs - holdDur) / transDur)) : 0;
  const transProgress = rawTrans * rawTrans * (3 - 2 * rawTrans);
  return {
    phaseIdx,
    phasePct: Math.min(100, Math.max(0, (localMs / segDur) * 100)),
    cyclePct: Math.min(100, Math.max(0, (mod / profile.cycleMs) * 100)),
    isTransition,
    nextPhaseIdx: (phaseIdx + 1) % n,
    transProgress
  };
}

/**
 * Renders a compact representative thumbnail box for dashboard & catalog exercise cards.
 */
export function renderExerciseThumbHtml(ex, variant = "dash") {
  const media = ex && ex.id ? getGuideMedia(ex.id) : null;
  const thumbSrc = media ? ((Array.isArray(media.frames) && media.frames[0]) || media.full || null) : null;
  const safeVariant = variant === "cat" ? "cat" : "dash";
  const fallbackIcon = ex && isWarmupOrStretch(ex) ? "🧘" : ex && ex.mode === "gym" ? "🏋️" : "💪";
  return `
    <div class="ex-thumb-box ex-thumb-${safeVariant}${thumbSrc ? "" : " is-fallback"}" aria-hidden="true">
      ${thumbSrc ? `<img class="ex-thumb-img" src="${thumbSrc}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';">` : ""}
      <span class="ex-thumb-fallback" style="${thumbSrc ? "display:none;" : ""}">${fallbackIcon}</span>
    </div>
  `;
}
