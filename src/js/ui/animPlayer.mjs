/**
 * Shared live animation phase-sync controller, tempo progress bar,
 * briefing step highlight sync, and 1x / 0.5x / pause layered frame player.
 */
import { getAnimationTimingProfile, getAnimationKindLabel, sampleAnimationPhase, escHtml } from "../data.mjs";

const activeSessions = new Map();
const FAST_DISSOLVE_WALL_MS = 150;

export function renderAnimProgressBarHtml(profile, { isStretch = false } = {}) {
  if (!profile || !Array.isArray(profile.segPct) || profile.segPct.length <= 1) return "";
  return `
    <div class="hero-anim-progress${isStretch ? " is-stretch" : ""}" data-anim-progress="1" aria-hidden="true">
      ${profile.segPct
        .map(
          (pct, idx) =>
            `<span class="hero-anim-seg" style="width:${pct}%;"><span class="hero-anim-seg-fill" data-anim-seg-fill="${idx}" style="width:${idx === 0 ? "15%" : "0%"};"></span></span>`
        )
        .join("")}
    </div>
  `;
}

export function renderAnimControlsHtml({
  speed = 1,
  paused = false,
  speedAttr = "data-card-hero-speed=\"1\"",
  pauseAttr = "data-card-hero-pause=\"1\""
} = {}) {
  const isSlow = speed < 1;
  return `
    <div class="hero-anim-controls" role="group" aria-label="애니메이션 재생 제어">
      <button type="button" ${speedAttr} class="btn-tap hero-anim-ctrl-btn${isSlow ? " is-on" : ""}" aria-pressed="${isSlow ? "true" : "false"}" title="재생 속도 전환 (1x / 0.5x)">${isSlow ? "0.5×" : "1×"}</button>
      <button type="button" ${pauseAttr} class="btn-tap hero-anim-ctrl-btn${paused ? " is-on" : ""}" aria-pressed="${paused ? "true" : "false"}" aria-label="${paused ? "애니메이션 재생" : "애니메이션 일시정지"}">${paused ? "▶" : "⏸"}</button>
    </div>
  `;
}

export function renderSlowMoLayerStackHtml(media, exName = "") {
  if (!media || !Array.isArray(media.frames) || media.frames.length === 0) return "";
  return `
    <div class="hero-slowmo-stack" data-slowmo-stack="1">
      ${media.frames
        .map(
          (url, i) =>
            `<img class="hero-slowmo-frame" data-slowmo-frame="${i}" data-ex-media-img="1" src="${escHtml(url)}?v=1428" alt="${escHtml(exName)} ${i + 1}단계" style="visibility:${i === 0 ? "visible" : "hidden"};opacity:${i === 0 ? "1" : "0"};z-index:${i === 0 ? "1" : "0"};" loading="eager" decoding="sync">`
        )
        .join("")}
    </div>
  `;
}

export function formatAnimBadgeText({ phaseIdx, frameCount, phases, speed = 1, paused = false, kindLabel = "" }) {
  const num = phaseIdx + 1;
  const p = Array.isArray(phases) ? phases[phaseIdx] : null;
  const title = p && p.title ? String(p.title).trim() : "";
  const prefix = paused ? "⏸ " : speed < 1 ? "0.5× · " : "";
  if (title) return `${prefix}${num}/${frameCount} · ${title}`;
  return `${prefix}${num}/${frameCount}${kindLabel ? ` · ${kindLabel}` : ""}`;
}

export function stopAnimPhaseSync(scopeKey) {
  const s = activeSessions.get(scopeKey);
  if (!s) return;
  if (s.rafId && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(s.rafId);
  }
  s.rafId = 0;
  if (s.imgEl && s.onLoad) {
    s.imgEl.removeEventListener("load", s.onLoad);
  }
  activeSessions.delete(scopeKey);
}

function clearBriefingAnimHighlight(stepEls) {
  if (!stepEls) return;
  stepEls.forEach(el => {
    el.classList.remove("is-anim-active");
    el.style.removeProperty("--anim-step-prog");
  });
}

function paintSessionFrame(s) {
  const sample = sampleAnimationPhase(s.profile, s.elapsedMs);
  const { phaseIdx, phasePct, nextPhaseIdx } = sample;
  const cycleMs = s.profile && s.profile.cycleMs ? s.profile.cycleMs : 0;
  const segStart = s.profile && Array.isArray(s.profile.segStartMs) ? s.profile.segStartMs[phaseIdx] || 0 : 0;
  const segDur = Math.max(1, (s.profile && Array.isArray(s.profile.segMs) && s.profile.segMs[phaseIdx]) || 1);
  const modMs = cycleMs > 0 ? ((s.elapsedMs % cycleMs) + cycleMs) % cycleMs : 0;
  const localMs = Math.max(0, Math.min(segDur, modMs - segStart));
  // Short src-over smoothstep dissolve (<=150ms wall-clock & <=22% of segment):
  // keeps 78%+ of each phase razor-sharp while gliding smoothly between cuts
  // with zero optical-flow warping and zero double-exposure ghosting when paused.
  const fadeWindowMs = s.paused ? 0 : Math.min(FAST_DISSOLVE_WALL_MS * s.speed, segDur * 0.22);
  const inFastDissolve = fadeWindowMs > 0 && s.frameCount > 1 && localMs >= segDur - fadeWindowMs;
  let fadeAlpha = 0;
  if (inFastDissolve) {
    const rawT = Math.min(1, Math.max(0, (localMs - (segDur - fadeWindowMs)) / fadeWindowMs));
    fadeAlpha = rawT * rawT * (3 - 2 * rawT);
  }

  if (s.segFills && s.segFills.length > 0) {
    for (let i = 0; i < s.segFills.length; i++) {
      const fill = s.segFills[i];
      if (!fill) continue;
      fill.style.width = i < phaseIdx ? "100%" : i === phaseIdx ? `${phasePct.toFixed(1)}%` : "0%";
    }
  }

  if (s.slowFrames && s.slowFrames.length > 0) {
    for (let i = 0; i < s.slowFrames.length; i++) {
      const fr = s.slowFrames[i];
      if (!fr) continue;
      if (i === phaseIdx) {
        fr.style.visibility = "visible";
        fr.style.opacity = "1";
        fr.style.zIndex = "1";
      } else if (inFastDissolve && i === nextPhaseIdx) {
        fr.style.visibility = "visible";
        fr.style.opacity = fadeAlpha.toFixed(3);
        fr.style.zIndex = "2";
      } else {
        fr.style.visibility = "hidden";
        fr.style.opacity = "0";
        fr.style.zIndex = "0";
      }
    }
  }

  if (s.badgeEl && (s.lastPhaseIdx !== phaseIdx || !s.badgePainted)) {
    s.badgeEl.textContent = formatAnimBadgeText({
      phaseIdx,
      frameCount: s.frameCount,
      phases: s.phases,
      speed: s.speed,
      paused: s.paused,
      kindLabel: s.kindLabel
    });
    if (s.activeCueEl) {
      const p = Array.isArray(s.phases) ? s.phases[phaseIdx] : null;
      const cueTxt = p && p.cue ? String(p.cue).trim() : "";
      const titleTxt = p && p.title ? String(p.title).trim() : "";
      s.activeCueEl.textContent = cueTxt ? `${phaseIdx + 1}. [${titleTxt}] ${cueTxt}` : (titleTxt || "");
    }
    s.badgePainted = true;
  }

  if (s.stepEls && s.stepEls.length > 0) {
    for (let i = 0; i < s.stepEls.length; i++) {
      const el = s.stepEls[i];
      if (!el) continue;
      if (i === phaseIdx) {
        if (!el.classList.contains("is-anim-active")) el.classList.add("is-anim-active");
        el.style.setProperty("--anim-step-prog", `${phasePct.toFixed(1)}%`);
      } else {
        if (el.classList.contains("is-anim-active")) el.classList.remove("is-anim-active");
        if (el.style.getPropertyValue("--anim-step-prog")) {
          el.style.removeProperty("--anim-step-prog");
        }
      }
    }
  }
  s.lastPhaseIdx = phaseIdx;
}

export function getAnimElapsedMs(scopeKey) {
  const s = activeSessions.get(scopeKey);
  return s ? s.elapsedMs : 0;
}

export function startAnimPhaseSync({
  scopeKey,
  containerEl,
  stepListEl = null,
  stepSelector = ".card-briefing-step",
  exId,
  frameCount = 4,
  phases = [],
  enriched = null,
  speed = 1,
  paused = false,
  initialElapsedMs = 0
}) {
  stopAnimPhaseSync(scopeKey);
  if (!containerEl || frameCount <= 1) return null;

  const profile = getAnimationTimingProfile(exId, frameCount, enriched);
  const kindLabel = getAnimationKindLabel(profile.kind);
  const segFills = Array.from(containerEl.querySelectorAll("[data-anim-seg-fill]"));
  const slowFrames = Array.from(containerEl.querySelectorAll("[data-slowmo-frame]"));
  const badgeEl = containerEl.querySelector("[data-anim-phase-badge]");
  const imgEl = containerEl.querySelector("img[data-guide-anim]");
  const stepEls = stepListEl ? Array.from(stepListEl.querySelectorAll(stepSelector)) : [];
  const activeCueEl = stepListEl
    ? stepListEl.parentElement?.querySelector("[data-anim-active-cue]") || null
    : null;

  const session = {
    scopeKey,
    containerEl,
    stepEls,
    activeCueEl,
    segFills,
    slowFrames,
    badgeEl,
    imgEl,
    profile,
    frameCount,
    phases,
    kindLabel,
    speed: speed < 1 ? 0.5 : 1,
    paused: Boolean(paused),
    elapsedMs: Number(initialElapsedMs) || 0,
    lastTs: 0,
    lastPhaseIdx: -1,
    badgePainted: false,
    rafId: 0,
    onLoad: null
  };

  if (imgEl && !imgEl.complete && session.elapsedMs === 0) {
    session.onLoad = () => {
      if (activeSessions.get(scopeKey) !== session) return;
      session.elapsedMs = 0;
      session.lastTs = typeof performance !== "undefined" ? performance.now() : 0;
      paintSessionFrame(session);
    };
    imgEl.addEventListener("load", session.onLoad, { once: true });
  }

  activeSessions.set(scopeKey, session);
  paintSessionFrame(session);

  const reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (session.paused || reducedMotion || typeof requestAnimationFrame !== "function") {
    return session;
  }

  const tick = ts => {
    const cur = activeSessions.get(scopeKey);
    if (cur !== session) return;
    if (!session.containerEl.isConnected) {
      clearBriefingAnimHighlight(session.stepEls);
      stopAnimPhaseSync(scopeKey);
      return;
    }
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      session.lastTs = 0;
      session.rafId = 0;
      return;
    }
    if (session.lastTs > 0) {
      const dt = Math.min(120, Math.max(0, ts - session.lastTs));
      session.elapsedMs = (session.elapsedMs + dt * session.speed) % session.profile.cycleMs;
    }
    session.lastTs = ts;
    paintSessionFrame(session);
    session.rafId = requestAnimationFrame(tick);
  };

  session.rafId = requestAnimationFrame(tick);
  return session;
}

export function syncAnimPhaseVisibility() {
  if (typeof document === "undefined" || typeof requestAnimationFrame !== "function") return;
  const visible = document.visibilityState !== "hidden";
  for (const [key, s] of Array.from(activeSessions.entries())) {
    if (!s.containerEl || !s.containerEl.isConnected) {
      stopAnimPhaseSync(key);
      continue;
    }
    if (!visible) {
      if (s.rafId) cancelAnimationFrame(s.rafId);
      s.rafId = 0;
      s.lastTs = 0;
    } else if (!s.paused && !s.rafId) {
      s.lastTs = 0;
      const tick = ts => {
        const cur = activeSessions.get(key);
        if (cur !== s) return;
        if (!s.containerEl.isConnected) {
          stopAnimPhaseSync(key);
          return;
        }
        if (document.visibilityState === "hidden") {
          s.rafId = 0;
          s.lastTs = 0;
          return;
        }
        if (s.lastTs > 0) {
          const dt = Math.min(120, Math.max(0, ts - s.lastTs));
          s.elapsedMs = (s.elapsedMs + dt * s.speed) % s.profile.cycleMs;
        }
        s.lastTs = ts;
        paintSessionFrame(s);
        s.rafId = requestAnimationFrame(tick);
      };
      s.rafId = requestAnimationFrame(tick);
    }
  }
}
