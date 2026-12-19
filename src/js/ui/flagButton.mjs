/**
 * Shared 🚩 issue-report button renderer, 400ms long-press / short-tap gesture binder,
 * DOM flag-state updater, and broken/missing-image placeholder helper.
 */
import { extractImageKeyFromUrl } from "../issueReports.mjs";
import { escHtml } from "../data.mjs";
import { showActionToast as defaultShowActionToast, showToast as defaultShowToast } from "./toast.mjs";

export function renderFlagIconSvg(isReported = false) {
  if (isReported) {
    return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M5 21V4" stroke="#EA580C" stroke-width="2.2" stroke-linecap="round"/><path d="M5 4h11l-1.8 4.2L16 12.5H5z" fill="#EA580C" stroke="#EA580C" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M5 21V4m0 0h11l-1.8 4.2L16 12.5H5" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
}

export function renderFlagButtonHtml(ex, issueStore, options = {}) {
  if (!ex || !ex.id) return "";
  const reported = Boolean(issueStore && typeof issueStore.isReported === "function" && issueStore.isReported(ex.id));
  const extraClass = options.extraClass ? ` ${escHtml(options.extraClass)}` : "";
  const idAttr = options.id ? `id="${escHtml(options.id)}"` : "";
  const screen = escHtml(options.screen || "card");
  const imageUrlAttr = options.imageUrlOrPath ? `data-flag-img-url="${escHtml(options.imageUrlOrPath)}"` : "";
  const label = escHtml(reported ? `${ex.name} 오류 신고 수정` : `${ex.name} 오류·이미지 누락 신고`);
  return `<button ${idAttr} type="button" class="btn-tap flag-report-btn ${reported ? "is-reported" : ""}${extraClass}" data-flag-btn="1" data-flag-ex-id="${escHtml(ex.id)}" data-flag-screen="${screen}" ${imageUrlAttr} aria-pressed="${reported ? "true" : "false"}" aria-label="${label}" title="짧은 탭: 빠른 저장 · 길게 누르기: 유형 선택">${renderFlagIconSvg(reported)}</button>`;
}

export function syncFlagButtonsInDom(issueStore, exId = null) {
  if (typeof document === "undefined" || !issueStore) return;
  document.querySelectorAll('[data-flag-btn="1"]').forEach(btn => {
    const id = btn.dataset.flagExId;
    if (!id || (exId && id !== exId)) return;
    const reported = issueStore.isReported(id);
    btn.classList.toggle("is-reported", reported);
    btn.setAttribute("aria-pressed", reported ? "true" : "false");
    btn.innerHTML = renderFlagIconSvg(reported);
  });

  if (exId) {
    const active = issueStore.getActiveReport(exId);
    const hasMissing = Boolean(active && Array.isArray(active.issueTypes) && active.issueTypes.includes("image_missing"));
    document.querySelectorAll(`[data-missing-status-for="${exId}"]`).forEach(el => {
      if (hasMissing) {
        el.textContent = "✓ '이미지 누락' 로컬 저장됨 · Drive 동기화";
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });
  }
}

export function bindFlagGestureButtons(
  rootEl,
  { issueStore, resolveExercise, modals, sync, showActionToast, showToast, onFlagUpdated }
) {
  if (!rootEl || !issueStore) return;
  rootEl.querySelectorAll('[data-flag-btn="1"]').forEach(btn => {
    if (btn.dataset.flagBound === "1") return;
    btn.dataset.flagBound = "1";

    let pressTimer = null;
    let longPressTriggered = false;
    let movedOut = false;
    let startX = 0;
    let startY = 0;

    const getCtx = () => {
      const exId = btn.dataset.flagExId;
      const ex = typeof resolveExercise === "function" ? resolveExercise(exId) : null;
      const screen = btn.dataset.flagScreen || "card";
      const imageUrlOrPath = btn.dataset.flagImgUrl || "";
      return { ex, screen, imageUrlOrPath };
    };

    const clearPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const openTagSheet = () => {
      const { ex, screen, imageUrlOrPath } = getCtx();
      if (!ex || !modals || typeof modals.openIssueReportModal !== "function") return;
      modals.openIssueReportModal(ex, { screen, imageUrlOrPath });
    };

    btn.addEventListener("pointerdown", e => {
      if (e.button && e.button !== 0) return;
      longPressTriggered = false;
      movedOut = false;
      startX = e.clientX || 0;
      startY = e.clientY || 0;
      clearPress();
      pressTimer = setTimeout(() => {
        pressTimer = null;
        if (!movedOut) {
          longPressTriggered = true;
          openTagSheet();
        }
      }, 400);
    });

    btn.addEventListener("pointermove", e => {
      if (!pressTimer) return;
      const dx = (e.clientX || 0) - startX;
      const dy = (e.clientY || 0) - startY;
      if (Math.hypot(dx, dy) > 10) {
        movedOut = true;
        clearPress();
      }
    });

    btn.addEventListener("pointerup", clearPress);
    btn.addEventListener("pointercancel", clearPress);
    btn.addEventListener("pointerleave", clearPress);
    btn.addEventListener("contextmenu", e => e.preventDefault());

    btn.addEventListener("click", e => {
      e.stopPropagation();
      clearPress();
      if (longPressTriggered) {
        longPressTriggered = false;
        e.preventDefault();
        return;
      }
      if (movedOut) {
        movedOut = false;
        return;
      }

      const { ex, screen, imageUrlOrPath } = getCtx();
      if (!ex) return;

      if (issueStore.isReported(ex.id)) {
        openTagSheet();
        return;
      }

      const res = issueStore.reportQuickNeedsCheck(ex, { screen, imageUrlOrPath });
      syncFlagButtonsInDom(issueStore, ex.id);
      if (typeof onFlagUpdated === "function") onFlagUpdated(ex, res);
      if (sync && typeof sync.scheduleIssueReportSync === "function") {
        sync.scheduleIssueReportSync(3000);
      }

      const useActionToast = typeof showActionToast === "function" ? showActionToast : defaultShowActionToast;
      const useToast = typeof showToast === "function" ? showToast : defaultShowToast;
      if (typeof useActionToast === "function") {
        useActionToast(
          `'${ex.name}' 오류 저장됨`,
          "[유형 선택]",
          () => openTagSheet(),
          3500
        );
      } else if (typeof useToast === "function") {
        useToast(`'${ex.name}' 오류 저장됨  [유형 선택]`, 3500);
      }
    });
  });
}

export function renderMissingImagePlaceholderHtml(ex, issueStore, opts = {}) {
  const exId = escHtml((ex && ex.id) || "");
  const screen = escHtml(opts.screen || "card");
  const imageUrlOrPath = opts.imageUrlOrPath || "";
  const reasonText = escHtml(opts.reasonText || "이미지를 불러오지 못했습니다");
  const imageKey = escHtml(extractImageKeyFromUrl(imageUrlOrPath));
  const active = issueStore && typeof issueStore.getActiveReport === "function" ? issueStore.getActiveReport((ex && ex.id) || "") : null;
  const hasMissing = Boolean(active && Array.isArray(active.issueTypes) && active.issueTypes.includes("image_missing"));
  const safeUrl = escHtml(imageUrlOrPath || "");

  return `
    <div class="img-missing-placeholder" data-missing-placeholder="1">
      <div class="img-missing-icon" aria-hidden="true">🖼️</div>
      <div class="img-missing-title">${reasonText}</div>
      ${imageKey ? `<div class="img-missing-key">${imageKey}</div>` : ""}
      <button type="button" class="btn-tap img-missing-save-btn" data-missing-img-save="1" data-missing-ex-id="${exId}" data-missing-screen="${screen}" data-missing-url="${safeUrl}">
        ⚠️ 이미지 누락 저장
      </button>
      <div class="img-missing-status ${hasMissing ? "" : "hidden"}" data-missing-status-for="${exId}">
        ✓ '이미지 누락' 로컬 저장됨 · Drive 동기화
      </div>
    </div>
  `;
}

export function activateMissingImagePlaceholder(
  boxEl,
  { ex, screen, imageUrlOrPath, reasonText, store, issueStore, sync, modals, showToast, includeCornerFlag = true }
) {
  if (!boxEl || !ex) return;
  const autoDetectOn = !store || !store.state || store.state.autoDetectMissingImage !== false;
  if (autoDetectOn && issueStore && typeof issueStore.recordMissingImage === "function") {
    const res = issueStore.recordMissingImage(ex, { screen, imageUrlOrPath });
    if (res && res.added) {
      syncFlagButtonsInDom(issueStore, ex.id);
      if (sync && typeof sync.scheduleIssueReportSync === "function") {
        sync.scheduleIssueReportSync(3000);
      }
    }
  }

  const cornerFlagHtml = includeCornerFlag
    ? renderFlagButtonHtml(ex, issueStore, {
        screen,
        imageUrlOrPath,
        extraClass: "flag-overlay-corner"
      })
    : "";

  boxEl.classList.add("is-missing-media");
  boxEl.innerHTML = `${renderMissingImagePlaceholderHtml(ex, issueStore, {
    screen,
    imageUrlOrPath,
    reasonText
  })}${cornerFlagHtml}`;

  if (includeCornerFlag) {
    bindFlagGestureButtons(boxEl, {
      issueStore,
      resolveExercise: () => ex,
      modals,
      sync,
      showActionToast: defaultShowActionToast,
      showToast: showToast || defaultShowToast
    });
  }

  const saveBtn = boxEl.querySelector('[data-missing-img-save="1"]');
  if (saveBtn) {
    saveBtn.addEventListener("click", e => {
      e.stopPropagation();
      if (!issueStore) return;
      const res = issueStore.recordMissingImage(ex, { screen, imageUrlOrPath });
      syncFlagButtonsInDom(issueStore, ex.id);
      if (sync && typeof sync.scheduleIssueReportSync === "function") {
        sync.scheduleIssueReportSync(3000);
      }
      const notify = typeof showToast === "function" ? showToast : defaultShowToast;
      if (typeof notify === "function") {
        notify(
          res && res.added
            ? `⚠️ '${ex.name}' 이미지 누락 저장됨`
            : `✓ '${ex.name}' 이미지 누락이 이미 기록됨`
        );
      }
    });
  }
}

export function attachMediaErrorDetector(
  boxEl,
  { ex, screen, store, issueStore, sync, modals, showToast, includeCornerFlag = true, reasonText }
) {
  if (!boxEl || !ex) return;

  let handled = false;
  const triggerBroken = failedUrl => {
    if (handled) return;
    handled = true;
    activateMissingImagePlaceholder(boxEl, {
      ex,
      screen,
      imageUrlOrPath: failedUrl,
      reasonText: reasonText || "운동 이미지를 불러오지 못했습니다",
      store,
      issueStore,
      sync,
      modals,
      showToast,
      includeCornerFlag
    });
  };

  const bindImgEl = imgEl => {
    const onImgErr = () => {
      const fallbackUrl = imgEl.dataset ? imgEl.dataset.fallbackFull : "";
      if (fallbackUrl && imgEl.dataset.fallbackTried !== "1") {
        imgEl.dataset.fallbackTried = "1";
        imgEl.src = fallbackUrl;
        imgEl.addEventListener("error", () => triggerBroken(imgEl.getAttribute("src") || ""), { once: true });
        return;
      }
      triggerBroken(imgEl.getAttribute("src") || "");
    };
    imgEl.addEventListener("error", onImgErr, { once: true });
    if (imgEl.complete && imgEl.naturalWidth === 0) {
      onImgErr();
      return false;
    }
    return true;
  };

  const videoEl = boxEl.querySelector("video[data-guide-video]");
  if (videoEl) {
    videoEl.addEventListener(
      "error",
      () => {
        const fbAnim = videoEl.dataset ? videoEl.dataset.fallbackAnim : "";
        const fbFull = videoEl.dataset ? videoEl.dataset.fallbackFull : "";
        const nextSrc = fbAnim || fbFull;
        if (nextSrc && videoEl.parentNode) {
          const img = document.createElement("img");
          img.setAttribute("data-ex-media-img", "1");
          img.setAttribute("alt", ex.name || "");
          img.className = "img-contain";
          img.style.width = "100%";
          img.style.height = "100%";
          img.style.objectFit = "contain";
          img.style.display = "block";
          if (fbFull && nextSrc !== fbFull) img.dataset.fallbackFull = fbFull;
          img.src = nextSrc;
          videoEl.replaceWith(img);
          bindImgEl(img);
        } else {
          triggerBroken(videoEl.getAttribute("src") || "");
        }
      },
      { once: true }
    );
  }

  const imgEls = Array.from(boxEl.querySelectorAll("img"));
  for (const imgEl of imgEls) {
    if (!bindImgEl(imgEl)) break;
  }
}
