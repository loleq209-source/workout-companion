/**
 * Today Workout Completion Report Modal Renderer (v14.10):
 * - Celebration Hero (Title, Date, Completion Ring, Streak, Active Est. Time, PR Badge)
 * - Anatomical Muscle Heatmap (interactive spotlight by region)
 * - Accurate 4-Tile KPI Summary (Strength sets vs Stretch rounds, sTSS delta, Volume delta, Intensity mix)
 * - Live 4-Part Recovery Freshness Gauges (Push/Pull/Legs/Core reflecting today's session immediately)
 * - Compact 2-Column Region Breakdown (clickable to spotlight heatmap)
 * - Completed Exercise Summary List (with PR / Weight Delta / Swap / Extra / Intensity chips)
 * - 1-Tap Next-Day Mode Reservation (synced to nextDayPlan)
 * - Summary Copy + Extra Exercise Recommendation + RideMate Cooldown CTA
 */
import { buildTodayReportData, REGION_ELLIPSES } from "../muscleMap.mjs";
import { resolveAssetBase, escHtml } from "../data.mjs";
import { addDaysLocal, getWorkoutDateStr } from "../date.mjs";
import { hasRideMateBridge } from "../bridge.mjs";

const LEVEL_OPACITY = {
  primary: 0.9,
  secondary: 0.58,
  stretch: 0.68
};

const NEXT_DAY_QUICK_OPTS = [
  { id: "home_30", label: "홈트 30분" },
  { id: "home_15", label: "15분 퀵" },
  { id: "gym", label: "헬스장" },
  { id: "riding_focus", label: "라이딩 우선" }
];

const FRESHNESS_ITEMS = [
  { key: "push", label: "밀기" },
  { key: "pull", label: "당기기" },
  { key: "legs", label: "하체" },
  { key: "core", label: "코어" }
];

function renderMuscleGlowOverlay(regionStats) {
  const groups = Object.entries(REGION_ELLIPSES)
    .map(([regionId, ellipses]) => {
      const stat = regionStats[regionId];
      const level = stat ? stat.level : "rest";
      if (level === "rest") return "";
      const opacity = LEVEL_OPACITY[level] || 0.6;
      const gradId = `grad-${level}`;
      const shapes = ellipses
        .map(e => {
          const tf = e.rot ? ` transform="rotate(${e.rot} ${e.cx} ${e.cy})"` : "";
          return `<ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}" fill="url(#${gradId})"${tf} />`;
        })
        .join("");
      return `<g data-region="${escHtml(regionId)}" data-level="${escHtml(level)}" class="heatmap-region-group is-${escHtml(level)}" opacity="${opacity}" filter="url(#muscleGlow)">${shapes}</g>`;
    })
    .filter(Boolean)
    .join("");

  return `
    <svg viewBox="0 0 1200 896" class="heatmap-overlay-svg" aria-label="전면·후면 근육 발광 오버레이">
      <defs>
        <filter id="muscleGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <radialGradient id="grad-primary" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#a3e635" stop-opacity="1" />
          <stop offset="65%" stop-color="#a3e635" stop-opacity="0.72" />
          <stop offset="100%" stop-color="#a3e635" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="grad-secondary" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#65a30d" stop-opacity="1" />
          <stop offset="65%" stop-color="#65a30d" stop-opacity="0.65" />
          <stop offset="100%" stop-color="#65a30d" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="grad-stretch" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="1" />
          <stop offset="65%" stop-color="#38bdf8" stop-opacity="0.68" />
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
        </radialGradient>
      </defs>
      ${groups}
    </svg>
  `;
}

function renderCompletionRingSvg(pct) {
  const r = 19;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const offset = circ * (1 - clamped / 100);
  const stroke = clamped >= 100 ? "#a3e635" : clamped >= 50 ? "#bef264" : "#38bdf8";
  return `
    <div class="report-ring-wrap" aria-label="완료율 ${clamped}%">
      <svg viewBox="0 0 46 46" class="report-ring-svg">
        <circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="4.5" />
        <circle cx="23" cy="23" r="${r}" fill="none" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
          transform="rotate(-90 23 23)" />
      </svg>
      <span class="report-ring-text tabular-nums">${clamped}%</span>
    </div>
  `;
}

export function buildReportCopyText(data) {
  const lines = [];
  const d = data.sessionDate || getWorkoutDateStr();
  lines.push(`[Workout Companion] ${d} · ${data.routineTitle || "오늘 운동"}`);
  const setDetail = data.stretchRoundsDone > 0
    ? `근력 ${data.strengthSetsDone}세트 · 이완 ${data.stretchRoundsDone}R`
    : `${data.strengthSetsDone || data.totalSetsDone}세트`;
  lines.push(
    `완료: ${data.completedExercises}/${data.totalExercises}종목 (${data.completionPct}%) · ${setDetail} · sTSS ${data.todayStss.toFixed(1)}${data.totalVolumeKg > 0 ? ` · 총 ${data.totalVolumeKg.toLocaleString()}kg` : ""}`
  );
  if (data.avgRpe != null) {
    lines.push(`평균 강도: RPE ${data.avgRpe}${data.prCount > 0 ? ` · PR 갱신 ${data.prCount}개` : ""}${data.streakDays > 0 ? ` · ${data.streakDays}일 연속` : ""}`);
  }
  if (Array.isArray(data.exerciseSummaries) && data.exerciseSummaries.length > 0) {
    lines.push("");
    for (const ex of data.exerciseSummaries) {
      const vol = !ex.isStretch && ex.weightKg > 0 ? `${ex.weightKg}kg × ${ex.reps}` : ex.reps;
      const unit = ex.isStretch ? "R" : "세트";
      const tag = ex.isPr ? " [PR]" : ex.weightDelta > 0 ? ` [+${ex.weightDelta}kg]` : "";
      lines.push(`- ${ex.name}: ${ex.completedSets}${unit} (${vol})${ex.isStretch ? " [이완]" : ` [${ex.intensityLabel}]`}${tag}`);
    }
  }
  lines.push("");
  lines.push(`회복 가이드: ${data.recoveryGuide}`);
  return lines.join("\n");
}

export function renderCompletionReportModal(store) {
  const body = document.getElementById("reportModalBody");
  if (!body) return;

  const data = buildTodayReportData(store);
  const maxRegionLoad = data.strengthBreakdown.reduce((m, r) => Math.max(m, r.load), 1);
  const baseImgSrc = `${resolveAssetBase()}assets/muscle_map_base.webp`;
  const tomorrow = addDaysLocal(getWorkoutDateStr(), 1);
  const plan = store.state && store.state.nextDayPlan;
  const activeNextMode = plan && plan.targetDate === tomorrow ? plan.mode : null;

  const stssDeltaHtml =
    data.stssDelta != null && data.stssDelta !== 0
      ? `<span class="report-delta ${data.stssDelta > 0 ? "is-up" : "is-down"}">${data.stssDelta > 0 ? `+${data.stssDelta}` : data.stssDelta}</span>`
      : "";
  const volDeltaHtml =
    data.volumeDeltaKg != null && data.volumeDeltaKg !== 0
      ? `<span class="report-delta ${data.volumeDeltaKg > 0 ? "is-up" : "is-down"}">${data.volumeDeltaKg > 0 ? `+${data.volumeDeltaKg.toLocaleString()}` : data.volumeDeltaKg.toLocaleString()}kg</span>`
      : "";
  const setSubText =
    data.stretchRoundsDone > 0
      ? `근력 ${data.strengthSetsDone}세트 · 이완 ${data.stretchRoundsDone}R`
      : `${data.strengthSetsDone || data.totalSetsDone}세트 완료`;
  const ic = data.intensityCounts || { light: 0, moderate: 0, hard: 0 };
  const intensityMix =
    ic.light + ic.moderate + ic.hard > 0
      ? [
          ic.hard > 0 ? `강함 ${ic.hard}` : "",
          ic.moderate > 0 ? `적당 ${ic.moderate}` : "",
          ic.light > 0 ? `약함 ${ic.light}` : ""
        ]
          .filter(Boolean)
          .join(" · ")
      : "이완·가동성 중심";

  const headline =
    data.completionPct >= 100
      ? "오늘 루틴 완벽 클리어!"
      : data.completedExercises > 0
        ? "멋진 진전이에요!"
        : "오늘의 컨디션 리포트";

  body.innerHTML = `
    <!-- 1. Celebration Hero Banner -->
    <div class="report-hero-banner">
      <div style="min-width:0; flex:1;">
        <div class="report-hero-kicker">${escHtml(data.sessionDate)} · ${escHtml(headline)}</div>
        <div class="report-hero-title">${escHtml(data.routineTitle)}</div>
        <div class="report-hero-badges">
          ${data.streakDays > 0 ? `<span class="report-stat-chip is-accent">🔥 ${data.streakDays}일 연속</span>` : ""}
          ${data.activeLast7Days > 0 ? `<span class="report-stat-chip">최근 7일 ${data.activeLast7Days}회</span>` : ""}
          ${data.estimatedActiveMin > 0 ? `<span class="report-stat-chip">⏱ 약 ${data.estimatedActiveMin}분</span>` : ""}
          ${data.prCount > 0 ? `<span class="report-stat-chip is-pr">🏆 PR ${data.prCount}개</span>` : ""}
        </div>
      </div>
      ${renderCompletionRingSvg(data.completionPct)}
    </div>

    <!-- 2. Responsive Grid (1-col mobile / 2-col tablet >= 740px) -->
    <div class="report-grid-layout">
      <!-- Left Column: Muscle Heatmap + 4 KPIs + 4-Part Recovery Gauges -->
      <div class="report-col stack-2">
        <div class="report-heatmap-box">
          <div class="report-heatmap-stage" data-heatmap-stage="1">
            <img src="${baseImgSrc}" alt="전면·후면 근육 해부도" class="heatmap-base-img" loading="eager">
            ${renderMuscleGlowOverlay(data.regionStats)}
            <span class="heatmap-corner-label" style="left: 8px;">FRONT</span>
            <span class="heatmap-corner-label" style="right: 8px;">BACK</span>
            <span id="reportFocusBadge" class="report-focus-badge hidden"></span>
          </div>
          <div class="heatmap-legend">
            <span><i class="legend-dot" style="background:#a3e635; box-shadow:0 0 6px rgba(163,230,53,0.6);"></i>주 자극</span>
            <span><i class="legend-dot" style="background:#65a30d;"></i>보조 자극</span>
            <span><i class="legend-dot" style="background:#38bdf8;"></i>이완·가동성</span>
            <span><i class="legend-dot" style="background:#26262a; border:1px solid #3f3f46;"></i>휴식</span>
          </div>
        </div>

        <!-- 4-Tile KPI Summary -->
        <div class="report-kpi-grid">
          <div class="report-kpi-tile">
            <div class="report-kpi-label">완료 볼륨</div>
            <div class="report-kpi-val tabular-nums">${data.completedExercises}/${data.totalExercises}종목</div>
            <div class="report-kpi-sub is-lime tabular-nums">${escHtml(setSubText)}</div>
          </div>
          <div class="report-kpi-tile">
            <div class="report-kpi-label">오늘 근력 부하</div>
            <div class="report-kpi-val is-lime tabular-nums">${data.todayStss.toFixed(1)} <small>sTSS</small>${stssDeltaHtml}</div>
            <div class="report-kpi-sub tabular-nums">통합 ATL ${Number(data.totalAtl || 0).toFixed(1)}</div>
          </div>
          <div class="report-kpi-tile">
            <div class="report-kpi-label">총 들어올린 중량</div>
            <div class="report-kpi-val tabular-nums">${data.totalVolumeKg > 0 ? `${data.totalVolumeKg.toLocaleString()}kg` : "맨몸 중심"}${volDeltaHtml}</div>
            <div class="report-kpi-sub tabular-nums">${data.prevSessionVolumeKg != null && data.totalVolumeKg > 0 ? `직전 ${data.prevSessionVolumeKg.toLocaleString()}kg` : "가동성·코어 포함"}</div>
          </div>
          <div class="report-kpi-tile">
            <div class="report-kpi-label">평균 체감 강도</div>
            <div class="report-kpi-val tabular-nums">${data.avgRpe != null ? `RPE ${data.avgRpe}` : "이완 세션"}</div>
            <div class="report-kpi-sub">${escHtml(intensityMix)}</div>
          </div>
        </div>

        <!-- Live 4-Part Recovery Freshness -->
        <div class="report-section-card">
          <div class="row-between">
            <strong class="report-section-title">현재 부위별 회복도</strong>
            <span class="report-section-hint">오늘 자극 즉시 반영</span>
          </div>
          <div class="report-freshness-grid">
            ${FRESHNESS_ITEMS.map(item => {
              const pct = Math.max(0, Math.min(100, Number((data.muscleFreshness || {})[item.key] ?? 100)));
              const barCls = pct >= 75 ? "is-fresh" : pct >= 50 ? "is-mid" : "is-tired";
              return `
                <div class="report-fresh-item">
                  <div class="row-between" style="font-size:10.5px;">
                    <span style="font-weight:800; color:var(--text-soft);">${item.label}</span>
                    <span class="tabular-nums report-fresh-pct ${barCls}">${pct}%</span>
                  </div>
                  <div class="report-fresh-track">
                    <div class="report-fresh-fill ${barCls}" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>

      <!-- Right Column: Interactive Region Bars + Exercise Summary + Recovery + Next-Day Plan + CTAs -->
      <div class="report-col stack-2">
        <!-- Muscle Region Detail Breakdown (2-column compact & interactive) -->
        <div class="report-section-card">
          <div class="row-between">
            <strong class="report-section-title">부위별 자극 상세</strong>
            <span class="report-section-hint">탭하면 히트맵 강조</span>
          </div>
          ${
            data.strengthBreakdown.length > 0
              ? `
            <div class="report-region-grid">
              ${data.strengthBreakdown
                .map(r => {
                  const pct = Math.max(10, Math.round((r.load / maxRegionLoad) * 100));
                  const barColor = r.level === "primary" ? "#a3e635" : "#65a30d";
                  const rpeText = r.avgRpe != null ? ` · RPE ${r.avgRpe}` : "";
                  return `
                    <button type="button" class="btn-tap report-region-btn" data-report-region="${escHtml(r.id)}" data-report-region-label="${escHtml(r.short)} (${r.totalSets}세트${escHtml(rpeText)})">
                      <div class="row-between" style="width:100%; font-size:10.5px; gap:4px;">
                        <strong style="color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(r.short)}</strong>
                        <span class="tabular-nums" style="color:var(--text-soft); font-weight:700; white-space:nowrap;">${r.totalSets}세트${escHtml(rpeText)}</span>
                      </div>
                      <div class="report-region-track">
                        <div style="width:${pct}%; height:100%; border-radius:999px; background:${barColor};"></div>
                      </div>
                    </button>
                  `;
                })
                .join("")}
            </div>
          `
              : `<div style="font-size:11.5px; color:var(--text-muted);">오늘 완료된 근력 세트가 아직 없습니다.</div>`
          }
          ${
            data.stretchedOnly.length > 0
              ? `
            <div class="report-stretch-row">
              <span class="report-cyan-pill">🧘 이완 완료: ${escHtml(data.stretchedOnly.join(" · "))}</span>
            </div>
          `
              : ""
          }
        </div>

        <!-- Completed Exercises Summary -->
        <div class="report-section-card">
          <div class="row-between">
            <strong class="report-section-title">수행 종목 요약</strong>
            <span class="report-section-hint">${data.exerciseSummaries.length}종목 기록</span>
          </div>
          ${
            data.exerciseSummaries.length > 0
              ? `
            <div class="report-ex-list">
              ${data.exerciseSummaries
                .map(ex => {
                  const unit = ex.isStretch ? "R" : "세트";
                  const metricText = !ex.isStretch && ex.weightKg > 0
                    ? `${ex.completedSets}${unit} · ${ex.weightKg}kg × ${ex.reps}`
                    : `${ex.completedSets}${unit} · ${ex.reps}`;
                  const chips = [];
                  if (ex.isPr) chips.push(`<span class="report-ex-chip is-pr">🏆 PR</span>`);
                  else if (ex.weightDelta != null && ex.weightDelta > 0) chips.push(`<span class="report-ex-chip is-up">+${ex.weightDelta}kg</span>`);
                  if (ex.swappedFrom) chips.push(`<span class="report-ex-chip">↔ 교체</span>`);
                  if (ex.isExtra) chips.push(`<span class="report-ex-chip is-accent">⚡ 추가</span>`);
                  if (!ex.isStretch) {
                    chips.push(`<span class="report-ex-chip is-int-${escHtml(ex.intensityCode)}">${escHtml(ex.intensityLabel)}</span>`);
                  } else {
                    chips.push(`<span class="report-ex-chip is-stretch">이완</span>`);
                  }
                  return `
                    <div class="report-ex-row">
                      <div style="min-width:0; flex:1;">
                        <div class="report-ex-name">${escHtml(ex.name)}</div>
                        <div class="report-ex-meta tabular-nums">${escHtml(metricText)}</div>
                      </div>
                      <div class="report-ex-chips">${chips.join("")}</div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          `
              : `<div style="font-size:11.5px; color:var(--text-muted);">아직 체크된 운동 기록이 없습니다.</div>`
          }
        </div>

        <!-- Recovery Guide Banner -->
        <div class="report-recovery-banner">
          💡 ${escHtml(data.recoveryGuide)}
        </div>

        <!-- 1-Tap Next-Day Mode Reservation -->
        <div class="report-section-card report-next-plan-card">
          <div class="row-between">
            <strong class="report-section-title">📅 내일(${escHtml(tomorrow.slice(5))}) 모드 예약</strong>
            <span class="report-section-hint" id="reportNextPlanHint">${activeNextMode ? "예약됨 · 탭해 해제" : "원탭 선택"}</span>
          </div>
          <div class="report-next-plan-row">
            ${NEXT_DAY_QUICK_OPTS.map(opt => `
              <button type="button" class="btn-tap report-next-plan-btn${activeNextMode === opt.id ? " active" : ""}" data-report-next-plan="${opt.id}" aria-pressed="${activeNextMode === opt.id ? "true" : "false"}">${opt.label}</button>
            `).join("")}
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="report-cta-row">
          <button id="reportCopySummaryBtn" type="button" class="btn-tap report-copy-btn">📋 요약 복사</button>
          <button id="reportOpenExtraBtn" type="button" class="btn-tap report-extra-cta-btn">⚡ 추가운동 추천</button>
        </div>
        ${
          hasRideMateBridge()
            ? `<button id="reportOpenRideMateBtn" type="button" class="btn-tap btn-secondary report-ridemate-btn">
                 🚴 RideMate에서 쿨다운/연계 라이딩
               </button>`
            : ""
        }
      </div>
    </div>
  `;
}
