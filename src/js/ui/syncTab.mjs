/**
 * Tab 3: RideMate Integrated Condition & Fatigue Cards, Streak/Calendar/PR Analytics,
 * Sound & Timer Settings, and Expandable Session History.
 */
import { hasRideMateBridge, openRideMateFromApp } from "../bridge.mjs";
import { calculateWorkoutMetrics, computeSessionStss, computeHistoryAnalytics } from "../metrics.mjs";
import { getAllExercises, isWarmupOrStretch } from "../data.mjs";
import { formatLocalTimeHHMM, getWorkoutDateStr, addDaysLocal } from "../date.mjs";

const expandedDates = new Set();
let selectedPrExerciseId = "";
let manualRidingExpanded = true;
let ridingDraftType = null;
let ridingDraftMin = null;
let ridingDraftZone = null;

const NEXT_DAY_MODE_OPTIONS = [
  { id: "home_30", label: "홈트 30분" },
  { id: "home_15", label: "홈트 15분 퀵" },
  { id: "gym", label: "헬스장 기구" },
  { id: "riding_focus", label: "라이딩 우선(하체 제외)" }
];

export function renderNextDayPlanCard(store, { sync = null, showToast = null } = {}) {
  const container = document.getElementById("cardNextDayPlan");
  if (!container) return;

  const today = getWorkoutDateStr();
  const tomorrow = addDaysLocal(today, 1);
  const plan = store.state.nextDayPlan || null;
  const activeMode = plan && plan.targetDate === tomorrow ? plan.mode : null;
  const activeOpt = NEXT_DAY_MODE_OPTIONS.find(o => o.id === activeMode) || null;

  container.innerHTML = `
    <div class="row-between" style="gap:6px;">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:15px;">📅</span>
        <strong style="color:#ffffff; font-size:13.5px; font-weight:800;">내일 모드 예약</strong>
      </div>
      <span class="badge ${activeOpt ? "badge-lime" : "badge-muted"}" style="font-size:10px;">
        ${tomorrow.slice(5)} · ${activeOpt ? activeOpt.label : "미예약"}
      </span>
    </div>
    <div style="font-size:11px; color:var(--text-muted); line-height:1.4;">
      내일 아침 루틴 생성 시 우선 반영됩니다. (선택 버튼 재탭 시 해제)
    </div>
    <div class="sync-plan-grid">
      ${NEXT_DAY_MODE_OPTIONS.map(
        o => `
        <button type="button" class="btn-tap sync-plan-btn ${activeMode === o.id ? "active" : ""}" data-next-day-mode="${o.id}">
          ${o.label}
        </button>
      `
      ).join("")}
    </div>
  `;

  container.querySelectorAll("[data-next-day-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const picked = btn.dataset.nextDayMode;
      if (typeof store.setNextDayPlan === "function") {
        const updated = store.setNextDayPlan(picked);
        renderNextDayPlanCard(store, { sync, showToast });
        if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
        if (sync && typeof sync.scheduleAutoPush === "function") sync.scheduleAutoPush(300);
        if (showToast) {
          const nextOpt = NEXT_DAY_MODE_OPTIONS.find(o => o.id === updated.mode);
          showToast(
            nextOpt
              ? `📅 내일(${updated.targetDate}) 모드 예약: ${nextOpt.label}`
              : "📅 내일 모드 예약이 해제되었습니다."
          );
        }
      }
    });
  });
}

export function renderManualRidingCard(store, { sync = null, showToast = null } = {}) {
  const container = document.getElementById("cardManualRidingLog");
  if (!container) return;

  const today = getWorkoutDateStr();
  const savedLog = store.state.manualRidingLog && store.state.manualRidingLog.date ? store.state.manualRidingLog : null;
  const isTodaySaved = Boolean(savedLog && savedLog.date === today);

  if (!ridingDraftType) ridingDraftType = (savedLog && savedLog.type) || "indoor";
  if (!ridingDraftMin) ridingDraftMin = (savedLog && Number(savedLog.durationMin)) || 45;
  if (!ridingDraftZone) ridingDraftZone = (savedLog && savedLog.zone) || "Z2";

  const savedLabel = savedLog
    ? `${savedLog.date.slice(5)} · ${savedLog.type === "outdoor" ? "야외 라이딩" : "실내 로라"} ${savedLog.durationMin}분 · ${savedLog.zone}`
    : "미입력";

  container.innerHTML = `
    <div class="row-between" style="gap:6px;">
      <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
        <span style="font-size:15px;">🚴</span>
        <strong style="color:#ffffff; font-size:13.5px; font-weight:800;">간편 로라·라이딩 기록</strong>
      </div>
      <div class="row-gap" style="gap:5px; flex-shrink:0;">
        <span class="badge ${isTodaySaved ? "badge-lime" : "badge-muted"}" style="font-size:10px;">${savedLabel}</span>
        <button id="manualRidingCollapseBtn" type="button" class="btn-tap badge badge-muted" style="font-size:10px; padding:3px 8px;">${manualRidingExpanded ? "접기 ▲" : "입력 ▼"}</button>
      </div>
    </div>
    ${
      manualRidingExpanded
        ? `
      <div class="stack-2" style="padding-top:2px;">
        <div class="grid-2" style="gap:6px;">
          <button type="button" class="btn-tap sync-plan-btn ${ridingDraftType === "indoor" ? "active" : ""}" data-riding-type="indoor" style="height:32px; font-size:11.5px;">🏠 실내 로라</button>
          <button type="button" class="btn-tap sync-plan-btn ${ridingDraftType === "outdoor" ? "active" : ""}" data-riding-type="outdoor" style="height:32px; font-size:11.5px;">🌤️ 야외 라이딩</button>
        </div>
        <div class="row-between" style="gap:6px; flex-wrap:wrap;">
          <div class="riding-quick-pills">
            ${[30, 45, 60, 90]
              .map(
                m => `<button type="button" class="btn-tap badge ${Number(ridingDraftMin) === m ? "badge-lime" : "badge-muted"}" data-riding-min="${m}" style="padding:5px 10px; font-size:11px;">${m}분</button>`
              )
              .join("")}
          </div>
          <div class="row-gap" style="gap:4px;">
            <input id="manualRidingMinInput" type="number" min="1" max="600" inputmode="numeric" class="input-dark tabular-nums" value="${ridingDraftMin}" style="width:66px; height:30px; font-size:12px; padding:0 8px; text-align:center;">
            <span style="font-size:11px; color:var(--text-muted); font-weight:700;">분</span>
          </div>
        </div>
        <div class="row-between" style="gap:6px; flex-wrap:nowrap;">
          <div class="riding-quick-pills" style="flex-wrap:nowrap;">
            ${["Z1", "Z2", "Z3", "Z4"]
              .map(
                z => `<button type="button" class="btn-tap badge ${ridingDraftZone === z ? "badge-lime" : "badge-muted"}" data-riding-zone="${z}" style="padding:5px 10px; font-size:11px;">${z}</button>`
              )
              .join("")}
          </div>
          <button id="saveManualRidingBtn" type="button" class="btn-tap btn-primary" style="width:auto; flex-shrink:0; height:32px; padding:0 14px; font-size:11.5px;">💾 저장</button>
        </div>
      </div>
    `
        : ""
    }
  `;

  document.getElementById("manualRidingCollapseBtn")?.addEventListener("click", () => {
    manualRidingExpanded = !manualRidingExpanded;
    renderManualRidingCard(store, { sync, showToast });
  });

  container.querySelectorAll("[data-riding-type]").forEach(btn => {
    btn.addEventListener("click", () => {
      ridingDraftType = btn.dataset.ridingType;
      renderManualRidingCard(store, { sync, showToast });
    });
  });

  container.querySelectorAll("[data-riding-min]").forEach(btn => {
    btn.addEventListener("click", () => {
      ridingDraftMin = Number(btn.dataset.ridingMin) || 45;
      renderManualRidingCard(store, { sync, showToast });
    });
  });

  const minInp = document.getElementById("manualRidingMinInput");
  if (minInp) {
    minInp.addEventListener("input", () => {
      const val = Number(minInp.value);
      if (Number.isFinite(val) && val > 0) {
        ridingDraftMin = Math.min(600, Math.round(val));
      }
    });
  }

  container.querySelectorAll("[data-riding-zone]").forEach(btn => {
    btn.addEventListener("click", () => {
      ridingDraftZone = btn.dataset.ridingZone;
      renderManualRidingCard(store, { sync, showToast });
    });
  });

  document.getElementById("saveManualRidingBtn")?.addEventListener("click", () => {
    const curInp = document.getElementById("manualRidingMinInput");
    const mins = curInp ? Math.max(1, Math.min(600, Math.round(Number(curInp.value) || ridingDraftMin || 45))) : ridingDraftMin;
    ridingDraftMin = mins;
    if (typeof store.setManualRidingLog === "function") {
      const saved = store.setManualRidingLog({
        date: today,
        type: ridingDraftType,
        durationMin: mins,
        zone: ridingDraftZone
      });
      renderManualRidingCard(store, { sync, showToast });
      if (sync && typeof sync.commitTodayHistory === "function") sync.commitTodayHistory();
      if (sync && typeof sync.scheduleAutoPush === "function") sync.scheduleAutoPush(300);
      if (showToast) {
        const typeLbl = saved.type === "outdoor" ? "야외 라이딩" : "실내 로라";
        showToast(`🚴 ${typeLbl} ${saved.durationMin}분 (${saved.zone}) 기록 & 동기화 예약됨`);
      }
    }
  });
}

export function renderMetricsCards(store) {
  const container1 = document.getElementById("cardIntegratedCondition");
  const container2 = document.getElementById("cardMuscleFreshness");
  if (!container1 || !container2) return;

  const m = calculateWorkoutMetrics(store.state.history, store.state.wellness);
  store.state.metrics = m;

  const tsb = m.cycling && m.cycling.tsb != null ? m.cycling.tsb : null;
  let tsbStr = "--";
  let tsbColor = "var(--text-muted)";
  if (tsb !== null) {
    tsbStr = tsb > 0 ? `+${tsb}` : `${tsb}`;
    tsbColor = tsb > 0 ? "var(--accent)" : tsb >= -10 ? "var(--amber)" : "var(--rose)";
  }

  const todayStssStr = m.todayStss != null ? m.todayStss.toFixed(1) : "0.0";
  const totalAtlStr = m.totalAtl != null ? m.totalAtl.toFixed(1) : "--";
  const ctlStr = m.cycling && m.cycling.ctl != null ? m.cycling.ctl.toFixed(1) : "--";
  const atlStr = m.cycling && m.cycling.atl != null ? m.cycling.atl.toFixed(1) : "--";
  const strengthAtlStr = m.strengthAtl7d != null ? m.strengthAtl7d.toFixed(1) : "0.0";

  const rmIsLive = store.state.wellness && store.state.wellness.source === "ridemate-intent";
  const rmLiveBadge = rmIsLive ? "RideMate 실시간" : "RideMate 연동";
  const rmJumpChip = hasRideMateBridge()
    ? `<button type="button" id="btnJumpRideMateMetrics" style="padding:2px 7px;border-radius:6px;border:1px solid rgba(163,230,53,0.45);background:rgba(163,230,53,0.12);color:#bef264;font-size:10px;font-weight:700;cursor:pointer;">🚴 RideMate ›</button>`
    : `<span class="badge badge-muted" style="font-size:10px; font-family:monospace; background:rgba(255,255,255,0.06);">${rmLiveBadge}</span>`;
  container1.innerHTML = `
    <div class="row-between">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:15px;">⚡</span>
        <strong style="color:#ffffff; font-size:13.5px; font-weight:800;">통합 컨디션 & 피로도</strong>
      </div>
      <div style="display:flex; align-items:center; gap:5px;">
        ${rmIsLive ? `<span class="badge badge-muted" style="font-size:9.5px; font-family:monospace; color:#bef264; background:rgba(163,230,53,0.12);">실시간</span>` : ""}
        ${rmJumpChip}
      </div>
    </div>

    <div class="grid-3" style="margin-top:2px;">
      <div class="metric-tile">
        <div style="font-size:10.5px; color:var(--text-muted); font-weight:600;">자전거 TSB</div>
        <div class="tabular-nums" style="font-size:18px; font-weight:900; color:${tsbColor}; margin-top:3px; letter-spacing:-0.5px;">${tsbStr}</div>
        <div style="font-size:9.5px; color:var(--text-muted); margin-top:2px;">컨디션 지수</div>
      </div>
      <div class="metric-tile">
        <div style="font-size:10.5px; color:var(--text-muted); font-weight:600;">오늘 근력 sTSS</div>
        <div class="tabular-nums" style="font-size:18px; font-weight:900; color:#ffffff; margin-top:3px; letter-spacing:-0.5px;">${todayStssStr}</div>
        <div style="font-size:9.5px; color:var(--text-muted); margin-top:2px;">근력 부하</div>
      </div>
      <div class="metric-tile">
        <div style="font-size:10.5px; color:var(--text-muted); font-weight:600;">통합 ATL</div>
        <div class="tabular-nums" style="font-size:18px; font-weight:900; color:var(--accent); margin-top:3px; letter-spacing:-0.5px;">${totalAtlStr}</div>
        <div style="font-size:9.5px; color:var(--text-muted); margin-top:2px;">전신 피로도</div>
      </div>
    </div>

    <div style="display:flex; align-items:center; justify-content:space-between; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:6px 10px; font-size:11px; color:var(--text-muted); margin-top:2px;">
      <span>🚴 RideMate 라이딩:</span>
      <span style="color:#ffffff; font-weight:700; font-family:monospace;">CTL ${ctlStr} · ATL ${atlStr} <span style="color:var(--text-muted); font-weight:400;">(근력 ATL ${strengthAtlStr})</span></span>
    </div>
  `;
  const jumpMetricsBtn = document.getElementById("btnJumpRideMateMetrics");
  if (jumpMetricsBtn) {
    jumpMetricsBtn.addEventListener("click", () => {
      const hero = store.state.todayRoutine;
      openRideMateFromApp(hero && hero.cyclingGuide ? hero.cyclingGuide : "", store);
    });
  }

  const groups = [
    { key: "push", label: "상체 밀기", desc: "가슴·어깨·삼두" },
    { key: "pull", label: "상체 당기기", desc: "등·이두·악력" },
    { key: "legs", label: "하체 (자전거 포함)", desc: "대퇴·둔근·종아리" },
    { key: "core", label: "코어", desc: "복직·복사근·기립근" }
  ];

  const getFreshnessColor = pct => {
    if (pct >= 80) return "var(--accent)";
    if (pct >= 60) return "var(--amber)";
    return "var(--rose)";
  };

  container2.innerHTML = `
    <div class="row-between">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:15px;">💪</span>
        <strong style="color:#ffffff; font-size:13.5px; font-weight:800;">부위별 회복도 & 주간 볼륨</strong>
      </div>
      <span style="font-size:10.5px; color:var(--text-muted);">권장 8~14세트/주</span>
    </div>
    <div class="stack-2" style="margin-top:4px; gap:10px;">
      ${groups
        .map(g => {
          const pct = m.muscleFreshness && m.muscleFreshness[g.key] != null ? m.muscleFreshness[g.key] : 100;
          const hardSets = m.weeklyHardSets && m.weeklyHardSets[g.key] != null ? m.weeklyHardSets[g.key] : 0;
          const color = getFreshnessColor(pct);
          return `
            <div style="display:flex; flex-direction:column; gap:4px;">
              <div class="row-between" style="font-size:12px;">
                <div style="display:flex; align-items:baseline; gap:5px;">
                  <span style="font-weight:700; color:#ffffff;">${g.label}</span>
                  <span style="font-size:10px; color:var(--text-muted);">${g.desc}</span>
                </div>
                <div class="tabular-nums" style="font-size:11.5px;">
                  <span style="color:${color}; font-weight:800;">회복 ${pct}%</span>
                  <span style="color:var(--text-muted); font-size:10.5px;"> · 주간 <strong style="color:#fff;">${hardSets}</strong>세트</span>
                </div>
              </div>
              <div class="freshness-track">
                <div class="freshness-fill" style="width:${pct}%; background:${color};"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

export function renderProgressAnalyticsCard(store) {
  const container = document.getElementById("cardProgressAnalytics");
  if (!container) return;

  const analytics = computeHistoryAnalytics(store.state.history, getAllExercises(store.state.customExercises));
  const prs = analytics.exercisePrs || [];
  if (prs.length > 0 && (!selectedPrExerciseId || !prs.some(p => p.id === selectedPrExerciseId))) {
    selectedPrExerciseId = prs[0].id;
  }
  const topPrs = prs.filter(p => p.maxWeightKg > 0).slice(0, 3);
  const pickedPr = prs.find(p => p.id === selectedPrExerciseId) || null;

  container.innerHTML = `
    <div class="row-between">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:15px;">🏆</span>
        <strong style="color:#ffffff; font-size:13.5px; font-weight:800;">운동 스트릭 · 28일 캘린더 & PR</strong>
      </div>
      <span class="badge ${analytics.streakDays > 0 ? "badge-lime" : "badge-muted"}" style="font-size:10.5px;">🔥 연속 ${analytics.streakDays}일</span>
    </div>

    <div class="grid-3" style="gap:6px;">
      <div class="metric-tile">
        <div style="font-size:10px; color:var(--text-muted); font-weight:600;">연속 스트릭</div>
        <div class="tabular-nums" style="font-size:16px; font-weight:900; color:var(--accent); margin-top:2px;">${analytics.streakDays}일</div>
      </div>
      <div class="metric-tile">
        <div style="font-size:10px; color:var(--text-muted); font-weight:600;">최근 7일 운동</div>
        <div class="tabular-nums" style="font-size:16px; font-weight:900; color:#ffffff; margin-top:2px;">${analytics.activeLast7Days}일</div>
      </div>
      <div class="metric-tile">
        <div style="font-size:10px; color:var(--text-muted); font-weight:600;">누적 운동일</div>
        <div class="tabular-nums" style="font-size:16px; font-weight:900; color:#ffffff; margin-top:2px;">${analytics.totalActiveDays}일</div>
      </div>
    </div>

    <div>
      <div class="row-between" style="font-size:10.5px; color:var(--text-muted); margin-bottom:5px;">
        <span>최근 28일 활동 히트맵 (탭=기록 펼치기)</span>
        <span>${analytics.calendarDays[0]?.date.slice(5)} ~ 오늘</span>
      </div>
      <div class="cal-grid-7">
        ${analytics.calendarDays
          .map(d => {
            const cls = d.level > 0 ? `lvl-${d.level}` : "";
            const recoveryCls = d.isRecoveryOnly ? "is-recovery-only" : "";
            const todayCls = d.isToday ? "is-today" : "";
            const dayNum = Number(d.date.slice(8));
            const daySummary = d.isRecoveryOnly
              ? `이완 ${d.completedStretchRounds || 0}라운드`
              : `근력 ${d.completedStrengthSets || d.completedSets || 0}세트${d.completedStretchRounds > 0 ? ` · 이완 ${d.completedStretchRounds}R` : ""} · sTSS ${d.stss}`;
            return `
              <button type="button" class="btn-tap cal-day-cell ${cls} ${recoveryCls} ${todayCls}" data-cal-date="${d.date}" title="${d.date} · ${daySummary}">
                <span>${dayNum}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    </div>

    ${
      prs.length > 0
        ? `
      <div style="border-top:1px solid var(--border); padding-top:8px;" class="stack-2">
        <div class="row-between" style="gap:6px;">
          <strong style="font-size:12px; color:#ffffff;">종목별 최고 기록(PR)</strong>
          <select id="analyticsPrSelect" class="input-dark" style="width:auto; max-width:58%; height:28px; font-size:11px; padding:0 8px;">
            ${prs.map(p => `<option value="${p.id}" ${p.id === selectedPrExerciseId ? "selected" : ""}>${p.name} (${p.sessionsCount}회)</option>`).join("")}
          </select>
        </div>
        ${
          pickedPr
            ? `
          <div class="pr-row-card">
            <div style="min-width:0; flex:1;">
              <div style="font-size:12px; font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${pickedPr.name}</div>
              <div style="font-size:10px; color:var(--text-muted); margin-top:2px;">최근 ${pickedPr.lastDate.slice(5)} · 누적 ${pickedPr.sessionsCount}세션${pickedPr.bestEst1Rm > pickedPr.maxWeightKg ? ` · 추정1RM ${pickedPr.bestEst1Rm}kg` : ""}</div>
            </div>
            <div style="text-align:right; flex-shrink:0;">
              <div class="tabular-nums" style="font-size:13px; font-weight:900; color:var(--accent);">
                ${pickedPr.maxWeightKg > 0 ? `PR ${pickedPr.maxWeightKg}kg` : `최고 ${pickedPr.bestReps || pickedPr.lastReps || "-"}`}
              </div>
              ${
                pickedPr.weightDelta != null && pickedPr.weightDelta !== 0
                  ? `<div style="font-size:10px; font-weight:800; color:${pickedPr.weightDelta > 0 ? "var(--accent)" : "var(--amber)"};">${pickedPr.weightDelta > 0 ? `+${pickedPr.weightDelta}kg ↑` : `${pickedPr.weightDelta}kg ↓`}</div>`
                  : `<div style="font-size:10px; color:var(--text-muted);">${pickedPr.lastReps}</div>`
              }
            </div>
          </div>
        `
            : ""
        }
        ${
          topPrs.length > 1
            ? `<div style="font-size:10.5px; color:var(--text-muted); line-height:1.4;">🏅 주요 중량 PR: ${topPrs.map(p => `${p.name.replace(/^[0-9]+kg\s*/, "")} ${p.maxWeightKg}kg`).join(" · ")}</div>`
            : ""
        }
      </div>
    `
        : ""
    }
  `;

  container.querySelectorAll("[data-cal-date]").forEach(btn => {
    btn.addEventListener("click", () => {
      const d = btn.dataset.calDate;
      const histCard = document.querySelector(`.hist-card[data-hist-date="${d}"]`);
      if (histCard) {
        expandedDates.add(d);
        renderHistoryList(store);
        const refreshed = document.querySelector(`.hist-card[data-hist-date="${d}"]`);
        if (refreshed && refreshed.scrollIntoView) {
          refreshed.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });
  });

  const prSel = document.getElementById("analyticsPrSelect");
  if (prSel) {
    prSel.addEventListener("change", () => {
      selectedPrExerciseId = prSel.value;
      renderProgressAnalyticsCard(store);
    });
  }
}

export function renderHistoryList(store) {
  const container = document.getElementById("historyListWrap");
  const badge = document.getElementById("historyCountBadge");
  if (!container) return;

  const history = store.state.history || [];
  if (badge) badge.textContent = `${history.length}건`;

  if (!history.length) {
    container.innerHTML = `<div style="font-size:12px; color:var(--text-muted); text-align:center; padding:12px;">저장된 과거 세션이 없습니다.</div>`;
    return;
  }

  const allById = new Map(getAllExercises(store.state.customExercises).map(x => [x.id, x]));

  container.innerHTML = history
    .slice()
    .sort((a, b) => String((b && b.date) || "").localeCompare(String((a && a.date) || "")))
    .slice(0, 10)
    .map(h => {
      const localHHMM = formatLocalTimeHHMM(h.savedAt || h.timestamp);
      const stss = computeSessionStss(h);
      const isExpanded = expandedDates.has(h.date);
      const escS = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      const exRows = (h.exercises || h.items || [])
        .map(e => {
          const exMeta = e.id ? allById.get(e.id) : null;
          const isStretchItem = isWarmupOrStretch(exMeta || e);
          const w = !isStretchItem && e.actualWeightKg > 0 ? `${e.actualWeightKg}kg · ` : "";
          const setsCnt = e.completedSets != null ? e.completedSets : (e.plannedSets != null ? e.plannedSets : 0);
          const unitStr = isStretchItem ? "라운드" : "세트";
          const rpe = isStretchItem ? "이완 완료" : (e.rpe != null ? `RPE ${e.rpe}` : "RPE 미기록");
          const rpeColor = isStretchItem ? "#7dd3fc" : "var(--accent)";
          return `
            <div class="row-between" style="font-size:11px; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
              <span style="color:${e.isCompleted ? "#fff" : "var(--text-muted)"};">${e.isCompleted ? "✓" : "○"} ${escS(e.name)}</span>
              <span class="tabular-nums" style="color:var(--text-muted); flex-shrink:0; margin-left:6px;">${escS(w)}${setsCnt}${unitStr} · <strong style="color:${rpeColor};">${escS(rpe)}</strong></span>
            </div>
          `;
        })
        .join("");

      return `
        <div style="background:var(--card-2); border:1px solid var(--border); border-radius:14px; padding:10px 12px; cursor:pointer;" data-hist-date="${escS(h.date)}" class="hist-card stack-2">
          <div class="row-between" style="gap:8px;">
            <div style="min-width:0; flex:1;">
              <div style="font-size:12.5px; font-weight:800; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escS(h.date)} · ${escS(h.routineTitle || "운동 세션")}</div>
              <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">완료: ${h.summary ? `${h.summary.completedExercises}/${h.summary.totalExercises}종목 (${h.summary.completedSets}/${h.summary.totalSets}세트)` : "-"}${stss > 0 ? ` · sTSS ${stss}` : ""}</div>
            </div>
            <div class="row-gap" style="gap:4px; flex-shrink:0;">
              ${localHHMM ? `<span class="badge badge-muted" style="font-size:10px;">${localHHMM}</span>` : ""}
              <span style="font-size:10px; color:var(--text-muted);">${isExpanded ? "▲" : "▼"}</span>
            </div>
          </div>
          ${isExpanded ? `<div style="margin-top:4px; padding-top:4px; border-top:1px solid var(--border);">${exRows}</div>` : ""}
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".hist-card").forEach(el => {
    el.addEventListener("click", () => {
      const d = el.dataset.histDate;
      if (expandedDates.has(d)) expandedDates.delete(d);
      else expandedDates.add(d);
      renderHistoryList(store);
    });
  });
}

export function renderSyncTab(store, opts = {}) {
  renderNextDayPlanCard(store, opts);
  renderManualRidingCard(store, opts);
  renderMetricsCards(store);
  renderProgressAnalyticsCard(store);
  renderHistoryList(store);
  const urlInput = document.getElementById("gasUrlInput");
  if (urlInput) urlInput.value = store.state.gasUrl || "";

  const soundBtn = document.getElementById("soundToggleBtn");
  if (soundBtn) {
    const on = !!store.state.soundEnabled;
    soundBtn.textContent = on ? "켜짐 (ON)" : "꺼짐 (OFF)";
    soundBtn.className = `btn-tap badge ${on ? "badge-lime" : "badge-muted"}`;
  }

  const autoBtn = document.getElementById("autoCompleteWorkToggleBtn");
  if (autoBtn) {
    const autoOn = !!store.state.autoCompleteWorkTimer;
    autoBtn.textContent = autoOn ? "켜짐 (ON)" : "꺼짐 (OFF)";
    autoBtn.className = `btn-tap badge ${autoOn ? "badge-lime" : "badge-muted"}`;
  }

  const powerBtn = document.getElementById("autoPowerSaveToggleBtn");
  const powerHint = document.getElementById("powerSaveHint");
  const blackoutSec = typeof store.state.idleBlackoutSec === "number" ? store.state.idleBlackoutSec : 300;
  const pwrOn = store.state.autoPowerSave !== false;
  if (powerBtn) {
    powerBtn.textContent = pwrOn ? "켜짐 (ON)" : "항상 켜짐 (OFF)";
    powerBtn.className = `btn-tap badge ${pwrOn ? "badge-lime" : "badge-amber"}`;
    if (powerHint) {
      powerHint.textContent = pwrOn
        ? blackoutSec <= 0
          ? "타이머·조작 중 화면 유지 · 화면 꺼짐 타이머 미사용 (15분 무조작 시 자동 종료)"
          : `타이머 동작 중 유지 · 무조작 ${Math.round(blackoutSec / 60)}분 시 화면 켜짐 해제(Doze) · 15분 시 자동 종료`
        : "앱이 켜진 동안 화면 꺼짐을 방지합니다 (배터리 소모 증가)";
    }
  }
  const blackoutBadge = document.getElementById("idleBlackoutStatusBadge");
  if (blackoutBadge) {
    blackoutBadge.textContent = !pwrOn ? "절전 꺼짐" : blackoutSec <= 0 ? "사용 안 함" : `${Math.round(blackoutSec / 60)}분`;
    blackoutBadge.className = `badge ${pwrOn && blackoutSec > 0 ? "badge-lime" : "badge-muted"}`;
  }
  const presetRow = document.getElementById("idleBlackoutPresetRow");
  if (presetRow) {
    presetRow.style.opacity = pwrOn ? "1" : "0.45";
    presetRow.querySelectorAll("[data-blackout-sec]").forEach(btn => {
      const val = Number(btn.dataset.blackoutSec);
      const isSelected = val === blackoutSec;
      btn.className = `btn-tap badge ${isSelected && pwrOn ? "badge-lime" : "badge-muted"}`;
      btn.disabled = !pwrOn;
    });
  }

  const autoMissingBtn = document.getElementById("autoDetectMissingImgBtn");
  if (autoMissingBtn) {
    const detectOn = store.state.autoDetectMissingImage !== false;
    autoMissingBtn.textContent = detectOn ? "켜짐 (ON)" : "꺼짐 (OFF)";
    autoMissingBtn.className = `btn-tap badge ${detectOn ? "badge-lime" : "badge-muted"}`;
  }

  const syncBox = document.getElementById("syncStatusBox");
  if (syncBox && store.state.lastSyncAt) {
    syncBox.textContent = `☁️ Google Drive 자동 동기화됨 · ${store.state.lastSyncAt}`;
  }
}
