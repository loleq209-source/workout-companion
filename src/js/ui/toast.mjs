/**
 * Floating Toast (with optional inline action button for 3.5s snackbar),
 * Sync Header Badge, and Status Card Messaging.
 */

let toastTimer = null;

function clearToastAction() {
  const t = document.getElementById("toast");
  if (!t) return null;
  t.classList.remove("has-action");
  return t;
}

export function showToast(msg, durationMs = 2300) {
  const t = clearToastAction();
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastTimer = null;
    t.classList.remove("show", "has-action");
  }, durationMs);
}

export function showActionToast(msg, actionLabel, onAction, durationMs = 3500) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.innerHTML = "";
  const msgSpan = document.createElement("span");
  msgSpan.className = "toast-msg";
  msgSpan.textContent = msg;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "toast-action-btn";
  btn.textContent = actionLabel;
  btn.addEventListener("click", e => {
    e.stopPropagation();
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    t.classList.remove("show", "has-action");
    if (typeof onAction === "function") onAction();
  });

  t.appendChild(msgSpan);
  t.appendChild(btn);
  t.classList.add("show", "has-action");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastTimer = null;
    t.classList.remove("show", "has-action");
  }, durationMs);
}

export function updateSyncBadge(text) {
  const badge = document.getElementById("headerSyncBadge");
  if (!badge) return;
  badge.textContent = text;
  if (
    text.includes("자동 동기화 ") &&
    !text.includes("중") &&
    !text.includes("대기") &&
    !text.includes("실패") &&
    !text.includes("오류")
  ) {
    badge.className = "badge badge-lime";
  } else {
    badge.className = "badge badge-muted";
  }
}

export function setSyncStatusMsg(msg, isError = false) {
  const box = document.getElementById("syncStatusBox");
  if (!box) return;
  box.textContent = msg;
  box.style.color = isError ? "var(--rose)" : "var(--accent)";
  box.style.borderColor = isError ? "rgba(251,113,133,0.3)" : "rgba(163,230,53,0.3)";
  box.style.background = isError ? "var(--rose-bg)" : "var(--accent-bg)";
}
