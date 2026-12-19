/**
 * Canonical exercise catalog, presets, enriched coaching DB, and media resolver.
 */
import { EXERCISES } from "./exercisesData.mjs";

export { EXERCISES };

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
  const frameCount = Math.max(1, Math.min(6, Math.round(rawCount)));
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
  return deduped.join(" → ");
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
