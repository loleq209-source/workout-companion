/**
 * Tab 1 — Screen 1: Today Mission Dashboard Renderer.
 */
import { getKoreanDateTitle, getWorkoutDateStr } from "../date.mjs";
import { hasRideMateBridge, openRideMateFromApp } from "../bridge.mjs";
import { findPainAlertAlternative, getTrainingProfile, renderExerciseThumbHtml, escHtml } from "../data.mjs";
import { HOME_PLAN_GOALS, HOME_PLAN_DURATIONS } from "../homePlanEngine.mjs";
import { showActionToast } from "./toast.mjs";

let editOrderMode = false;
const escDashHtml = escHtml;

export function renderDashboard({ store, sync, onRenderAll, onSelectExercise, showToast }) {
  const state = store.state;
  const items = typeof store.getTodayStrengthExercises === "function"
    ? store.getTodayStrengthExercises()
    : store.getTodayRoutineExercises();
  const activeItems = items.filter(ex => !store.getRecord(ex).skipped);
  const totalSets = activeItems.reduce((acc, ex) => acc + store.getRecord(ex).sets.length, 0);
  const doneSets = activeItems.reduce((acc, ex) => acc + store.getRecord(ex).sets.filter(s => s.done).length, 0);
  const doneExercises = activeItems.filter(ex => store.getRecord(ex).isCompleted).length;

  const dateEl = document.getElementById("dashDateTitle");
  if (dateEl) dateEl.textContent = getKoreanDateTitle(state.sessionDate || getWorkoutDateStr());

  // Progress Ring (r = 23, circum = 144.5)
  const circum = 2 * Math.PI * 23;
  const pct = totalSets > 0 ? doneSets / totalSets : 0;
  const ringEl = document.getElementById("dashRingProgress");
  if (ringEl) ringEl.style.strokeDashoffset = String(circum * (1 - pct));
  const ringTextEl = document.getElementById("dashRingText");
  if (ringTextEl) ringTextEl.textContent = `${doneExercises}/${activeItems.length}`;

  // Hero Mission Card (Fixes missing `hero.note` bug!)
  const hero = state.todayRoutine;
  const titleEl = document.getElementById("dashHeroTitle");
  const noteEl = document.getElementById("dashHeroNote");
  const timeEl = document.getElementById("dashHeroTime");
  const badgeEl = document.getElementById("dashHeroBadge");
  if (hero) {
    if (titleEl) titleEl.textContent = hero.title || "오늘의 추천 루틴";
    const noteText =
      hero.note ||
      hero.reason ||
      (hero.focus ? `타깃: ${hero.focus}` : "오늘 컨디션에 맞춘 추천 루틴입니다.");
    if (noteEl) noteEl.textContent = noteText.startsWith("※") ? noteText : `※ ${noteText}`;
    const estMins = typeof store.getStrengthEstimatedMinutes === "function"
      ? store.getStrengthEstimatedMinutes()
      : (hero.estimatedMinutes || 30);
    if (timeEl) timeEl.textContent = `⏱️ 약 ${estMins}분`;
    if (badgeEl) badgeEl.textContent = `⭐ ${hero.mode === "gym" ? "헬스장 머신" : "홈트레이닝"} · ${hero.date || state.sessionDate}`;
  } else {
    if (titleEl) titleEl.textContent = "오늘의 추천 루틴";
    if (noteEl) noteEl.textContent = "※ 오늘 컨디션에 맞춘 기본 홈트 루틴입니다. 위 원클릭 플랜으로 바로 재구성할 수 있습니다.";
    const estMins = typeof store.getStrengthEstimatedMinutes === "function" ? store.getStrengthEstimatedMinutes() : 30;
    if (timeEl) timeEl.textContent = `⏱️ 약 ${estMins}분`;
    if (badgeEl) badgeEl.textContent = `⭐ 홈트레이닝 · ${state.sessionDate || getWorkoutDateStr()}`;
  }

  // Workout Extra Banner (from Drive workout_extra_YYYY-MM-DD.json if present)
  const extraBox = document.getElementById("dashExtraNotice");
  if (extraBox) {
    const extra = state.workoutExtra;
    const extraDate = extra && typeof extra.date === "string" ? extra.date.trim() : "";
    const isCurrentDate = !extraDate || extraDate === String(state.sessionDate || "").trim();
    let extraText = "";
    if (extra && isCurrentDate) {
      if (typeof extra.title === "string" && extra.title.trim()) {
        extraText = extra.title.trim();
      } else if (typeof extra.summary === "string" && extra.summary.trim()) {
        extraText = extra.summary.trim();
      } else if (extra.summary && typeof extra.summary === "object") {
        const s = extra.summary;
        const parts = [];
        if (Number.isFinite(Number(s.completedExercises)) && Number.isFinite(Number(s.totalExercises))) {
          parts.push(`${s.completedExercises}/${s.totalExercises}종목`);
        }
        if (Number.isFinite(Number(s.completedSets)) && Number.isFinite(Number(s.totalSets))) {
          parts.push(`${s.completedSets}/${s.totalSets}세트`);
        }
        extraText = parts.length > 0 ? parts.join(" · ") : (typeof extra.routineTitle === "string" ? extra.routineTitle.trim() : "");
      } else if (typeof extra.note === "string" && extra.note.trim()) {
        extraText = extra.note.trim();
      }
    }
    if (extraText) {
      extraBox.textContent = `🚲 추가 활동 반영: ${extraText}`;
      extraBox.classList.remove("hidden");
    } else {
      extraBox.classList.add("hidden");
    }
  }

  // One-Click Goal-Based Home Workout Plan Bar (v14.11)
  const planBar = document.getElementById("dashHomePlanBar");
  if (planBar && typeof store.applyHomeGoalPlan === "function") {
    const curDur = [15, 30, 45].includes(Number(state.homePlanDurationMin)) ? Number(state.homePlanDurationMin) : 30;
    const activeGoalId = hero && hero.generatedBy === "one_click_plan" ? hero.generatedGoal : null;
    const hasUndo = Boolean(state.homePlanUndoBackup && state.homePlanUndoBackup.date === state.sessionDate);
    const driveAi = state.latestDriveRoutine;
    const canRestoreAi = Boolean(
      driveAi &&
      driveAi.date === state.sessionDate &&
      Array.isArray(driveAi.items) &&
      driveAi.items.length > 0 &&
      (!hero || hero.generatedBy === "one_click_plan" || hero.title !== driveAi.title)
    );
    const activeGoalObj = activeGoalId ? HOME_PLAN_GOALS.find(g => g.id === activeGoalId) : null;

    planBar.innerHTML = `
      <div class="home-plan-top">
        <span class="home-plan-label">⚡ 원클릭 홈트 플랜</span>
        <div class="home-plan-dur-group" role="group" aria-label="운동 시간 선택">
          ${HOME_PLAN_DURATIONS.map(d => `
            <button type="button" class="btn-tap home-plan-dur-btn${curDur === d ? " active" : ""}" data-plan-dur="${d}" aria-pressed="${curDur === d ? "true" : "false"}">${d}분</button>
          `).join("")}
        </div>
      </div>
      <div class="home-plan-goal-grid">
        ${HOME_PLAN_GOALS.map(g => {
          const isAct = activeGoalId === g.id;
          return `<button type="button" class="btn-tap home-plan-goal-btn${isAct ? " active" : ""}" data-plan-goal="${g.id}" aria-pressed="${isAct ? "true" : "false"}" title="${escDashHtml(g.desc)}">${g.icon} ${escDashHtml(g.label)}${isAct ? `<span class="home-plan-shuffle">🎲</span>` : ""}</button>`;
        }).join("")}
      </div>
      ${
        hasUndo || canRestoreAi
          ? `
        <div class="home-plan-status-row" style="gap:8px; flex-wrap:wrap;">
          <span class="home-plan-status-text" style="font-size:11.5px; color:#cbd5e1;">${activeGoalObj ? `${activeGoalObj.icon} ${escDashHtml(activeGoalObj.label)} · ${curDur}분 (재클릭=새 조합)` : (canRestoreAi ? "Drive 원본 AI 추천과 다름" : "커스텀 플랜 적용됨")}</span>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; justify-content:flex-end;">
            ${canRestoreAi ? `<button type="button" id="dashRestoreAiBtn" class="btn-tap home-plan-restore-ai-btn">📥 오늘 AI 추천 복원</button>` : ""}
            ${hasUndo ? `<button type="button" id="dashPlanUndoBtn" class="btn-tap home-plan-undo-btn">↩ 이전 루틴</button>` : ""}
          </div>
        </div>
      `
          : ""
      }
    `;

    planBar.querySelectorAll("[data-plan-dur]").forEach(btn => {
      btn.addEventListener("click", () => {
        const nextDur = Number(btn.dataset.planDur);
        if (typeof store.setHomePlanDuration === "function") store.setHomePlanDuration(nextDur);
        // If a one-click goal plan is already active, immediately re-scale duration while keeping completed items
        if (activeGoalId) {
          const res = store.applyHomeGoalPlan(activeGoalId, nextDur);
          if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
          if (sync) sync.scheduleAutoPush(300);
          if (onRenderAll) onRenderAll();
          showActionToast(`${res.goalIcon} ${res.goalLabel} ${res.durationMin}분으로 조정됨`, "되돌리기", () => {
            if (store.restoreHomePlanUndo()) {
              if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
              if (sync) sync.scheduleAutoPush(300);
              if (onRenderAll) onRenderAll();
              showToast("↩ 이전 루틴으로 복구되었습니다.");
            }
          });
        } else {
          renderDashboard({ store, sync, onRenderAll, onSelectExercise, showToast });
        }
      });
    });

    planBar.querySelectorAll("[data-plan-goal]").forEach(btn => {
      btn.addEventListener("click", () => {
        const goalId = btn.dataset.planGoal;
        const res = store.applyHomeGoalPlan(goalId, curDur);
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        const extraNote = res.keptStrengthCount > 0 ? ` · 완료 ${res.keptStrengthCount}종목 유지` : "";
        const msg = res.isRetap
          ? `🎲 ${res.goalIcon} ${res.goalLabel} ${res.durationMin}분 새 조합 적용${extraNote}`
          : `${res.goalIcon} ${res.goalLabel} ${res.durationMin}분 플랜 생성 완료${extraNote}`;
        showActionToast(msg, "되돌리기", () => {
          if (store.restoreHomePlanUndo()) {
            if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
            if (sync) sync.scheduleAutoPush(300);
            if (onRenderAll) onRenderAll();
            showToast("↩ 이전 루틴으로 복구되었습니다.");
          }
        });
      });
    });

    const heroRestoreBtn = document.getElementById("dashHeroRestoreAiBtn");
    const runRestoreAi = () => {
      if (typeof store.restoreDriveRoutine !== "function") return;
      const res = store.restoreDriveRoutine();
      if (res && res.ok) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        showActionToast(`📥 AI 추천 복원됨: ${res.title}`, "되돌리기", () => {
          if (store.restoreHomePlanUndo()) {
            if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
            if (sync) sync.scheduleAutoPush(300);
            if (onRenderAll) onRenderAll();
            showToast("↩ 이전 플랜으로 돌아갔습니다.");
          }
        });
      }
    };
    const runRestoreUndo = () => {
      if (store.restoreHomePlanUndo()) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        showToast("↩ 이전 루틴으로 복구되었습니다.");
      }
    };

    if (heroRestoreBtn) {
      if (canRestoreAi) {
        heroRestoreBtn.textContent = "📥 오늘 AI 추천으로 돌아가기";
        heroRestoreBtn.classList.remove("hidden");
        heroRestoreBtn.onclick = runRestoreAi;
      } else if (activeGoalId && hasUndo) {
        heroRestoreBtn.textContent = "↩ 이전 루틴(AI 추천)으로 돌아가기";
        heroRestoreBtn.classList.remove("hidden");
        heroRestoreBtn.onclick = runRestoreUndo;
      } else {
        heroRestoreBtn.classList.add("hidden");
        heroRestoreBtn.onclick = null;
      }
    }

    document.getElementById("dashRestoreAiBtn")?.addEventListener("click", runRestoreAi);

    document.getElementById("dashPlanUndoBtn")?.addEventListener("click", runRestoreUndo);
  }

  // Today AI Briefing Card (yesterdayRecap / cyclingGuide / bonusTip)
  const briefingCard = document.getElementById("dashBriefingCard");
  const briefingRows = document.getElementById("dashBriefingRows");
  if (briefingCard && briefingRows && hero) {
    const rows = [];
    if (hero.yesterdayRecap) {
      rows.push(`<div class="ai-briefing-row"><span class="ai-briefing-label">📌 전날 결산</span><span class="ai-briefing-val">${escDashHtml(hero.yesterdayRecap)}</span></div>`);
    }
    if (hero.cyclingGuide) {
      const canJumpRideMate = hasRideMateBridge();
      const jumpBtn = canJumpRideMate
        ? ` <button type="button" id="btnJumpRideMateGuide" style="margin-left:6px;padding:2px 8px;border-radius:6px;border:1px solid rgba(163,230,53,0.45);background:rgba(163,230,53,0.14);color:#bef264;font-size:10.5px;font-weight:700;cursor:pointer;vertical-align:middle;">🚴 RideMate 시작 ›</button>`
        : "";
      rows.push(`<div class="ai-briefing-row"><span class="ai-briefing-label">🚴 오늘 라이딩 가이드</span><span class="ai-briefing-val">${escDashHtml(hero.cyclingGuide)}${jumpBtn}</span></div>`);
    }
    if (hero.bonusTip) {
      rows.push(`<div class="ai-briefing-row"><span class="ai-briefing-label">💡 보조 팁</span><span class="ai-briefing-val">${escDashHtml(hero.bonusTip)}</span></div>`);
    }
    if (rows.length > 0) {
      briefingRows.innerHTML = rows.join("");
      const jumpEl = document.getElementById("btnJumpRideMateGuide");
      if (jumpEl) {
        jumpEl.addEventListener("click", () => {
          openRideMateFromApp(hero.cyclingGuide, store);
        });
      }
      briefingCard.classList.remove("hidden");
    } else {
      briefingRows.innerHTML = "";
      briefingCard.classList.add("hidden");
    }
  } else if (briefingCard) {
    briefingCard.classList.add("hidden");
  }

  // 3-Second Body Condition & Pain Check-In Bar
  const cond = state.bodyCondition || { status: "ok", painAreas: [] };
  const painAreas = Array.isArray(cond.painAreas) ? cond.painAreas : [];
  const statusLbl = document.getElementById("dashConditionStatusLabel");
  if (statusLbl) {
    statusLbl.textContent =
      painAreas.length > 0
        ? `⚠️ ${painAreas.join("·")} 주의 (안전 대체 활성화)`
        : "😊 정상 컨디션";
    statusLbl.style.color = painAreas.length > 0 ? "var(--rose)" : "var(--accent)";
  }
  const chipsWrap = document.getElementById("dashConditionChips");
  if (chipsWrap) {
    chipsWrap.querySelectorAll(".condition-chip").forEach(btn => {
      const c = btn.dataset.cond;
      btn.classList.remove("active-ok", "active-pain");
      if (c === "ok") {
        if (painAreas.length === 0) btn.classList.add("active-ok");
      } else if (painAreas.includes(c)) {
        btn.classList.add("active-pain");
      }
      btn.onclick = () => {
        if (c === "ok") {
          store.setBodyCondition([]);
          showToast("😊 정상 컨디션으로 체크되었습니다.");
        } else {
          const next = painAreas.includes(c)
            ? painAreas.filter(p => p !== c)
            : [...painAreas, c];
          store.setBodyCondition(next);
          showToast(
            next.length > 0
              ? `🩺 [${next.join("·")}] 주의 부위 기록 & 안전 대체 연동됨`
              : "😊 정상 컨디션으로 체크되었습니다."
          );
        }
        if (onRenderAll) onRenderAll();
        if (sync) sync.pushToGoogleDrive(true);
      };
    });
  }

  // Bulk Pain Replacement Button ("🩹 허리 부담 종목 N개 한 번에 대체하기")
  const bulkPainBtn = document.getElementById("dashBulkPainBtn");
  if (bulkPainBtn) {
    const painMatchCount = painAreas.length > 0
      ? items.filter(ex => !store.getRecord(ex).isCompleted && Boolean(findPainAlertAlternative(ex, painAreas))).length
      : 0;
    if (painMatchCount > 0) {
      bulkPainBtn.textContent = `🩹 ${painAreas.join("·")} 부담 종목 ${painMatchCount}개 한 번에 대체하기`;
      bulkPainBtn.classList.remove("hidden");
      bulkPainBtn.onclick = () => {
        const replaced = store.bulkReplacePainExercises(painAreas, "strength");
        if (replaced > 0) {
          if (sync) sync.scheduleAutoPush(300);
          if (onRenderAll) onRenderAll();
          if (showToast) showToast(`🩹 ${replaced}개 종목을 안전한 대체 운동으로 일괄 전환했습니다!`);
        }
      };
    } else {
      bulkPainBtn.classList.add("hidden");
    }
  }

  // Screen 1 Routine Mode Conversion Toggle ("🔄 헬스 기구로 변환" / "🔄 홈트로 변환")
  const modeSwapBtn = document.getElementById("dashModeSwapBtn");
  if (modeSwapBtn) {
    const curEffMode = store.getRoutineEffectiveMode ? store.getRoutineEffectiveMode() : "home";
    const isGymMode = curEffMode === "gym";
    modeSwapBtn.textContent = isGymMode ? "🔄 홈트로 변환" : "🔄 헬스 기구로 변환";
    modeSwapBtn.classList.toggle("badge-lime", isGymMode);
    modeSwapBtn.classList.toggle("badge-muted", !isGymMode);
  }

  // Screen 1 Quick Mode Compression Toggle ("⚡ 2세트 퀵" / "↩ 원래 볼륨 복구")
  const quickModeBtn = document.getElementById("dashQuickModeBtn");
  if (quickModeBtn && typeof store.isQuickModeActive === "function") {
    const isQuick = store.isQuickModeActive();
    quickModeBtn.textContent = isQuick ? "↩ 원래 볼륨 복구" : "⚡ 2세트 퀵";
    quickModeBtn.classList.toggle("badge-amber", isQuick);
    quickModeBtn.classList.toggle("badge-muted", !isQuick);
  }

  // Edit Order / Skip Mode Toggle
  const editOrderBtn = document.getElementById("dashEditOrderBtn");
  if (editOrderBtn) {
    editOrderBtn.textContent = editOrderMode ? "✓ 순서 편집 완료" : "↕ 순서·관리";
    editOrderBtn.classList.toggle("badge-lime", editOrderMode);
    editOrderBtn.classList.toggle("badge-muted", !editOrderMode);
    editOrderBtn.onclick = () => {
      editOrderMode = !editOrderMode;
      renderDashboard({ store, sync, onRenderAll, onSelectExercise, showToast });
    };
  }

  // CTA Button text
  const ctaBtn = document.getElementById("dashCtaBtn");
  if (ctaBtn) {
    if (doneExercises === activeItems.length && activeItems.length > 0) {
      ctaBtn.textContent = "🎉 오늘 미션 완료! (다시 보기)";
    } else if (doneSets > 0) {
      ctaBtn.textContent = `▶ 이어서 하기 (${doneExercises}/${activeItems.length})`;
    } else {
      ctaBtn.textContent = "▶ 운동 시작하기";
    }
  }

  const summaryEl = document.getElementById("dashStatusSummary");
  if (summaryEl) summaryEl.textContent = `${doneExercises} / ${activeItems.length} 완료`;
  const reportBtn = document.getElementById("dashReportBtn");
  if (reportBtn) {
    const showReport = activeItems.length > 0 && (doneSets > 0 || doneExercises > 0);
    reportBtn.classList.toggle("hidden", !showReport);
    reportBtn.textContent = doneExercises >= activeItems.length ? "📊 완료 리포트" : "📊 중간 리포트";
  }

  // Checklist Items
  const listContainer = document.getElementById("dashRoutineList");
  if (!listContainer) return;

  listContainer.innerHTML = items
    .map((ex, idx) => {
      const rec = store.getRecord(ex);
      const isDone = rec.isCompleted;
      const isSkipped = !!rec.skipped;
      const doneSetCount = rec.sets.filter(s => s.done).length;
      const totalSetCount = rec.sets.length;
      const profile = getTrainingProfile(ex);
      const curSet = rec.sets.find(s => !s.done) || rec.sets[0] || {};
      const w = profile.usesWeight && curSet.weightKg != null ? curSet.weightKg : profile.usesWeight ? (ex.defaultWeightKg || 0) : 0;
      const r = curSet.reps || ex.defaultReps || (profile.isStretch ? "30초" : "10회");
      const restSec = profile.defaultRestSec;
      const specMeta = profile.isStretch
        ? `🧘 이완 · ${totalSetCount}라운드 × ${r} · 호흡/전환 ${restSec}초`
        : `${w > 0 ? `${w}kg · ` : ""}${totalSetCount}세트 × ${r} · 휴식 ${restSec}초`;
      const painAlt = !isDone && !isSkipped ? findPainAlertAlternative(ex, painAreas) : null;

      let badgeHtml = "";
      if (isSkipped) {
        badgeHtml = `<span class="badge badge-muted">⏭ 스킵</span>`;
      } else if (isDone) {
        badgeHtml = profile.isStretch
          ? `<span class="badge badge-cyan">완료 · 🧘 이완</span>`
          : `<span class="badge badge-lime">완료${rec.rpe ? ` · RPE ${rec.rpe}` : ""}</span>`;
      } else if (doneSetCount > 0) {
        badgeHtml = `<span class="badge badge-amber">${doneSetCount}/${totalSetCount}${profile.unitLabel}</span>`;
      } else {
        badgeHtml = `<span class="badge ${profile.isStretch ? "badge-cyan" : "badge-muted"}">${profile.isStretch ? `이완 ${totalSetCount}R` : `${totalSetCount}세트`}</span>`;
      }

      const editControlsHtml = editOrderMode
        ? `
          <div class="dash-edit-actions">
            <button type="button" class="btn-tap dash-mini-ctrl-btn" data-dash-move="${idx}" data-dir="-1" ${idx === 0 ? "disabled" : ""} aria-label="위로 이동">▲</button>
            <button type="button" class="btn-tap dash-mini-ctrl-btn" data-dash-move="${idx}" data-dir="1" ${idx === items.length - 1 ? "disabled" : ""} aria-label="아래로 이동">▼</button>
            ${
              !isDone
                ? `<button type="button" class="btn-tap dash-mini-ctrl-btn" data-dash-skip="${idx}" style="${isSkipped ? "border-color:rgba(163,230,53,0.45); color:var(--accent);" : ""}">${isSkipped ? "↺" : "⏭"}</button>`
                : ""
            }
          </div>
        `
        : "";

      return `
        <div class="card-surface row-between dash-card-item ${isDone ? "done" : ""} ${isSkipped ? "is-skipped" : ""}" data-dash-idx="${idx}">
          <div class="row-gap" style="gap:9px; min-width:0; flex:1;">
            <span class="step-chip ${isDone ? "done" : ""}" style="width:26px; height:26px; font-size:11.5px; flex-shrink:0;">${isSkipped ? "⏭" : isDone ? "✓" : idx + 1}</span>
            ${renderExerciseThumbHtml(ex, "dash")}
            <div style="min-width:0; flex:1;">
              <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                <span style="font-size:14px; font-weight:800; color:${isSkipped ? "var(--text-muted)" : "#ffffff"}; line-height:1.25; ${isSkipped ? "text-decoration:line-through;" : ""}">${escDashHtml(ex.name)}</span>
                ${ex.isProgression && ex.progressionBadge ? `<span class="badge badge-amber" style="font-size:9.5px; padding:1px 6px;">${escDashHtml(ex.progressionBadge)}</span>` : ""}
                ${ex.targetRpe ? `<span class="badge badge-cyan" style="font-size:9.5px; padding:1px 6px;">목표 RPE ${escDashHtml(ex.targetRpe)}</span>` : ""}
                ${ex.isExtra ? `<span class="badge-extra-mini">⚡ 추가</span>` : ""}
              </div>
              <div style="font-size:11px; color:var(--text-muted); margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                <span style="color:var(--accent); font-weight:700;">${escDashHtml(specMeta)}</span> · ${escDashHtml(ex.targetMuscle)}
              </div>
              ${ex.reason ? `<div class="dash-reason-line">🎯 ${escDashHtml(ex.reason)}</div>` : ""}
              ${
                painAlt
                  ? `<button type="button" class="btn-tap dash-pain-alert-btn" data-dash-alt-idx="${idx}" data-alt-id="${escDashHtml(painAlt.altId)}">🩹 ${escDashHtml(painAlt.matchedArea)} 주의 · 원탭 대체 → ${escDashHtml(painAlt.altName.replace(/^[0-9]+kg\s*/, ""))}</button>`
                  : ""
              }
            </div>
          </div>
          <div style="flex-shrink:0; margin-left:6px; display:flex; align-items:center; gap:5px;">
            ${editControlsHtml || badgeHtml}
            ${ex.isExtra && !isDone ? `<button type="button" class="btn-tap dash-extra-remove-btn" data-dash-remove-idx="${idx}" aria-label="${escDashHtml(ex.name)} 삭제" title="추가 운동 삭제">✕</button>` : ""}
          </div>
        </div>
      `;
    })
    .join("");

  listContainer.querySelectorAll("[data-dash-move]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.dashMove);
      const dir = Number(btn.dataset.dir);
      if (store.reorderTodayRoutineExercise && store.reorderTodayRoutineExercise(idx, dir, "strength") >= 0) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(400);
        if (onRenderAll) onRenderAll();
      }
    });
  });

  listContainer.querySelectorAll("[data-dash-skip]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.dashSkip);
      const res = store.toggleSkipTodayExercise && store.toggleSkipTodayExercise(idx, "strength");
      if (res) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        if (showToast) {
          showToast(res.skipped ? `⏭ [${res.ex.name}] 오늘 루틴에서 스킵되었습니다.` : `↺ [${res.ex.name}] 스킵이 해제되었습니다.`);
        }
      }
    });
  });

  listContainer.querySelectorAll(".dash-extra-remove-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.dashRemoveIdx);
      const target = (typeof store.getTodayStrengthExercises === "function" ? store.getTodayStrengthExercises() : store.getTodayRoutineExercises())[idx];
      if (store.removeExtraExercise && store.removeExtraExercise(idx, "strength")) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        if (showToast) showToast(`🗑️ [${(target && target.name) || "추가 운동"}] 삭제되었습니다.`);
      }
    });
  });

  listContainer.querySelectorAll(".dash-pain-alert-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.dashAltIdx);
      const altId = btn.dataset.altId;
      if (store.replaceTodayRoutineExercise(idx, altId, "pain", "strength")) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        const replaced = (typeof store.getTodayStrengthExercises === "function" ? store.getTodayStrengthExercises() : store.getTodayRoutineExercises())[idx];
        if (showToast) showToast(`🩹 ${(replaced && replaced.name) || altId}(으)로 안전 대체되었습니다.`);
      }
    });
  });

  listContainer.querySelectorAll(".dash-card-item").forEach(card => {
    card.addEventListener("click", () => onSelectExercise(Number(card.dataset.dashIdx)));
  });
}
