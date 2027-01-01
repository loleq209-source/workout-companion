/**
 * Workout Companion v3.0 Entry Point & Lifecycle Orchestrator.
 */
import { createStore } from "./store.mjs";
import { EXERCISES, getGuideMedia, resolveExerciseId } from "./data.mjs";
import { getWorkoutDateStr } from "./date.mjs";
import { createTimerController, createWorkTimerController } from "./timer.mjs";
import { createSyncService, buildWorkoutLogPayload } from "./sync.mjs";
import { createUiHistory } from "./uiHistory.mjs";
import { hasAndroidBridge, hasGasBridge, syncNativeSoundEnabled, playTapSound, unlockWebAudio } from "./bridge.mjs";
import { createPowerSaveController } from "./powerSave.mjs";
import { showToast, updateSyncBadge, setSyncStatusMsg } from "./ui/toast.mjs";
import { createModalController } from "./ui/modals.mjs";
import { renderDashboard } from "./ui/dashboard.mjs";
import { renderStretchTab } from "./ui/stretchTab.mjs";
import { createCardController, updateTimerDom, updateWorkTimerDom } from "./ui/card.mjs";
import { stopAnimPhaseSync, syncAnimPhaseVisibility } from "./ui/animPlayer.mjs";
import { renderCatalog } from "./ui/catalog.mjs";
import { renderSyncTab, renderMetricsCards } from "./ui/syncTab.mjs";

const store = createStore();

let sync = null;
let modals = null;
let cardCtrl = null;
let timerCtrl = null;
let workTimerCtrl = null;
let powerSaveCtrl = null;

function updateFloatingTimerPill() {
  const pill = document.getElementById("floatingRestPill");
  const textEl = document.getElementById("floatingRestText");
  const fillEl = document.getElementById("floatingRestFill");
  if (!pill || !textEl || !timerCtrl) return;

  const t = timerCtrl.timer;
  const activeScope = typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength";
  const scopedItems = typeof store.getCardExercises === "function" ? store.getCardExercises(activeScope) : store.getTodayRoutineExercises();
  const activeIdx = typeof store.getActiveCardIndex === "function" ? store.getActiveCardIndex(activeScope) : store.state.todayCardIndex;
  const activeEx = scopedItems[activeIdx] || null;
  const inCardMode =
    (store.state.activeTab === "today" && store.state.todayScreen === "card") ||
    (store.state.activeTab === "stretch" && store.state.stretchScreen === "card");
  const hasVisibleDock = Boolean(
    inCardMode &&
    activeEx &&
    activeEx.id === t.exerciseId &&
    document.getElementById("unifiedTimerHub")
  );

  if (t.running && !hasVisibleDock) {
    const m = String(Math.floor(t.remaining / 60)).padStart(2, "0");
    const s = String(t.remaining % 60).padStart(2, "0");
    const pct = t.duration > 0 ? Math.max(0, Math.min(100, (t.remaining / t.duration) * 100)) : 100;
    const allToday =
      typeof store.getAllTodayCombinedExercises === "function"
        ? store.getAllTodayCombinedExercises()
        : store.getTodayRoutineExercises();
    const matchedEx = allToday.find(x => x.id === t.exerciseId);
    const shortName = matchedEx ? matchedEx.name : (String(t.label || "휴식").split(" ")[0] || "휴식");
    textEl.textContent = `${shortName} · ${m}:${s}`;
    if (fillEl) fillEl.style.width = `${Math.round(pct * 10) / 10}%`;
    pill.classList.remove("hidden");
  } else {
    pill.classList.add("hidden");
  }
}

function syncGuideVideosPlayback() {
  if (typeof document === "undefined") return;
  const isDocVisible = document.visibilityState !== "hidden";
  document.querySelectorAll("video[data-guide-video]").forEach(video => {
    const insideHiddenContainer = Boolean(video.closest(".hidden"));
    if (!isDocVisible || insideHiddenContainer) {
      try { video.pause(); } catch (e) {}
    } else if (video.paused) {
      video.play?.().catch(() => {});
    }
  });
}

function renderAll() {
  store.ensureCurrentSessionDate();
  const state = store.state;
  const showTodayCard = state.activeTab === "today" && state.todayScreen === "card";
  const showStretchCard = state.activeTab === "stretch" && state.stretchScreen === "card";
  const showCardView = showTodayCard || showStretchCard;

  document.getElementById("tabToday")?.classList.toggle("hidden", state.activeTab !== "today" || showTodayCard);
  document.getElementById("tabStretch")?.classList.toggle("hidden", state.activeTab !== "stretch" || showStretchCard);
  document.getElementById("tabCatalog")?.classList.toggle("hidden", state.activeTab !== "catalog");
  document.getElementById("tabSync")?.classList.toggle("hidden", state.activeTab !== "sync");
  document.getElementById("viewDashboard")?.classList.toggle("hidden", state.activeTab !== "today" || state.todayScreen !== "dashboard");
  document.getElementById("viewStretchDashboard")?.classList.toggle("hidden", state.activeTab !== "stretch" || state.stretchScreen !== "dashboard");
  document.getElementById("viewCard")?.classList.toggle("hidden", !showCardView);

  document.getElementById("navTodayBtn")?.classList.toggle("active", state.activeTab === "today");
  document.getElementById("navStretchBtn")?.classList.toggle("active", state.activeTab === "stretch");
  document.getElementById("navCatalogBtn")?.classList.toggle("active", state.activeTab === "catalog");
  document.getElementById("navSyncBtn")?.classList.toggle("active", state.activeTab === "sync");

  if (showCardView) {
    state.cardScope = state.activeTab === "stretch" ? "stretch" : "strength";
    cardCtrl.renderCardStepBar();
    cardCtrl.renderFocusedCard();
  } else if (state.activeTab === "today") {
    stopAnimPhaseSync("card");
    state.cardScope = "strength";
    renderDashboard({
      store,
      sync,
      onRenderAll: renderAll,
      showToast,
      onSelectExercise: idx => {
        const prevScreen = state.todayScreen;
        state.cardScope = "strength";
        state.todayCardIndex = idx;
        state.todayScreen = "card";
        if (prevScreen !== "card") uiHistory.push("card");
        if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
        renderAll();
      }
    });
  } else if (state.activeTab === "stretch") {
    stopAnimPhaseSync("card");
    state.cardScope = "stretch";
    renderStretchTab({
      store,
      sync,
      modals,
      uiHistory,
      onRenderAll: renderAll,
      showToast,
      onSelectStretchExercise: idx => {
        const prevScreen = state.stretchScreen;
        state.cardScope = "stretch";
        state.stretchCardIndex = idx;
        state.stretchScreen = "card";
        if (prevScreen !== "card") uiHistory.push("card");
        if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
        renderAll();
      }
    });
  } else if (state.activeTab === "catalog") {
    stopAnimPhaseSync("card");
    renderCatalog({ store, sync, modals, uiHistory, onRenderAll: renderAll, showToast });
  } else if (state.activeTab === "sync") {
    stopAnimPhaseSync("card");
    renderSyncTab(store, { sync, showToast });
  }

  updateFloatingTimerPill();
  syncGuideVideosPlayback();
  if (powerSaveCtrl) powerSaveCtrl.sync({ reason: "render" });
}

let lastRestRunning = false;
timerCtrl = createTimerController(store, {
  onTick: t => {
    updateTimerDom(t);
    updateFloatingTimerPill();
    if (powerSaveCtrl && Boolean(t.running) !== lastRestRunning) {
      lastRestRunning = Boolean(t.running);
      powerSaveCtrl.sync({ reason: "rest_timer" });
    }
  },
  onComplete: (label, completedTimer) => {
    lastRestRunning = false;
    updateFloatingTimerPill();
    if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
    const flowRes = cardCtrl && typeof cardCtrl.onRestTimerComplete === "function"
      ? cardCtrl.onRestTimerComplete(completedTimer && completedTimer.exerciseId)
      : null;
    if (!(flowRes && flowRes.handledAutoFlow)) {
      showToast(`⏰ [${label}] 휴식이 완료되었습니다!`);
    }
  }
});

let lastWorkActive = false;
workTimerCtrl = createWorkTimerController(store, {
  onTick: wt => {
    const scope = typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength";
    const items = typeof store.getCardExercises === "function" ? store.getCardExercises(scope) : store.getTodayRoutineExercises();
    const curIdx = typeof store.getActiveCardIndex === "function" ? store.getActiveCardIndex(scope) : store.state.todayCardIndex;
    const curEx = items[curIdx];
    if (curEx && wt.exerciseId === curEx.id) {
      updateWorkTimerDom(wt);
    }
    const isActive = wt.phase === "prep" || wt.phase === "running" || wt.phase === "switch_prep";
    if (powerSaveCtrl && isActive !== lastWorkActive) {
      lastWorkActive = isActive;
      powerSaveCtrl.sync({ reason: "work_timer" });
    }
  },
  onComplete: (label, wt) => {
    lastWorkActive = false;
    updateWorkTimerDom(wt);
    if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
    if (cardCtrl && typeof cardCtrl.onWorkTimerComplete === "function") {
      cardCtrl.onWorkTimerComplete(label, wt);
    }
  }
});

sync = createSyncService(store, {
  onBadge: updateSyncBadge,
  onStatus: setSyncStatusMsg,
  onToast: showToast,
  onLoaded: renderAll,
  onMetricsUpdated: () => {
    if (store.state.activeTab === "sync") {
      renderMetricsCards(store);
    }
  }
});

const uiHistory = createUiHistory(() => {
  if (modals && modals.closeTopModal(true)) return;
  if (store.state.activeTab === "stretch" && store.state.stretchScreen === "card") {
    store.state.stretchScreen = "dashboard";
    renderAll();
    return;
  }
  if (store.state.activeTab === "today" && store.state.todayScreen === "card") {
    store.state.todayScreen = "dashboard";
    renderAll();
    return;
  }
  if (store.state.activeTab !== "today") {
    store.state.activeTab = "today";
    store.persistState();
    renderAll();
  }
});

modals = createModalController({ store, sync, timerCtrl, workTimerCtrl, uiHistory, onRenderAll: renderAll, showToast });
cardCtrl = createCardController({ store, timerCtrl, workTimerCtrl, sync, modals, onRenderAll: renderAll, showToast });
powerSaveCtrl = createPowerSaveController(store, {
  getRuntimeContext: () => {
    const workActive =
      workTimerCtrl &&
      workTimerCtrl.workTimer &&
      ["prep", "running", "switch_prep"].includes(workTimerCtrl.workTimer.phase);
    const guidePlaying = modals && typeof modals.isGuideAutoPlaying === "function" && modals.isGuideAutoPlaying();
    return {
      hasRunningTimer: Boolean((timerCtrl && timerCtrl.timer && timerCtrl.timer.running) || workActive || guidePlaying)
    };
  },
  onZombieTimerPause: () => {
    if (timerCtrl && timerCtrl.timer && timerCtrl.timer.running) {
      timerCtrl.toggle();
    }
    if (
      workTimerCtrl &&
      workTimerCtrl.workTimer &&
      ["prep", "running", "switch_prep"].includes(workTimerCtrl.workTimer.phase)
    ) {
      workTimerCtrl.togglePause();
    }
    updateFloatingTimerPill();
  },
  onAutoSleepTransition: () => {
    showToast("🔋 장시간 미조작 · 시스템 화면 절전 모드로 전환됩니다.");
  }
});

// Hook called by Android MainActivity.onResume() when returning to WebView
let lastAutoSyncAt = 0;
function triggerThrottledAutoSync() {
  timerCtrl.syncWithClock();
  workTimerCtrl.syncWithClock();
  const rolled = store.ensureCurrentSessionDate();
  if (rolled) renderAll();
  const now = Date.now();
  if (now - lastAutoSyncAt >= 30000 && (hasGasBridge() || store.state.gasUrl)) {
    lastAutoSyncAt = now;
    sync.runAutoSync();
  }
}

if (typeof window !== "undefined") {
  window.onRideMateContext = function (rawJson) {
    try {
      const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      if (!parsed || typeof parsed !== "object" || Number(parsed.schemaVer) < 1) return;
      const ctl = Number(parsed.ctl);
      const atl = Number(parsed.atl);
      const tsb = Number(parsed.tsb);
      if (!Number.isFinite(ctl) && !Number.isFinite(atl) && !Number.isFinite(tsb)) return;
      const prev = (store.state.wellness && typeof store.state.wellness === "object") ? store.state.wellness : {};
      const incomingMs = Number(parsed.updatedAtMs) || Date.now();
      const prevMs = Number(prev.updatedAtMs) || 0;
      if (prevMs > 0 && incomingMs < prevMs) return;
      store.state.wellness = Object.assign({}, prev, {
        ctl: Number.isFinite(ctl) ? Number(ctl.toFixed(1)) : prev.ctl,
        atl: Number.isFinite(atl) ? Number(atl.toFixed(1)) : prev.atl,
        tsb: Number.isFinite(tsb) ? Number(tsb.toFixed(1)) : prev.tsb,
        ftp: Number.isFinite(Number(parsed.ftpW)) && Number(parsed.ftpW) > 0 ? Math.round(Number(parsed.ftpW)) : prev.ftp,
        restingHr: Number.isFinite(Number(parsed.restingHr)) && Number(parsed.restingHr) > 0 ? Math.round(Number(parsed.restingHr)) : prev.restingHr,
        todayKm: Number.isFinite(Number(parsed.todayKm)) ? Number(parsed.todayKm) : prev.todayKm,
        todayTss: Number.isFinite(Number(parsed.todayTss)) ? Math.round(Number(parsed.todayTss)) : prev.todayTss,
        recent7dKm: Number.isFinite(Number(parsed.recent7dKm)) ? Number(parsed.recent7dKm) : prev.recent7dKm,
        recent7dRides: Number.isFinite(Number(parsed.recent7dRides)) ? Math.round(Number(parsed.recent7dRides)) : prev.recent7dRides,
        updatedAtMs: incomingMs,
        source: "ridemate-intent"
      });
      store.persistState();
      renderMetricsCards(store);
    } catch (e) {}
  };
  window.onNativeResume = triggerThrottledAutoSync;
  window.__workoutCompanionPersist = () => store.persistState();
  window.__workoutCompanionIsSyncInFlight = () => sync.isSyncInFlight();
  window.__workoutCompanionBuildLog = () => buildWorkoutLogPayload(store);
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    if (hasAndroidBridge() && typeof window.AndroidBridge.getRideMateContextJson === "function") {
      const initialCtx = window.AndroidBridge.getRideMateContextJson();
      if (initialCtx) window.onRideMateContext(initialCtx);
    }
  } catch (e) {}
  cardCtrl.initSwipeGesture();
  modals.bindModalEvents();
  uiHistory.attach();

  // Register Service Worker for true offline PWA support + idle guide precaching
  if ("serviceWorker" in navigator && !hasGasBridge() && location.protocol.startsWith("http")) {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then(reg => {
        setTimeout(() => {
          const sw = navigator.serviceWorker.controller || reg.active;
          if (sw) {
            const guideUrls = EXERCISES.map(ex => getGuideMedia(ex.id)?.full).filter(Boolean);
            const urls = ["./assets/muscle_map_base.webp", ...guideUrls];
            sw.postMessage({ type: "PRECACHE_ASSETS", urls });
          }
        }, 2500);
      })
      .catch(() => {});
  }

  // Bottom Navigation
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const nextTab = btn.dataset.tab;
      const prevTab = store.state.activeTab;
      if (cardCtrl && typeof cardCtrl.cancelAutoFlowWait === "function" && nextTab !== prevTab) {
        cardCtrl.cancelAutoFlowWait();
      }
      if (nextTab === "today" && prevTab !== "today") {
        uiHistory.clearTag("card");
        uiHistory.pop("tab");
      } else if (nextTab !== "today" && prevTab === "today") {
        uiHistory.clearTag("card");
        uiHistory.push("tab");
      } else if (nextTab !== prevTab) {
        uiHistory.clearTag("card");
      }
      store.state.activeTab = nextTab;
      store.persistState();
      renderAll();
    });
  });

  // Floating Rest Mini Pill jump back to active card OR quick skip rest
  document.getElementById("floatingRestJumpBtn")?.addEventListener("click", () => {
    const strengthItems = typeof store.getTodayStrengthExercises === "function" ? store.getTodayStrengthExercises() : store.getTodayRoutineExercises();
    const stretchItems = typeof store.getTodayStretchExercises === "function" ? store.getTodayStretchExercises() : [];
    const strIdx = strengthItems.findIndex(x => x.id === timerCtrl.timer.exerciseId);
    const stcIdx = strIdx === -1 ? stretchItems.findIndex(x => x.id === timerCtrl.timer.exerciseId) : -1;
    const isStretch = stcIdx !== -1;
    const nextTab = isStretch ? "stretch" : "today";
    const nextScope = isStretch ? "stretch" : "strength";
    const prevTab = store.state.activeTab;
    const prevScreen = isStretch ? store.state.stretchScreen : store.state.todayScreen;
    store.state.activeTab = nextTab;
    store.state.cardScope = nextScope;
    if (isStretch) {
      store.state.stretchScreen = "card";
      store.state.stretchCardIndex = stcIdx;
    } else {
      store.state.todayScreen = "card";
      if (strIdx !== -1) store.state.todayCardIndex = strIdx;
    }
    if (prevTab !== nextTab) uiHistory.clearTag("tab");
    if (prevScreen !== "card") uiHistory.push("card");
    renderAll();
  });

  document.getElementById("floatingRestSkipBtn")?.addEventListener("click", e => {
    e.stopPropagation();
    if (typeof timerCtrl.skip === "function") timerCtrl.skip();
    updateFloatingTimerPill();
    showToast("⏭ 휴식을 스킵했습니다.");
  });

  // Dashboard CTA & Quick Add
  document.getElementById("dashCtaBtn")?.addEventListener("click", () => {
    const items = typeof store.getTodayStrengthExercises === "function" ? store.getTodayStrengthExercises() : store.getTodayRoutineExercises();
    const firstIncomplete = items.findIndex(e => {
      const r = store.getRecord(e);
      return !r.isCompleted && !r.skipped;
    });
    const prevScreen = store.state.todayScreen;
    store.state.cardScope = "strength";
    store.state.todayScreen = "card";
    store.state.todayCardIndex = firstIncomplete !== -1 ? firstIncomplete : 0;
    if (prevScreen !== "card") uiHistory.push("card");
    if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
    renderAll();
  });

  document.getElementById("dashQuickAddBtn")?.addEventListener("click", () => {
    if (store.state.activeTab === "today") uiHistory.push("tab");
    store.state.activeTab = "catalog";
    store.persistState();
    renderAll();
  });

  document.getElementById("dashBottomAddBtn")?.addEventListener("click", () => {
    modals.openQuickAddModal();
  });

  document.getElementById("dashQuickModeBtn")?.addEventListener("click", () => {
    const res = store.toggleQuickMode();
    if (res.reverted || res.compressedCount > 0) {
      if (typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
      sync.scheduleAutoPush(400);
      renderAll();
      if (res.reverted) {
        showToast(`↩ 원래 세트 수로 복구했습니다! (예상 약 ${res.estimatedMinutes}분)`);
      } else {
        showToast(`⚡ ${res.compressedCount}개 근력 종목 2세트 압축! (예상 약 ${res.estimatedMinutes}분)`);
      }
    } else {
      showToast("압축할 미완료 3세트+ 근력 종목이 없습니다.");
    }
  });

  document.getElementById("dashModeSwapBtn")?.addEventListener("click", () => {
    const res = store.toggleRoutineMode();
    if (typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
    renderAll();
    sync.scheduleAutoPush(400);
    if (res.reverted) {
      showToast(`🔄 ${res.targetMode === "gym" ? "헬스 기구" : "홈트"} 루틴 원래 상태로 복구했습니다!`);
    } else if (res.convertedCount > 0) {
      showToast(`🔄 ${res.convertedCount}개 종목을 ${res.targetMode === "gym" ? "🏋️ 헬스 기구" : "🏠 홈트"}로 일괄 변환했습니다!`);
    } else {
      showToast("변환할 미완료 종목이 없습니다.");
    }
  });

  document.getElementById("dashReportBtn")?.addEventListener("click", () => {
    modals.openCompletionReportModal();
  });

  document.getElementById("syncReportBtn")?.addEventListener("click", () => {
    modals.openCompletionReportModal();
  });

  // Card Screen Top Controls
  document.getElementById("cardBackBtn")?.addEventListener("click", () => {
    if (cardCtrl && typeof cardCtrl.cancelAutoFlowWait === "function") cardCtrl.cancelAutoFlowWait();
    if (store.state.activeTab === "stretch") {
      store.state.stretchScreen = "dashboard";
    } else {
      store.state.todayScreen = "dashboard";
    }
    uiHistory.pop("card");
    renderAll();
  });

  document.getElementById("cardPrevBtn")?.addEventListener("click", () => {
    cardCtrl.navigateCardWithSwipe(-1);
  });

  document.getElementById("cardNextBtn")?.addEventListener("click", () => {
    cardCtrl.navigateCardWithSwipe(1);
  });

  document.getElementById("cardDirectFinishBtn")?.addEventListener("click", () => {
    const scope = typeof store.getActiveCardScope === "function" ? store.getActiveCardScope() : "strength";
    const items = typeof store.getCardExercises === "function" ? store.getCardExercises(scope) : store.getTodayRoutineExercises();
    const idx = typeof store.getActiveCardIndex === "function" ? store.getActiveCardIndex(scope) : store.state.todayCardIndex;
    const ex = items[idx] || items[0];
    if (ex) {
      modals.directFinishExercise(ex, store.getRecord(ex));
    }
  });

  // Catalog Filters
  document.querySelectorAll(".mode-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      store.state.mode = btn.dataset.mode;
      if (store.state.preset && store.state.preset !== "all" && !store.getFilteredCatalogExercises().length) {
        store.state.preset = "all";
      }
      store.persistState();
      renderCatalog({ store, sync, modals, uiHistory, onRenderAll: renderAll, showToast });
    });
  });

  let catalogSearchTimer = null;
  document.getElementById("catalogSearchInput")?.addEventListener("input", e => {
    store.state.searchQuery = e.target.value;
    if (catalogSearchTimer) clearTimeout(catalogSearchTimer);
    catalogSearchTimer = setTimeout(() => {
      catalogSearchTimer = null;
      renderCatalog({ store, sync, modals, uiHistory, onRenderAll: renderAll, showToast });
    }, 120);
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && modals && typeof modals.closeTopModal === "function") {
      if (modals.closeTopModal()) {
        e.preventDefault();
      }
    }
  });

  document.getElementById("catalogPrefFilter")?.addEventListener("change", e => {
    store.state.catalogFilter = e.target.value;
    store.persistState();
    renderCatalog({ store, sync, modals, uiHistory, onRenderAll: renderAll, showToast });
  });

  // Sync Tab Controls
  document.getElementById("soundToggleBtn")?.addEventListener("click", () => {
    store.state.soundEnabled = !store.state.soundEnabled;
    store.persistState();
    syncNativeSoundEnabled(store.state.soundEnabled);
    if (store.state.soundEnabled) playTapSound(true);
    renderSyncTab(store, { sync, showToast });
    showToast(store.state.soundEnabled ? "🔔 효과음 · 타이머 알림음 켜짐" : "🔕 효과음 · 타이머 알림음 꺼짐");
  });

  document.getElementById("autoCompleteWorkToggleBtn")?.addEventListener("click", () => {
    store.state.autoCompleteWorkTimer = !store.state.autoCompleteWorkTimer;
    store.persistState();
    renderSyncTab(store, { sync, showToast });
    showToast(store.state.autoCompleteWorkTimer ? "⚡ 시간제 수행 완료 시 세트 자동 체크 켜짐" : "수동 확인 후 세트 체크 모드");
  });

  document.getElementById("autoPowerSaveToggleBtn")?.addEventListener("click", () => {
    store.state.autoPowerSave = !(store.state.autoPowerSave !== false);
    store.persistState();
    if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
    renderSyncTab(store, { sync, showToast });
    showToast(
      store.state.autoPowerSave
        ? "🔋 자동 절전 켜짐 (무조작 시 시스템 화면 꺼짐 및 자동 종료)"
        : "🔆 항상 켜짐 모드 (앱 실행 중 화면 꺼짐 방지)"
    );
  });

  document.querySelectorAll("#idleBlackoutPresetRow [data-blackout-sec]").forEach(btn => {
    btn.addEventListener("click", () => {
      const sec = Number(btn.dataset.blackoutSec);
      store.state.idleBlackoutSec = Number.isFinite(sec) ? sec : 300;
      store.persistState();
      if (powerSaveCtrl) powerSaveCtrl.markInteraction({ force: true });
      renderSyncTab(store, { sync, showToast });
      showToast(
        store.state.idleBlackoutSec <= 0
          ? "🌙 무조작 화면꺼짐 허용 사용 안 함"
          : `🌙 ${Math.round(store.state.idleBlackoutSec / 60)}분 무조작 시 화면 켜짐 해제`
      );
    });
  });

  document.getElementById("autoDetectMissingImgBtn")?.addEventListener("click", () => {
    store.state.autoDetectMissingImage = !(store.state.autoDetectMissingImage !== false);
    store.persistState();
    renderSyncTab(store, { sync, showToast });
    showToast(
      store.state.autoDetectMissingImage
        ? "🖼️ 이미지 누락 자동 기록 켜짐 (중복 없이 자동 큐 적재)"
        : "🖼️ 이미지 누락 자동 기록 꺼짐 (버튼 클릭 시에만 저장)"
    );
  });

  document.getElementById("saveGasUrlBtn")?.addEventListener("click", () => {
    store.state.gasUrl = document.getElementById("gasUrlInput").value.trim();
    store.persistState();
    showToast("Apps Script URL이 저장되었습니다.");
  });

  // Full Backup JSON Export / Import
  document.getElementById("exportJsonBtn")?.addEventListener("click", () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      history: store.state.history,
      records: store.state.records,
      customExercises: store.state.customExercises,
      todayRoutine: store.state.todayRoutine,
      bodyCondition: store.state.bodyCondition,
      nextDayPlan: store.state.nextDayPlan,
      manualRidingLog: store.state.manualRidingLog,
      dislikedExercises: store.state.dislikedExercises,
      issueReports: store.issueReports ? store.issueReports.getSyncPayload() : null,
      soundEnabled: store.state.soundEnabled,
      autoPowerSave: store.state.autoPowerSave,
      idleBlackoutSec: store.state.idleBlackoutSec,
      autoDetectMissingImage: store.state.autoDetectMissingImage,
      weightStepKg: store.state.weightStepKg,
      autoCompleteWorkTimer: store.state.autoCompleteWorkTimer,
      bilateralWorkTimer: store.state.bilateralWorkTimer,
      metrics: store.refreshMetrics()
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = `workout_companion_backup_${store.state.sessionDate}.json`;
    a.click();
    showToast("📥 전체 백업 JSON이 다운로드되었습니다.");
  });

  document.getElementById("importJsonInput")?.addEventListener("change", e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("Invalid backup object");
        }
        if (data.records && typeof data.records === "object" && !Array.isArray(data.records)) {
          const normRecords = {};
          for (const [k, v] of Object.entries(data.records)) {
            if (v && typeof v === "object") normRecords[resolveExerciseId(k)] = v;
          }
          store.state.records = normRecords;
        }
        if (Array.isArray(data.history)) store.state.history = data.history;
        if (Array.isArray(data.customExercises)) store.state.customExercises = data.customExercises;
        if (data.todayRoutine && typeof data.todayRoutine === "object") store.state.todayRoutine = data.todayRoutine;
        if (data.bodyCondition && typeof data.bodyCondition === "object") {
          const condTs = data.bodyCondition.updatedAt ? Date.parse(data.bodyCondition.updatedAt) : NaN;
          if (!Number.isFinite(condTs) || getWorkoutDateStr(new Date(condTs)) === getWorkoutDateStr()) {
            store.state.bodyCondition = data.bodyCondition;
          }
        }
        if (data.nextDayPlan && typeof data.nextDayPlan === "object") store.state.nextDayPlan = data.nextDayPlan;
        if (data.manualRidingLog && typeof data.manualRidingLog === "object") store.state.manualRidingLog = data.manualRidingLog;
        if (Array.isArray(data.dislikedExercises)) {
          data.dislikedExercises.forEach(rawEid => {
            const eid = resolveExerciseId(rawEid);
            if (!eid) return;
            if (!store.state.records[eid]) {
              store.state.records[eid] = { sets: [], isCompleted: false, rpe: null, preference: "dislike", preferenceNote: "", lastUpdatedDate: "" };
            } else if (!store.state.records[eid].preference) {
              store.state.records[eid].preference = "dislike";
            }
          });
        }
        if (typeof data.soundEnabled === "boolean") store.state.soundEnabled = data.soundEnabled;
        syncNativeSoundEnabled(store.state.soundEnabled);
        if (typeof data.autoPowerSave === "boolean") store.state.autoPowerSave = data.autoPowerSave;
        if (typeof data.idleBlackoutSec === "number") store.state.idleBlackoutSec = data.idleBlackoutSec;
        if (typeof data.autoDetectMissingImage === "boolean") store.state.autoDetectMissingImage = data.autoDetectMissingImage;
        if (typeof data.weightStepKg === "number") store.state.weightStepKg = data.weightStepKg;
        if (typeof data.autoCompleteWorkTimer === "boolean") store.state.autoCompleteWorkTimer = data.autoCompleteWorkTimer;
        if (typeof data.bilateralWorkTimer === "boolean") store.state.bilateralWorkTimer = data.bilateralWorkTimer;

        store.syncDislikedList();
        store.ensureCurrentSessionDate();
        store.refreshMetrics();
        store.persistState();
        sync.scheduleAutoPush(300);
        renderAll();
        showToast("JSON 데이터를 성공적으로 불러왔습니다!");
      } catch (err) {
        showToast("올바른 JSON 파일이 아닙니다.");
      }
    };
    reader.readAsText(file);
  });

  if (store.state.lastSyncAt) {
    updateSyncBadge(`자동 동기화 ${store.state.lastSyncAt}`);
  }
  syncNativeSoundEnabled(store.state.soundEnabled);
  if (powerSaveCtrl) {
    powerSaveCtrl.attachWindowListeners();
    powerSaveCtrl.sync({ reason: "init" });
  }
  document.addEventListener("pointerdown", unlockWebAudio, { passive: true, once: true });
  renderAll();

  if (hasGasBridge() || store.state.gasUrl) {
    lastAutoSyncAt = Date.now();
    const overlay = document.getElementById("startupSyncOverlay");
    const skipBtn = document.getElementById("startupSyncSkipBtn");
    let settled = false;
    const hideOverlay = () => {
      if (settled) return;
      settled = true;
      overlay?.classList.add("hidden");
    };
    const todayStr = getWorkoutDateStr();
    const curRoutineDate = store.state.todayRoutine && store.state.todayRoutine.date ? store.state.todayRoutine.date : "";
    const subEl = overlay ? overlay.querySelector(".startup-sync-sub") : null;
    if (subEl && curRoutineDate && curRoutineDate < todayStr) {
      subEl.textContent = `이전 루틴(${curRoutineDate}) 감지됨 · 오늘(${todayStr}) AI 추천을 불러오는 중입니다`;
    }
    overlay?.classList.remove("hidden");
    updateSyncBadge("동기화 중...");
    skipBtn?.addEventListener("click", hideOverlay, { once: true });
    const safetyTimer = setTimeout(hideOverlay, 15000);
    Promise.resolve(sync.runAutoSync())
      .catch(() => {})
      .finally(() => {
        clearTimeout(safetyTimer);
        hideOverlay();
      });
  }
});

document.addEventListener("visibilitychange", () => {
  syncGuideVideosPlayback();
  syncAnimPhaseVisibility();
  if (document.visibilityState === "visible") {
    triggerThrottledAutoSync();
  }
});

window.addEventListener("pagehide", syncGuideVideosPlayback);
window.addEventListener("pageshow", () => {
  syncGuideVideosPlayback();
  triggerThrottledAutoSync();
});

window.addEventListener("online", () => {
  const hasUnsentIssues = Boolean(store.issueReports && store.issueReports.getSyncPayload().dirty);
  if ((store.state.pendingSync || hasUnsentIssues) && (hasGasBridge() || store.state.gasUrl)) {
    sync.runAutoSync();
  }
});
