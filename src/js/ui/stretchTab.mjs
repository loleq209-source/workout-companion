/**
 * Dedicated Tab — Stretching, SMR & Mobility Routine Renderer.
 */
import { getKoreanDateTitle, getWorkoutDateStr } from "../date.mjs";
import { getTrainingProfile, renderExerciseThumbHtml } from "../data.mjs";

let editStretchOrderMode = false;

function escStretchHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderStretchTab({ store, sync, modals, uiHistory = null, onRenderAll, onSelectStretchExercise, showToast }) {
  const container = document.getElementById("viewStretchDashboard");
  if (!container) return;

  const state = store.state;
  const items = store.getTodayStretchExercises();
  const isDefaultFallback = typeof store.isUsingDefaultStretchFallback === "function" && store.isUsingDefaultStretchFallback();
  const activeItems = items.filter(ex => !store.getRecord(ex).skipped);
  const doneExercises = activeItems.filter(ex => store.getRecord(ex).isCompleted).length;
  const totalRounds = activeItems.reduce((acc, ex) => acc + store.getRecord(ex).sets.length, 0);
  const doneRounds = activeItems.reduce((acc, ex) => acc + store.getRecord(ex).sets.filter(s => s.done).length, 0);
  const pct = totalRounds > 0 ? Math.round((doneRounds / totalRounds) * 100) : 0;

  let ctaLabel = "🧘 스트레칭 시작하기";
  if (activeItems.length > 0 && doneExercises === activeItems.length) {
    ctaLabel = "🎉 오늘 스트레칭 완료! (다시 보기)";
  } else if (doneRounds > 0) {
    ctaLabel = `▶ 이어서 하기 (${doneExercises}/${activeItems.length})`;
  }

  container.innerHTML = `
    <div class="row-between" style="padding: 4px 4px 0; gap: 8px; flex-wrap: wrap;">
      <div>
        <div style="font-size: 12.5px; color: #38bdf8; font-weight: 800; letter-spacing: 0.4px;">${getKoreanDateTitle(state.sessionDate || getWorkoutDateStr())}</div>
        <div class="title-large">스트레칭 &amp; 이완</div>
      </div>
      <span class="badge badge-cyan tabular-nums" style="font-size: 11px; padding: 5px 10px;">
        🧘 ${doneExercises} / ${activeItems.length} 완료 (${pct}%)
      </span>
    </div>

    <div class="card-surface stretch-hero-card stack-2">
      <div class="row-between" style="gap: 8px; flex-wrap: wrap;">
        <span class="badge badge-cyan">허리·거북목·가동성 케어</span>
        <span class="badge badge-muted" style="font-size: 10px;">RPE · sTSS 집계 제외</span>
      </div>
      <div style="font-size: 13px; color: var(--text-soft); line-height: 1.45;">
        ${
          isDefaultFallback
            ? "💡 배정된 스트레칭이 없어 오늘의 허리·거북목 케어 로테이션 2종을 기본 추천합니다."
            : "💡 오늘 배정된 스트레칭·폼롤러 종목입니다. 근력 피로도에 섞이지 않고 별도로 기록됩니다."
        }
      </div>
      <div class="unified-progress-track" style="height: 6px;">
        <div class="unified-progress-fill" style="width: ${pct}%; background: linear-gradient(90deg, #38bdf8, #22d3ee);"></div>
      </div>
      <button id="stretchCtaBtn" type="button" class="btn-tap btn-primary" style="height: 44px; background: linear-gradient(135deg, #38bdf8, #0ea5e9); color: #09131c;">
        ${ctaLabel}
      </button>
    </div>

    <div class="stack-2" style="margin-top: 2px;">
      <div class="row-between" style="padding: 0 4px;">
        <span style="font-size: 13px; font-weight: 900; color: var(--text-soft);">이완·가동성 종목</span>
        <button id="stretchEditOrderBtn" type="button" class="btn-tap badge ${editStretchOrderMode ? "badge-cyan" : "badge-muted"} dash-tool-chip">
          ${editStretchOrderMode ? "✓ 순서 편집 완료" : "↕ 순서·스킵"}
        </button>
      </div>

      <div id="stretchRoutineList" class="stack-2">
        ${items
          .map((ex, idx) => {
            const rec = store.getRecord(ex);
            const isDone = rec.isCompleted;
            const isSkipped = !!rec.skipped;
            const doneCount = rec.sets.filter(s => s.done).length;
            const totalCount = rec.sets.length;
            const profile = getTrainingProfile(ex);
            const curSet = rec.sets.find(s => !s.done) || rec.sets[0] || {};
            const r = curSet.reps || ex.defaultReps || "30초";
            const specMeta = `🧘 이완 · ${totalCount}라운드 × ${r} · 호흡/전환 ${profile.defaultRestSec}초`;

            let badgeHtml = `<span class="badge badge-cyan">이완 ${totalCount}R</span>`;
            if (isSkipped) {
              badgeHtml = `<span class="badge badge-muted">⏭ 스킵</span>`;
            } else if (isDone) {
              badgeHtml = `<span class="badge badge-lime">완료 · 🧘 이완</span>`;
            } else if (doneCount > 0) {
              badgeHtml = `<span class="badge badge-amber">${doneCount}/${totalCount}라운드</span>`;
            }

            const editControlsHtml = editStretchOrderMode
              ? `
                <div class="dash-edit-actions">
                  <button type="button" class="btn-tap dash-mini-ctrl-btn" data-stretch-move="${idx}" data-dir="-1" ${idx === 0 ? "disabled" : ""} aria-label="위로 이동">▲</button>
                  <button type="button" class="btn-tap dash-mini-ctrl-btn" data-stretch-move="${idx}" data-dir="1" ${idx === items.length - 1 ? "disabled" : ""} aria-label="아래로 이동">▼</button>
                  ${
                    !isDone
                      ? `<button type="button" class="btn-tap dash-mini-ctrl-btn" data-stretch-skip="${idx}" style="${isSkipped ? "border-color:rgba(56,189,248,0.45); color:#38bdf8;" : ""}">${isSkipped ? "↺" : "⏭"}</button>`
                      : ""
                  }
                </div>
              `
              : "";

            return `
              <div class="card-surface row-between dash-card-item stretch-card-item ${isDone ? "done" : ""} ${isSkipped ? "is-skipped" : ""}" data-stretch-idx="${idx}">
                <div class="row-gap" style="gap:9px; min-width:0; flex:1;">
                  <span class="step-chip ${isDone ? "done" : ""}" style="width:26px; height:26px; font-size:11.5px; flex-shrink:0;">${isSkipped ? "⏭" : isDone ? "✓" : idx + 1}</span>
                  ${renderExerciseThumbHtml(ex, "dash")}
                  <div style="min-width:0; flex:1;">
                    <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                      <span style="font-size:14px; font-weight:800; color:${isSkipped ? "var(--text-muted)" : "#ffffff"}; line-height:1.25; ${isSkipped ? "text-decoration:line-through;" : ""}">${escStretchHtml(ex.name)}</span>
                      ${ex.isExtra ? `<span class="badge-extra-mini">⚡ 추가</span>` : ""}
                    </div>
                    <div style="font-size:11px; color:var(--text-muted); margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                      <span style="color:#7dd3fc; font-weight:700;">${specMeta}</span> · ${escStretchHtml(ex.targetMuscle)}
                    </div>
                    ${ex.reason ? `<div class="dash-reason-line" style="color:#7dd3fc;">🎯 ${escStretchHtml(ex.reason)}</div>` : ""}
                  </div>
                </div>
                <div style="flex-shrink:0; margin-left:6px; display:flex; align-items:center; gap:5px;">
                  ${editControlsHtml || badgeHtml}
                  ${ex.isExtra && !isDone ? `<button type="button" class="btn-tap dash-extra-remove-btn" data-stretch-remove-idx="${idx}" aria-label="${escStretchHtml(ex.name)} 삭제" title="추가 스트레칭 삭제">✕</button>` : ""}
                </div>
              </div>
            `;
          })
          .join("")}
      </div>

      <button id="stretchBottomAddBtn" type="button" class="btn-tap btn-secondary" style="height: 42px; width: 100%; border-style: dashed; border-color: rgba(56,189,248,0.45); color: #7dd3fc; font-size: 13px;">
        ➕ 스트레칭·폼롤러 종목 추가 / 교체
      </button>
    </div>
  `;

  document.getElementById("stretchCtaBtn")?.addEventListener("click", () => {
    const firstPending = items.findIndex(e => {
      const r = store.getRecord(e);
      return !r.isCompleted && !r.skipped;
    });
    if (onSelectStretchExercise) {
      onSelectStretchExercise(firstPending !== -1 ? firstPending : 0);
    }
  });

  document.getElementById("stretchEditOrderBtn")?.addEventListener("click", () => {
    editStretchOrderMode = !editStretchOrderMode;
    renderStretchTab({ store, sync, modals, uiHistory, onRenderAll, onSelectStretchExercise, showToast });
  });

  document.getElementById("stretchBottomAddBtn")?.addEventListener("click", () => {
    if (modals && typeof modals.openQuickAddModal === "function") {
      modals.openQuickAddModal(null, { initialMode: "body_map", initialBodyTypeFilter: "stretch", targetScope: "stretch" });
    }
  });

  container.querySelectorAll("[data-stretch-move]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.stretchMove);
      const dir = Number(btn.dataset.dir);
      if (store.reorderTodayRoutineExercise && store.reorderTodayRoutineExercise(idx, dir, "stretch") >= 0) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(400);
        if (onRenderAll) onRenderAll();
      }
    });
  });

  container.querySelectorAll("[data-stretch-skip]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.stretchSkip);
      const res = store.toggleSkipTodayExercise && store.toggleSkipTodayExercise(idx, "stretch");
      if (res) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        if (showToast) {
          showToast(res.skipped ? `⏭ [${res.ex.name}] 오늘 스트레칭에서 스킵되었습니다.` : `↺ [${res.ex.name}] 스킵이 해제되었습니다.`);
        }
      }
    });
  });

  container.querySelectorAll("[data-stretch-remove-idx]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.stretchRemoveIdx);
      const target = items[idx];
      if (store.removeExtraExercise && store.removeExtraExercise(idx, "stretch")) {
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync) sync.scheduleAutoPush(300);
        if (onRenderAll) onRenderAll();
        if (showToast) showToast(`🗑️ [${(target && target.name) || "추가 스트레칭"}] 삭제되었습니다.`);
      }
    });
  });

  container.querySelectorAll(".stretch-card-item").forEach(card => {
    card.addEventListener("click", () => {
      const idx = Number(card.dataset.stretchIdx);
      if (onSelectStretchExercise) onSelectStretchExercise(idx);
    });
  });
}
