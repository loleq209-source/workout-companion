/**
 * Local issue report store (wc_issue_reports_v1), quick-tag normalization,
 * duplicate active-report merging, missing-image auto-detection, and sync queue state.
 */
import { getGuideMedia, resolveAssetBase, resolveExerciseId } from "./data.mjs";

export const ISSUE_REPORTS_STORAGE_KEY = "wc_issue_reports_v1";
export const APP_VERSION = "3.8";

export const ISSUE_TAG_META = [
  { id: "image_missing", icon: "🖼️", label: "이미지 누락" },
  { id: "image_mismatch", icon: "🔄", label: "이미지 불일치" },
  { id: "text_error", icon: "📝", label: "설명·이름 오류" },
  { id: "app_bug", icon: "⏱️", label: "타이머·동작 버그" }
];

export function getRuntimeAppVersion() {
  if (typeof navigator !== "undefined" && typeof navigator.userAgent === "string") {
    const m = navigator.userAgent.match(/WorkoutCompanionApp\/([\d.]+)/);
    if (m && m[1]) return `WorkoutCompanionApp/${m[1]}`;
  }
  return `web-${APP_VERSION}`;
}

/**
 * Deduplicates tags and removes temporary "needs_check" once >= 1 specific tag is chosen.
 */
export function normalizeIssueTypes(tags) {
  const list = Array.isArray(tags) ? tags : [];
  const deduped = [];
  for (const raw of list) {
    const t = String(raw || "").trim();
    if (t && !deduped.includes(t)) deduped.push(t);
  }
  const specifics = deduped.filter(t => t !== "needs_check");
  if (specifics.length > 0) return specifics;
  return deduped.length > 0 ? deduped : ["needs_check"];
}

export function extractImageKeyFromUrl(urlOrPath) {
  const clean = String(urlOrPath || "").split("?")[0].split("#")[0];
  if (!clean) return "";
  const seg = clean.split("/").pop() || "";
  return seg.replace(/\.[a-z0-9]+$/i, "");
}

export function resolveExerciseImageMeta(ex, overrideUrlOrPath = "") {
  const exId = (ex && ex.id) || "";
  const isCustom = String(exId).startsWith("custom_");
  const resolvedId = isCustom ? exId : resolveExerciseId(exId);
  const media = exId ? getGuideMedia(resolvedId) : null;
  let imageUrlOrPath = String(overrideUrlOrPath || "").trim();
  if (!imageUrlOrPath) {
    if (media && media.full) {
      imageUrlOrPath = media.full;
    } else if (ex && ex.imageUrlOrPath) {
      imageUrlOrPath = String(ex.imageUrlOrPath);
    } else if (resolvedId && !isCustom) {
      imageUrlOrPath = `${resolveAssetBase()}assets/guides/${resolvedId}_full.webp`;
    }
  }
  const imageKey = (ex && ex.imageKey) || extractImageKeyFromUrl(imageUrlOrPath);
  return { media, imageUrlOrPath, imageKey, isCustom };
}

function loadRawReports(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return { items: [], pendingRemoveIds: [], dirty: false };
  }
  try {
    const raw = storage.getItem(ISSUE_REPORTS_STORAGE_KEY);
    if (!raw) return { items: [], pendingRemoveIds: [], dirty: false };
    const parsed = JSON.parse(raw);
    return {
      items: Array.isArray(parsed && parsed.items) ? parsed.items : [],
      pendingRemoveIds: Array.isArray(parsed && parsed.pendingRemoveIds) ? parsed.pendingRemoveIds.filter(Boolean) : [],
      dirty: Boolean(parsed && parsed.dirty)
    };
  } catch (e) {
    return { items: [], pendingRemoveIds: [], dirty: false };
  }
}

function sortItemsDesc(items) {
  return items.sort((a, b) => String((b && b.reportedAt) || "").localeCompare(String((a && a.reportedAt) || "")));
}

export function createIssueReportStore(
  storage = typeof localStorage !== "undefined" ? localStorage : null,
  options = {}
) {
  const getAppVersion = typeof options.getAppVersion === "function" ? options.getAppVersion : getRuntimeAppVersion;
  const loaded = loadRawReports(storage);
  const state = {
    items: loaded.items.map(it => Object.assign({}, it)),
    pendingRemoveIds: [...new Set(loaded.pendingRemoveIds)],
    dirty: loaded.dirty
  };
  let revision = 0;

  function persist() {
    if (!storage || typeof storage.setItem !== "function") return;
    try {
      storage.setItem(
        ISSUE_REPORTS_STORAGE_KEY,
        JSON.stringify({
          items: state.items,
          pendingRemoveIds: state.pendingRemoveIds,
          dirty: state.dirty
        })
      );
    } catch (e) {}
  }

  function canonicalIdFor(exOrId) {
    const raw = typeof exOrId === "string" ? exOrId : exOrId && (exOrId.exerciseId || exOrId.id);
    if (!raw) return "";
    return String(raw).startsWith("custom_") ? String(raw) : resolveExerciseId(String(raw));
  }

  function getReport(exOrId) {
    const exId = canonicalIdFor(exOrId);
    if (!exId) return null;
    return state.items.find(it => it && canonicalIdFor(it.exerciseId || it.id) === exId) || null;
  }

  function getActiveReport(exOrId) {
    const found = getReport(exOrId);
    return found && found.resolved !== true ? found : null;
  }

  function isReported(exOrId) {
    return Boolean(getActiveReport(exOrId));
  }

  function saveReport(exOrId, opts = {}) {
    const exObj = typeof exOrId === "object" && exOrId ? exOrId : { id: exOrId, name: opts.exerciseName || exOrId };
    const exId = canonicalIdFor(exObj);
    if (!exId) return null;

    const existingIdx = state.items.findIndex(it => it && canonicalIdFor(it.exerciseId || it.id) === exId);
    const existing = existingIdx >= 0 ? state.items[existingIdx] : null;
    const isReopen = Boolean(existing && existing.resolved === true);
    const isActiveExisting = Boolean(existing && existing.resolved !== true);

    const incomingTags = normalizeIssueTypes(opts.issueTypes || ["needs_check"]);
    const mergedTags =
      isActiveExisting && !opts.replaceTags
        ? normalizeIssueTypes([...(existing.issueTypes || []), ...incomingTags])
        : incomingTags;

    const hasNoteField = opts.note !== undefined && opts.note !== null;
    const cleanIncomingNote = hasNoteField ? String(opts.note).trim().slice(0, 120) : "";
    let mergedNote = cleanIncomingNote;
    if (isActiveExisting && !opts.replaceNote) {
      if (!cleanIncomingNote && existing.note) {
        mergedNote = String(existing.note).slice(0, 120);
      }
    }

    const imgMeta = resolveExerciseImageMeta(exObj, opts.imageUrlOrPath || "");
    const nowIso = opts.reportedAt || new Date().toISOString();
    const record = {
      exerciseId: exId,
      exerciseName: exObj.name || exObj.label || exObj.exerciseName || (existing && existing.exerciseName) || exId,
      mode: exObj.mode || (existing && existing.mode) || "home",
      category: exObj.category || (existing && existing.category) || "",
      equipment: exObj.equipment || (existing && existing.equipment) || "",
      imageKey: opts.imageKey !== undefined ? String(opts.imageKey) : (imgMeta.imageKey || (existing && existing.imageKey) || ""),
      imageUrlOrPath: imgMeta.imageUrlOrPath || (existing && existing.imageUrlOrPath) || "",
      issueTypes: mergedTags,
      note: mergedNote,
      autoDetected:
        opts.autoDetected !== undefined
          ? Boolean(opts.autoDetected)
          : (isActiveExisting ? Boolean(existing.autoDetected) : false),
      screen: opts.screen || (existing && existing.screen) || "card",
      appVersion: opts.appVersion || getAppVersion(),
      reportedAt: nowIso,
      resolved: false,
      resolvedAt: null,
      ...(opts.replaceTags ? { replaceTags: true } : {})
    };

    state.pendingRemoveIds = state.pendingRemoveIds.filter(id => id !== exId);
    if (existingIdx >= 0) {
      state.items[existingIdx] = record;
    } else {
      state.items.push(record);
    }
    sortItemsDesc(state.items);
    state.dirty = true;
    revision += 1;
    persist();
    return {
      item: record,
      merged: isActiveExisting,
      reopened: isReopen
    };
  }

  /**
   * Plan 1 short-tap when unreported: saves immediately with ["needs_check"].
   */
  function reportQuickNeedsCheck(ex, ctx = {}) {
    const active = getActiveReport(ex);
    if (active) {
      return { alreadyReported: true, item: active };
    }
    const res = saveReport(ex, {
      issueTypes: ["needs_check"],
      autoDetected: false,
      screen: ctx.screen || "card",
      imageUrlOrPath: ctx.imageUrlOrPath || ""
    });
    return { alreadyReported: false, item: res && res.item };
  }

  /**
   * Plan 2 bottom-sheet save: explicit selected tags & 120-char note.
   */
  function saveDetailedReport(ex, ctx = {}) {
    const selectedTags = normalizeIssueTypes(ctx.issueTypes || []);
    return saveReport(ex, {
      issueTypes: selectedTags,
      note: ctx.note !== undefined ? String(ctx.note) : "",
      replaceTags: true,
      replaceNote: true,
      autoDetected: false,
      screen: ctx.screen || "card",
      imageUrlOrPath: ctx.imageUrlOrPath || ""
    });
  }

  /**
   * Plan 3 broken/missing image detection:
   * - Deduplicates if an active report already has "image_missing" (unless forceRecord).
   * - Preserves existing active issueTypes/note when merging.
   */
  function recordMissingImage(ex, ctx = {}) {
    const active = getActiveReport(ex);
    if (active && Array.isArray(active.issueTypes) && active.issueTypes.includes("image_missing")) {
      return { added: false, duplicate: true, item: active };
    }
    const res = saveReport(ex, {
      issueTypes: ["image_missing"],
      autoDetected: true,
      screen: ctx.screen || "card",
      imageUrlOrPath: ctx.imageUrlOrPath || "",
      imageKey: ctx.imageKey
    });
    return { added: true, duplicate: false, item: res && res.item };
  }

  /**
   * Unreport an item locally & queue its ID in pendingRemoveIds for Drive deletion.
   */
  function removeReport(exOrId) {
    const exId = canonicalIdFor(exOrId);
    if (!exId) return false;
    const prevLen = state.items.length;
    state.items = state.items.filter(it => it && canonicalIdFor(it.exerciseId || it.id) !== exId);
    if (prevLen !== state.items.length && !state.pendingRemoveIds.includes(exId)) {
      state.pendingRemoveIds.push(exId);
    }
    state.dirty = true;
    revision += 1;
    persist();
    return state.items.length !== prevLen;
  }

  function getSyncPayload() {
    return {
      items: state.items.filter(it => it && it.resolved !== true).map(it => Object.assign({}, it)),
      removeIds: state.pendingRemoveIds.slice(),
      dirty: state.dirty,
      revision
    };
  }

  function markSynced(sentSnapshot = null, serverResult = null) {
    const snap = sentSnapshot || { removeIds: [], revision };
    const sentRemoveSet = new Set(Array.isArray(snap.removeIds) ? snap.removeIds : []);
    if (sentRemoveSet.size > 0) {
      state.pendingRemoveIds = state.pendingRemoveIds.filter(id => !sentRemoveSet.has(id));
    }
    if (serverResult && Array.isArray(serverResult.items)) {
      reconcileWithServerItems(serverResult.items, snap.revision === revision);
    }
    if (snap.revision === revision && state.pendingRemoveIds.length === 0) {
      state.dirty = false;
    } else {
      state.dirty = true;
    }
    persist();
  }

  function reconcileWithServerItems(serverItems, noLocalPendingEdits) {
    if (!Array.isArray(serverItems)) return;
    const pendingDeleteSet = new Set(state.pendingRemoveIds);
    const localById = new Map();
    state.items.forEach(it => {
      const id = canonicalIdFor(it && (it.exerciseId || it.id));
      if (id) localById.set(id, it);
    });

    const nextList = [];
    const seen = new Set();

    serverItems.forEach(srv => {
      const id = canonicalIdFor(srv && (srv.exerciseId || srv.id));
      if (!id || pendingDeleteSet.has(id)) return;
      seen.add(id);
      const loc = localById.get(id);
      if (!loc || noLocalPendingEdits) {
        nextList.push(Object.assign({}, srv, { exerciseId: id }));
      } else {
        const locAt = String(loc.reportedAt || "");
        const srvAt = String(srv.reportedAt || "");
        if (srv.resolved === true && srv.resolvedAt && String(srv.resolvedAt) > locAt) {
          nextList.push(Object.assign({}, srv, { exerciseId: id }));
        } else if (locAt >= srvAt) {
          nextList.push(loc);
        } else {
          nextList.push(Object.assign({}, srv, { exerciseId: id }));
        }
      }
    });

    // Preserve any local-only active items not yet reflected on server
    state.items.forEach(loc => {
      const id = canonicalIdFor(loc && (loc.exerciseId || loc.id));
      if (id && !seen.has(id) && !pendingDeleteSet.has(id) && loc.resolved !== true) {
        nextList.push(loc);
      }
    });

    sortItemsDesc(nextList);
    state.items = nextList;
  }

  function applyServerData(serverData) {
    if (!serverData || !Array.isArray(serverData.items)) return;
    const noPendingLocal = !state.dirty && state.pendingRemoveIds.length === 0;
    reconcileWithServerItems(serverData.items, noPendingLocal);
    persist();
  }

  return {
    state,
    persist,
    getReport,
    getActiveReport,
    isReported,
    saveReport,
    reportQuickNeedsCheck,
    saveDetailedReport,
    recordMissingImage,
    removeReport,
    getSyncPayload,
    markSynced,
    applyServerData
  };
}
