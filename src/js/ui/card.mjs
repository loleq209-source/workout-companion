/**
 * Tab 1 — Screen 2: Ultra-Compact 1-Screen Sequential Workout Card,
 * Interactive Set Undo Dots, Swipe Navigation, and Step Bar.
 */
import { ENRICHED_DB, getGuideMedia, isWarmupOrStretch, parseTimedSeconds, isBilateralTimedExercise, findPainAlertAlternative, getExerciseTags, getExerciseEffect, renderTagBadgesHtml, getTrainingProfile } from "../data.mjs";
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

export function updateTimerDom(timer) {
  const ring = document.getElementById("timerRingProgress");
  const timeText = document.getElementById("timerRingTime");
  const labelText = document.getElementById("timerRingLabel");
  const toggleBtn = document.getElementById("timerToggleBtn");
  const skipBtn = document.getElementById("timerSkipBtn");

  if (timeText) {
    const m = String(Math.floor(timer.remaining / 60)).padStart(2, "0");
    const s = String(timer.remaining % 60).padStart(2, "0");
    timeText.textContent = `${m}:${s}`;
  }
  if (ring) {
    const circum = 2 * Math.PI * 28; // 175.9
    const ratio = timer.duration > 0 ? Math.max(0, Math.min(1, timer.remaining / timer.duration)) : 1;
    ring.style.strokeDashoffset = String(circum * (1 - ratio));
  }
  if (labelText) {
    labelText.textContent = timer.running ? "휴식 중" : "휴식";
  }
  if (toggleBtn) {
    toggleBtn.textContent = timer.running ? "⏸ 정지" : "▶ 시작";
  }
  if (skipBtn) {
    const showSkip = Boolean(timer.running || timer.remaining < timer.duration);
    skipBtn.classList.toggle("hidden", !showSkip);
  }
}

export function updateWorkTimerDom(wt) {
  const btn = document.getElementById("workTimerMainBtn");
  const resetBtn = document.getElementById("workTimerResetBtn");
  const nextSideBtn = document.getElementById("workTimerNextSideBtn");
  if (!btn || !wt) return;

  const isDual = wt.totalSides === 2;
  const sidePrefix = isDual ? `${wt.sideIndex}/2쪽 · ` : "";
  const targetLabel = isDual ? `좌우 각 ${wt.duration}초` : `${wt.duration}초`;

  btn.classList.remove("is-prep", "is-running", "is-switch", "is-done");
  if (wt.phase === "prep") {
    btn.classList.add("is-prep");
    btn.textContent = `⚡ ${isDual ? "1/2쪽 " : ""}준비 ${wt.prepRemaining}...`;
  } else if (wt.phase === "switch_prep") {
    btn.classList.add("is-switch");
    btn.textContent = `🔄 반대쪽 전환 ${wt.prepRemaining}초 (탭=일시정지)`;
  } else if (wt.phase === "running") {
    btn.classList.add("is-running");
    btn.textContent = `${sidePrefix}⏸ ${wt.remaining}초 남음 · 일시정지`;
  } else if (wt.phase === "paused") {
    btn.textContent =
      wt.pausedFromPhase === "switch_prep"
        ? `▶ 전환 ${wt.prepRemaining}초 재개`
        : `${sidePrefix}▶ ${wt.remaining}초 재개`;
  } else if (wt.phase === "done") {
    btn.classList.add("is-done");
    btn.textContent = `✅ ${targetLabel} 완료 · 탭하여 기록 체크`;
  } else {
    btn.textContent = `⏱ ${targetLabel} 수행 시작`;
  }
  if (resetBtn) {
    resetBtn.classList.toggle("hidden", wt.phase === "idle");
  }
  if (nextSideBtn) {
    const canSkipSide = isDual && wt.sideIndex === 1 && (wt.phase === "prep" || wt.phase === "running" || wt.phase === "switch_prep");
    nextSideBtn.classList.toggle("hidden", !canSkipSide);
  }
}

export function createCardController({ store, timerCtrl, workTimerCtrl, sync, modals, onRenderAll, showToast }) {
  let cardGuideExId = null;
  let cardGuideMode = "anim"; // "anim" | "still"
  let cardStepIdx = -1; // -1 = full composite (all frames at once), >= 0 = focused step
  let cardAutoPlayTimer = null;
  let cardAutoPlaying = false;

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

    const circum = 2 * Math.PI * 28;
    const ratio = t.duration > 0 ? Math.max(0, Math.min(1, t.remaining / t.duration)) : 1;
    const min = String(Math.floor(t.remaining / 60)).padStart(2, "0");
    const sec = String(t.remaining % 60).padStart(2, "0");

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

    // Separate Work Countdown Timer Bar (supports 1-side & bilateral Left -> 5s switch -> Right)
    let workTimerHtml = "";
    if (timedSec) {
      const wt = (workTimerCtrl && workTimerCtrl.workTimer) || { phase: "idle", duration: timedSec, remaining: timedSec, prepRemaining: 0, totalSides: useBilateralTimer ? 2 : 1, sideIndex: 1 };
      const wtActive =
        workTimerCtrl && workTimerCtrl.workTimer.exerciseId === ex.id
          ? wt
          : { phase: "idle", duration: timedSec, remaining: timedSec, prepRemaining: 0, totalSides: useBilateralTimer ? 2 : 1, sideIndex: 1, pausedFromPhase: "running" };
      const isDual = wtActive.totalSides === 2;
      const sidePrefix = isDual ? `${wtActive.sideIndex}/2쪽 · ` : "";
      const targetLabel = isDual ? `좌우 각 ${wtActive.duration}초` : `${wtActive.duration}초`;
      let btnLabel = `⏱ ${targetLabel} 수행 시작`;
      let btnCls = "";
      if (wtActive.phase === "prep") {
        btnCls = "is-prep";
        btnLabel = `⚡ ${isDual ? "1/2쪽 " : ""}준비 ${wtActive.prepRemaining}...`;
      } else if (wtActive.phase === "switch_prep") {
        btnCls = "is-switch";
        btnLabel = `🔄 반대쪽 전환 ${wtActive.prepRemaining}초 (탭=일시정지)`;
      } else if (wtActive.phase === "running") {
        btnCls = "is-running";
        btnLabel = `${sidePrefix}⏸ ${wtActive.remaining}초 남음 · 일시정지`;
      } else if (wtActive.phase === "paused") {
        btnLabel =
          wtActive.pausedFromPhase === "switch_prep"
            ? `▶ 전환 ${wtActive.prepRemaining}초 재개`
            : `${sidePrefix}▶ ${wtActive.remaining}초 재개`;
      } else if (wtActive.phase === "done") {
        btnCls = "is-done";
        btnLabel = `✅ ${targetLabel} 완료 · 탭하여 세트 체크`;
      }
      const canSkipSide = isDual && wtActive.sideIndex === 1 && (wtActive.phase === "prep" || wtActive.phase === "running" || wtActive.phase === "switch_prep");
      workTimerHtml = `
        <div id="workTimerBox" class="stack-1" data-target-sec="${timedSec}">
          <div class="work-timer-bar">
            <button id="workTimerMainBtn" type="button" data-card-action="work-timer-main" class="btn-tap work-timer-btn ${btnCls}">${btnLabel}</button>
            <button id="workTimerNextSideBtn" type="button" data-card-action="work-timer-next-side" class="btn-tap work-timer-mini-pill ${canSkipSide ? "" : "hidden"}" style="height:30px; border-color:rgba(250,204,21,0.45); color:var(--amber-bright);">⏭ 2쪽</button>
            <button id="workTimerResetBtn" type="button" data-card-action="work-timer-reset" class="btn-tap work-timer-reset-btn ${wtActive.phase === "idle" ? "hidden" : ""}" title="타이머 초기화">↺</button>
          </div>
          <div class="work-timer-meta-row">
            ${
              isBilateral
                ? `<button type="button" data-card-action="toggle-bilateral-mode" class="btn-tap work-timer-mini-pill ${useBilateralTimer ? "is-on" : ""}">${useBilateralTimer ? "↔ 좌→5초전환→우 연속" : "1️⃣ 한쪽만 측정"}</button>`
                : `<span></span>`
            }
            <button type="button" data-card-action="toggle-auto-complete" class="btn-tap work-timer-mini-pill ${store.state.autoCompleteWorkTimer ? "is-on" : ""}">${store.state.autoCompleteWorkTimer ? "⚡ 완료 시 자동체크 ON" : "⚡ 자동체크 OFF"}</button>
          </div>
        </div>
      `;
    }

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
    let middleControlsHtml = "";
    if (isStretch) {
      const isTimedStretch = String(currentReps).includes("초");
      middleControlsHtml = `
        ${skippedBannerHtml}
        ${prevRecordHtml}
        <div class="slim-control-box is-stretch-box">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:nowrap;">
            <span style="font-size:11.5px; font-weight:800; color:#7dd3fc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              🧘 ${curSetNum}/${rec.sets.length}라운드 · ${currentReps}${ex.targetRpe ? `<span class="card-target-rpe-chip">목표 RPE ${escHtml(ex.targetRpe)}</span>` : ""}
            </span>
            <div class="row-gap" style="gap:3px; flex-shrink:0;">
              <button type="button" class="btn-tap stretch-step-btn" data-card-action="step-reps" data-delta="-1" aria-label="유지 시간 또는 횟수 줄이기">${isTimedStretch ? "-5초" : "-1"}</button>
              <button type="button" class="btn-tap stretch-step-btn" data-card-action="step-reps" data-delta="1" aria-label="유지 시간 또는 횟수 늘리기">${isTimedStretch ? "+5초" : "+1"}</button>
              <div class="row-gap" style="gap:2px; margin-left:2px;">${setDotsHtml}</div>
            </div>
          </div>
          ${workTimerHtml}
          <div class="training-criteria-pill is-stretch">🧘 ${profile.badgeLabel} · ${profile.criteriaShort}</div>
        </div>
      `;
    } else {
      middleControlsHtml = `
        ${skippedBannerHtml}
        ${prevRecordHtml}
        <div class="slim-control-box" style="display:flex; flex-direction:column; gap:6px;">
          ${workTimerHtml}
          <div style="display:flex; align-items:center; gap:10px;">
            <!-- Left: Compact Circular Rest Timer (Scales on Portrait Tablet) -->
            <div class="card-timer-col">
              <div class="card-timer-ring-wrap">
                <svg class="card-timer-svg" viewBox="0 0 68 68">
                  <circle cx="34" cy="34" r="28" fill="none" stroke="#222226" stroke-width="5" />
                  <circle id="timerRingProgress" cx="34" cy="34" r="28" fill="none" stroke="#a3e635" stroke-width="5" stroke-linecap="round"
                    style="stroke-dasharray:${circum.toFixed(1)}; stroke-dashoffset:${(circum * (1 - ratio)).toFixed(1)}; transition: stroke-dashoffset 0.3s linear;" />
                </svg>
                <div style="position:absolute; text-align:center;">
                  <div id="timerRingTime" class="tabular-nums card-timer-time">${min}:${sec}</div>
                  <div id="timerRingLabel" class="card-timer-label">${t.running ? "휴식 중" : "휴식"}</div>
                </div>
              </div>
              <div class="row-gap" style="gap:3px; width:100%;">
                <button id="timerToggleBtn" type="button" class="btn-tap card-timer-btn" style="border:1px solid var(--accent); background:var(--accent-bg); color:var(--accent);">
                  ${t.running ? "⏸ 정지" : "▶ 시작"}
                </button>
                <button type="button" data-card-action="timer-add" class="btn-tap btn-secondary card-timer-btn">
                  +15초
                </button>
              </div>
              <button id="timerSkipBtn" type="button" data-card-action="timer-skip" class="btn-tap card-timer-skip-btn ${t.running || t.remaining < t.duration ? "" : "hidden"}">
                ⏭ 휴식 스킵
              </button>
            </div>

            <!-- Right: Interactive Set Dots + Per-Set Steppers + Quick Direct Edit -->
            <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:5px;">
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <span style="font-size:11.5px; font-weight:800; color:var(--text-soft);">${curSetNum} / ${rec.sets.length}세트 <span style="font-size:9.5px; color:var(--text-muted); font-weight:600;">(점 탭=되돌림)</span></span>
                <div class="row-gap" style="gap:2px;">${setDotsHtml}</div>
              </div>
              ${setStripHtml}

              <div class="card-stepper-box">
                <div>
                  <div class="card-stepper-label">
                    중량 <button type="button" data-card-action="cycle-weight-step" class="btn-tap weight-step-chip" title="증량 단위 변경">±${weightStepKg}kg</button>
                  </div>
                  <button type="button" id="batchWeightDisplay" data-card-action="edit-weight-direct" class="tabular-nums card-stepper-val card-tap-val-btn" title="탭하여 직접 입력">
                    ${currentWeight > 0 ? `${currentWeight}kg` : "맨몸/밴드"}
                  </button>
                </div>
                <div class="row-gap" style="gap:4px;">
                  <button type="button" data-card-action="step-weight" data-dir="-1" class="btn-tap stepper-btn card-stepper-btn">-</button>
                  <button type="button" data-card-action="step-weight" data-dir="1" class="btn-tap stepper-btn card-stepper-btn">+</button>
                </div>
              </div>

              <div class="card-stepper-box">
                <div>
                  <div class="card-stepper-label">횟수/시간${ex.targetRpe ? `<span class="card-target-rpe-chip">목표 RPE ${escHtml(ex.targetRpe)}</span>` : ""}</div>
                  <button type="button" id="batchRepsDisplay" data-card-action="edit-reps-direct" class="tabular-nums card-stepper-val card-tap-val-btn" title="탭하여 직접 입력">
                    ${currentReps}
                  </button>
                </div>
                <div class="row-gap" style="gap:4px;">
                  <button type="button" data-card-action="step-reps" data-delta="-1" class="btn-tap stepper-btn card-stepper-btn">-</button>
                  <button type="button" data-card-action="step-reps" data-delta="1" class="btn-tap stepper-btn card-stepper-btn">+</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    let ctaButtonHtml = "";
    if (isStretch) {
      if (!allDone) {
        const btnText = isLastRemainingSet ? "✅ 종목 완료" : `✅ ${curSetNum}세트 완료`;
        ctaButtonHtml = `
          <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta">
            ${btnText}
          </button>
        `;
      } else {
        ctaButtonHtml = `
          <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta" style="background:var(--amber-bright); color:#050507;">
            ✅ 종목 완료 (다음 종목 이동)
          </button>
        `;
      }
    } else if (!allDone) {
      ctaButtonHtml = `
        <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta">
          ${isLastRemainingSet ? `🎉 ${curSetNum}세트(마지막) 완료 · RPE 강도 기록` : `✅ ${curSetNum}세트 완료 · ${ex.restSec || 60}초 휴식 시작`}
        </button>
      `;
    } else {
      const rpeLabel = rec.rpe != null ? ` · 현재 RPE ${rec.rpe}` : "";
      ctaButtonHtml = `
        <button id="cardSetCompleteBtn" type="button" class="btn-tap btn-primary card-main-cta" style="background:var(--amber-bright); color:#050507;">
          🎉 전 세트 완료 (RPE 강도 기록${rpeLabel})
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
    }
    if (frameCount > 0 && cardStepIdx >= frameCount) cardStepIdx = -1;

    let heroInnerHtml = "";
    let cardMediaUrl = "";
    const hasHybridAnim = Boolean(media && (media.video || media.anim));
    const stepLabels = Array.from({ length: frameCount }, (_, i) => {
      const p = phases[i];
      if (p && p.title) return p.title;
      const st = Array.isArray(ex.steps) && ex.steps[i] ? ex.steps[i] : "";
      return st ? st.slice(0, 14) : `${i + 1}단계`;
    });

    if (media) {
      if (hasHybridAnim && cardGuideMode === "anim") {
        const animStageMedia = media.video
          ? `<video class="guide-hero-video" data-guide-video="1" data-fallback-anim="${media.anim || media.full}" data-fallback-full="${media.full}" src="${media.video}" poster="${media.frames[0] || media.full}" autoplay loop muted playsinline preload="metadata"></video>
             <span class="hero-step-badge">🎬 AI 영상</span>`
          : `<img data-ex-media-img="1" data-guide-anim="1" data-fallback-full="${media.full}" src="${media.anim}" alt="${ex.name} 애니메이션 가이드" loading="lazy" class="img-contain">
             <span class="hero-step-badge">🎞️ 애니메이션</span>`;
        cardMediaUrl = media.video || media.anim;

        const railHtml =
          frameCount > 1
            ? `
            <div class="hero-anim-rail" aria-label="동작 단계 바로보기">
              ${media.frames
                .map(
                  (fUrl, i) => `
                <button type="button" class="btn-tap hero-rail-item" data-card-rail-step="${i}" title="${i + 1}단계: ${escHtml(stepLabels[i])}">
                  <img class="hero-rail-thumb" src="${fUrl}" alt="${i + 1}단계" loading="lazy">
                  <div class="hero-rail-meta">
                    <span class="hero-rail-num">${i + 1}/${frameCount}단계</span>
                    <span class="hero-rail-title">${escHtml(stepLabels[i])}</span>
                  </div>
                </button>
              `
                )
                .join("")}
            </div>
          `
            : "";

        heroInnerHtml = `
          <div class="hero-anim-split ${frameCount <= 1 ? "is-landscape" : ""}" data-hero-split="1">
            <div class="hero-anim-stage">
              ${animStageMedia}
              ${renderFlagButtonHtml(ex, store.issueReports, { screen: "card", imageUrlOrPath: media.full, extraClass: "flag-overlay-corner" })}
              <button type="button" data-card-hero-mode="still" class="btn-tap hero-mode-toggle-btn">${frameCount > 1 ? `${frameCount}컷 보기` : "정지컷 보기"}</button>
              <span style="position:absolute; right:8px; bottom:8px; font-size:10px; font-weight:800; background:rgba(0,0,0,0.8); color:var(--accent); border:1px solid rgba(163,230,53,0.35); border-radius:6px; padding:2px 7px; z-index:2;">🔍 확대</span>
            </div>
            ${railHtml}
          </div>
        `;
      } else if (frameCount === 1) {
        cardMediaUrl = media.frames[0] || media.full;
        heroInnerHtml = `
          <img data-ex-media-img="1" src="${cardMediaUrl}" alt="${ex.name}" loading="eager" class="img-contain">
          <span class="hero-step-badge">1컷 핵심 자세</span>
          ${renderFlagButtonHtml(ex, store.issueReports, { screen: "card", imageUrlOrPath: cardMediaUrl, extraClass: "flag-overlay-corner" })}
          ${hasHybridAnim ? `<button type="button" data-card-hero-mode="anim" class="btn-tap hero-mode-toggle-btn is-anim">▶ 애니메이션</button>` : ""}
          <span style="position:absolute; right:8px; bottom:8px; font-size:10px; font-weight:800; background:rgba(0,0,0,0.8); color:var(--accent); border:1px solid rgba(163,230,53,0.35); border-radius:6px; padding:2px 7px;">🔍 자세 크게 보기</span>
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
          <div class="hero-step-bar">
            ${hasHybridAnim ? `<button type="button" class="btn-tap hero-step-pill" data-card-hero-mode="anim" title="애니메이션으로 돌아가기">▶ 애니</button>` : ""}
            <button type="button" class="btn-tap hero-step-pill ${!isStepFocus && !cardAutoPlaying ? "active" : ""}" data-card-hero-step="-1">전체</button>
            ${Array.from({ length: frameCount }, (_, i) => `
              <button type="button" class="btn-tap hero-step-pill ${cardStepIdx === i ? "active" : ""}" data-card-hero-step="${i}">${i + 1}</button>
            `).join("")}
            <button type="button" class="btn-tap hero-step-pill ${cardAutoPlaying ? "active" : ""}" data-card-hero-play="1" aria-label="단계 자동 재생">${cardAutoPlaying ? "⏸" : "▶"}</button>
          </div>
          <span style="position:absolute; right:8px; bottom:8px; font-size:10px; font-weight:800; background:rgba(0,0,0,0.8); color:var(--accent); border:1px solid rgba(163,230,53,0.35); border-radius:6px; padding:2px 7px; z-index:2;">🔍 크게 보기</span>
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

    container.querySelectorAll("[data-card-rail-step]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        stopCardGuideAutoPlay();
        cardGuideMode = "still";
        cardStepIdx = Number(btn.dataset.cardRailStep) || 0;
        renderFocusedCard();
      });
    });

    const splitEl = container.querySelector('[data-hero-split="1"]');
    if (splitEl) {
      const updateOrientation = (w, h) => {
        if (!w || !h) return;
        const isLandscape = w / h >= 1.35;
        splitEl.classList.toggle("is-landscape", isLandscape);
      };
      const animImg = splitEl.querySelector("img[data-guide-anim]");
      if (animImg) {
        if (animImg.complete && animImg.naturalWidth > 0) {
          updateOrientation(animImg.naturalWidth, animImg.naturalHeight);
        } else {
          animImg.addEventListener("load", () => updateOrientation(animImg.naturalWidth, animImg.naturalHeight), { once: true });
        }
      }
      const animVid = splitEl.querySelector("video[data-guide-video]");
      if (animVid) {
        if (animVid.videoWidth > 0) {
          updateOrientation(animVid.videoWidth, animVid.videoHeight);
        } else {
          animVid.addEventListener("loadedmetadata", () => updateOrientation(animVid.videoWidth, animVid.videoHeight), { once: true });
        }
      }
    }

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
        if (e.target.closest('[data-flag-btn="1"], [data-missing-img-save="1"], [data-card-hero-step], [data-card-hero-play], [data-card-hero-mode], [data-card-rail-step]')) return;
        const fc = media ? (media.frameCount || (Array.isArray(media.frames) ? media.frames.length : 1)) : 3;
        const hasHybrid = Boolean(media && (media.video || media.anim));
        const openMode = hasHybrid && cardGuideMode === "anim"
          ? "anim"
          : (fc <= 1 || cardStepIdx >= 0 ? "frame" : "full");
        modals.openExerciseGuideModal(ex, openMode);
      });
    }

    function completeCurrentSet(targetEx = ex, targetRec = rec) {
      const isStretch = isWarmupOrStretch(targetEx);
      const nextSetIdx = targetRec.sets.findIndex(s => !s.done);
      store.markUserInteractedToday();
      targetRec.skipped = false;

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

        if (!isStretch) {
          if (targetRec.isCompleted) {
            if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(targetEx.id);
          } else {
            timerCtrl.start(targetEx.restSec || 60, `${targetEx.name} ${nextSetIdx + 1}세트 후 휴식`, targetEx.id);
          }
        }

        if (targetRec.isCompleted) {
          if (isStretch) {
            modals.directFinishExercise(targetEx, targetRec);
          } else {
            modals.openRpeBottomSheet(targetEx, targetRec);
          }
        } else {
          sync.scheduleAutoPush(800);
          renderFocusedCard();
          renderCardStepBar();
        }
      } else {
        if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(targetEx.id);
        if (isStretch) {
          modals.directFinishExercise(targetEx, targetRec);
        } else {
          modals.openRpeBottomSheet(targetEx, targetRec);
        }
      }
    }

    container.querySelectorAll("[data-card-action]").forEach(el => {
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
          if (!rec.isCompleted) rec.rpe = null;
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
          const activeIdx = rec.sets.findIndex(s => !s.done);
          const curSet = rec.sets[activeIdx !== -1 ? activeIdx : Math.max(0, rec.sets.length - 1)] || {};
          const curReps = curSet.reps || ex.defaultReps || "30초";
          const targetSec = parseTimedSeconds(curReps) || 30;
          const useBi = isBilateralTimedExercise(ex, curReps) && store.state.bilateralWorkTimer !== false;
          workTimerCtrl.reset(targetSec, ex.id, useBi);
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
          const items = store.getTodayRoutineExercises();
          const targetIdx = items.findIndex(x => x.id === altId);
          if (targetIdx !== -1) {
            store.state.todayCardIndex = targetIdx;
            onRenderAll();
            showToast(`🩹 ${items[targetIdx].name}(으)로 이동했습니다.`);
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
        } else if (act === "timer-add") {
          timerCtrl.addSeconds(15);
        } else if (act === "timer-skip") {
          if (typeof timerCtrl.skip === "function") {
            timerCtrl.skip(ex.restSec || 60);
          } else {
            timerCtrl.reset(ex.restSec || 60, ex.id);
          }
          showToast("⏭ 휴식을 스킵했습니다.");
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

    const timerBtn = document.getElementById("timerToggleBtn");
    if (timerBtn) {
      timerBtn.addEventListener("click", () => {
        timerCtrl.toggle(ex.restSec || 60, `${ex.name} 휴식`, ex.id);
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

  function completeActiveTimedSet(exId) {
    const items = store.getTodayRoutineExercises();
    const curEx = items[store.state.todayCardIndex];
    if (!curEx || curEx.id !== exId) return false;
    const rec = store.getRecord(curEx);
    const nextIdx = rec.sets.findIndex(s => !s.done);
    if (nextIdx === -1) return false;
    const isStretch = isWarmupOrStretch(curEx);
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
    if (!isStretch && !rec.isCompleted) {
      timerCtrl.start(curEx.restSec || 60, `${curEx.name} ${nextIdx + 1}세트 후 휴식`, curEx.id);
    }
    const nextReps = (rec.sets[nextIdx + 1] && rec.sets[nextIdx + 1].reps) || curEx.defaultReps || "30초";
    const nextSec = parseTimedSeconds(nextReps);
    if (workTimerCtrl && nextSec) {
      workTimerCtrl.reset(nextSec, curEx.id, isBilateralTimedExercise(curEx, nextReps) && store.state.bilateralWorkTimer !== false);
    }
    if (rec.isCompleted) {
      if (typeof timerCtrl.cancelIfExercise === "function") timerCtrl.cancelIfExercise(curEx.id);
      if (isStretch) modals.directFinishExercise(curEx, rec);
      else modals.openRpeBottomSheet(curEx, rec);
    } else {
      sync.scheduleAutoPush(600);
      renderFocusedCard();
      renderCardStepBar();
    }
    return true;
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
    completeActiveTimedSet
  };
}
