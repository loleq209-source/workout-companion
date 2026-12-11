/**
 * Tab 1 — Screen 2: Ultra-Compact 1-Screen Sequential Workout Card,
 * Interactive Set Undo Dots, Swipe Navigation, and Step Bar.
 */
import { ENRICHED_DB, getGuideMedia, isWarmupOrStretch, parseTimedSeconds, isBilateralTimedExercise, findPainAlertAlternative, getExerciseTags, getExerciseEffect, renderTagBadgesHtml, getTrainingProfile, resolveAssetBase } from "../data.mjs";
import { mapExerciseToMuscleRegions, MUSCLE_REGIONS, REGION_ELLIPSES } from "../muscleMap.mjs";
import { resolveWarmupAutoFlowTransition } from "../timer.mjs";
import { getTodayStr, getWorkoutDateStr } from "../date.mjs";
import { playTapSound } from "../bridge.mjs";
import { showActionToast } from "./toast.mjs";
import {
  renderFlagButtonHtml,
  bindFlagGestureButtons,
  attachMediaErrorDetector,
  activateMissingImagePlaceholder
} from "./flagButton.mjs";

function escHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stepRepsText(repsStr, delta) {
  const s = String(repsStr || "10회").trim();
  const isSec = s.includes("초");
  const isMin = !isSec && s.includes("분");
  const step = isSec ? delta * 5 : delta;
  const m = s.match(/^(.*?)(\d+)(?:\s*~\s*(\d+))?(.*)$/);
  if (!m) return delta > 0 ? "11회" : "9회";
  const prefix = m[1];
  const n1 = parseInt(m[2], 10);
  const n2 = m[3] ? parseInt(m[3], 10) : null;
  const suffix = m[4] || (isSec ? "초" : isMin ? "분" : "회");
  const baseNum = n2 !== null ? (delta > 0 ? n2 : n1) : n1;
  const minVal = isSec ? 5 : 1;
  const nextVal = Math.max(minVal, baseNum + step);
  return `${prefix}${nextVal}${suffix}`;
}

function formatClockMMSS(totalSec) {
  const s = Math.max(0, Math.round(Number(totalSec) || 0));
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${m}:${sec}`;
}

const HERO_LOAD_STAGES = [
  { level: 1, gradId: "hmmGrad1", label: "1단계 · 셋업", opacity: 0.38 },
  { level: 2, gradId: "hmmGrad2", label: "2단계 · 수축", opacity: 0.72 },
  { level: 3, gradId: "hmmGrad3", label: "3단계 · 최대 수축", opacity: 1.0 },
  { level: 4, gradId: "hmmGrad4", label: "4단계 · 네거티브", opacity: 0.62 }
];

export function computeHeroMuscleLoadState({
  ex,
  guideMode = "anim",
  stepIdx = -1,
  frameCount = 4,
  mappedRegions = null
} = {}) {
  const mapped = mappedRegions || (ex ? mapExerciseToMuscleRegions(ex) : { primary: [], secondary: [], stretch: [] });
  const primary = Array.isArray(mapped.primary) ? mapped.primary : [];
  const secondary = Array.isArray(mapped.secondary) ? mapped.secondary : [];
  const stretch = Array.isArray(mapped.stretch) ? mapped.stretch : [];
  const isStretchMode = stretch.length > 0 && primary.length === 0;

  const captionRegions = (isStretchMode ? stretch : primary).slice(0, 2);
  const regionNames = captionRegions
    .map(rId => (MUSCLE_REGIONS[rId] && MUSCLE_REGIONS[rId].short) || "")
    .filter(Boolean);
  const targetLabel =
    regionNames.length > 0
      ? regionNames.join("·")
      : String((ex && ex.targetMuscle) || "").split(/[·,(]/)[0].trim() || "전신";

  if (isStretchMode) {
    const clampedStep = stepIdx >= 0 ? Math.min(4, Math.max(1, stepIdx + 1)) : null;
    return {
      isStretch: true,
      mode: "stretch",
      level: clampedStep || 1,
      opacity: 0.85,
      secondaryFactor: 0.6,
      phaseClass: clampedStep ? `phase-load-${clampedStep}` : "",
      syncClass: "is-stretch-pulse",
      captionPhase: clampedStep ? `${clampedStep}단계 · 이완 자극` : "이완 · 가동성",
      targetLabel,
      primaryRegions: stretch,
      secondaryRegions: []
    };
  }

  if (guideMode === "still" && stepIdx >= 0) {
    const idx = Math.min(HERO_LOAD_STAGES.length - 1, Math.max(0, Math.floor(stepIdx)));
    const st = HERO_LOAD_STAGES[idx];
    return {
      isStretch: false,
      mode: "static",
      level: st.level,
      opacity: st.opacity,
      secondaryFactor: 0.6,
      phaseClass: `phase-load-${st.level}`,
      syncClass: `phase-load-${st.level}`,
      captionPhase: st.label,
      targetLabel,
      primaryRegions: primary,
      secondaryRegions: secondary
    };
  }

  if (frameCount === 1) {
    return {
      isStretch: false,
      mode: "isometric",
      level: 3,
      opacity: 0.96,
      secondaryFactor: 0.6,
      phaseClass: "is-isometric-pulse",
      syncClass: "is-isometric-pulse",
      captionPhase: "지속 긴장 · 등척성",
      targetLabel,
      primaryRegions: primary,
      secondaryRegions: secondary
    };
  }

  if (guideMode === "anim" && frameCount > 1) {
    return {
      isStretch: false,
      mode: "anim_cycle",
      level: 0,
      opacity: 1.0,
      secondaryFactor: 0.6,
      phaseClass: "",
      syncClass: "is-anim-sync",
      captionPhase: "동작 주기 부하",
      targetLabel,
      primaryRegions: primary,
      secondaryRegions: secondary
    };
  }

  return {
    isStretch: false,
    mode: "overview",
    level: 3,
    opacity: 1.0,
    secondaryFactor: 0.6,
    phaseClass: "phase-load-3",
    syncClass: "phase-load-3",
    captionPhase: "전체 컷 · 타깃 근육",
    targetLabel,
    primaryRegions: primary,
    secondaryRegions: secondary
  };
}

export function renderHeroMiniMuscleHtml({
  ex,
  guideMode = "anim",
  stepIdx = -1,
  frameCount = 4,
  expanded = false,
  hasStepBar = false
} = {}) {
  const mapped = ex ? mapExerciseToMuscleRegions(ex) : { primary: [], secondary: [], stretch: [] };
  const totalRegions = mapped.primary.length + mapped.secondary.length + mapped.stretch.length;
  if (!ex || totalRegions === 0) return "";

  const loadState = computeHeroMuscleLoadState({
    ex,
    guideMode,
    stepIdx,
    frameCount,
    mappedRegions: mapped
  });

  const renderEllipsesForRegions = (regionIds, gradId) =>
    regionIds
      .flatMap(rId =>
        (REGION_ELLIPSES[rId] || []).map(e => {
          const tf = e.rot ? ` transform="rotate(${e.rot} ${e.cx} ${e.cy})"` : "";
          return `<ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx + 8}" ry="${e.ry + 8}" fill="url(#${gradId})"${tf} />`;
        })
      )
      .join("");

  let stagesSvgHtml = "";
  if (loadState.isStretch) {
    stagesSvgHtml = `
      <g class="hmm-stage hmm-stretch">
        ${renderEllipsesForRegions(loadState.primaryRegions, "hmmGradStretch")}
      </g>
    `;
  } else {
    stagesSvgHtml = HERO_LOAD_STAGES.map(st => {
      const priHtml = renderEllipsesForRegions(loadState.primaryRegions, st.gradId);
      const secHtml =
        loadState.secondaryRegions.length > 0
          ? `<g class="hmm-role-secondary" opacity="${loadState.secondaryFactor}">${renderEllipsesForRegions(loadState.secondaryRegions, st.gradId)}</g>`
          : "";
      return `<g class="hmm-stage hmm-s${st.level}">${priHtml}${secHtml}</g>`;
    }).join("");
  }

  const baseImgSrc = `${resolveAssetBase()}assets/muscle_map_base.webp`;
  const classes = [
    "hero-muscle-mini",
    loadState.syncClass,
    expanded ? "is-expanded" : "",
    hasStepBar ? "has-step-bar" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return `
    <button type="button" data-hero-mini-muscle="1" class="btn-tap ${classes}" aria-pressed="${expanded ? "true" : "false"}" aria-label="미니 근육맵 ${expanded ? "축소" : "확대"} · ${escHtml(loadState.targetLabel)}">
      <div class="hmm-stage-box">
        <img src="${baseImgSrc}" alt="" class="hmm-base-img" loading="eager">
        <svg viewBox="0 0 1200 900" class="hmm-svg" aria-hidden="true">
          <defs>
            <filter id="hmmBlur" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
            <radialGradient id="hmmGrad1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#facc15" stop-opacity="0.95" />
              <stop offset="65%" stop-color="#f97316" stop-opacity="0.55" />
              <stop offset="100%" stop-color="#f97316" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="hmmGrad2" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fb923c" stop-opacity="0.95" />
              <stop offset="65%" stop-color="#ef4444" stop-opacity="0.6" />
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="hmmGrad3" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#ff2d20" stop-opacity="1" />
              <stop offset="65%" stop-color="#ef4444" stop-opacity="0.68" />
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="hmmGrad4" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#f97316" stop-opacity="0.95" />
              <stop offset="65%" stop-color="#dc2626" stop-opacity="0.58" />
              <stop offset="100%" stop-color="#dc2626" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="hmmGradStretch" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.95" />
              <stop offset="65%" stop-color="#22d3ee" stop-opacity="0.58" />
              <stop offset="100%" stop-color="#22d3ee" stop-opacity="0" />
            </radialGradient>
          </defs>
          <g class="hmm-glow-layer" filter="url(#hmmBlur)">
            ${stagesSvgHtml}
          </g>
        </svg>
      </div>
      <div class="hmm-caption">
        <span class="hmm-phase">${escHtml(loadState.captionPhase)}</span>
        <span class="hmm-target">${escHtml(loadState.targetLabel)}</span>
      </div>
    </button>
  `;
}

export function computeUnifiedHubState({
  t,
  wt,
  ex,
  timedSec = 0,
  isStretch = false,
  isBilateral = false,
  useBilateralTimer = true,
  autoCompleteWorkTimer = false,
  warmupAutoFlow = false,
  autoFlowPending = false
} = {}) {
  const exId = (ex && ex.id) || "";
  const wtMatch = Boolean(wt && exId && wt.exerciseId === exId);
  const wtActive = Boolean(wtMatch && wt.phase && wt.phase !== "idle");
  const tMatch = Boolean(t && exId && t.exerciseId === exId);
  const restActive = Boolean(!wtActive && tMatch && (t.running || (t.duration > 0 && t.remaining < t.duration && t.remaining > 0)));
  const isDual = wtMatch ? wt.totalSides === 2 : Boolean(isBilateral && useBilateralTimer);
  const targetSec = (wtMatch && wt.duration) || timedSec || 30;
  const targetLabel = isDual ? `좌우 각 ${targetSec}초` : `${targetSec}초`;

  if (wtActive) {
    let pct = 100;
    let statusLabel = "";
    let stateClass = `is-work-${wt.phase}`;
    const sidePrefix = wt.totalSides === 2 ? `${wt.sideIndex}/2쪽 · ` : "";
    if (wt.phase === "prep") {
      pct = Math.max(0, Math.min(100, (wt.prepRemaining / 3) * 100));
      statusLabel = `⚡ ${wt.totalSides === 2 ? "1/2쪽 " : ""}준비 ${wt.prepRemaining}초`;
    } else if (wt.phase === "switch_prep") {
      const swDur = wt.switchDuration || 5;
      pct = Math.max(0, Math.min(100, (wt.prepRemaining / swDur) * 100));
      statusLabel = `🔄 반대쪽 전환 ${wt.prepRemaining}초`;
    } else if (wt.phase === "running") {
      pct = wt.duration > 0 ? Math.max(0, Math.min(100, (wt.remaining / wt.duration) * 100)) : 0;
      statusLabel = `${sidePrefix}⏱ ${wt.remaining}초`;
    } else if (wt.phase === "paused") {
      pct = wt.duration > 0 ? Math.max(0, Math.min(100, (wt.remaining / wt.duration) * 100)) : 0;
      statusLabel = wt.pausedFromPhase === "switch_prep"
        ? `⏸ 전환 일시정지 (${wt.prepRemaining}초)`
        : `${sidePrefix}⏸ ${wt.remaining}초 일시정지`;
    } else if (wt.phase === "done") {
      pct = 100;
      statusLabel = `✅ ${targetLabel} 완료 · 탭 체크`;
    }
    return {
      mode: "work",
      stateClass,
      pct: Math.round(pct * 10) / 10,
      statusLabel,
      targetLabel,
      canSkipSide: wt.totalSides === 2 && wt.sideIndex === 1 && (wt.phase === "prep" || wt.phase === "running" || wt.phase === "switch_prep"),
      isPaused: wt.phase === "paused",
      isDone: wt.phase === "done"
    };
  }

  if (restActive) {
    const pct = t.duration > 0 ? Math.max(0, Math.min(100, (t.remaining / t.duration) * 100)) : 100;
    const prefix = autoFlowPending ? "🔁 다음 준비" : (t.running ? "휴식 중" : "휴식 일시정지");
    return {
      mode: "rest",
      stateClass: `${t.running ? "is-rest-running" : "is-rest-paused"}${autoFlowPending ? " is-autoflow" : ""}`,
      pct: Math.round(pct * 10) / 10,
      statusLabel: `${prefix} · ${formatClockMMSS(t.remaining)}`,
      isRunning: Boolean(t.running)
    };
  }

  const restSec = Number((ex && ex.restSec) || (t && t.duration) || 60);
  return {
    mode: "idle",
    stateClass: timedSec > 0 ? (warmupAutoFlow ? "is-idle-timed is-autoflow" : "is-idle-timed") : "is-idle-reps",
    pct: 0,
    isTimed: timedSec > 0,
    isStretch: Boolean(isStretch),
    targetLabel,
    restSec,
    autoCompleteWorkTimer: Boolean(autoCompleteWorkTimer),
    warmupAutoFlow: Boolean(warmupAutoFlow)
  };
}

function applyHubDomSnapshot(hub, snap) {
  if (!hub || !snap) return;
  const fillEl = hub.querySelector("#unifiedTimerFill");
  const labelEl = hub.querySelector("#unifiedTimerText");
  hub.classList.remove(
    "is-rest-running",
    "is-rest-paused",
    "is-work-prep",
    "is-work-running",
    "is-work-switch_prep",
    "is-work-paused",
    "is-work-done",
    "is-idle-timed",
    "is-idle-reps",
    "is-autoflow"
  );
  if (snap.stateClass) {
    snap.stateClass.split(/\s+/).filter(Boolean).forEach(cls => hub.classList.add(cls));
  }
  if (fillEl) fillEl.style.width = `${snap.pct}%`;
  if (labelEl) labelEl.textContent = snap.statusLabel || "";

  if (snap.mode === "rest") {
    const toggleBtn = hub.querySelector("#timerToggleBtn");
    if (toggleBtn) toggleBtn.textContent = snap.isRunning ? "⏸" : "▶";
  } else if (snap.mode === "work") {
    const mainBtn = hub.querySelector("#workTimerMainBtn");
    if (mainBtn) {
      mainBtn.textContent = snap.isDone ? "✓ 체크" : snap.isPaused ? "▶ 재개" : "⏸ 정지";
    }
    const nextSideBtn = hub.querySelector("#workTimerNextSideBtn");
    if (nextSideBtn) {
      nextSideBtn.classList.toggle("hidden", !snap.canSkipSide);
    }
  }
}

export function updateTimerDom(timer) {
  const hub = document.getElementById("unifiedTimerHub");
  if (!hub || !timer) return;
  if (hub.dataset.exId && timer.exerciseId && hub.dataset.exId !== timer.exerciseId) return;
  if (typeof window !== "undefined" && typeof window.__wcSyncUnifiedDock === "function") {
    window.__wcSyncUnifiedDock("rest");
    return;
  }
  const restActive = Boolean(timer.running || (timer.duration > 0 && timer.remaining < timer.duration && timer.remaining > 0));
  const snap = restActive
    ? {
        mode: "rest",
        stateClass: timer.running ? "is-rest-running" : "is-rest-paused",
        pct: timer.duration > 0 ? Math.round(Math.max(0, Math.min(100, (timer.remaining / timer.duration) * 100)) * 10) / 10 : 100,
        statusLabel: `${timer.running ? "휴식 중" : "휴식 일시정지"} · ${formatClockMMSS(timer.remaining)}`,
        isRunning: Boolean(timer.running)
      }
    : { mode: "idle", stateClass: "is-idle-reps", pct: 0, statusLabel: `⏱ 휴식 ${timer.duration}초 대기` };
  applyHubDomSnapshot(hub, snap);
}

export function updateWorkTimerDom(wt) {
  const hub = document.getElementById("unifiedTimerHub");
  if (!hub || !wt) return;
  if (hub.dataset.exId && wt.exerciseId && hub.dataset.exId !== wt.exerciseId) return;
  if (typeof window !== "undefined" && typeof window.__wcSyncUnifiedDock === "function") {
    window.__wcSyncUnifiedDock("work");
    return;
  }
  const exStub = { id: wt.exerciseId, restSec: 60 };
  const snap = computeUnifiedHubState({ wt, ex: exStub, timedSec: wt.duration });
  applyHubDomSnapshot(hub, snap);
}

export function createCardController({ store, timerCtrl, workTimerCtrl, sync, modals, onRenderAll, showToast }) {
  let cardGuideExId = null;
  let cardGuideMode = "anim"; // "anim" | "still"
  let cardStepIdx = -1; // -1 = full composite (all frames at once), >= 0 = focused step
  let cardAutoPlayTimer = null;
  let cardAutoPlaying = false;
  let readyPulseExId = null;
  let inlineRpeExId = null;
  let inlineRpeAdvancing = false;
  let timerOptsOpen = false;
  let warmupAutoFlow = false;
  let autoFlowWaitNext = null; // { exerciseId, sec, bilateral }
  let miniMuscleExpanded = false;

  function renderUnifiedDockInner(ex, timedSec, isStretch, isBilateral, useBilateralTimer) {
    const t = timerCtrl.timer;
    const wt = workTimerCtrl ? workTimerCtrl.workTimer : null;
    const snap = computeUnifiedHubState({
      t,
      wt,
      ex,
      timedSec,
      isStretch,
      isBilateral,
      useBilateralTimer,
      autoCompleteWorkTimer: store.state.autoCompleteWorkTimer,
      warmupAutoFlow,
      autoFlowPending: Boolean(autoFlowWaitNext && autoFlowWaitNext.exerciseId === ex.id)
    });

    let innerHtml = "";
    if (snap.mode === "rest") {
      innerHtml = `
        <div id="unifiedTimerFill" class="unified-timer-fill" style="width:${snap.pct}%;"></div>
        <div class="unified-timer-row">
          <span id="unifiedTimerText" class="unified-timer-label tabular-nums">${snap.statusLabel}</span>
          <div class="unified-timer-actions">
            <button type="button" data-card-action="timer-sub15" class="btn-tap unified-dock-btn">-15초</button>
            <button type="button" data-card-action="timer-add" class="btn-tap unified-dock-btn">+15초</button>
            <button type="button" data-card-action="timer-skip" class="btn-tap unified-dock-btn is-warn">⏭ 스킵</button>
            <button id="timerToggleBtn" type="button" data-card-action="timer-toggle" class="btn-tap unified-dock-btn is-primary">${snap.isRunning ? "⏸" : "▶"}</button>
          </div>
        </div>
      `;
    } else if (snap.mode === "work") {
      innerHtml = `
        <div id="unifiedTimerFill" class="unified-timer-fill" style="width:${snap.pct}%;"></div>
        <div class="unified-timer-row">
          <span id="unifiedTimerText" class="unified-timer-label tabular-nums">${snap.statusLabel}</span>
          <div class="unified-timer-actions">
            <button id="workTimerMainBtn" type="button" data-card-action="work-timer-main" class="btn-tap unified-dock-btn is-primary">${snap.isDone ? "✓ 체크" : snap.isPaused ? "▶ 재개" : "⏸ 정지"}</button>
            <button id="workTimerNextSideBtn" type="button" data-card-action="work-timer-next-side" class="btn-tap unified-dock-btn is-warn ${snap.canSkipSide ? "" : "hidden"}">⏭ 2쪽</button>
            <button id="workTimerResetBtn" type="button" data-card-action="work-timer-reset" class="btn-tap unified-dock-btn" title="타이머 초기화">↺</button>
          </div>
        </div>
      `;
    } else if (snap.isTimed) {
      const autoBtnHtml = isStretch
        ? `<button type="button" data-card-action="toggle-autoflow" class="btn-tap unified-dock-btn ${warmupAutoFlow ? "is-autoflow-on" : ""}">${warmupAutoFlow ? "⏹ 웜업 연속" : "▶ 웜업 연속"}</button>`
        : "";
      innerHtml = `
        <div id="unifiedTimerFill" class="unified-timer-fill" style="width:0%;"></div>
        <div class="unified-timer-row">
          <button id="workTimerMainBtn" type="button" data-card-action="work-timer-main" class="btn-tap unified-start-btn">▶ ${snap.targetLabel} 시작</button>
          <div class="unified-timer-actions">
            ${autoBtnHtml}
            <button type="button" data-card-action="toggle-timer-opts" class="btn-tap unified-dock-btn ${timerOptsOpen ? "is-active" : ""}" aria-label="타이머 옵션">⚙</button>
          </div>
        </div>
        <div id="unifiedTimerOpts" class="unified-timer-opts ${timerOptsOpen ? "" : "hidden"}">
          ${
            isBilateral
              ? `<button type="button" data-card-action="toggle-bilateral-mode" class="btn-tap work-timer-mini-pill ${useBilateralTimer ? "is-on" : ""}">${useBilateralTimer ? "↔ 좌→5초전환→우" : "1️⃣ 한쪽만 측정"}</button>`
              : ""
          }
          <button type="button" data-card-action="toggle-auto-complete" class="btn-tap work-timer-mini-pill ${store.state.autoCompleteWorkTimer ? "is-on" : ""}">${store.state.autoCompleteWorkTimer ? "⚡ 완료 시 자동체크 ON" : "⚡ 자동체크 OFF"}</button>
        </div>
      `;
    } else {
      innerHtml = `
        <div id="unifiedTimerFill" class="unified-timer-fill" style="width:0%;"></div>
        <div class="unified-timer-row">
          <span id="unifiedTimerText" class="unified-timer-label is-muted tabular-nums">⏱ 휴식 ${snap.restSec}초 대기</span>
          <div class="unified-timer-actions">
            <button id="timerToggleBtn" type="button" data-card-action="timer-toggle" class="btn-tap unified-dock-btn is-primary">▶</button>
            <button type="button" data-card-action="timer-add" class="btn-tap unified-dock-btn">+15초</button>
          </div>
        </div>
      `;
    }
    return { snap, innerHtml };
  }

  function stopCardGuideAutoPlay() {
    if (cardAutoPlayTimer) {
      clearInterval(cardAutoPlayTimer);
      cardAutoPlayTimer = null;
    }
    cardAutoPlaying = false;
  }

  function renderCardStepBar() {
    const items = store.getTodayRoutineExercises();
    const stepBar = document.getElementById("cardStepBar");
    if (!stepBar) return;

    stepBar.innerHTML = `
      <div class="step-bar-inner">
        ${items
          .map((ex, idx) => {
            const rec = store.getRecord(ex);
            const isDone = rec.isCompleted;
            const isSkipped = !!rec.skipped;
            const isCurrent = idx === store.state.todayCardIndex;
            return `
              <button type="button" class="btn-tap step-chip ${isCurrent ? "active" : ""} ${isDone && !isCurrent ? "done" : ""}" data-step-idx="${idx}" style="${isSkipped && !isCurrent ? "opacity:0.45;" : ""}">
                ${isSkipped && !isCurrent ? "⏭" : isDone && !isCurrent ? "✓" : idx + 1}
              </button>
            `;
          })
          .join("")}
      </div>
    `;

    stepBar.querySelectorAll(".step-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        store.state.todayCardIndex = Number(chip.dataset.stepIdx);
        onRenderAll();
      });
    });

    const prevBtn = document.getElementById("cardPrevBtn");
    const nextBtn = document.getElementById("cardNextBtn");
    if (prevBtn) prevBtn.disabled = store.state.todayCardIndex <= 0;
    if (nextBtn) nextBtn.disabled = store.state.todayCardIndex >= items.length - 1;
  }

  function renderFocusedCard() {
    const items = store.getTodayRoutineExercises();
    if (!items.length) return;
    if (store.state.todayCardIndex >= items.length) store.state.todayCardIndex = 0;

    const ex = items[store.state.todayCardIndex] || items[0];
    const rec = store.getRecord(ex);
    const enriched = ENRICHED_DB[ex.id] || null;
    const media = getGuideMedia(ex.id);
    const isGym = ex.mode === "gym" || String(ex.id).startsWith("gym_");

    // Sync idle preview countdown with active exercise's restSec
    timerCtrl.previewExerciseRest(ex);
    const t = timerCtrl.timer;

    const activeSetIdx = rec.sets.findIndex(s => !s.done);
    const allDone = activeSetIdx === -1;
    const targetSetIdx = activeSetIdx !== -1 ? activeSetIdx : Math.max(0, rec.sets.length - 1);
    const curSetNum = allDone ? rec.sets.length : activeSetIdx + 1;
    const targetSetObj = rec.sets[targetSetIdx] || {};

    const currentWeight = targetSetObj.weightKg != null ? targetSetObj.weightKg : (ex.defaultWeightKg || 0);
    const currentReps = targetSetObj.reps || ex.defaultReps || "10회";
    const timedSec = parseTimedSeconds(currentReps);
    const isBilateral = isBilateralTimedExercise(ex, currentReps);
    const useBilateralTimer = isBilateral && store.state.bilateralWorkTimer !== false;

    if (workTimerCtrl && timedSec) {
      workTimerCtrl.syncCardTarget(ex.id, timedSec, useBilateralTimer);
    }

    const weightStepKg = store.state.weightStepKg || (isGym ? 2.5 : 2);
    const isStretch = isWarmupOrStretch(ex);
    if (!isStretch || !timedSec) {
      if (warmupAutoFlow && !(autoFlowWaitNext && autoFlowWaitNext.exerciseId === ex.id)) {
        warmupAutoFlow = false;
      }
    }
    const remainingSetsCount = rec.sets.filter(s => !s.done).length;
    const isLastRemainingSet = remainingSetsCount <= 1;

    // Previous session record 1-line hint + weight progression comparison
    const lastRec = store.getLastRecord(ex.id, ex.name, getWorkoutDateStr());
    let prevRecordHtml = "";
    if (lastRec && lastRec.data) {
      const ld = lastRec.data;
      const mmdd = String(lastRec.date || "").slice(5).replace("-", "/");
      const lw = isStretch ? 0 : (ld.actualWeightKg ?? ld.plannedWeightKg ?? 0);
      const lr = ld.plannedReps || (Array.isArray(ld.setLogs) && ld.setLogs[0] && ld.setLogs[0].reps) || ex.defaultReps || "";
      const ls = ld.completedSets || ld.plannedSets || (Array.isArray(ld.setLogs) ? ld.setLogs.length : 0);
      const unitLbl = isStretch ? "라운드" : "세트";
      const lrpe = isStretch ? "" : (ld.rpe != null ? ` · RPE ${ld.rpe}` : "");
      let deltaHtml = "";
      if (!isStretch && lw > 0 && currentWeight > 0 && currentWeight !== lw) {
        const diff = Math.round((currentWeight - lw) * 10) / 10;
        deltaHtml =
          diff > 0
            ? ` <strong style="color:var(--accent);">(${`+${diff}kg ↑`})</strong>`
            : ` <strong style="color:var(--amber);">(${`${diff}kg ↓`})</strong>`;
      }
      prevRecordHtml = `<div id="cardPrevRecordLine" class="card-prev-record-line">🕒 직전(${mmdd}): ${lw > 0 ? `${lw}kg × ` : ""}${lr}${ls > 0 ? ` × ${ls}${unitLbl}` : ""}${lrpe}${deltaHtml}</div>`;
    }

    const { snap: hubSnap, innerHtml: hubInnerHtml } = renderUnifiedDockInner(ex, timedSec, isStretch, isBilateral, useBilateralTimer);
    const unifiedHubHtml = `
      <div
        id="unifiedTimerHub"
        class="unified-timer-hub ${hubSnap.stateClass || ""}"
        data-hub-mode="${hubSnap.mode}"
        data-ex-id="${escHtml(ex.id)}"
        data-timed-sec="${timedSec || 0}"
        data-is-stretch="${isStretch ? "1" : "0"}"
        data-is-bilateral="${isBilateral ? "1" : "0"}"
        data-use-bilateral="${useBilateralTimer ? "1" : "0"}"
      >${hubInnerHtml}</div>
    `;

    // Check if per-set values vary across sets (pyramid / drop sets)
    const hasMixedSets = rec.sets.some(s => (isStretch ? false : (s.weightKg ?? 0) !== currentWeight) || (s.reps || "") !== currentReps);
    const setUnitLbl = isStretch ? "라운드" : "세트";
    const setStripHtml = hasMixedSets
      ? `<div class="card-set-strip">${rec.sets.map((s, idx) => `${idx + 1}${setUnitLbl} ${!isStretch && s.weightKg > 0 ? `${s.weightKg}kg×` : ""}${s.reps}${s.done ? "✓" : ""}`).join(" · ")}</div>`
      : "";

    // Interactive set dots: tap any dot to toggle/undo that set
    const setDotsHtml = rec.sets
      .map((s, i) => {
        const bg = s.done ? (isStretch ? "#38bdf8" : "var(--accent)") : i === activeSetIdx ? "#ffffff" : "#38383f";
        return `
          <button type="button" class="set-dot-btn" data-card-action="toggle-set" data-set-idx="${i}" title="${i + 1}${setUnitLbl} ${s.done ? "해제" : "완료"}">
            <span class="set-dot-visual" style="background:${bg};"></span>
          </button>
        `;
      })
      .join("");

    const skippedBannerHtml = rec.skipped
      ? `
        <div class="skipped-card-banner">
          <span style="font-size:11.5px; font-weight:800; color:var(--amber-bright);">⏭ 오늘 루틴에서 스킵된 종목입니다</span>
          <button type="button" data-card-action="unskip-card" class="btn-tap badge badge-lime" style="padding:4px 9px;">↺ 다시 수행</button>
        </div>
      `
      : "";

    const profile = getTrainingProfile(ex);
    const setHeaderHtml = `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
        <span style="font-size:11.5px; font-weight:800; color:${isStretch ? "#7dd3fc" : "var(--text-soft)"};">${isStretch ? "🧘 " : ""}${curSetNum} / ${rec.sets.length}${setUnitLbl} <span style="font-size:9.5px; color:var(--text-muted); font-weight:600;">(점 탭=되돌림)</span></span>
        <div class="row-gap" style="gap:2px;">${setDotsHtml}</div>
      </div>
    `;

    let middleControlsHtml = "";
    if (isStretch) {
      const isTimedStretch = String(currentReps).includes("초");
      middleControlsHtml = `
        ${skippedBannerHtml}
        ${prevRecordHtml}
        <div class="slim-control-box is-stretch-box">
          ${unifiedHubHtml}
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="font-size:11.5px; font-weight:800; color:#7dd3fc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              🧘 ${curSetNum}/${rec.sets.length}라운드 · <button type="button" id="batchRepsDisplay" data-card-action="edit-reps-direct" class="tabular-nums card-tap-val-btn" style="font-size:12px;">${currentReps}</button>${ex.targetRpe ? `<span class="card-target-rpe-chip">목표 RPE ${escHtml(ex.targetRpe)}</span>` : ""}
            </span>
            <div class="row-gap" style="gap:3px; flex-shrink:0;">
              <button type="button" class="btn-tap stretch-step-btn" data-card-action="step-reps" data-delta="-1" aria-label="유지 시간 또는 횟수 줄이기">${isTimedStretch ? "-5초" : "-1"}</button>
              <button type="button" class="btn-tap stretch-step-btn" data-card-action="step-reps" data-delta="1" aria-label="유지 시간 또는 횟수 늘리기">${isTimedStretch ? "+5초" : "+1"}</button>
              <div class="row-gap" style="gap:2px; margin-left:2px;">${setDotsHtml}</div>
            </div>
          </div>
          <div class="training-criteria-pill is-stretch">🧘 ${profile.badgeLabel} · ${profile.criteriaShort}</div>
        </div>
      `;
    } else {
      middleControlsHtml = `
        ${skippedBannerHtml}
        ${prevRecordHtml}
        <div class="slim-control-box" style="display:flex; flex-direction:column; gap:6px;">
          ${unifiedHubHtml}
          ${setHeaderHtml}
          ${setStripHtml}
          <div class="card-stepper-grid-2">
            <div class="card-stepper-box">
              <div class="card-stepper-top">
                <span class="card-stepper-label">중량 <button type="button" data-card-action="cycle-weight-step" class="btn-tap weight-step-chip" title="증량 단위 변경">±${weightStepKg}kg</button></span>
                <button type="button" id="batchWeightDisplay" data-card-action="edit-weight-direct" class="tabular-nums card-stepper-val card-tap-val-btn" title="탭하여 직접 입력">
                  ${currentWeight > 0 ? `${currentWeight}kg` : "맨몸/밴드"}
                </button>
              </div>
              <div class="card-stepper-btns">
                <button type="button" data-card-action="step-weight" data-dir="-1" class="btn-tap stepper-btn card-stepper-btn">-</button>
                <button type="button" data-card-action="step-weight" data-dir="1" class="btn-tap stepper-btn card-stepper-btn">+</button>
              </div>
            </div>

            <div class="card-stepper-box">
              <div class="card-stepper-top">
                <span class="card-stepper-label">횟수/시간${ex.targetRpe ? `<span class="card-target-rpe-chip">목표 RPE ${escHtml(ex.targetRpe)}</span>` : ""}</span>
                <button type="button" id="batchRepsDisplay" data-card-action="edit-reps-direct" class="tabular-nums card-stepper-val card-tap-val-btn" title="탭하여 직접 입력">
                  ${currentReps}
                </button>
              </div>
              <div class="card-stepper-btns">
                <button type="button" data-card-action="step-reps" data-delta="-1" class="btn-tap stepper-btn card-stepper-btn">-</button>
                <button type="button" data-card-action="step-reps" data-delta="1" class="btn-tap stepper-btn card-stepper-btn">+</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const pulseCls = readyPulseExId === ex.id ? " is-ready-pulse" : "";
    let ctaButtonHtml = "";
    if (!isStretch && inlineRpeExId === ex.id) {
      ctaButtonHtml = `
        <div id="inlineRpeBar" class="inline-rpe-bar" data-ex-id="${escHtml(ex.id)}">
          <span class="inline-rpe-label">💪 RPE 강도</span>
          <div class="inline-rpe-btns">
            ${[5, 6, 7, 8, 9]
              .map(
                n => `<button type="button" data-inline-rpe="${n}" class="btn-tap inline-rpe-num ${rec.rpe === n ? "active" : ""}">${n}</button>`
              )
              .join("")}
          </div>
          <button type="button" data-inline-rpe="skip" class="btn-tap inline-rpe-skip">건너뛰기</button>
        </div>
      `;
    } else if (isStretch) {
      if (!allDone) {
        const btnText = isLastRemainingSet ? "✅ 종목 완료" : `✅ ${curSetNum}라운드 완료`;
        ctaButtonHtml = `
          <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta${pulseCls}">
            ${btnText}
          </button>
        `;
      } else {
        ctaButtonHtml = `
          <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta${pulseCls}" style="background:var(--amber-bright); color:#050507;">
            ✅ 종목 완료 (다음 종목 이동)
          </button>
        `;
      }
    } else if (!allDone) {
      ctaButtonHtml = `
        <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta${pulseCls}">
          ${isLastRemainingSet ? `🎉 ${curSetNum}세트(마지막) 완료 · RPE 선택` : `✅ ${curSetNum}세트 완료 · ${ex.restSec || 60}초 휴식 시작`}
        </button>
      `;
    } else {
      const rpeLabel = rec.rpe != null ? ` · 현재 RPE ${rec.rpe}` : "";
      ctaButtonHtml = `
        <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta${pulseCls}" style="background:var(--amber-bright); color:#050507;">
          🎉 전 세트 완료 (RPE 강도 수정${rpeLabel})
        </button>
      `;
    }

    const phases = enriched && Array.isArray(enriched.phases) ? enriched.phases : [];
    const doCue = enriched && enriched.doCue ? enriched.doCue : ex.prep || "통제된 자세로 자극 집중";
    const dontCue = enriched && enriched.dontCue ? enriched.dontCue : "반동을 쓰거나 무리한 가동범위 주의";
    const tempo = enriched && enriched.tempo ? enriched.tempo : ex.tempo || "자연스러운 템포";
    const painAlts = enriched && Array.isArray(enriched.painAlternatives) ? enriched.painAlternatives : [];
    const painAreas = (store.state.bodyCondition && Array.isArray(store.state.bodyCondition.painAreas)) ? store.state.bodyCondition.painAreas : [];
    const alertAlt = findPainAlertAlternative(ex, painAreas);
    const firstAlt = alertAlt || (painAlts.length > 0 ? painAlts[0] : null);

    const cardContainer = document.getElementById("cardMainContent");
    if (!cardContainer) return;

    const cardTags = getExerciseTags(ex);
    const cardEffect = getExerciseEffect(ex);
    const hasWorkTimerBox = typeof middleControlsHtml === "string" && middleControlsHtml.includes("cardWorkTimer");
    const hasProgressionBadge = Boolean(ex.isProgression && ex.progressionBadge);
    const isDenseCard = hasWorkTimerBox || Boolean((ex.reason || hasProgressionBadge) && rec.sets.length >= 3);
    const isCustomEx = String(ex.id || "").startsWith("custom_");
    const frameCount = media ? (media.frameCount || (Array.isArray(media.frames) ? media.frames.length : 1)) : 0;
    if (cardGuideExId !== ex.id) {
      stopCardGuideAutoPlay();
      cardGuideExId = ex.id;
      cardGuideMode = "anim";
      cardStepIdx = -1;
      miniMuscleExpanded = false;
    }
    if (frameCount > 0 && cardStepIdx >= frameCount) cardStepIdx = -1;

    let heroInnerHtml = "";
    let cardMediaUrl = "";
    const hasHybridAnim = Boolean(media && (media.video || media.anim));
    const effectiveGuideMode = hasHybridAnim && cardGuideMode === "anim" ? "anim" : "still";
    const hasStillStepBar = effectiveGuideMode === "still" && frameCount > 1;
    const miniMuscleHtml = renderHeroMiniMuscleHtml({
      ex,
      guideMode: effectiveGuideMode,
      stepIdx: cardStepIdx,
      frameCount,
      expanded: miniMuscleExpanded,
      hasStepBar: hasStillStepBar
    });

    if (media) {
      if (hasHybridAnim && cardGuideMode === "anim") {
        const animStageMedia = media.video
          ? `<video class="guide-hero-video" data-guide-video="1" data-fallback-anim="${media.anim || media.full}" data-fallback-full="${media.full}" src="${media.video}" poster="${media.frames[0] || media.full}" autoplay loop muted playsinline preload="metadata"></video>
             <span class="hero-step-badge">🎬 AI 영상</span>`
          : `<img data-ex-media-img="1" data-guide-anim="1" data-fallback-full="${media.full}" src="${media.anim}" alt="${ex.name} 애니메이션 가이드" loading="lazy" class="img-contain">
             <span class="hero-step-badge">🎞️ 애니메이션</span>`;
        cardMediaUrl = media.video || media.anim;

        heroInnerHtml = `
          <div class="hero-anim-split" data-hero-split="1">
            <div class="hero-anim-stage">
              ${animStageMedia}
              ${renderFlagButtonHtml(ex, store.issueReports, { screen: "card", imageUrlOrPath: media.full, extraClass: "flag-overlay-corner" })}
              <button type="button" data-card-hero-mode="still" class="btn-tap hero-mode-toggle-btn">${frameCount > 1 ? `${frameCount}컷 보기` : "정지컷 보기"}</button>
              ${miniMuscleHtml}
              <span class="hero-zoom-badge">🔍 확대</span>
            </div>
          </div>
        `;
      } else if (frameCount === 1) {
        cardMediaUrl = media.frames[0] || media.full;
        heroInnerHtml = `
          <img data-ex-media-img="1" src="${cardMediaUrl}" alt="${ex.name}" loading="eager" class="img-contain">
          <span class="hero-step-badge">1컷 핵심 자세</span>
          ${renderFlagButtonHtml(ex, store.issueReports, { screen: "card", imageUrlOrPath: cardMediaUrl, extraClass: "flag-overlay-corner" })}
          ${hasHybridAnim ? `<button type="button" data-card-hero-mode="anim" class="btn-tap hero-mode-toggle-btn is-anim">▶ 애니메이션</button>` : ""}
          ${miniMuscleHtml}
          <span class="hero-zoom-badge">🔍 자세 크게 보기</span>
        `;
      } else {
        const isStepFocus = cardStepIdx >= 0 && cardStepIdx < frameCount;
        cardMediaUrl = isStepFocus ? media.frames[cardStepIdx] || media.full : media.full;
        const activeStepPhase = isStepFocus ? phases[cardStepIdx] || null : null;
        const stillContent =
          !isStepFocus && frameCount <= 3
            ? `
              <div class="hero-multi-grid" style="--cols:${frameCount};">
                ${media.frames
                  .map(
                    (fUrl, i) => `
                  <div class="hero-multi-cell">
                    <img data-ex-media-img="1" src="${fUrl}" alt="${ex.name} ${i + 1}단계" loading="eager">
                    <span class="hero-step-badge">${i + 1}</span>
                  </div>
                `
                  )
                  .join("")}
              </div>
            `
            : `
              <img data-ex-media-img="1" src="${cardMediaUrl}" alt="${ex.name} ${isStepFocus ? `${cardStepIdx + 1}단계` : `전체 ${frameCount}컷 동작`}" loading="eager" class="img-contain">
              <span class="hero-step-badge">${isStepFocus ? `${cardStepIdx + 1}/${frameCount}${activeStepPhase ? ` · ${activeStepPhase.title}` : ""}` : `전체 ${frameCount}컷`}</span>
            `;

        heroInnerHtml = `
          ${stillContent}
          ${renderFlagButtonHtml(ex, store.issueReports, { screen: "card", imageUrlOrPath: cardMediaUrl, extraClass: "flag-overlay-corner" })}
          ${miniMuscleHtml}
          <div class="hero-step-bar">
            ${hasHybridAnim ? `<button type="button" class="btn-tap hero-step-pill" data-card-hero-mode="anim" title="애니메이션으로 돌아가기">▶ 애니</button>` : ""}
            <button type="button" class="btn-tap hero-step-pill ${!isStepFocus && !cardAutoPlaying ? "active" : ""}" data-card-hero-step="-1">전체</button>
            ${Array.from({ length: frameCount }, (_, i) => `
              <button type="button" class="btn-tap hero-step-pill ${cardStepIdx === i ? "active" : ""}" data-card-hero-step="${i}">${i + 1}</button>
            `).join("")}
            <button type="button" class="btn-tap hero-step-pill ${cardAutoPlaying ? "active" : ""}" data-card-hero-play="1" aria-label="단계 자동 재생">${cardAutoPlaying ? "⏸" : "▶"}</button>
          </div>
          <span class="hero-zoom-badge">🔍 크게 보기</span>
        `;
      }
    }

    cardContainer.innerHTML = `
      <div class="card-viewport-shell ${isDenseCard ? "is-compact-viewport" : ""}">
      <!-- Scheme 1: Unified Coaching Card (#141416) -->
      <div class="unified-coach-card">
        <!-- 1. Variable 1-6 Frame Hero Media -->
        ${
          media
            ? `<div id="card3CutImgBox" class="unified-hero-media">${heroInnerHtml}</div>`
            : (!isCustomEx
                ? `<div id="card3CutImgBox" class="unified-hero-media is-missing-media"></div>`
                : "")
        }

        <div class="unified-coach-body">
          ${hasProgressionBadge ? `<div class="card-progression-badge">${escHtml(ex.progressionBadge)}</div>` : ""}
          <!-- 2. Exercise Title Row (No Truncation) + Extra Badge + Unilateral Badge + Undo Swap -->
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:6px;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-width:0; flex:1;">
              <span class="card-coach-title">${ex.name}</span>
              ${ex.isExtra ? `<span class="badge-extra-mini">⚡ 추가</span>` : ""}
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0; margin-top:1px;">
              ${ex.swappedFrom ? `<button type="button" data-card-action="undo-swap" class="btn-tap card-undo-swap-btn">↩ 원래 종목 복구</button>` : ""}
              ${enriched && enriched.unilateral ? `<span class="badge badge-purple" style="font-size:9.5px; padding:1px 6px; white-space:nowrap;">↔ 양쪽</span>` : ""}
              ${!media && isCustomEx ? renderFlagButtonHtml(ex, store.issueReports, { screen: "card" }) : ""}
            </div>
          </div>

          <!-- 3. Meta Row: Equipment Capsule + Neon Lime Target Muscle -->
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:11px; padding-bottom:4px; border-bottom:1px solid var(--border);">
            <span class="badge badge-muted" style="font-size:10px; padding:1.5px 7px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:54%; flex-shrink:0;">${ex.equipment}</span>
            <span style="font-size:11px; font-weight:800; color:var(--accent); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:right; min-width:0; flex:1;">${ex.targetMuscle}</span>
          </div>
          <!-- 3.5 Practical Tag Strip + 1-Line Effect Summary -->
          <div class="card-tag-strip">${renderTagBadgesHtml(cardTags, "card-tag-pill")}</div>
          <div class="card-effect-pill">💡 <span>${cardEffect}</span></div>
          ${
            ex.reason
              ? `<div class="card-reason-pill">🎯 오늘 포인트: ${ex.reason}</div>`
              : ""
          }

          <!-- 4. Variable Phases 1~N Coaching Steps -->
          ${
            phases.length >= 4
              ? `
            <div style="display:flex; flex-direction:column; gap:5px;">
              <div class="card-multi-step-tabs">
                ${phases
                  .map(
                    (p, pIdx) => `
                  <button type="button" class="btn-tap card-multi-step-tab ${cardStepIdx === pIdx ? "active" : ""}" data-card-hero-step="${pIdx}">
                    ${p.step || pIdx + 1}. ${p.title}
                  </button>
                `
                  )
                  .join("")}
              </div>
              ${(() => {
                const displayIdx = cardStepIdx >= 0 && cardStepIdx < phases.length ? cardStepIdx : 0;
                const p = phases[displayIdx] || phases[0];
                return `
                  <div class="card-coach-step">
                    <span style="display:inline-flex; align-items:center; justify-content:center; width:16px; height:16px; border-radius:50%; background:var(--accent-bg); color:var(--accent); font-size:10px; font-weight:900; flex-shrink:0; margin-top:2px;">
                      ${p.step || displayIdx + 1}
                    </span>
                    <div style="flex:1; min-width:0; color:var(--text-soft);">
                      <strong style="color:#ffffff; font-weight:800;">[${p.title}]</strong>
                      <span>${p.cue}</span>
                      ${p.breath ? `<span style="color:var(--text-muted); font-size:10px; margin-left:3px; white-space:nowrap;">💨 ${p.breath}</span>` : ""}
                    </div>
                  </div>
                `;
              })()}
            </div>
          `
              : phases.length > 0
                ? `
            <div style="display:flex; flex-direction:column; gap:5px;">
              ${phases
                .map(
                  (p, pIdx) => `
                <div class="card-coach-step">
                  <span style="display:inline-flex; align-items:center; justify-content:center; width:16px; height:16px; border-radius:50%; background:var(--accent-bg); color:var(--accent); font-size:10px; font-weight:900; flex-shrink:0; margin-top:2px;">
                    ${p.step || pIdx + 1}
                  </span>
                  <div style="flex:1; min-width:0; color:var(--text-soft);">
                    <strong style="color:#ffffff; font-weight:800;">[${p.title}]</strong>
                    <span>${p.cue}</span>
                    ${p.breath ? `<span style="color:var(--text-muted); font-size:10px; margin-left:3px; white-space:nowrap;">💨 ${p.breath}</span>` : ""}
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          `
                : `
            <div class="card-coach-step" style="color:var(--text-soft);">
              <div><strong style="color:#ffffff;">[동작 요약]</strong> ${ex.prep || "올바른 자세를 유지하며 통제된 속도로 진행합니다."}</div>
            </div>
          `
          }

          <!-- 5. Posture Check Box (#1c1c1f) -->
          <div style="background:var(--card-2); border:1px solid var(--border); border-radius:10px; padding:6px 9px; display:flex; flex-direction:column; gap:3.5px;">
            <div class="card-coach-ox">
              <span style="color:var(--accent); font-weight:900; flex-shrink:0;">⭕</span>
              <span style="color:var(--text-soft);">${doCue}</span>
            </div>
            <div class="card-coach-ox">
              <span style="color:var(--rose); font-weight:900; flex-shrink:0;">❌</span>
              <span style="color:var(--text-soft);">${dontCue}</span>
            </div>
          </div>

          <!-- 6. Bottom Utility Bar: Tempo / Criteria (Left) + Dislike & Swap Controls (Right) -->
          <div style="display:flex; align-items:center; justify-content:space-between; min-height:30px; background:var(--card-2); border:1px solid var(--border); border-radius:9px; padding:3px 7px; gap:5px;">
            <div style="display:flex; align-items:center; gap:4px; min-width:0; flex-shrink:1;">
              <span style="font-size:10.5px; font-weight:800; color:${profile.isStretch ? "#7dd3fc" : "var(--text-soft)"}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${profile.isStretch ? `🌬️ ${profile.badgeLabel} · ${tempo}` : `⏱ ${tempo} · 💪 휴식 ${profile.defaultRestSec}초 · RPE`}</span>
              ${enriched && enriched.unilateral ? `<span class="badge badge-purple" style="font-size:9px; padding:1px 5px; flex-shrink:0;">좌우</span>` : ""}
            </div>
            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
              <button type="button" data-card-action="toggle-dislike" class="btn-tap" style="font-size:10px; font-weight:800; height:24px; padding:0 6px; border-radius:7px; white-space:nowrap; border:1px solid ${rec.preference === "dislike" ? "rgba(251,113,133,0.65)" : "var(--border)"}; background:${rec.preference === "dislike" ? "rgba(251,113,133,0.18)" : "rgba(255,255,255,0.04)"}; color:${rec.preference === "dislike" ? "var(--rose)" : "var(--text-muted)"};">
                👎 비선호
              </button>
              ${
                alertAlt
                  ? `
                <button type="button" data-card-action="open-swap-sheet" class="btn-tap" style="font-size:10px; font-weight:800; color:#fde047; background:rgba(250,204,21,0.18); border:1px solid rgba(250,204,21,0.55); border-radius:7px; height:24px; padding:0 7px; display:flex; align-items:center; gap:2px; white-space:nowrap;">
                  🩹 ${alertAlt.matchedArea} 교체
                </button>
              `
                  : `
                <button type="button" data-card-action="open-swap-sheet" class="btn-tap" style="font-size:10px; font-weight:800; color:var(--accent); background:var(--accent-bg); border:1px solid rgba(163,230,53,0.35); border-radius:7px; height:24px; padding:0 7px; display:flex; align-items:center; gap:2px; white-space:nowrap;">
                  🔄 종목 교체 · 대체
                </button>
              `
              }
            </div>
          </div>
        </div>
      </div>

      <!-- 7. Set Controls & Primary CTA Directly Below Unified Card -->
      <div class="stack-2" style="margin-top:2px;">
        ${middleControlsHtml}
        ${ctaButtonHtml}
      </div>
      </div>
    `;

    bindCardActions(ex, rec, media, isCustomEx);
  }

  function bindCardActions(ex, rec, media = null, isCustomEx = false) {
    const container = document.getElementById("cardMainContent");
    if (!container) return;

    bindFlagGestureButtons(container, {
      issueStore: store.issueReports,
      resolveExercise: () => ex,
      modals,
      sync,
      showActionToast,
      showToast
    });

    container.querySelectorAll("[data-card-hero-mode]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        stopCardGuideAutoPlay();
        cardGuideMode = btn.dataset.cardHeroMode === "still" ? "still" : "anim";
        if (cardGuideMode === "still") cardStepIdx = -1;
        renderFocusedCard();
      });
    });

    container.querySelectorAll("[data-hero-mini-muscle]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        miniMuscleExpanded = !miniMuscleExpanded;
        btn.classList.toggle("is-expanded", miniMuscleExpanded);
        btn.setAttribute("aria-pressed", miniMuscleExpanded ? "true" : "false");
      });
    });

    container.querySelectorAll("[data-card-hero-step]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        stopCardGuideAutoPlay();
        const nextStep = Number(btn.dataset.cardHeroStep);
        cardStepIdx = Number.isNaN(nextStep) ? -1 : nextStep;
        renderFocusedCard();
      });
    });
    container.querySelectorAll("[data-card-hero-play]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        if (cardAutoPlaying) {
          stopCardGuideAutoPlay();
          renderFocusedCard();
        } else {
          const total = (media && media.frames && media.frames.length) || 4;
          cardAutoPlaying = true;
          if (cardStepIdx < 0) cardStepIdx = 0;
          renderFocusedCard();
          cardAutoPlayTimer = setInterval(() => {
            const curItems = store.getTodayRoutineExercises();
            const curEx = curItems[store.state.todayCardIndex];
            if (!curEx || curEx.id !== ex.id || store.state.todayScreen !== "card" || store.state.activeTab !== "today") {
              stopCardGuideAutoPlay();
              return;
            }
            cardStepIdx = (cardStepIdx + 1) % total;
            renderFocusedCard();
          }, 1500);
        }
      });
    });

    const imgWrap = document.getElementById("card3CutImgBox");
    if (imgWrap) {
      if (media) {
        attachMediaErrorDetector(imgWrap, {
          ex,
          screen: "card",
          store,
          issueStore: store.issueReports,
          sync,
          modals,
          showToast,
          includeCornerFlag: true
        });
      } else if (!isCustomEx) {
        activateMissingImagePlaceholder(imgWrap, {
          ex,
          screen: "card",
          imageUrlOrPath: "",
          reasonText: "운동 이미지 리소스 매핑이 누락되었습니다",
          store,
          issueStore: store.issueReports,
          sync,
          modals,
          showToast,
          includeCornerFlag: true
        });
      }

      imgWrap.addEventListener("click", e => {
        if (e.target.closest('[data-flag-btn="1"], [data-missing-img-save="1"], [data-card-hero-step], [data-card-hero-play], [data-card-hero-mode], [data-hero-mini-muscle]')) return;
        const fc = media ? (media.frameCount || (Array.isArray(media.frames) ? media.frames.length : 1)) : 3;
        const hasHybrid = Boolean(media && (media.video || media.anim));
        const openMode = hasHybrid && cardGuideMode === "anim"
          ? "anim"
          : (fc <= 1 || cardStepIdx >= 0 ? "frame" : "full");
        modals.openExerciseGuideModal(ex, openMode);
      });
    }

    if (typeof window !== "undefined") {
      window.__wcSyncUnifiedDock = () => {
        const curHub = document.getElementById("unifiedTimerHub");
        if (!curHub || curHub.dataset.exId !== ex.id) return;
        const curTimedSec = Number(curHub.dataset.timedSec) || 0;
        const curStretch = curHub.dataset.isStretch === "1";
        const curBilateral = curHub.dataset.isBilateral === "1";
        const curUseBi = curHub.dataset.useBilateral === "1";
        const { snap, innerHtml } = renderUnifiedDockInner(ex, curTimedSec, curStretch, curBilateral, curUseBi);
        if (curHub.dataset.hubMode !== snap.mode) {
          curHub.dataset.hubMode = snap.mode;
          curHub.innerHTML = innerHtml;
          bindCardActionHandlers(curHub);
        }
        applyHubDomSnapshot(curHub, snap);
      };
    }

    function completeCurrentSet(targetEx = ex, targetRec = rec) {
      const targetStretch = isWarmupOrStretch(targetEx);
      const nextSetIdx = targetRec.sets.findIndex(s => !s.done);
      store.markUserInteractedToday();
      targetRec.skipped = false;
      if (readyPulseExId === targetEx.id) readyPulseExId = null;

      if (nextSetIdx !== -1) {
        targetRec.sets[nextSetIdx].done = true;
        targetRec.lastUpdatedDate = getTodayStr();
        playTapSound(store.state.soundEnabled);
        targetRec.isCompleted = targetRec.sets.every(s => s.done);

        if (sync && typeof sync.commitTodayHistory === "function") {
          sync.commitTodayHistory();
        } else {
          store.refreshMetrics();
          store.persistState();
        }

        if (!targetStretch) {
          if (targetRec.isCompleted) {
            if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(targetEx.id);
          } else {
            timerCtrl.start(targetEx.restSec || 60, `${targetEx.name} ${nextSetIdx + 1}세트 후 휴식`, targetEx.id);
          }
        }

        if (targetRec.isCompleted) {
          if (targetStretch) {
            modals.directFinishExercise(targetEx, targetRec);
          } else {
            inlineRpeExId = targetEx.id;
            inlineRpeAdvancing = false;
            sync.scheduleAutoPush(600);
            renderFocusedCard();
            renderCardStepBar();
          }
        } else {
          sync.scheduleAutoPush(800);
          renderFocusedCard();
          renderCardStepBar();
        }
      } else {
        if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(targetEx.id);
        if (targetStretch) {
          modals.directFinishExercise(targetEx, targetRec);
        } else {
          modals.openRpeBottomSheet(targetEx, targetRec);
        }
      }
    }

    function bindCardActionHandlers(scopeEl) {
      if (!scopeEl) return;
      scopeEl.querySelectorAll("[data-card-action]").forEach(el => {
        el.addEventListener("click", () => {
          const act = el.dataset.cardAction;
          if (act === "toggle-set") {
            const sIdx = Number(el.dataset.setIdx);
            if (!Array.isArray(rec.sets) || sIdx < 0 || sIdx >= rec.sets.length) return;
            store.markUserInteractedToday();
            rec.skipped = false;
            rec.sets[sIdx].done = !rec.sets[sIdx].done;
            rec.lastUpdatedDate = getTodayStr();
            rec.isCompleted = rec.sets.every(s => s.done);
            if (!rec.isCompleted) {
              rec.rpe = null;
              if (inlineRpeExId === ex.id) inlineRpeExId = null;
            }
            if (sync && typeof sync.commitTodayHistory === "function") {
              sync.commitTodayHistory();
            } else {
              store.refreshMetrics();
              store.persistState();
            }
            sync.scheduleAutoPush(600);
            renderCardStepBar();
            renderFocusedCard();
            showToast(rec.sets[sIdx].done ? `✅ ${sIdx + 1}세트 체크` : `↺ ${sIdx + 1}세트 되돌림`);
          } else if (act === "unskip-card") {
            store.toggleSkipTodayExercise(store.state.todayCardIndex);
            if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
            sync.scheduleAutoPush(300);
            onRenderAll();
            showToast(`↺ [${ex.name}] 다시 활성화되었습니다.`);
          } else if (act === "work-timer-main") {
            if (!workTimerCtrl) return;
            readyPulseExId = null;
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
            const curReps = curSet.reps || ex.defaultReps || "30초";
            const targetSec = parseTimedSeconds(curReps) || 30;
            const useBi = isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false;
            const wt = workTimerCtrl.workTimer;
            if (wt.phase === "done" && wt.exerciseId === ex.id) {
              workTimerCtrl.reset(targetSec, ex.id, useBi);
              completeCurrentSet();
            } else if (wt.phase === "idle" || wt.exerciseId !== ex.id) {
              workTimerCtrl.startWithPrep(targetSec, ex.name, ex.id, { bilateral: useBi, switchSec: 5 });
            } else {
              workTimerCtrl.togglePause();
            }
          } else if (act === "work-timer-next-side") {
            if (workTimerCtrl && typeof workTimerCtrl.skipToNextSide === "function") {
              workTimerCtrl.skipToNextSide();
              showToast("⏭ 2쪽(반대쪽) 카운트다운을 바로 시작합니다!");
            }
          } else if (act === "work-timer-reset") {
            if (!workTimerCtrl) return;
            autoFlowWaitNext = null;
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
            const curReps = curSet.reps || ex.defaultReps || "30초";
            const targetSec = parseTimedSeconds(curReps) || 30;
            const useBi = isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false;
            workTimerCtrl.reset(targetSec, ex.id, useBi);
          } else if (act === "toggle-timer-opts") {
            timerOptsOpen = !timerOptsOpen;
            const optsEl = document.getElementById("unifiedTimerOpts");
            if (optsEl) optsEl.classList.toggle("hidden", !timerOptsOpen);
            el.classList.toggle("is-active", timerOptsOpen);
          } else if (act === "toggle-autoflow") {
            warmupAutoFlow = !warmupAutoFlow;
            if (warmupAutoFlow) {
              const activeIdx = rec.sets.findIndex(s => !s.done);
              const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
              const curReps = curSet.reps || ex.defaultReps || "30초";
              const targetSec = parseTimedSeconds(curReps) || 30;
              const useBi = isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false;
              autoFlowWaitNext = null;
              if (timerCtrl && timerCtrl.timer.running) timerCtrl.skip(ex.restSec || 15);
              if (workTimerCtrl && (workTimerCtrl.workTimer.phase === "idle" || workTimerCtrl.workTimer.exerciseId !== ex.id)) {
                workTimerCtrl.startWithPrep(targetSec, ex.name, ex.id, { bilateral: useBi, switchSec: 5 });
              } else {
                renderFocusedCard();
              }
              showToast("🔁 웜업·폼롤러 핸즈프리 연속 재생 ON!");
            } else {
              const hadWait = Boolean(autoFlowWaitNext);
              autoFlowWaitNext = null;
              if (hadWait && timerCtrl && timerCtrl.timer.running) timerCtrl.skip(ex.restSec || 15);
              renderFocusedCard();
              showToast("⏹ 웜업 연속 재생을 종료했습니다.");
            }
          } else if (act === "toggle-bilateral-mode") {
            store.state.bilateralWorkTimer = store.state.bilateralWorkTimer === false;
            store.persistState();
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
            const curReps = curSet.reps || ex.defaultReps || "30초";
            const targetSec = parseTimedSeconds(curReps) || 30;
            if (workTimerCtrl && workTimerCtrl.workTimer.phase === "idle") {
              workTimerCtrl.reset(targetSec, ex.id, isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false);
            }
            renderFocusedCard();
            showToast(store.state.bilateralWorkTimer ? "↔ 좌→5초 전환→우 자동 연속 타이머 켜짐" : "1️⃣ 한쪽 단일 타이머 모드");
          } else if (act === "toggle-auto-complete") {
            store.state.autoCompleteWorkTimer = !store.state.autoCompleteWorkTimer;
            store.persistState();
            renderFocusedCard();
            showToast(store.state.autoCompleteWorkTimer ? "⚡ 수행 타이머 0초 시 자동 세트 체크 켜짐" : "수동 확인 후 세트 체크 모드");
          } else if (act === "open-swap-sheet") {
            if (modals && typeof modals.openSwapModal === "function") {
              modals.openSwapModal(store.state.todayCardIndex);
            }
          } else if (act === "toggle-dislike") {
            const isNowDisliked = store.setExercisePreference(ex.id, rec.preference === "dislike" ? null : "dislike");
            sync.pushToGoogleDrive(true);
            renderFocusedCard();
            showToast(isNowDisliked ? `👎 [${ex.name}] 비선호로 체크됨 (이후 추천 후순위)` : `↺ [${ex.name}] 비선호 해제됨`);
          } else if (act === "undo-swap") {
            if (store.undoRoutineSwap(store.state.todayCardIndex)) {
              if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
              sync.scheduleAutoPush(300);
              onRenderAll();
              const reverted = store.getTodayRoutineExercises()[store.state.todayCardIndex];
              showToast(`↩ [${(reverted && reverted.name) || "원래 종목"}]으로 복구되었습니다.`);
            }
          } else if (act === "switch-alt") {
            const altId = el.dataset.altId;
            const itemsList = store.getTodayRoutineExercises();
            const targetIdx = itemsList.findIndex(x => x.id === altId);
            if (targetIdx !== -1) {
              store.state.todayCardIndex = targetIdx;
              onRenderAll();
              showToast(`🩹 ${itemsList[targetIdx].name}(으)로 이동했습니다.`);
            } else {
              const ok = store.replaceTodayRoutineExercise(store.state.todayCardIndex, altId, "pain");
              if (ok) {
                if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
                sync.scheduleAutoPush(500);
                onRenderAll();
                const updated = store.getTodayRoutineExercises()[store.state.todayCardIndex];
                showToast(`🩹 ${(updated && updated.name) || altId}(으)로 대체 전환되었습니다.`);
              } else {
                showToast(`대체 종목(${altId}) 정보를 찾을 수 없습니다.`);
              }
            }
          } else if (act === "timer-toggle") {
            readyPulseExId = null;
            timerCtrl.toggle(ex.restSec || 60, `${ex.name} 휴식`, ex.id);
          } else if (act === "timer-sub15") {
            timerCtrl.addSeconds(-15);
          } else if (act === "timer-add") {
            readyPulseExId = null;
            timerCtrl.addSeconds(15);
          } else if (act === "timer-skip") {
            const queued = autoFlowWaitNext && autoFlowWaitNext.exerciseId === ex.id ? autoFlowWaitNext : null;
            autoFlowWaitNext = null;
            if (typeof timerCtrl.skip === "function") {
              timerCtrl.skip(ex.restSec || 60);
            } else {
              timerCtrl.reset(ex.restSec || 60, ex.id);
            }
            if (queued && warmupAutoFlow && workTimerCtrl) {
              workTimerCtrl.startWithPrep(queued.sec, ex.name, ex.id, { bilateral: queued.bilateral, switchSec: 5 });
              showToast(`⏭ 대기 스킵 · [${ex.name}] 바로 시작합니다!`);
            } else {
              showToast("⏭ 휴식을 스킵했습니다.");
            }
          } else if (act === "cycle-weight-step") {
            const nextStep = store.cycleWeightStep();
            renderFocusedCard();
            showToast(`⚖️ 중량 조절 단위: ±${nextStep}kg`);
          } else if (act === "edit-weight-direct") {
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const sIdx = activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1);
            const curW = (rec.sets[sIdx] && rec.sets[sIdx].weightKg != null) ? rec.sets[sIdx].weightKg : (ex.defaultWeightKg || 0);
            if (modals && typeof modals.openQuickNumEditModal === "function") {
              modals.openQuickNumEditModal({ ex, field: "weight", currentVal: curW, targetSetIdx: activeIdx === -1 ? sIdx : null });
            }
          } else if (act === "edit-reps-direct") {
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const sIdx = activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1);
            const curR = (rec.sets[sIdx] && rec.sets[sIdx].reps) || ex.defaultReps || "10회";
            if (modals && typeof modals.openQuickNumEditModal === "function") {
              modals.openQuickNumEditModal({ ex, field: "reps", currentVal: curR, targetSetIdx: activeIdx === -1 ? sIdx : null });
            }
          } else if (act === "step-weight") {
            const dir = Number(el.dataset.dir) || 1;
            const stepKg = store.state.weightStepKg || 2;
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const sIdx = activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1);
            const curW = (rec.sets[sIdx] && rec.sets[sIdx].weightKg != null) ? rec.sets[sIdx].weightKg : (ex.defaultWeightKg || 0);
            const nextW = Math.max(0, Math.round((curW + dir * stepKg) * 10) / 10);
            store.updateSetsTarget(ex, { weightKg: nextW, targetSetIdx: activeIdx === -1 ? sIdx : null });
            sync.scheduleAutoPush(800);
            renderFocusedCard();
          } else if (act === "step-reps") {
            const delta = Number(el.dataset.delta);
            const activeIdx = rec.sets.findIndex(s => !s.done);
            const sIdx = activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1);
            const curR = (rec.sets[sIdx] && rec.sets[sIdx].reps) || ex.defaultReps || "10회";
            const nextR = stepRepsText(curR, delta);
            store.updateSetsTarget(ex, { reps: nextR, targetSetIdx: activeIdx === -1 ? sIdx : null });
            if (workTimerCtrl) {
              const nextSec = parseTimedSeconds(nextR);
              const useBi = isBilateralTimedExercise(ex, nextR) && store.state.bilateralWorkTimer !== false;
              if (nextSec) workTimerCtrl.reset(nextSec, ex.id, useBi);
            }
            sync.scheduleAutoPush(800);
            renderFocusedCard();
          }
        });
      });
    }

    bindCardActionHandlers(container);

    const inlineRpeBar = document.getElementById("inlineRpeBar");
    if (inlineRpeBar) {
      inlineRpeBar.querySelectorAll("[data-inline-rpe]").forEach(btn => {
        btn.addEventListener("click", () => {
          if (inlineRpeAdvancing) return;
          inlineRpeAdvancing = true;
          const raw = btn.dataset.inlineRpe;
          const rpeVal = raw === "skip" ? null : Number(raw);
          playTapSound(store.state.soundEnabled);
          store.markUserInteractedToday();
          rec.skipped = false;
          if (rpeVal !== null && Number.isFinite(rpeVal)) rec.rpe = rpeVal;
          rec.isCompleted = true;
          rec.lastUpdatedDate = getTodayStr();
          if (Array.isArray(rec.sets)) rec.sets.forEach(s => { s.done = true; });
          inlineRpeBar.querySelectorAll("[data-inline-rpe]").forEach(b => b.classList.toggle("active", b === btn));
          if (sync && typeof sync.commitTodayHistory === "function") {
            sync.commitTodayHistory();
          } else {
            store.refreshMetrics();
            store.persistState();
          }
          sync.scheduleAutoPush(300);
          showToast(rpeVal !== null ? `🎉 [${ex.name}] RPE ${rpeVal} 기록 완료!` : `✅ [${ex.name}] 완료!`);
          inlineRpeExId = null;
          setTimeout(() => {
            inlineRpeAdvancing = false;
            modals.moveToNextIncompleteExercise();
          }, 400);
        });
      });
    }

    const completeBtn = document.getElementById("cardSetCompleteBtn");
    if (completeBtn) {
      if (isWarmupOrStretch(ex)) {
        completeBtn.classList.add("is-stretch-cta");
        if (completeBtn.textContent && completeBtn.textContent.includes("세트")) {
          completeBtn.textContent = completeBtn.textContent.replace(/세트/g, "라운드").replace(/^✓/, "🧘");
        }
      } else {
        completeBtn.classList.remove("is-stretch-cta");
      }
      completeBtn.addEventListener("click", () => {
        readyPulseExId = null;
        completeBtn.classList.remove("is-ready-pulse");
        if (workTimerCtrl && workTimerCtrl.workTimer.exerciseId === ex.id && workTimerCtrl.workTimer.phase !== "idle") {
          const activeIdx = rec.sets.findIndex(s => !s.done);
          const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
          const curReps = curSet.reps || ex.defaultReps || "30초";
          const nextSec = parseTimedSeconds(curReps);
          const useBi = isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false;
          if (nextSec) workTimerCtrl.reset(nextSec, ex.id, useBi);
        }
        completeCurrentSet();
      });
    }
  }

  function completeActiveTimedSet(exId, opts = {}) {
    const items = store.getTodayRoutineExercises();
    const curEx = items[store.state.todayCardIndex];
    if (!curEx || curEx.id !== exId) return false;
    const rec = store.getRecord(curEx);
    const nextIdx = rec.sets.findIndex(s => !s.done);
    if (nextIdx === -1) return false;
    const curStretch = isWarmupOrStretch(curEx);
    store.markUserInteractedToday();
    rec.skipped = false;
    rec.sets[nextIdx].done = true;
    rec.lastUpdatedDate = getTodayStr();
    rec.isCompleted = rec.sets.every(s => s.done);
    if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
    else {
      store.refreshMetrics();
      store.persistState();
    }
    if (!curStretch && !rec.isCompleted) {
      timerCtrl.start(curEx.restSec || 60, `${curEx.name} ${nextIdx + 1}세트 후 휴식`, curEx.id);
    }
    const nextReps = (rec.sets[nextIdx + 1] && rec.sets[nextIdx + 1].reps) || curEx.defaultReps || "30초";
    const nextSec = parseTimedSeconds(nextReps);
    if (workTimerCtrl && nextSec) {
      workTimerCtrl.reset(nextSec, curEx.id, isBilateralTimedExercise(curEx, nextReps) && store.state.bilateralWorkTimer !== false);
    }
    if (opts && opts.fromAutoFlow) {
      sync.scheduleAutoPush(500);
      return true;
    }
    if (rec.isCompleted) {
      if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(curEx.id);
      if (curStretch) {
        modals.directFinishExercise(curEx, rec);
      } else {
        inlineRpeExId = curEx.id;
        inlineRpeAdvancing = false;
        sync.scheduleAutoPush(600);
        renderFocusedCard();
        renderCardStepBar();
      }
    } else {
      sync.scheduleAutoPush(600);
      renderFocusedCard();
      renderCardStepBar();
    }
    return true;
  }

  function onRestTimerComplete(exId) {
    if (autoFlowWaitNext && autoFlowWaitNext.exerciseId === exId && warmupAutoFlow && workTimerCtrl) {
      const queued = autoFlowWaitNext;
      autoFlowWaitNext = null;
      const items = store.getTodayRoutineExercises();
      const targetEx = items.find(x => x.id === queued.exerciseId);
      if (targetEx) {
        workTimerCtrl.startWithPrep(queued.sec, targetEx.name, targetEx.id, { bilateral: queued.bilateral, switchSec: 5 });
        showToast(`▶ [${targetEx.name}] 자동 시작!`);
        return { handledAutoFlow: true };
      }
    }
    readyPulseExId = exId || null;
    const items = store.getTodayRoutineExercises();
    const curEx = items[store.state.todayCardIndex];
    const btn = document.getElementById("cardSetCompleteBtn");
    if (btn && curEx && (!exId || curEx.id === exId)) {
      btn.classList.add("is-ready-pulse");
    }
    return { handledAutoFlow: false };
  }

  function onWorkTimerComplete(label, wt) {
    const items = store.getTodayRoutineExercises();
    const curIdx = store.state.todayCardIndex;
    const curEx = items[curIdx];
    const isCurWarmup = Boolean(curEx && isWarmupOrStretch(curEx) && wt && wt.exerciseId === curEx.id);

    if (warmupAutoFlow && isCurWarmup) {
      completeActiveTimedSet(wt.exerciseId, { fromAutoFlow: true });
      const transition = resolveWarmupAutoFlowTransition({
        items,
        currentIndex: curIdx,
        getRecord: store.getRecord,
        isWarmupOrStretch,
        parseTimedSeconds
      });
      if (transition.action === "next_set") {
        const nextRec = store.getRecord(curEx);
        const nextReps = (nextRec.sets[transition.nextSetIdx] && nextRec.sets[transition.nextSetIdx].reps) || curEx.defaultReps || "30초";
        const useBi = isBilateralTimedExercise(curEx, nextReps) && store.state.bilateralWorkTimer !== false;
        autoFlowWaitNext = { exerciseId: curEx.id, sec: transition.nextSec, bilateral: useBi };
        renderFocusedCard();
        renderCardStepBar();
        timerCtrl.start(transition.waitSec, `${curEx.name} 다음 라운드 준비`, curEx.id);
        showToast(`⏳ ${transition.waitSec}초 후 다음 라운드 자동 시작!`);
        return true;
      }
      if (transition.action === "next_warmup_exercise" && transition.nextEx) {
        const nEx = transition.nextEx;
        const nRec = store.getRecord(nEx);
        const firstPending = nRec.sets.find(s => !s.done);
        const nReps = (firstPending && firstPending.reps) || nEx.defaultReps || "30초";
        const useBi = isBilateralTimedExercise(nEx, nReps) && store.state.bilateralWorkTimer !== false;
        store.state.todayCardIndex = transition.nextIndex;
        autoFlowWaitNext = { exerciseId: nEx.id, sec: transition.nextSec, bilateral: useBi };
        onRenderAll();
        timerCtrl.start(transition.waitSec, `${nEx.name} 자동 준비`, nEx.id);
        showToast(`⏭ [${nEx.name}] ${transition.waitSec}초 후 자동 시작!`);
        return true;
      }
      if (transition.action === "stop_strength_reached" && transition.nextEx) {
        warmupAutoFlow = false;
        autoFlowWaitNext = null;
        store.state.todayCardIndex = transition.nextIndex;
        onRenderAll();
        showToast("💪 본운동(근력)에 도달해 웜업 연속 재생을 자동 종료합니다.");
        return true;
      }
      warmupAutoFlow = false;
      autoFlowWaitNext = null;
      modals.directFinishExercise(curEx, store.getRecord(curEx));
      return true;
    }

    if (store.state.autoCompleteWorkTimer && completeActiveTimedSet(wt.exerciseId)) {
      showToast(`⚡ [${label}] ${wt.totalSides === 2 ? `좌우 각 ${wt.duration}초` : `${wt.duration}초`} 완료 · 세트 자동 체크!`);
    } else {
      showToast(`✅ [${label}] ${wt.totalSides === 2 ? `좌우 각 ${wt.duration}초` : `${wt.duration}초`} 수행 완료! 완료 버튼을 눌러 체크하세요.`);
    }
    return false;
  }

  function navigateCardWithSwipe(direction) {
    const items = store.getTodayRoutineExercises();
    if (!items || !items.length) return;

    const nextIdx = store.state.todayCardIndex + direction;
    const cardContent = document.getElementById("cardMainContent");

    if (nextIdx < 0 || nextIdx >= items.length) {
      if (cardContent) {
        const bounceClass = direction > 0 ? "card-bounce-end" : "card-bounce-start";
        cardContent.classList.remove("card-bounce-start", "card-bounce-end");
        cardContent.classList.add(bounceClass);
        setTimeout(() => cardContent.classList.remove(bounceClass), 200);
      }
      return;
    }

    if (!cardContent) {
      store.state.todayCardIndex = nextIdx;
      renderCardStepBar();
      renderFocusedCard();
      return;
    }

    const outClass = direction > 0 ? "card-slide-out-left" : "card-slide-out-right";
    const inClass = direction > 0 ? "card-slide-in-right" : "card-slide-in-left";

    cardContent.classList.remove(
      "card-slide-out-left",
      "card-slide-out-right",
      "card-slide-in-left",
      "card-slide-in-right",
      "card-bounce-start",
      "card-bounce-end"
    );
    cardContent.classList.add(outClass);

    setTimeout(() => {
      store.state.todayCardIndex = nextIdx;
      renderCardStepBar();
      renderFocusedCard();

      const stepBar = document.getElementById("cardStepBar");
      const activeChip = stepBar && stepBar.querySelector(`.step-chip[data-step-idx="${nextIdx}"]`);
      if (activeChip && activeChip.scrollIntoView) {
        activeChip.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }

      const newContent = document.getElementById("cardMainContent");
      if (newContent) {
        newContent.classList.remove(outClass);
        newContent.classList.add(inClass);
        setTimeout(() => newContent.classList.remove(inClass), 150);
      }
    }, 80);
  }

  function initSwipeGesture() {
    const viewCard = document.getElementById("viewCard");
    if (!viewCard) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let cancelled = false;

    viewCard.addEventListener(
      "touchstart",
      e => {
        if (e.touches.length !== 1) {
          cancelled = true;
          return;
        }
        const rpeOpen = !document.getElementById("rpeBottomSheet")?.classList.contains("hidden");
        const zoomOpen = !document.getElementById("zoomModal")?.classList.contains("hidden");
        const addOpen = !document.getElementById("addExModal")?.classList.contains("hidden");
        const quickAddOpen = !document.getElementById("quickAddModal")?.classList.contains("hidden");
        const reportOpen = !document.getElementById("reportModal")?.classList.contains("hidden");
        const swapOpen = !document.getElementById("swapModal")?.classList.contains("hidden");
        const qNumOpen = !document.getElementById("quickNumEditModal")?.classList.contains("hidden");
        const issueOpen = !document.getElementById("issueReportModal")?.classList.contains("hidden");
        if (rpeOpen || zoomOpen || addOpen || quickAddOpen || reportOpen || swapOpen || qNumOpen || issueOpen) {
          cancelled = true;
          return;
        }
        if (e.target.closest("button, input, select, textarea, .stepper-btn, .set-dot-btn, .btn-tap, [data-card-action], #cardStepBar")) {
          cancelled = true;
          return;
        }
        const touch = e.touches[0];
        if (touch.clientX <= 24 || touch.clientX >= window.innerWidth - 24) {
          cancelled = true;
          return;
        }
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        touchStartTime = Date.now();
        cancelled = false;
      },
      { passive: true }
    );

    viewCard.addEventListener(
      "touchmove",
      e => {
        if (cancelled || e.touches.length !== 1) return;
        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        if (Math.abs(dy) > 15 && Math.abs(dy) >= Math.abs(dx)) {
          cancelled = true;
        }
      },
      { passive: true }
    );

    viewCard.addEventListener(
      "touchend",
      e => {
        if (cancelled) return;
        const touch = e.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const dt = Date.now() - touchStartTime;
        if (dt > 800) return;
        if (Math.abs(dx) <= Math.abs(dy) * 1.4) return;
        if (dx <= -55) navigateCardWithSwipe(1);
        else if (dx >= 55) navigateCardWithSwipe(-1);
      },
      { passive: true }
    );
  }

  return {
    renderCardStepBar,
    renderFocusedCard,
    navigateCardWithSwipe,
    initSwipeGesture,
    completeActiveTimedSet,
    onRestTimerComplete,
    onWorkTimerComplete,
    isWarmupAutoFlowActive: () => warmupAutoFlow
  };
}
