/**
 * Modals controller: RPE Bottom Sheet, Rich 3-Step Guide & Frame Player Modal, and Custom Exercise Modal.
 */
import { ENRICHED_DB, getGuideMedia, isWarmupOrStretch, parseTimedSeconds, isBilateralTimedExercise, getAllExercises, findPainAlertAlternative, getExerciseEffect, getTrainingProfile, resolveAssetBase, summarizeBreathFlow, hasDistinctTipText, resolveStrengthCompletionRpe, getIntensityMeta, getAnimationTimingProfile, getAnimationKindLabel, escHtml } from "../data.mjs";
import {
  renderAnimProgressBarHtml,
  renderAnimControlsHtml,
  renderSlowMoLayerStackHtml,
  formatAnimBadgeText,
  startAnimPhaseSync,
  stopAnimPhaseSync,
  getAnimElapsedMs
} from "./animPlayer.mjs";
import { getTodayStr, getWorkoutDateStr } from "../date.mjs";
import { getSwapCandidates } from "../swapEngine.mjs";
import { EXTRA_MODES, getVolumePresetsForExercise, recommendExtraExercises, recommendExercisesByMuscleRegion } from "../recommendEngine.mjs";
import { MUSCLE_REGIONS, BODY_MAP_PICKER_ORDER, REGION_ELLIPSES, buildTodayReportData } from "../muscleMap.mjs";
import { openRideMateFromApp } from "../bridge.mjs";
import { renderCompletionReportModal, buildReportCopyText } from "./report.mjs";
import {
  renderFlagButtonHtml,
  bindFlagGestureButtons,
  syncFlagButtonsInDom,
  activateMissingImagePlaceholder,
  attachMediaErrorDetector
} from "./flagButton.mjs";
import { showActionToast } from "./toast.mjs";

export function createModalController({ store, sync, timerCtrl = null, workTimerCtrl = null, uiHistory = null, onRenderAll, showToast }) {
  let pendingRpeExerciseId = null;
  let guidePlayTimer = null;
  let guideViewMode = "anim"; // "anim" | "full" | "frame"
  let guideFrameIdx = 0; // 0 | 1 | 2
  let guidePlaying = false;
  let guideAnimSpeed = 1;
  let guideAnimPaused = false;
  let guideAnimResumeMs = 0;
  let activeGuideEx = null;
  let swapTargetIdx = 0;
  let swapScope = "strength";
  let swapTabMode = "home";
  let swapReason = "variation";
  let swapReasonManual = false;
  let quickAddRecMode = "body_map";
  let quickAddSelectedRegion = "chest";
  let quickAddBodyTypeFilter = "all"; // "all" | "strength" | "stretch"
  let quickAddTargetScope = null; // null | "strength" | "stretch"
  let quickAddSearchQuery = "";
  let quickAddSelectedId = null;
  let quickAddSelectedReason = "부위 그림 선택";
  let quickAddActivePreset = "default";

  function stopGuideAutoPlay() {
    if (guidePlayTimer) {
      clearInterval(guidePlayTimer);
      guidePlayTimer = null;
    }
    guidePlaying = false;
  }

  function closeGuideModal(fromPopState = false, syncHistory = true) {
    stopGuideAutoPlay();
    stopAnimPhaseSync("modal");
    guideAnimPaused = false;
    guideAnimResumeMs = 0;
    activeGuideEx = null;
    const modal = document.getElementById("zoomModal");
    if (modal) {
      modal.querySelectorAll("video[data-guide-video]").forEach(v => {
        try { v.pause(); } catch (e) {}
      });
    }
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (syncHistory && wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("zoomModal");
      else uiHistory.pop("zoomModal");
    }
  }

  function renderGuideModalBody() {
    const ex = activeGuideEx;
    const body = document.getElementById("zoomModalBody");
    const titleEl = document.getElementById("zoomModalTitle");
    const flagSlot = document.getElementById("zoomModalFlagSlot");
    if (!ex || !body) return;

    const enriched = ENRICHED_DB[ex.id] || null;
    const media = getGuideMedia(ex.id);
    const isCustomEx = String(ex.id || "").startsWith("custom_");
    const rec = store.getRecord(ex);
    const lastRec = store.getLastRecord(ex.id, ex.name);
    const phases = enriched && Array.isArray(enriched.phases) ? enriched.phases : [];
    const frameCount = media ? (media.frameCount || (Array.isArray(media.frames) ? media.frames.length : 1)) : 0;
    const hasHybridAnim = Boolean(media && (media.video || media.anim));
    if (frameCount > 0 && guideFrameIdx >= frameCount) guideFrameIdx = 0;
    if (guideViewMode === "anim" && !hasHybridAnim) {
      guideViewMode = frameCount <= 1 ? "frame" : "full";
    }
    if (frameCount === 1 && guideViewMode === "full") guideViewMode = "frame";
    const activePhase = phases[guideFrameIdx] || null;

    if (titleEl) {
      titleEl.textContent = `${ex.name}`;
    }

    const isAnimMode = guideViewMode === "anim" && hasHybridAnim;
    const isStretchExModal = isWarmupOrStretch(ex);
    const modalAnimProfile = isAnimMode && frameCount > 1 ? getAnimationTimingProfile(ex.id, frameCount, enriched) : null;
    const useModalSlowStack = isAnimMode && !media.video && (guideAnimSpeed < 1 || guideAnimPaused) && frameCount > 1;
    const modalInitBadge = modalAnimProfile
      ? formatAnimBadgeText({
          phaseIdx: 0,
          frameCount,
          phases,
          speed: guideAnimSpeed,
          paused: guideAnimPaused,
          kindLabel: getAnimationKindLabel(modalAnimProfile.kind)
        })
      : "🎞️ 애니메이션";
    const currentMediaSrc = media
      ? isAnimMode
        ? (media.video || media.anim || media.full)
        : guideViewMode === "full" && frameCount > 1
          ? media.full
          : media.frames[guideFrameIdx] || media.full
      : null;

    if (flagSlot) {
      flagSlot.innerHTML = renderFlagButtonHtml(ex, store.issueReports, {
        id: "zoomModalFlagBtn",
        screen: "detail_modal",
        imageUrlOrPath: (media && media.full) || currentMediaSrc || ""
      });
      bindFlagGestureButtons(flagSlot, {
        issueStore: store.issueReports,
        resolveExercise: () => activeGuideEx,
        modals: { openIssueReportModal },
        sync,
        showActionToast,
        showToast
      });
    }

    const pref = rec.preference;

    const zoomMediaInner = isAnimMode
      ? media.video
        ? `<video data-guide-video="1" data-fallback-anim="${escHtml(media.anim || media.full)}" data-fallback-full="${escHtml(media.full)}" src="${escHtml(media.video)}" poster="${escHtml(media.frames[0] || media.full)}" autoplay loop muted playsinline preload="metadata" style="width:100%; height:100%; object-fit:contain; display:block; background:#15181c;"></video>
           <span class="hero-step-badge" data-anim-phase-badge="1">🎬 AI 영상</span>`
        : `${
            useModalSlowStack
              ? renderSlowMoLayerStackHtml(media, ex.name)
              : `<img data-ex-media-img="1" data-guide-anim="1" data-fallback-full="${escHtml(media.full)}" src="${escHtml(media.anim)}?v=1458" alt="${escHtml(ex.name)} 애니메이션 가이드" loading="eager" style="width:100%; height:100%; object-fit:contain; display:block; background:#15181c;">`
          }
           <span class="hero-step-badge" data-anim-phase-badge="1">${escHtml(modalInitBadge)}</span>
           ${frameCount > 1 ? renderAnimControlsHtml({ speed: guideAnimSpeed, paused: guideAnimPaused, speedAttr: 'data-gm-action="toggle-speed"', pauseAttr: 'data-gm-action="toggle-anim-pause"' }) : ""}
           ${modalAnimProfile ? renderAnimProgressBarHtml(modalAnimProfile, { isStretch: isStretchExModal }) : ""}`
      : `<img data-ex-media-img="1" src="${escHtml(currentMediaSrc)}" alt="${escHtml(ex.name)}" style="width:100%; height:100%; object-fit:contain; display:block; background:#15181c;">
         <span style="position:absolute; top:8px; left:8px; background:rgba(0,0,0,0.78); color:var(--accent); border:1px solid rgba(163,230,53,0.35); border-radius:8px; padding:2px 8px; font-size:10.5px; font-weight:800;">
           ${frameCount <= 1 ? (activePhase ? `1단계 · ${escHtml(activePhase.title)}` : "핵심 자세") : guideViewMode === "full" ? `전체 ${frameCount}컷 보기` : `${guideFrameIdx + 1}/${frameCount}단계${activePhase ? ` · ${escHtml(activePhase.title)}` : ""}`}
         </span>`;

    const zoomBarCols = (hasHybridAnim ? 1 : 0) + (frameCount > 1 ? 1 + frameCount : (hasHybridAnim && frameCount === 1 ? 1 : 0));

    body.innerHTML = `
      ${
        currentMediaSrc
          ? `
        <div style="background:#15181c; border:1px solid var(--border); border-radius:14px; overflow:hidden;">
          <div id="zoomGuideMediaBox" style="position:relative; width:100%; ${guideViewMode === "full" && frameCount >= 5 ? "height:min(240px, 28vh); min-height:150px;" : "height:min(340px, 40vh); min-height:210px;"} background:#15181c; display:flex; align-items:center; justify-content:center;">
            ${zoomMediaInner}
          </div>
          ${
            frameCount > 1 || hasHybridAnim
              ? `
          <div class="zoom-bar-row${frameCount >= 5 ? " is-wrap" : ""}" style="${frameCount >= 5 ? "display:flex; flex-wrap:wrap; gap:5px;" : `display:grid; grid-template-columns:repeat(${zoomBarCols}, 1fr)${frameCount > 1 ? " auto" : ""}; gap:5px;`} padding:8px; background:var(--card-2); border-top:1px solid var(--border);">
            ${hasHybridAnim ? `<button type="button" data-gm-action="view-anim" class="btn-tap ${guideViewMode === "anim" ? "badge-lime" : "badge-muted"}" style="height:30px; padding:0 9px; border-radius:8px; font-size:11px; justify-content:center; ${frameCount >= 5 ? "flex:1 0 auto;" : ""}">애니메이션</button>` : ""}
            ${frameCount > 1 ? `<button type="button" data-gm-action="view-full" class="btn-tap ${guideViewMode === "full" ? "badge-lime" : "badge-muted"}" style="height:30px; padding:0 9px; border-radius:8px; font-size:11px; justify-content:center; ${frameCount >= 5 ? "flex:1 0 auto;" : ""}">${frameCount}컷 보기</button>` : (hasHybridAnim ? `<button type="button" data-gm-action="view-frame" data-step="0" class="btn-tap ${guideViewMode === "frame" ? "badge-lime" : "badge-muted"}" style="height:30px; padding:0 9px; border-radius:8px; font-size:11px; justify-content:center;">정지컷</button>` : "")}
            ${frameCount > 1 ? Array.from({ length: frameCount }, (_, i) => `
              <button type="button" data-gm-action="view-frame" data-step="${i}" class="btn-tap ${guideViewMode === "frame" && guideFrameIdx === i ? "badge-lime" : "badge-muted"}" style="height:30px; padding:0 7px; border-radius:8px; font-size:11px; justify-content:center; ${frameCount >= 5 ? "flex:1 0 38px;" : ""}">${i + 1}${frameCount >= 5 ? "컷" : "단계"}</button>
            `).join("") : ""}
            ${frameCount > 1 ? `<button type="button" data-gm-action="toggle-play" class="btn-tap ${guidePlaying ? "badge-amber" : "badge-muted"}" style="height:30px; padding:0 10px; border-radius:8px; font-size:11px;">${guidePlaying ? "⏸" : "▶"}</button>` : ""}
          </div>
          `
              : ""
          }
        </div>
      `
          : (!isCustomEx ? `<div id="zoomGuideMediaBox" style="background:#000; border:1px solid var(--border); border-radius:14px; overflow:hidden; min-height:170px;"></div>` : "")
      }

      ${(() => {
        const profile = getTrainingProfile(ex);
        const modalTempo = (enriched && enriched.tempo) || ex.tempo || "";
        const modalBreath = summarizeBreathFlow(phases);
        const doCue = enriched && enriched.doCue ? enriched.doCue : "";
        const dontCue = enriched && enriched.dontCue ? enriched.dontCue : "";
        const showExtraTip = hasDistinctTipText(ex.tips, doCue, dontCue);
        return `
      <div class="modal-tag-summary">
        <div class="row-between" style="flex-wrap:wrap; gap:6px;">
          <div class="row-gap" style="flex-wrap:wrap; gap:5px; min-width:0; flex:1;">
            <span class="badge badge-muted">${escHtml(ex.equipment || "맨몸/소도구")}</span>
            <span class="badge badge-lime">${escHtml(ex.targetMuscle || "전신")}</span>
            ${lastRec ? `<span class="badge badge-purple">최근 ${escHtml(lastRec.date.slice(5))}${profile.usesRpe ? ` · RPE ${escHtml(lastRec.data.rpe ?? "-")}` : " · 이완 완료"}</span>` : ""}
          </div>
          <div class="row-gap" style="gap:4px; flex-shrink:0;">
            <button type="button" data-gm-action="set-pref" data-pref="like" class="btn-tap badge ${pref === "like" ? "badge-lime" : "badge-muted"}" style="padding:3px 7px;">⭐ 선호</button>
            <button type="button" data-gm-action="set-pref" data-pref="dislike" class="btn-tap badge ${pref === "dislike" ? "badge-rose" : "badge-muted"}" style="padding:3px 7px;">⚠️ 비선호</button>
          </div>
        </div>
        <div class="card-effect-pill" style="margin-top:0;">💡 <span>${escHtml(getExerciseEffect(ex))}</span></div>
      </div>

      ${
        phases.length > 0
          ? `
        <div class="card-briefing-box${isStretchExModal ? " is-stretch-briefing" : ""}">
          <div class="card-briefing-list${phases.length >= 5 ? " is-compact-grid" : ""}">
            ${phases
              .map(
                (p, i) => `
              <div class="modal-briefing-step ${guideViewMode === "frame" && guideFrameIdx === i ? "active" : ""}">
                <strong>${p.step || i + 1}. [${escHtml(p.title)}]</strong>
                <span>${escHtml(p.cue)}</span>
              </div>
            `
              )
              .join("")}
          </div>
          ${
            modalBreath || modalTempo
              ? `<div class="card-briefing-meta">${modalBreath ? `<span>💨 호흡: ${escHtml(modalBreath)}</span>` : ""}${modalBreath && modalTempo ? " · " : ""}${modalTempo ? `<span style="white-space:nowrap;">${profile.isStretch ? "🌬️" : "⏱"} ${escHtml(modalTempo)}</span>` : ""}</div>`
              : ""
          }
        </div>
      `
          : `
        <div style="background:var(--card-2); border:1px solid var(--border); border-radius:12px; padding:10px; font-size:12px; color:var(--text-soft); line-height:1.45;" class="stack-1">
          <div><strong style="color:#fff;">준비:</strong> ${escHtml(ex.prep || "올바른 자세를 잡습니다.")}</div>
          ${(ex.steps || []).map((st, i) => `<div><strong>${i + 1}.</strong> ${escHtml(st)}</div>`).join("")}
        </div>
      `
      }

      ${
        dontCue || showExtraTip || (phases.length === 0 && doCue)
          ? `
        <div style="background:var(--card-2); border:1px solid var(--border); border-radius:12px; padding:9px 11px; font-size:13px; line-height:1.45;" class="stack-1">
          ${phases.length === 0 && doCue ? `<div><strong style="color:var(--accent);">⭕ 핵심:</strong> <span style="color:var(--text-soft);">${escHtml(doCue)}</span></div>` : ""}
          ${dontCue ? `<div><strong style="color:var(--rose);">❌ 주의:</strong> <span style="color:var(--text-soft);">${escHtml(dontCue)}</span></div>` : ""}
          ${showExtraTip ? `<div style="color:var(--text-muted); margin-top:2px;">💡 ${escHtml(ex.tips)}</div>` : ""}
        </div>
      `
          : ""
      }`;
      })()}

      <button type="button" data-gm-action="jump-today" class="btn-tap btn-primary" style="height:40px; font-size:13px;">
        🎯 오늘 미션으로 이동 / 추가
      </button>
    `;

    const zoomMediaBox = document.getElementById("zoomGuideMediaBox");
    if (isAnimMode && !media.video && frameCount > 1 && zoomMediaBox) {
      const startMs = guideAnimResumeMs;
      guideAnimResumeMs = 0;
      startAnimPhaseSync({
        scopeKey: "modal",
        containerEl: zoomMediaBox,
        stepListEl: body.querySelector(".card-briefing-list"),
        stepSelector: ".modal-briefing-step",
        exId: ex.id,
        frameCount,
        phases,
        enriched,
        speed: guideAnimSpeed,
        paused: guideAnimPaused,
        initialElapsedMs: startMs
      });
    } else {
      stopAnimPhaseSync("modal");
    }
    if (zoomMediaBox) {
      if (currentMediaSrc) {
        attachMediaErrorDetector(zoomMediaBox, {
          ex,
          screen: "detail_modal",
          store,
          issueStore: store.issueReports,
          sync,
          modals: { openIssueReportModal },
          showToast,
          includeCornerFlag: false
        });
      } else if (!isCustomEx) {
        activateMissingImagePlaceholder(zoomMediaBox, {
          ex,
          screen: "detail_modal",
          imageUrlOrPath: "",
          reasonText: "운동 이미지 리소스 매핑이 누락되었습니다",
          store,
          issueStore: store.issueReports,
          sync,
          modals: { openIssueReportModal },
          showToast,
          includeCornerFlag: false
        });
      }
    }

    body.querySelectorAll("[data-gm-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.gmAction;
        if (act === "view-anim") {
          stopGuideAutoPlay();
          guideAnimPaused = false;
          guideAnimResumeMs = 0;
          guideViewMode = "anim";
          renderGuideModalBody();
        } else if (act === "toggle-speed") {
          guideAnimResumeMs = getAnimElapsedMs("modal");
          guideAnimSpeed = guideAnimSpeed < 1 ? 1 : 0.5;
          renderGuideModalBody();
        } else if (act === "toggle-anim-pause") {
          guideAnimResumeMs = getAnimElapsedMs("modal");
          guideAnimPaused = !guideAnimPaused;
          renderGuideModalBody();
        } else if (act === "view-full") {
          stopGuideAutoPlay();
          stopAnimPhaseSync("modal");
          guideAnimPaused = false;
          guideAnimResumeMs = 0;
          guideViewMode = "full";
          renderGuideModalBody();
        } else if (act === "view-frame") {
          stopGuideAutoPlay();
          stopAnimPhaseSync("modal");
          guideAnimPaused = false;
          guideAnimResumeMs = 0;
          guideViewMode = "frame";
          guideFrameIdx = Number(btn.dataset.step) || 0;
          renderGuideModalBody();
        } else if (act === "toggle-play") {
          if (guidePlaying) {
            stopGuideAutoPlay();
            renderGuideModalBody();
          } else {
            guideViewMode = "frame";
            guidePlaying = true;
            renderGuideModalBody();
            guidePlayTimer = setInterval(() => {
              if (!activeGuideEx) {
                stopGuideAutoPlay();
                return;
              }
              const curMedia = getGuideMedia(activeGuideEx.id);
              const total = (curMedia && curMedia.frames && curMedia.frames.length) || 3;
              guideFrameIdx = (guideFrameIdx + 1) % total;
              renderGuideModalBody();
            }, 1400);
          }
        } else if (act === "set-pref") {
          const val = btn.dataset.pref;
          store.setExercisePreference(ex.id, rec.preference === val ? null : val);
          sync.pushToGoogleDrive(true);
          renderGuideModalBody();
          onRenderAll();
        } else if (act === "jump-today") {
          const isStretchEx = isWarmupOrStretch(ex);
          const nextTab = isStretchEx ? "stretch" : "today";
          const nextScope = isStretchEx ? "stretch" : "strength";
          const targetIdx = store.addExerciseToTodayRoutine(ex.id, { scope: nextScope });
          if (targetIdx >= 0) {
            const prevTab = store.state.activeTab;
            const prevScreen = isStretchEx ? store.state.stretchScreen : store.state.todayScreen;
            const needPushCard = prevScreen !== "card" || prevTab !== nextTab;
            if (needPushCard && uiHistory) {
              closeGuideModal(false, false);
              if (prevTab !== nextTab) uiHistory.clearTag("tab");
              uiHistory.replace("zoomModal", "card");
            } else {
              closeGuideModal();
            }
            store.state.activeTab = nextTab;
            store.state.cardScope = nextScope;
            if (isStretchEx) {
              store.state.stretchScreen = "card";
              store.state.stretchCardIndex = targetIdx;
            } else {
              store.state.todayScreen = "card";
              store.state.todayCardIndex = targetIdx;
            }
            store.persistState();
            sync.scheduleAutoPush(600);
            onRenderAll();
            showToast(`🎯 [${ex.name}] 카드로 이동합니다.`);
          } else {
            closeGuideModal();
            showToast("해당 종목을 오늘 루틴에 추가하지 못했습니다.");
          }
        }
      });
    });
  }

  function openExerciseGuideModal(ex, initialMode = "anim") {
    if (!ex) return;
    stopGuideAutoPlay();
    stopAnimPhaseSync("modal");
    guideAnimSpeed = 1;
    guideAnimPaused = false;
    guideAnimResumeMs = 0;
    activeGuideEx = ex;
    const media = getGuideMedia(ex.id);
    const hasHybrid = Boolean(media && (media.video || media.anim));
    guideViewMode = initialMode === "anim" && !hasHybrid ? "full" : initialMode;
    guideFrameIdx = 0;
    const modal = document.getElementById("zoomModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("zoomModal");
    }
    renderGuideModalBody();
  }

  function directFinishExercise(ex, rec) {
    const stretch = isWarmupOrStretch(ex);
    if (timerCtrl && typeof timerCtrl.cancelIfExercise === "function") {
      timerCtrl.cancelIfExercise(ex.id);
    }
    if (workTimerCtrl && workTimerCtrl.workTimer && workTimerCtrl.workTimer.exerciseId === ex.id) {
      const targetSec = workTimerCtrl.workTimer.duration || parseTimedSeconds(ex.defaultReps) || 30;
      workTimerCtrl.reset(targetSec, ex.id, workTimerCtrl.workTimer.totalSides === 2);
    }
    store.markUserInteractedToday();
    rec.skipped = false;
    rec.isCompleted = true;
    rec.lastUpdatedDate = getTodayStr();
    if (!stretch) {
      rec.rpe = resolveStrengthCompletionRpe(rec.rpe);
    }
    if (Array.isArray(rec.sets)) {
      rec.sets.forEach(s => { s.done = true; });
    }
    if (sync && typeof sync.commitTodayHistory === "function") {
      sync.commitTodayHistory();
    } else {
      store.refreshMetrics();
      store.persistState();
    }
    sync.scheduleAutoPush(300);
    if (!stretch) {
      const meta = getIntensityMeta(rec.rpe);
      showToast(`✅ [${ex.name}] 완료! (${meta.label} · RPE ${rec.rpe})`);
    } else {
      showToast(`✅ ${ex.name} 완료!`);
    }
    moveToNextIncompleteExercise();
  }

  function moveToNextIncompleteExercise() {
    const state = store.state;
    const scope = typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength";
    const items = typeof store.getCardExercises === "function" ? store.getCardExercises(scope) : store.getTodayRoutineExercises();
    const curIdx = typeof store.getActiveCardIndex === "function" ? store.getActiveCardIndex(scope) : state.todayCardIndex;
    const isPending = item => {
      const r = store.getRecord(item);
      return !r.isCompleted && !r.skipped;
    };
    const nextIdx = items.findIndex((item, i) => i > curIdx && isPending(item));
    if (nextIdx !== -1) {
      if (typeof store.setActiveCardIndex === "function") store.setActiveCardIndex(nextIdx, scope);
      else state.todayCardIndex = nextIdx;
      onRenderAll();
    } else {
      const firstIncomplete = items.findIndex(isPending);
      if (firstIncomplete !== -1) {
        if (typeof store.setActiveCardIndex === "function") store.setActiveCardIndex(firstIncomplete, scope);
        else state.todayCardIndex = firstIncomplete;
        onRenderAll();
      } else if (scope === "stretch") {
        if (uiHistory && state.stretchScreen === "card") {
          uiHistory.pop("card");
        }
        state.stretchScreen = "dashboard";
        onRenderAll();
        showToast("🎉 오늘 스트레칭·이완을 모두 완료했습니다! 고생하셨습니다!");
      } else {
        if (uiHistory && state.todayScreen === "card") {
          uiHistory.replace("card", "reportModal");
        }
        state.todayScreen = "dashboard";
        onRenderAll();
        showToast("🎉 오늘 추천 루틴을 모두 완료했습니다! 고생하셨습니다!");
        openCompletionReportModal();
      }
    }
  }

  function openCompletionReportModal() {
    renderCompletionReportModal(store);
    const modal = document.getElementById("reportModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("reportModal");
    }
  }

  function closeCompletionReportModal(fromPopState = false) {
    const modal = document.getElementById("reportModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("reportModal");
      else uiHistory.pop("reportModal");
    }
  }

  function getAllDislikedIds() {
    const set = new Set(Array.isArray(store.state.dislikedExercises) ? store.state.dislikedExercises : []);
    if (store.state.records) {
      for (const [eid, rec] of Object.entries(store.state.records)) {
        if (rec && rec.preference === "dislike") set.add(eid);
      }
    }
    return [...set];
  }

  function renderQuickAddPresetChips(ex) {
    const wrap = document.getElementById("quickAddPresetChips");
    if (!wrap || !ex) return;
    const presets = getVolumePresetsForExercise(ex);
    wrap.innerHTML = presets
      .map(
        p => `
          <button type="button" class="btn-tap quick-preset-chip ${quickAddActivePreset === p.id ? "active" : ""}" data-vol-preset="${p.id}">
            ${p.label}
          </button>
        `
      )
      .join("");

    wrap.querySelectorAll("[data-vol-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const picked = presets.find(x => x.id === btn.dataset.volPreset);
        if (!picked) return;
        quickAddActivePreset = picked.id;
        const setsEl = document.getElementById("quickAddSets");
        const repsEl = document.getElementById("quickAddReps");
        const weightEl = document.getElementById("quickAddWeight");
        if (setsEl) setsEl.value = String(picked.sets);
        if (repsEl) repsEl.value = String(picked.reps);
        if (weightEl) weightEl.value = String(picked.weightKg);
        wrap.querySelectorAll("[data-vol-preset]").forEach(b => {
          b.classList.toggle("active", b.dataset.volPreset === picked.id);
        });
      });
    });
  }

  function syncQuickAddDefaults(exId, reasonLabel = null) {
    const allEx = getAllExercises(store.state.customExercises);
    const ex = allEx.find(x => x.id === exId) || allEx[0];
    if (!ex) return;
    quickAddSelectedId = ex.id;
    if (reasonLabel) quickAddSelectedReason = reasonLabel;
    quickAddActivePreset = "default";

    const setsEl = document.getElementById("quickAddSets");
    const repsEl = document.getElementById("quickAddReps");
    const weightEl = document.getElementById("quickAddWeight");
    const selEl = document.getElementById("quickAddExSelect");
    const nameEl = document.getElementById("quickAddSelectedName");
    const metaEl = document.getElementById("quickAddSelectedMeta");

    const profile = getTrainingProfile(ex);
    if (setsEl) setsEl.value = String(ex.defaultSets || (profile.isStretch ? 2 : 3));
    if (repsEl) repsEl.value = String(ex.defaultReps || (profile.isStretch ? "30초" : "10회"));
    if (weightEl) {
      weightEl.value = profile.usesWeight ? String(typeof ex.defaultWeightKg === "number" ? ex.defaultWeightKg : 0) : "0";
      weightEl.disabled = !profile.usesWeight;
      weightEl.style.opacity = profile.usesWeight ? "1" : "0.45";
    }
    const qaSetsLabel = document.getElementById("quickAddSetsLabel");
    if (qaSetsLabel) qaSetsLabel.textContent = profile.isStretch ? "목표 라운드" : "목표 세트";
    const qaWeightLabel = document.getElementById("quickAddWeightLabel");
    if (qaWeightLabel) qaWeightLabel.textContent = profile.isStretch ? "무중량(이완)" : "중량(kg)";
    const qaRuleHint = document.getElementById("quickAddRuleHint");
    if (qaRuleHint) {
      qaRuleHint.className = `modal-rule-hint ${profile.isStretch ? "is-stretch" : "is-strength"}`;
      qaRuleHint.textContent = `${profile.badgeIcon} ${profile.badgeLabel} 기준: ${profile.criteriaShort}`;
    }
    if (selEl && [...selEl.options].some(o => o.value === ex.id)) selEl.value = ex.id;
    if (nameEl) nameEl.textContent = ex.name;
    if (metaEl) metaEl.textContent = quickAddSelectedReason || "추가 선택";

    renderQuickAddPresetChips(ex);
    document.querySelectorAll("#quickAddRecList [data-rec-pick]").forEach(card => {
      card.classList.toggle("is-selected", card.dataset.recPick === ex.id);
    });
  }

  function renderQuickAddCatalogOptions() {
    const sel = document.getElementById("quickAddExSelect");
    const countEl = document.getElementById("quickAddSearchCount");
    if (!sel) return [];

    const allEx = getAllExercises(store.state.customExercises);
    const dislikedSet = new Set(getAllDislikedIds());
    const q = (quickAddSearchQuery || "").trim().toLowerCase();

    let filtered = quickAddTargetScope === "stretch" ? allEx.filter(x => isWarmupOrStretch(x)) : allEx;
    const poolCount = filtered.length;
    if (q) {
      filtered = filtered.filter(
        ex =>
          (ex.name || "").toLowerCase().includes(q) ||
          (ex.targetMuscle || "").toLowerCase().includes(q) ||
          (ex.equipment || "").toLowerCase().includes(q) ||
          (ex.category || "").toLowerCase().includes(q)
      );
    }

    const sortedEx = filtered.slice().sort((a, b) => Number(dislikedSet.has(a.id)) - Number(dislikedSet.has(b.id)));
    if (countEl) {
      countEl.textContent = q ? `검색 ${sortedEx.length}/${poolCount}종` : `전체 ${sortedEx.length}종`;
    }

    if (!sortedEx.length) {
      sel.innerHTML = `<option value="">검색 결과 없음</option>`;
      return [];
    }

    const todayCombined =
      typeof store.getAllTodayCombinedExercises === "function"
        ? store.getAllTodayCombinedExercises()
        : store.getTodayRoutineExercises();
    const doneTodayIds = new Set(
      todayCombined
        .filter(x => store.getRecord(x).isCompleted)
        .map(x => x.id)
    );
    sel.innerHTML = sortedEx
      .map(ex => {
        const tag = ex.mode === "gym" ? "기구" : String(ex.id).startsWith("custom_") ? "내종목" : "홈트";
        const dislikeTag = dislikedSet.has(ex.id) ? " · 👎 비선호" : "";
        const doneTag = doneTodayIds.has(ex.id) ? " · ✓ 완료(+보너스)" : "";
        return `<option value="${escHtml(ex.id)}">[${tag}] ${escHtml(ex.name)} (${escHtml(ex.targetMuscle)})${doneTag}${dislikeTag}</option>`;
      })
      .join("");

    if (quickAddSelectedId && sortedEx.some(x => x.id === quickAddSelectedId)) {
      sel.value = quickAddSelectedId;
    } else if (sortedEx[0]) {
      sel.value = sortedEx[0].id;
    }
    return sortedEx;
  }

  function renderQuickAddBodyMapSvg(selectedRegionId, isStretchFilter) {
    const toneCls = isStretchFilter ? "is-stretch-tone" : "";
    const fillId = isStretchFilter ? "qaGradStretch" : "qaGradStrength";
    const zones = BODY_MAP_PICKER_ORDER.map(regionId => {
      const ellipses = REGION_ELLIPSES[regionId] || [];
      const regionMeta = MUSCLE_REGIONS[regionId];
      const isSel = regionId === selectedRegionId;
      const glowShapes = ellipses
        .map(e => {
          const tf = e.rot ? ` transform="rotate(${e.rot} ${e.cx} ${e.cy})"` : "";
          return `<ellipse class="body-pick-glow" cx="${e.cx}" cy="${e.cy}" rx="${e.rx + 4}" ry="${e.ry + 4}" fill="url(#${fillId})"${tf} />`;
        })
        .join("");
      const hitShapes = ellipses
        .map(e => {
          const tf = e.rot ? ` transform="rotate(${e.rot} ${e.cx} ${e.cy})"` : "";
          return `<ellipse class="body-pick-hit" cx="${e.cx}" cy="${e.cy}" rx="${e.rx + 14}" ry="${e.ry + 10}"${tf} />`;
        })
        .join("");
      const centerBridge =
        regionId === "lats"
          ? `<ellipse cx="895" cy="295" rx="20" ry="38" fill="transparent" />`
          : "";
      return `
        <g class="body-pick-zone ${isSel ? "is-selected" : ""} ${toneCls}" data-pick-region="${regionId}" role="button" tabindex="0" aria-label="${(regionMeta && regionMeta.label) || regionId} 부위 선택">
          ${glowShapes}
          ${hitShapes}
          ${centerBridge}
        </g>
      `;
    }).join("");

    return `
      <svg viewBox="0 0 1200 896" class="body-picker-svg" aria-label="전면·후면 운동 부위 선택 그림">
        <defs>
          <radialGradient id="qaGradStrength" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#a3e635" stop-opacity="0.95" />
            <stop offset="68%" stop-color="#a3e635" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="qaGradStretch" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.95" />
            <stop offset="68%" stop-color="#38bdf8" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
          </radialGradient>
        </defs>
        ${zones}
      </svg>
    `;
  }

  function renderQuickAddSheet(autoPickTopRec = false) {
    // 1. Update 5 mode chips (🧍 부위 그림 + 4 AI purpose modes)
    document.querySelectorAll("#quickAddModeChips [data-rec-mode]").forEach(btn => {
      btn.classList.toggle("active-ok", btn.dataset.recMode === quickAddRecMode);
    });

    const painAreas =
      store.state.bodyCondition && Array.isArray(store.state.bodyCondition.painAreas)
        ? store.state.bodyCondition.painAreas
        : [];
    const disliked = getAllDislikedIds();
    const routineItems =
      quickAddTargetScope === "stretch" && typeof store.getTodayStretchExercises === "function"
        ? store.getTodayStretchExercises()
        : typeof store.getTodayStrengthExercises === "function"
          ? store.getTodayStrengthExercises()
          : store.getTodayRoutineExercises();
    const metrics = store.refreshMetrics();
    const routineMode = store.getRoutineEffectiveMode ? store.getRoutineEffectiveMode() : "home";
    const isBodyMapMode = quickAddRecMode === "body_map";

    const statusBanner = document.getElementById("quickAddFilterStatus");
    if (statusBanner) {
      const notes = [];
      if (painAreas.length > 0) notes.push(`🩺 [${painAreas.join("·")}] 부담 종목 제외`);
      if (disliked.length > 0) notes.push(`👎 비선호 ${disliked.length}종 제외`);
      if (notes.length > 0 && !isBodyMapMode) {
        statusBanner.textContent = `자동 안전 필터링 적용 중: ${notes.join(" · ")}`;
        statusBanner.classList.remove("hidden");
      } else {
        statusBanner.classList.add("hidden");
      }
    }

    let recs = [];
    const bodyMapBox = document.getElementById("quickAddBodyMapBox");
    if (isBodyMapMode) {
      recs = recommendExercisesByMuscleRegion({
        regionId: quickAddSelectedRegion,
        typeFilter: quickAddBodyTypeFilter,
        routineItems,
        records: store.state.records,
        metrics,
        painAreas,
        dislikedExercises: disliked,
        customExercises: store.state.customExercises,
        routineMode
      });

      if (bodyMapBox) {
        bodyMapBox.classList.remove("hidden");
        const regionMeta = MUSCLE_REGIONS[quickAddSelectedRegion] || MUSCLE_REGIONS.chest;
        const baseImgSrc = `${resolveAssetBase()}assets/muscle_map_base.webp`;
        const isStretchFilter = quickAddBodyTypeFilter === "stretch";
        bodyMapBox.innerHTML = `
          <div class="row-between" style="gap:6px; flex-wrap:wrap;">
            <span style="font-size:12px; font-weight:900; color:#fff;">
              🧍 <span style="color:${isStretchFilter ? "#7dd3fc" : "var(--accent)"};">${escHtml(regionMeta.label)}</span>
              <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">· ${recs.length}종</span>
            </span>
            <div class="row-gap" style="gap:4px;">
              <button type="button" class="btn-tap quick-body-filter-pill ${quickAddBodyTypeFilter === "all" ? "active" : ""}" data-body-type-filter="all">전체</button>
              <button type="button" class="btn-tap quick-body-filter-pill ${quickAddBodyTypeFilter === "strength" ? "active" : ""}" data-body-type-filter="strength">💪 근력</button>
              <button type="button" class="btn-tap quick-body-filter-pill ${quickAddBodyTypeFilter === "stretch" ? "active is-stretch" : ""}" data-body-type-filter="stretch">🧘 이완</button>
            </div>
          </div>

          <div class="quick-body-map-stage">
            <img src="${baseImgSrc}" alt="전면·후면 운동 부위 해부도" class="heatmap-base-img" loading="eager">
            ${renderQuickAddBodyMapSvg(regionMeta.id, isStretchFilter)}
            <span class="heatmap-corner-label" style="left:6px;">FRONT 전면</span>
            <span class="heatmap-corner-label" style="right:6px;">BACK 후면</span>
            <span style="position:absolute; bottom:5px; left:50%; transform:translateX(-50%); font-size:9px; font-weight:800; color:rgba(255,255,255,0.72); background:rgba(0,0,0,0.68); border:1px solid rgba(255,255,255,0.14); border-radius:999px; padding:1.5px 8px; pointer-events:none; white-space:nowrap;">그림 속 원하는 부위를 탭하세요</span>
          </div>

          <div class="quick-region-chips-row">
            ${BODY_MAP_PICKER_ORDER.map(rid => {
              const rm = MUSCLE_REGIONS[rid];
              const active = rid === regionMeta.id;
              return `<button type="button" class="btn-tap quick-preset-chip ${active ? "active" : ""}" data-pick-region="${rid}" style="height:24px; padding:0 8px; font-size:10.5px;">${rm.short}</button>`;
            }).join("")}
          </div>
        `;

        bodyMapBox.querySelectorAll("[data-pick-region]").forEach(el => {
          el.addEventListener("click", () => {
            const nextRegion = el.dataset.pickRegion;
            if (!nextRegion || !MUSCLE_REGIONS[nextRegion]) return;
            quickAddSelectedRegion = nextRegion;
            quickAddSelectedReason = `${MUSCLE_REGIONS[nextRegion].short} 부위 선택`;
            renderQuickAddSheet(true);
          });
        });

        bodyMapBox.querySelectorAll("[data-body-type-filter]").forEach(btn => {
          btn.addEventListener("click", () => {
            quickAddBodyTypeFilter = btn.dataset.bodyTypeFilter || "all";
            renderQuickAddSheet(true);
          });
        });
      }
    } else {
      if (bodyMapBox) {
        bodyMapBox.classList.add("hidden");
        bodyMapBox.innerHTML = "";
      }
      recs = recommendExtraExercises({
        mode: quickAddRecMode,
        routineItems,
        records: store.state.records,
        metrics,
        painAreas,
        dislikedExercises: disliked,
        customExercises: store.state.customExercises,
        routineMode,
        limit: 4
      });
    }

    if (autoPickTopRec && recs.length > 0) {
      syncQuickAddDefaults(recs[0].ex.id, recs[0].modeName);
    }

    const recList = document.getElementById("quickAddRecList");
    if (recList) {
      if (!recs.length) {
        recList.innerHTML = `<div style="font-size:12px; color:var(--text-muted); text-align:center; padding:12px;">조건에 맞는 종목이 없습니다. 다른 부위·필터를 선택하거나 아래 전체 검색을 이용해 보세요.</div>`;
      } else {
        recList.innerHTML = recs
          .map(r => {
            const ex = r.ex;
            const profile = getTrainingProfile(ex);
            const isSel = ex.id === quickAddSelectedId;
            const wText = profile.usesWeight && ex.defaultWeightKg > 0 ? `${ex.defaultWeightKg}kg · ` : "";
            const roleBadge = r.matchRole
              ? `<span class="badge ${profile.isStretch ? "badge-cyan" : r.matchRole === "primary" ? "badge-lime" : "badge-muted"}" style="font-size:9px; padding:1px 5px;">${profile.isStretch ? "🧘 이완" : r.matchRole === "primary" ? "주 자극" : "보조"}</span>`
              : "";
            return `
              <button type="button" class="btn-tap quick-rec-card ${isSel ? "is-selected" : ""}" data-rec-pick="${escHtml(ex.id)}" data-rec-mode-name="${escHtml(r.modeName)}">
                <div class="row-between" style="width:100%; gap:6px;">
                  <div class="row-gap" style="gap:4px; min-width:0;">
                    <span class="badge ${ex.mode === "gym" ? "badge-purple" : "badge-lime"}" style="font-size:9.5px; padding:1px 6px;">${ex.mode === "gym" ? "🏋️ 기구" : "🏠 홈트"}</span>
                    ${roleBadge}
                    <span style="font-size:10.5px; color:var(--text-muted); font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(ex.category)}</span>
                  </div>
                  <span class="tabular-nums" style="font-size:10.5px; color:var(--text-soft); font-weight:700; flex-shrink:0;">${wText}${ex.defaultSets}${profile.unitLabel} × ${escHtml(ex.defaultReps)}</span>
                </div>
                <div style="font-size:14px; font-weight:900; color:#ffffff;">${escHtml(ex.name)}</div>
                <div class="quick-rec-reason" style="${profile.isStretch ? "color:#7dd3fc;" : ""}">✨ ${escHtml(r.reason)}</div>
              </button>
            `;
          })
          .join("");

        recList.querySelectorAll("[data-rec-pick]").forEach(btn => {
          btn.addEventListener("click", () => {
            syncQuickAddDefaults(btn.dataset.recPick, btn.dataset.recModeName || "맞춤 추천");
          });
        });
      }
    }

    renderQuickAddCatalogOptions();
  }

  function pickSmartDefaultRegion(metrics) {
    const f = (metrics && metrics.muscleFreshness) || {};
    const candidates = [
      { region: "chest", fresh: f.push ?? 100 },
      { region: "lats", fresh: f.pull ?? 100 },
      { region: "core", fresh: f.core ?? 100 },
      { region: "quads_hip", fresh: f.legs ?? 100 }
    ];
    candidates.sort((a, b) => b.fresh - a.fresh);
    return candidates[0].region;
  }

  function openQuickAddModal(preselectExId = null, options = {}) {
    quickAddTargetScope = (options && options.targetScope) || null;
    quickAddRecMode = (options && options.initialMode) || "body_map";
    quickAddBodyTypeFilter = (options && options.initialBodyTypeFilter) || (quickAddTargetScope === "stretch" ? "stretch" : "all");
    quickAddSelectedRegion = quickAddTargetScope === "stretch" ? "lats" : pickSmartDefaultRegion(store.refreshMetrics());
    quickAddSearchQuery = "";
    const searchInput = document.getElementById("quickAddSearchInput");
    if (searchInput) searchInput.value = "";

    if (preselectExId) {
      quickAddSelectedReason = "직접 선택";
      syncQuickAddDefaults(preselectExId, "직접 선택");
      renderQuickAddSheet(false);
    } else {
      quickAddSelectedId = null;
      quickAddSelectedReason =
        quickAddRecMode === "body_map"
          ? `${MUSCLE_REGIONS[quickAddSelectedRegion].short} 부위 선택`
          : EXTRA_MODES[0].name;
      renderQuickAddSheet(true);
      if (!quickAddSelectedId) {
        const sorted = renderQuickAddCatalogOptions();
        if (sorted[0]) syncQuickAddDefaults(sorted[0].id, "직접 선택");
      }
    }
    const modal = document.getElementById("quickAddModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (uiHistory) {
        if (options && options.replaceLayer) uiHistory.replace(options.replaceLayer, "quickAddModal");
        else if (!alreadyOpen) uiHistory.push("quickAddModal");
      }
    }
  }

  function closeQuickAddModal(fromPopState = false, syncHistory = true) {
    const modal = document.getElementById("quickAddModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (syncHistory && wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("quickAddModal");
      else uiHistory.pop("quickAddModal");
    }
  }

  function closeSwapModal(fromPopState = false) {
    const modal = document.getElementById("swapModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("swapModal");
      else uiHistory.pop("swapModal");
    }
  }

  function renderSwapModalBody() {
    const items = typeof store.getCardExercises === "function" ? store.getCardExercises(swapScope) : store.getTodayRoutineExercises();
    const ex = items[swapTargetIdx];
    if (!ex) return;

    const titleEl = document.getElementById("swapModalTitle");
    if (titleEl) titleEl.textContent = `${ex.name} 대체 선택`;

    // Update reason chip active classes
    document.querySelectorAll("#swapReasonChips [data-swap-reason]").forEach(btn => {
      const r = btn.dataset.swapReason;
      btn.classList.remove("active-ok", "active-pain");
      if (r === swapReason) {
        btn.classList.add(r === "pain" ? "active-pain" : "active-ok");
      }
    });

    // Update Home vs Gym filter tab active classes
    const homeBtn = document.getElementById("swapTabHomeBtn");
    const gymBtn = document.getElementById("swapTabGymBtn");
    if (homeBtn) homeBtn.classList.toggle("active", swapTabMode === "home");
    if (gymBtn) gymBtn.classList.toggle("active", swapTabMode === "gym");

    const painAreas =
      store.state.bodyCondition && Array.isArray(store.state.bodyCondition.painAreas)
        ? store.state.bodyCondition.painAreas
        : [];
    const cands = getSwapCandidates(ex, swapTabMode, painAreas, store.state.customExercises, store.state.dislikedExercises);
    const listWrap = document.getElementById("swapCandidateList");
    if (!listWrap) return;

    if (!cands.length) {
      listWrap.innerHTML = `<div style="font-size:12px; color:var(--text-muted); text-align:center; padding:16px;">해당 모드에 대응하는 추천 종목이 없습니다.</div>`;
      return;
    }

    const todayDate = getWorkoutDateStr();
    listWrap.innerHTML = cands
      .map(c => {
        const cand = c.ex;
        const isPain = c.badgeType === "pain_active" || c.badgeType === "pain_alt";
        const badgeCls = isPain ? "badge-amber" : "badge-lime";
        const prev = store.getLastRecord(cand.id, cand.name, todayDate);
        const w = prev && prev.data && (prev.data.actualWeightKg ?? prev.data.plannedWeightKg) > 0
          ? `${prev.data.actualWeightKg ?? prev.data.plannedWeightKg}kg (최근기록)`
          : cand.defaultWeightKg > 0
            ? `${cand.defaultWeightKg}kg`
            : "맨몸/소도구";
        return `
          <button type="button" class="btn-tap swap-cand-card ${c.badgeType === "pain_active" ? "is-pain-safe" : ""}" data-swap-pick="${escHtml(cand.id)}">
            <div class="row-between" style="width:100%; gap:6px;">
              <div class="row-gap" style="gap:4px; flex-wrap:wrap;">
                <span class="badge ${badgeCls}" style="font-size:10px;">${escHtml(c.tagText)}</span>
                ${c.isDisliked ? `<span class="badge badge-rose" style="font-size:9.5px;">👎 비선호</span>` : ""}
              </div>
              <span style="font-size:10.5px; color:var(--text-muted); font-weight:700;">${cand.defaultSets}세트 × ${escHtml(cand.defaultReps)} · ${escHtml(w)}</span>
            </div>
            <div style="font-size:14.5px; font-weight:900; color:#ffffff;">${escHtml(cand.name)}</div>
            <div style="font-size:11px; color:var(--accent); font-weight:700;">${escHtml(cand.targetMuscle)}</div>
            ${c.reasonText ? `<div style="font-size:10.5px; color:var(--text-soft); line-height:1.35;">💡 ${escHtml(c.reasonText)}</div>` : ""}
          </button>
        `;
      })
      .join("");

    listWrap.querySelectorAll("[data-swap-pick]").forEach(btn => {
      btn.addEventListener("click", () => {
        const altId = btn.dataset.swapPick;
        const ok = store.replaceTodayRoutineExercise(swapTargetIdx, altId, swapReason, swapScope);
        closeSwapModal();
        if (ok) {
          if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
          sync.scheduleAutoPush(300);
          onRenderAll();
          const curItems = typeof store.getCardExercises === "function" ? store.getCardExercises(swapScope) : store.getTodayRoutineExercises();
          const updated = curItems[swapTargetIdx];
          showToast(`🔄 [${(updated && updated.name) || altId}](으)로 교체되었습니다.`);
        }
      });
    });
  }

  function openSwapModal(cardIdx, scope = null) {
    swapScope = scope || (typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength");
    const items = typeof store.getCardExercises === "function" ? store.getCardExercises(swapScope) : store.getTodayRoutineExercises();
    const ex = items[cardIdx];
    if (!ex) return;
    swapTargetIdx = cardIdx;
    swapTabMode = ex.mode === "gym" ? "gym" : "home";
    const painAreas =
      store.state.bodyCondition && Array.isArray(store.state.bodyCondition.painAreas)
        ? store.state.bodyCondition.painAreas
        : [];
    const alertAlt = findPainAlertAlternative(ex, painAreas);
    swapReason = alertAlt ? "pain" : "variation";
    swapReasonManual = false;
    renderSwapModalBody();
    const modal = document.getElementById("swapModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("swapModal");
    }
  }

  function closeRpeBottomSheet(fromPopState = false, syncHistory = true) {
    pendingRpeExerciseId = null;
    const sheet = document.getElementById("rpeBottomSheet");
    const wasOpen = sheet && !sheet.classList.contains("hidden");
    if (sheet) sheet.classList.add("hidden");
    if (syncHistory && wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("rpeBottomSheet");
      else uiHistory.pop("rpeBottomSheet");
    }
  }

  function closeAddExModal(fromPopState = false) {
    const modal = document.getElementById("addExModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("addExModal");
      else uiHistory.pop("addExModal");
    }
  }

  let quickNumEditCtx = null;

  function closeQuickNumEditModal(fromPopState = false) {
    quickNumEditCtx = null;
    const modal = document.getElementById("quickNumEditModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("quickNumEditModal");
      else uiHistory.pop("quickNumEditModal");
    }
  }

  function openQuickNumEditModal({ ex, field, currentVal, targetSetIdx = null }) {
    if (!ex) return;
    quickNumEditCtx = { ex, field, targetSetIdx };
    const badge = document.getElementById("quickNumEditBadge");
    const title = document.getElementById("quickNumEditTitle");
    const input = document.getElementById("quickNumEditInput");
    const presetsWrap = document.getElementById("quickNumPresetRow");

    const isWeight = field === "weight";
    if (badge) badge.textContent = isWeight ? "⚖️ 중량 직접 입력 (kg)" : "🔢 횟수 / 시간 직접 입력";
    if (title) title.textContent = ex.name;
    if (input) {
      input.type = isWeight ? "number" : "text";
      if (isWeight) {
        input.step = "0.5";
        input.min = "0";
        input.value = String(Number(currentVal) || 0);
      } else {
        input.removeAttribute("step");
        input.removeAttribute("min");
        input.value = String(currentVal || "10회");
      }
    }

    if (presetsWrap) {
      if (isWeight) {
        presetsWrap.innerHTML = [-10, -5, -2.5, 2.5, 5, 10]
          .map(d => `<button type="button" class="btn-tap quick-preset-chip" data-qn-delta="${d}">${d > 0 ? `+${d}` : d}kg</button>`)
          .join("");
        presetsWrap.querySelectorAll("[data-qn-delta]").forEach(btn => {
          btn.addEventListener("click", () => {
            if (!input) return;
            const cur = Number(input.value) || 0;
            const next = Math.max(0, Math.round((cur + Number(btn.dataset.qnDelta)) * 10) / 10);
            input.value = String(next);
          });
        });
      } else {
        const isTimed = String(currentVal || "").includes("초");
        const chips = isTimed ? ["20초", "30초", "40초", "45초", "60초"] : ["8회", "10회", "12회", "15회", "20회"];
        presetsWrap.innerHTML = chips
          .map(v => `<button type="button" class="btn-tap quick-preset-chip" data-qn-val="${v}">${v}</button>`)
          .join("");
        presetsWrap.querySelectorAll("[data-qn-val]").forEach(btn => {
          btn.addEventListener("click", () => {
            if (input) input.value = btn.dataset.qnVal;
          });
        });
      }
    }

    const modal = document.getElementById("quickNumEditModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("quickNumEditModal");
      setTimeout(() => {
        if (input) input.focus();
      }, 40);
    }
  }

  let issueModalCtx = null;

  function renderIssueReportModalBody() {
    if (!issueModalCtx) return;
    const { ex, selectedTags, note } = issueModalCtx;
    const issueStore = store.issueReports;
    const active = issueStore ? issueStore.getActiveReport(ex.id) : null;

    const titleEl = document.getElementById("issueReportExTitle");
    const statusPill = document.getElementById("issueReportStatusPill");
    const noteInput = document.getElementById("issueReportNoteInput");
    const noteCount = document.getElementById("issueReportNoteCount");
    const removeBtn = document.getElementById("issueReportRemoveBtn");

    if (titleEl) titleEl.textContent = ex.name || ex.id;
    if (statusPill) {
      if (!active) {
        statusPill.textContent = "새 오류 신고";
        statusPill.className = "badge badge-muted";
      } else if (active.issueTypes && active.issueTypes.length === 1 && active.issueTypes[0] === "needs_check") {
        statusPill.textContent = "확인필요(임시 저장됨)";
        statusPill.className = "badge badge-amber";
      } else {
        statusPill.textContent = active.autoDetected ? "자동 감지 기록" : `신고됨 · ${active.issueTypes.length}건`;
        statusPill.className = "badge issue-badge-orange";
      }
    }

    document.querySelectorAll("#issueTagChipsGrid [data-issue-tag]").forEach(btn => {
      btn.classList.toggle("active", selectedTags.has(btn.dataset.issueTag));
    });

    if (noteInput && noteInput.value !== note) noteInput.value = note;
    if (noteCount) noteCount.textContent = `${String(note || "").length}/120`;
    if (removeBtn) removeBtn.disabled = !active;
  }

  function closeIssueReportModal(fromPopState = false) {
    issueModalCtx = null;
    const modal = document.getElementById("issueReportModal");
    const wasOpen = modal && !modal.classList.contains("hidden");
    if (modal) modal.classList.add("hidden");
    if (wasOpen && uiHistory) {
      if (fromPopState) uiHistory.clearTag("issueReportModal");
      else uiHistory.pop("issueReportModal");
    }
  }

  function openIssueReportModal(ex, ctx = {}) {
    if (!ex) return;
    const issueStore = store.issueReports;
    const active = issueStore ? issueStore.getActiveReport(ex.id) : null;
    const initialTags = new Set(
      active && Array.isArray(active.issueTypes)
        ? active.issueTypes.filter(t => t && t !== "needs_check")
        : []
    );
    if (ctx.preselectTag) initialTags.add(ctx.preselectTag);

    issueModalCtx = {
      ex,
      screen: ctx.screen || "card",
      imageUrlOrPath: ctx.imageUrlOrPath || (active && active.imageUrlOrPath) || "",
      selectedTags: initialTags,
      note: (active && active.note) || ""
    };

    renderIssueReportModalBody();
    const modal = document.getElementById("issueReportModal");
    if (modal) {
      const alreadyOpen = !modal.classList.contains("hidden");
      modal.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("issueReportModal");
    }
  }

  function closeTopModal(fromPopState = false) {
    const isVis = id => {
      const el = document.getElementById(id);
      return el && !el.classList.contains("hidden");
    };
    if (isVis("issueReportModal")) { closeIssueReportModal(fromPopState); return true; }
    if (isVis("quickNumEditModal")) { closeQuickNumEditModal(fromPopState); return true; }
    if (isVis("zoomModal")) { closeGuideModal(fromPopState); return true; }
    if (isVis("rpeBottomSheet")) { closeRpeBottomSheet(fromPopState); return true; }
    if (isVis("swapModal")) { closeSwapModal(fromPopState); return true; }
    if (isVis("quickAddModal")) { closeQuickAddModal(fromPopState); return true; }
    if (isVis("reportModal")) { closeCompletionReportModal(fromPopState); return true; }
    if (isVis("addExModal")) { closeAddExModal(fromPopState); return true; }
    return false;
  }

  function openRpeBottomSheet(ex, rec) {
    if (!ex) return;
    if (isWarmupOrStretch(ex)) {
      directFinishExercise(ex, rec);
      return;
    }
    pendingRpeExerciseId = ex.id;
    const titleEl = document.getElementById("rpeExTitle");
    if (titleEl) titleEl.textContent = `${ex.name} 완료!`;
    const sheet = document.getElementById("rpeBottomSheet");
    if (sheet) {
      const alreadyOpen = !sheet.classList.contains("hidden");
      sheet.classList.remove("hidden");
      if (!alreadyOpen && uiHistory) uiHistory.push("rpeBottomSheet");
    }
  }

  function finalizeFinishWithRpe(rpe) {
    if (!pendingRpeExerciseId) return;
    const exId = pendingRpeExerciseId;
    pendingRpeExerciseId = null;
    const sheet = document.getElementById("rpeBottomSheet");
    const wasOpen = sheet && !sheet.classList.contains("hidden");
    if (sheet) sheet.classList.add("hidden");

    const allToday = typeof store.getAllTodayCombinedExercises === "function"
      ? store.getAllTodayCombinedExercises()
      : store.getTodayRoutineExercises();
    const allEx = allToday.concat(store.state.customExercises || []);
    const ex = allEx.find(x => x.id === exId) || { id: exId, name: "운동" };
    const rec = store.getRecord(ex);

    if (timerCtrl && typeof timerCtrl.cancelIfExercise === "function") {
      timerCtrl.cancelIfExercise(ex.id);
    }
    if (workTimerCtrl && workTimerCtrl.workTimer && workTimerCtrl.workTimer.exerciseId === ex.id) {
      const targetSec = workTimerCtrl.workTimer.duration || parseTimedSeconds(ex.defaultReps) || 30;
      workTimerCtrl.reset(targetSec, ex.id, workTimerCtrl.workTimer.totalSides === 2);
    }

    store.markUserInteractedToday();
    rec.skipped = false;
    if (rpe !== null) rec.rpe = rpe;
    rec.isCompleted = true;
    rec.lastUpdatedDate = getTodayStr();
    if (Array.isArray(rec.sets)) {
      rec.sets.forEach(s => { s.done = true; });
    }

    if (sync && typeof sync.commitTodayHistory === "function") {
      sync.commitTodayHistory();
    } else {
      store.refreshMetrics();
      store.persistState();
    }
    sync.scheduleAutoPush(300);

    const scope = typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength";
    const scopedItems = typeof store.getCardExercises === "function" ? store.getCardExercises(scope) : store.getTodayRoutineExercises();
    const hasRemaining = scopedItems.some(item => {
      const r = store.getRecord(item);
      return !r.isCompleted && !r.skipped;
    });
    if (wasOpen && uiHistory) {
      if (!hasRemaining && scope !== "stretch") {
        uiHistory.clearTag("card");
        uiHistory.replace("rpeBottomSheet", "reportModal");
      } else {
        uiHistory.pop("rpeBottomSheet");
      }
    }

    moveToNextIncompleteExercise();
  }

  function bindModalEvents() {
    document.getElementById("rpeSkipBtn")?.addEventListener("click", () => finalizeFinishWithRpe(null));
    document.querySelectorAll(".rpe-btn").forEach(btn => {
      btn.addEventListener("click", () => finalizeFinishWithRpe(Number(btn.dataset.rpe)));
    });
    document.getElementById("rpeBottomSheet")?.addEventListener("click", e => {
      if (e.target.id === "rpeBottomSheet") closeRpeBottomSheet();
    });

    document.getElementById("zoomModalCloseBtn")?.addEventListener("click", () => closeGuideModal());
    document.getElementById("zoomModal")?.addEventListener("click", e => {
      if (e.target.id === "zoomModal") closeGuideModal();
    });

    document.getElementById("reportModalCloseBtn")?.addEventListener("click", () => closeCompletionReportModal());
    document.getElementById("reportModal")?.addEventListener("click", e => {
      if (e.target.id === "reportModal") {
        closeCompletionReportModal();
        return;
      }
      const regBtn = e.target.closest("[data-report-region]");
      if (regBtn) {
        const regionId = regBtn.dataset.reportRegion;
        const already = regBtn.classList.contains("active");
        const root = document.getElementById("reportModalBody");
        if (root) {
          root.querySelectorAll("[data-report-region]").forEach(b => b.classList.toggle("active", !already && b === regBtn));
          const svgGroups = root.querySelectorAll(".heatmap-overlay-svg g[data-region]");
          svgGroups.forEach(g => {
            const match = g.getAttribute("data-region") === regionId;
            g.classList.toggle("is-focused", !already && match);
            g.classList.toggle("is-dimmed", !already && !match);
          });
          const focusBadge = document.getElementById("reportFocusBadge");
          if (focusBadge) {
            if (already) {
              focusBadge.classList.add("hidden");
              focusBadge.textContent = "";
            } else {
              focusBadge.textContent = regBtn.dataset.reportRegionLabel || regionId;
              focusBadge.classList.remove("hidden");
            }
          }
        }
        return;
      }
      const planBtn = e.target.closest("[data-report-next-plan]");
      if (planBtn && typeof store.setNextDayPlan === "function") {
        const updated = store.setNextDayPlan(planBtn.dataset.reportNextPlan);
        const root = document.getElementById("reportModalBody");
        if (root) {
          root.querySelectorAll("[data-report-next-plan]").forEach(b => {
            const on = b.dataset.reportNextPlan === updated.mode;
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
          });
          const hint = document.getElementById("reportNextPlanHint");
          if (hint) hint.textContent = updated.mode ? "예약됨 · 탭해 해제" : "원탭 선택";
        }
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync && typeof sync.scheduleAutoPush === "function") sync.scheduleAutoPush(300);
        if (typeof showToast === "function") {
          const labels = { home_30: "홈트 30분", home_15: "15분 퀵", gym: "헬스장", riding_focus: "라이딩 우선" };
          showToast(updated.mode ? `📅 내일(${updated.targetDate}) 모드 예약: ${labels[updated.mode] || updated.mode}` : "📅 내일 모드 예약이 해제되었습니다.");
        }
        return;
      }
      if (e.target.closest("#reportCopySummaryBtn")) {
        const text = buildReportCopyText(buildTodayReportData(store));
        const fallbackCopy = () => {
          try {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
            if (typeof showToast === "function") showToast("📋 오늘 운동 요약이 복사되었습니다!");
          } catch (err) {
            if (typeof showToast === "function") showToast("요약 복사에 실패했습니다.");
          }
        };
        if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            () => { if (typeof showToast === "function") showToast("📋 오늘 운동 요약이 복사되었습니다!"); },
            fallbackCopy
          );
        } else {
          fallbackCopy();
        }
        return;
      }
      if (e.target.closest("#reportOpenExtraBtn")) {
        document.getElementById("reportModal")?.classList.add("hidden");
        openQuickAddModal(null, { replaceLayer: "reportModal" });
      } else if (e.target.closest("#reportOpenRideMateBtn")) {
        const rep = buildTodayReportData(store);
        const legsHeavy = Boolean(
          rep && rep.strengthBreakdown && rep.strengthBreakdown.some(r => r.level === "primary" && ["quads_hip", "glutes", "hamstrings", "calves"].includes(r.id || r.regionId))
        );
        const hero = store.state.todayRoutine;
        const guideText = (hero && hero.cyclingGuide) || (legsHeavy ? "Z1 회복 20분" : "Z2 지구력 30분");
        openRideMateFromApp(guideText, store);
      }
    });

    document.getElementById("quickAddCloseBtn")?.addEventListener("click", () => closeQuickAddModal());
    document.getElementById("quickAddModal")?.addEventListener("click", e => {
      if (e.target.id === "quickAddModal") closeQuickAddModal();
    });
    document.querySelectorAll("#quickAddModeChips [data-rec-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        quickAddRecMode = btn.dataset.recMode || "body_map";
        if (quickAddRecMode === "body_map") {
          const rm = MUSCLE_REGIONS[quickAddSelectedRegion] || MUSCLE_REGIONS.chest;
          quickAddSelectedReason = `${rm.short} 부위 선택`;
        } else {
          const modeMeta = EXTRA_MODES.find(m => m.id === quickAddRecMode) || EXTRA_MODES[0];
          quickAddSelectedReason = modeMeta.name;
        }
        renderQuickAddSheet(true);
      });
    });
    document.getElementById("quickAddSearchInput")?.addEventListener("input", e => {
      quickAddSearchQuery = e.target.value || "";
      const filtered = renderQuickAddCatalogOptions();
      if (quickAddSearchQuery.trim() && filtered.length > 0 && !filtered.some(x => x.id === quickAddSelectedId)) {
        syncQuickAddDefaults(filtered[0].id, "검색 선택");
      }
    });
    document.getElementById("quickAddExSelect")?.addEventListener("change", e => {
      if (e.target.value) syncQuickAddDefaults(e.target.value, "직접 선택");
    });
    ["quickAddSets", "quickAddReps", "quickAddWeight"].forEach(id => {
      document.getElementById(id)?.addEventListener("input", () => {
        quickAddActivePreset = "custom";
        document.querySelectorAll("#quickAddPresetChips [data-vol-preset]").forEach(b => b.classList.remove("active"));
      });
    });
    document.getElementById("quickAddConfirmBtn")?.addEventListener("click", () => {
      const selVal = document.getElementById("quickAddExSelect")?.value;
      const exId = quickAddSelectedId || selVal;
      if (!exId) {
        showToast("추가할 운동 종목을 선택해 주세요.");
        return;
      }
      const sets = Math.min(20, Math.max(1, Math.round(Number(document.getElementById("quickAddSets")?.value) || 3)));
      const reps = (document.getElementById("quickAddReps")?.value || "").trim() || "10회";
      const weightVal = Number(document.getElementById("quickAddWeight")?.value);
      const weightKg = Number.isNaN(weightVal) || weightVal <= 0 ? 0 : weightVal;
      const reasonName = quickAddSelectedReason || "맞춤 추천";
      const addedExMeta = getAllExercises(store.state.customExercises).find(x => x.id === exId);
      const isStretchTarget = Boolean(addedExMeta && isWarmupOrStretch(addedExMeta));
      const targetScope = isStretchTarget ? "stretch" : "strength";
      const targetTab = isStretchTarget ? "stretch" : "today";
      const targetList =
        targetScope === "stretch" && typeof store.getTodayStretchExercises === "function"
          ? store.getTodayStretchExercises()
          : typeof store.getTodayStrengthExercises === "function"
            ? store.getTodayStrengthExercises()
            : store.getTodayRoutineExercises();
      const wasCompletedToday = targetList.some(x => x.id === exId && store.getRecord(x).isCompleted);
      const idx = store.addExerciseToTodayRoutine(exId, {
        sets,
        reps,
        weightKg,
        isExtra: true,
        extraReason: reasonName,
        appendBonus: wasCompletedToday,
        scope: targetScope
      });
      const activeScreen = isStretchTarget ? store.state.stretchScreen : store.state.todayScreen;
      const wasCard = activeScreen === "card" && store.state.activeTab === targetTab;
      if (idx < 0) {
        closeQuickAddModal();
        showToast("해당 종목을 추가하지 못했습니다.");
        return;
      }
      if (wasCard) {
        closeQuickAddModal();
      } else {
        closeQuickAddModal(false, false);
        if (uiHistory) uiHistory.replace("quickAddModal", "card");
      }
      {
        const nextList =
          typeof store.getCardExercises === "function"
            ? store.getCardExercises(targetScope)
            : store.getTodayRoutineExercises();
        const added = nextList[idx];
        const unit = added && isWarmupOrStretch(added) ? "라운드" : "세트";
        store.state.activeTab = targetTab;
        store.state.cardScope = targetScope;
        if (isStretchTarget) {
          store.state.stretchScreen = "card";
          store.state.stretchCardIndex = idx;
        } else {
          store.state.todayScreen = "card";
          store.state.todayCardIndex = idx;
        }
        if (sync && typeof sync.commitTodayHistory === "function") {
          sync.commitTodayHistory();
        } else {
          store.persistState();
        }
        sync.scheduleAutoPush(300);
        onRenderAll();
        showToast(`⚡ [${(added && added.name) || exId}] ${sets}${unit} × ${reps} 추가됨 (${reasonName})!`);
      }
    });

    const syncNewExRuleUi = () => {
      const catEl = document.getElementById("newExCat");
      if (!catEl) return;
      const catVal = catEl.value || "";
      const isStretchCat = catVal.includes("웜업") || catVal.includes("이완") || catVal.includes("스트레칭");
      const wEl = document.getElementById("newExWeight");
      const sEl = document.getElementById("newExSets");
      const rEl = document.getElementById("newExReps");
      const wLbl = document.getElementById("newExWeightLabel");
      const sLbl = document.getElementById("newExSetsLabel");
      const hintEl = document.getElementById("newExRuleHint");
      if (wEl) {
        if (isStretchCat) wEl.value = "0";
        wEl.disabled = isStretchCat;
        wEl.style.opacity = isStretchCat ? "0.45" : "1";
      }
      if (wLbl) wLbl.textContent = isStretchCat ? "무중량(이완)" : "기본 중량(kg)";
      if (sLbl) sLbl.textContent = isStretchCat ? "목표 라운드" : "기본 세트";
      if (sEl && isStretchCat && sEl.value === "3") sEl.value = "2";
      if (sEl && !isStretchCat && sEl.value === "2") sEl.value = "3";
      if (rEl && isStretchCat && rEl.value === "10회") rEl.value = "30초";
      if (rEl && !isStretchCat && rEl.value === "30초") rEl.value = "10회";
      if (hintEl) {
        hintEl.className = `modal-rule-hint ${isStretchCat ? "is-stretch" : "is-strength"}`;
        hintEl.textContent = isStretchCat
          ? "🧘 이완·스트레칭 기준: 무중량(0kg) · 호흡/전환 15초 · RPE·근력부하 제외"
          : "💪 근력·코어 기준: 중량·세트·휴식 60초·RPE 기록 적용";
      }
    };
    document.getElementById("newExCat")?.addEventListener("change", syncNewExRuleUi);

    document.getElementById("swapModalCloseBtn")?.addEventListener("click", () => closeSwapModal());
    document.getElementById("swapModal")?.addEventListener("click", e => {
      if (e.target.id === "swapModal") closeSwapModal();
    });
    document.querySelectorAll("#swapReasonChips [data-swap-reason]").forEach(btn => {
      btn.addEventListener("click", () => {
        swapReason = btn.dataset.swapReason;
        swapReasonManual = true;
        renderSwapModalBody();
      });
    });
    document.querySelectorAll("#swapModal [data-swap-mode]").forEach(btn => {
      btn.addEventListener("click", () => {
        swapTabMode = btn.dataset.swapMode;
        const curItems = typeof store.getCardExercises === "function" ? store.getCardExercises(swapScope) : store.getTodayRoutineExercises();
        const ex = curItems[swapTargetIdx];
        if (!swapReasonManual && ex && ex.mode !== swapTabMode && swapReason !== "pain") {
          swapReason = "gym_switch";
        }
        renderSwapModalBody();
      });
    });

    document.getElementById("addCustomExBtn")?.addEventListener("click", () => {
      syncNewExRuleUi();
      const modal = document.getElementById("addExModal");
      if (modal) {
        const alreadyOpen = !modal.classList.contains("hidden");
        modal.classList.remove("hidden");
        if (!alreadyOpen && uiHistory) uiHistory.push("addExModal");
      }
    });
    document.getElementById("addExModalCloseBtn")?.addEventListener("click", () => closeAddExModal());
    document.getElementById("addExModal")?.addEventListener("click", e => {
      if (e.target.id === "addExModal") closeAddExModal();
    });

    document.getElementById("saveNewExBtn")?.addEventListener("click", () => {
      const name = document.getElementById("newExName").value.trim();
      if (!name) {
        showToast("운동 이름을 입력해 주세요.");
        return;
      }
      const newCat = document.getElementById("newExCat").value;
      const isStretchNew = newCat.includes("웜업") || newCat.includes("이완") || newCat.includes("스트레칭");
      const newEx = {
        id: `custom_${Date.now()}`,
        name,
        mode: document.getElementById("newExMode").value,
        category: newCat,
        equipment: (document.getElementById("newExEquip")?.value || "").trim() || "맨몸/소도구",
        targetMuscle: (document.getElementById("newExTarget")?.value || "").trim() || "전신",
        defaultSets: Math.min(20, Math.max(1, Math.round(Number(document.getElementById("newExSets").value) || (isStretchNew ? 2 : 3)))),
        defaultReps: (document.getElementById("newExReps").value || "").trim() || (isStretchNew ? "30초" : "10회"),
        defaultWeightKg: isStretchNew ? 0 : Math.max(0, Number(document.getElementById("newExWeight")?.value) || 0),
        restSec: isStretchNew ? 15 : 60,
        presets: isStretchNew ? ["all", "warmup", "custom"] : ["all", "custom"]
      };
      store.state.customExercises.push(newEx);
      store.persistState();
      sync.scheduleAutoPush(300);
      closeAddExModal();
      const nameEl = document.getElementById("newExName");
      const equipEl = document.getElementById("newExEquip");
      const targetEl = document.getElementById("newExTarget");
      const wEl = document.getElementById("newExWeight");
      const sEl = document.getElementById("newExSets");
      const rEl = document.getElementById("newExReps");
      if (nameEl) nameEl.value = "";
      if (equipEl) equipEl.value = "맨몸/소도구";
      if (targetEl) targetEl.value = "전신";
      if (wEl) wEl.value = "0";
      if (sEl) sEl.value = isStretchNew ? "2" : "3";
      if (rEl) rEl.value = isStretchNew ? "30초" : "10회";
      showToast(`✅ [${newEx.name}] 추가 완료!`);
      onRenderAll();
    });

    document.getElementById("quickNumEditCloseBtn")?.addEventListener("click", () => closeQuickNumEditModal());
    document.getElementById("quickNumEditModal")?.addEventListener("click", e => {
      if (e.target.id === "quickNumEditModal") closeQuickNumEditModal();
    });
    document.getElementById("quickNumEditApplyBtn")?.addEventListener("click", () => {
      if (!quickNumEditCtx) return;
      const { ex, field, targetSetIdx } = quickNumEditCtx;
      const raw = (document.getElementById("quickNumEditInput")?.value || "").trim();
      if (field === "weight") {
        const w = Number(raw);
        if (Number.isNaN(w) || w < 0) {
          showToast("올바른 중량(kg)을 입력해 주세요.");
          return;
        }
        store.updateSetsTarget(ex, { weightKg: Math.round(w * 10) / 10, targetSetIdx });
        showToast(`⚖️ 중량이 ${Math.round(w * 10) / 10}kg으로 적용되었습니다.`);
      } else {
        if (!raw) {
          showToast("목표 횟수/시간을 입력해 주세요.");
          return;
        }
        store.updateSetsTarget(ex, { reps: raw, targetSetIdx });
        if (workTimerCtrl) {
          const nextSec = parseTimedSeconds(raw);
          const useBi = isBilateralTimedExercise(ex, raw) && store.state.bilateralWorkTimer !== false;
          if (nextSec) workTimerCtrl.reset(nextSec, ex.id, useBi);
        }
        showToast(`🔢 목표가 [${raw}]로 적용되었습니다.`);
      }
      if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
      sync.scheduleAutoPush(600);
      closeQuickNumEditModal();
      onRenderAll();
    });

    document.getElementById("issueReportCloseBtn")?.addEventListener("click", () => closeIssueReportModal());
    document.getElementById("issueReportModal")?.addEventListener("click", e => {
      if (e.target.id === "issueReportModal") closeIssueReportModal();
    });
    document.querySelectorAll("#issueTagChipsGrid [data-issue-tag]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!issueModalCtx) return;
        const tag = btn.dataset.issueTag;
        if (issueModalCtx.selectedTags.has(tag)) issueModalCtx.selectedTags.delete(tag);
        else issueModalCtx.selectedTags.add(tag);
        btn.classList.toggle("active", issueModalCtx.selectedTags.has(tag));
      });
    });
    document.getElementById("issueReportNoteInput")?.addEventListener("input", e => {
      if (!issueModalCtx) return;
      const val = String(e.target.value || "").slice(0, 120);
      if (e.target.value !== val) e.target.value = val;
      issueModalCtx.note = val;
      const countEl = document.getElementById("issueReportNoteCount");
      if (countEl) countEl.textContent = `${val.length}/120`;
    });
    document.getElementById("issueReportSaveBtn")?.addEventListener("click", () => {
      if (!issueModalCtx || !store.issueReports) return;
      const { ex, screen, imageUrlOrPath, selectedTags, note } = issueModalCtx;
      const chosenTags = [...selectedTags];
      store.issueReports.saveDetailedReport(ex, {
        issueTypes: chosenTags.length > 0 ? chosenTags : ["needs_check"],
        note,
        screen,
        imageUrlOrPath
      });
      syncFlagButtonsInDom(store.issueReports, ex.id);
      if (sync && typeof sync.scheduleIssueReportSync === "function") {
        sync.scheduleIssueReportSync(3000);
      }
      const name = ex.name;
      closeIssueReportModal();
      if (typeof showToast === "function") showToast(`🚩 '${name}' 오류 신고 저장됨`);
    });
    document.getElementById("issueReportRemoveBtn")?.addEventListener("click", () => {
      if (!issueModalCtx || !store.issueReports) return;
      const { ex } = issueModalCtx;
      store.issueReports.removeReport(ex.id);
      syncFlagButtonsInDom(store.issueReports, ex.id);
      if (sync && typeof sync.scheduleIssueReportSync === "function") {
        sync.scheduleIssueReportSync(3000);
      }
      const name = ex.name;
      closeIssueReportModal();
      if (typeof showToast === "function") showToast(`✓ '${name}' 신고 해제됨`);
    });
  }

  return {
    openExerciseGuideModal,
    openCompletionReportModal,
    closeCompletionReportModal,
    openQuickAddModal,
    closeQuickAddModal,
    openSwapModal,
    closeSwapModal,
    openQuickNumEditModal,
    closeQuickNumEditModal,
    openIssueReportModal,
    closeIssueReportModal,
    closeTopModal,
    directFinishExercise,
    openRpeBottomSheet,
    finalizeFinishWithRpe,
    moveToNextIncompleteExercise,
    isGuideAutoPlaying: () => guidePlaying,
    bindModalEvents
  };
}
