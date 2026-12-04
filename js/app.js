(function () {
  "use strict";

  const services = window.F1MockServices.createMockServices(window.localStorage);
  const events = services.repository.listEvents();
  const pages = {
    schedule: { id: "page-schedule", title: "賽程總覽" },
    track: { id: "page-track", title: "賽道資訊" },
    history: { id: "page-history", title: "歷史資料" },
    settings: { id: "page-settings", title: "推播設定" }
  };
  let currentPage = "schedule";
  let selectedEventId = "abu-dhabi-2026";
  let draftSessionIds = new Set();
  let toastTimer;

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function currentUser() { return services.auth.getCurrentUser(); }
  function selectedEvent() { return services.repository.getEvent(selectedEventId) || events[0]; }
  function selectedForUser() {
    const user = currentUser();
    draftSessionIds = new Set(user ? services.preferences.getSelectedSessionIds(user.uid) : []);
  }
  function dateParts(date) {
    const values = Object.fromEntries(new Intl.DateTimeFormat("zh-TW", {
      timeZone: "Asia/Taipei", year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(date).map((part) => [part.type, part.value]));
    return values;
  }
  function formatTaipeiTime(utc, includeDate = true) {
    const date = new Date(utc);
    const parts = dateParts(date);
    const weekday = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", weekday: "short" }).format(date);
    const time = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
    return includeDate ? `${weekday} · ${parts.month} 月 ${parts.day} 日 · ${time}` : time;
  }
  function formatDateRange(event) {
    const dates = event.sessions.map((session) => new Date(session.startsAtUtc)).sort((a, b) => a - b);
    const first = dateParts(dates[0]);
    const last = dateParts(dates[dates.length - 1]);
    const month = Number(first.month);
    const startDay = Number(first.day);
    const endMonth = Number(last.month);
    const endDay = Number(last.day);
    return month === endMonth ? `${month} 月 ${startDay}–${endDay} 日` : `${month} 月 ${startDay} 日–${endMonth} 月 ${endDay} 日`;
  }
  function sessionCode(session) {
    if (session.type === "race") return "R";
    if (session.type === "sprint") return "S";
    if (session.type === "qualifying" || session.type === "sprintQualifying") return "Q";
    return "P";
  }
  function sessionDay(utc) {
    const date = new Date(utc);
    const parts = dateParts(date);
    const day = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", weekday: "short" }).format(date);
    return `${day} · ${parts.month} 月 ${parts.day} 日`;
  }
  function getEventOptions() {
    return events.map((event) => `<option value="${escapeHtml(event.id)}" ${event.id === selectedEventId ? "selected" : ""}>${escapeHtml(String(event.round).padStart(2, "0"))}　${escapeHtml(event.name)}</option>`).join("");
  }
  function populateEventSelects() {
    $$('select[data-event-select], #event-select').forEach((select) => {
      const value = selectedEventId;
      select.innerHTML = getEventOptions();
      select.value = value;
    });
  }
  function renderAccount() {
    const user = currentUser();
    const avatar = $("#account-avatar");
    $("#account-label").textContent = user ? "示範帳號　登出" : "Google 登入";
    avatar.textContent = user ? "示" : "訪";
    avatar.classList.toggle("is-user", Boolean(user));
  }
  function renderNavigation() {
    $$("[data-page]").forEach((button) => button.classList.toggle("is-active", button.dataset.page === currentPage));
    $$("[data-page-link]").forEach((link) => link.classList.toggle("is-active", link.dataset.pageLink === currentPage));
    $("#topbar-current-page").textContent = pages[currentPage].title;
    Object.entries(pages).forEach(([key, page]) => {
      const section = document.getElementById(page.id);
      const active = key === currentPage;
      section.hidden = !active;
      section.classList.toggle("is-visible", active);
    });
  }
  function showPage(name) {
    if (!pages[name]) return;
    currentPage = name;
    renderNavigation();
    if (name === "settings" && !currentUser()) {
      window.setTimeout(() => $("#auth-dialog").showModal(), 0);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }
  function renderSessionRows(event, options = {}) {
    const editable = Boolean(currentUser()) && options.editable !== false;
    return event.sessions.map((session) => {
      const checked = draftSessionIds.has(session.id);
      const reminderAt = services.notifications.calculateReminderAt(session.startsAtUtc, 10);
      const timeLabel = formatTaipeiTime(session.startsAtUtc, false);
      return `<div class="session-row">
        <span class="session-marker ${session.type === "race" ? "is-race" : ""}" aria-hidden="true">${sessionCode(session)}</span>
        <div class="session-main"><strong>${escapeHtml(session.label)}</strong><small>${sessionDay(session.startsAtUtc)} · 提醒 ${formatTaipeiTime(reminderAt.toISOString(), false)}</small></div>
        <div class="session-time"><strong>${timeLabel}</strong><small>台北時間</small></div>
        ${editable ? `<span class="session-toggle-cell"><input class="session-toggle" type="checkbox" data-session-id="${escapeHtml(session.id)}" aria-label="設定${escapeHtml(session.label)}提醒" ${checked ? "checked" : ""}></span>` : `<span class="session-toggle-cell empty-cell" aria-hidden="true"></span>`}
      </div>`;
    }).join("");
  }
  function renderSchedule() {
    const event = selectedEvent();
    $("#event-round").textContent = `ROUND ${String(event.round).padStart(2, "0")}`;
    $("#event-country").textContent = event.country;
    $("#event-name").textContent = event.name;
    $("#event-circuit-name").textContent = event.circuitName;
    $("#event-date-range").textContent = formatDateRange(event);
    $("#event-sessions-count").textContent = `${event.sessions.length} 個場次`;
    $("#schedule-session-list").innerHTML = renderSessionRows(event);
    const signedIn = Boolean(currentUser());
    $("#schedule-login-gate").hidden = signedIn;
    $("#save-schedule").hidden = !signedIn;
    updateScheduleSummary();
    renderTrackSummary(event);
    renderHistorySummary(event);
  }
  function updateScheduleSummary() {
    const user = currentUser();
    const count = selectedEvent().sessions.filter((session) => draftSessionIds.has(session.id)).length;
    $("#schedule-reminder-summary").textContent = user
      ? `已選 ${count} 個場次 · 開賽前 10 分鐘提醒（模擬）`
      : "登入後可選擇個別場次提醒";
  }
  function renderModeStatus(event, detailed = false) {
    const modes = [
      { key: "straightModeZones", label: "直線模式區" },
      { key: "attackModeCheckpoints", label: "攻擊模式檢查點" }
    ];
    if (!detailed) return modes.map((mode) => {
      const published = event.modeZones.status === "published" && event.modeZones[mode.key].length > 0;
      const symbol = mode.key === "straightModeZones" ? "legend-straight-line" : "legend-attack-point";
      return `<div class="mode-status-row"><span class="mode-name"><i class="legend-mark ${symbol}" aria-hidden="true"></i>${mode.label}</span><span class="mode-badge ${published ? "is-published" : ""}">${published ? "已公布" : "待官方發布"}</span></div>`;
    }).join("");
    return modes.map((mode) => {
      const items = event.modeZones[mode.key] || [];
      const published = event.modeZones.status === "published" && items.length > 0;
      const detail = published ? items.map((item, index) => typeof item === "string" ? item : item.label || `${mode.label} ${index + 1}`).join("、") : "公布前維持賽道底圖，資訊發布後更新。";
      const symbol = mode.key === "straightModeZones" ? "legend-straight-line" : "legend-attack-point";
      return `<div class="mode-detail-item"><div class="mode-detail-copy"><span class="mode-name"><i class="legend-mark ${symbol}" aria-hidden="true"></i><strong>${mode.label}</strong></span><small>${escapeHtml(detail)}</small></div><span class="mode-badge ${published ? "is-published" : ""}">${published ? "已公布" : "尚未公布"}</span></div>`;
    }).join("");
  }
  function renderTrackSummary(event) {
    $("#track-summary-name").textContent = event.circuitName;
    $("#track-summary-length").textContent = `${event.lengthKm.toFixed(3)} 公里`;
    $("#schedule-track-map").innerHTML = window.F1MapRenderer.renderTrackSvg(event);
    $("#schedule-mode-status").innerHTML = renderModeStatus(event);
    $("#track-summary-foot").textContent = event.modeZones.status === "published"
      ? `模式資訊已發布 · ${event.modeZones.publishedAt || "資料同步完成"}`
      : "賽道底圖已提供；直線模式區與攻擊模式檢查點待官方發布。";
  }
  function historyTypeLabel(history) {
    return history.matchType === "previous-year-same-event" ? "上一年同站" : "同賽道最近一次賽事";
  }
  function renderHistorySummary(event) {
    const history = services.repository.getHistory(event.id);
    const target = $("#schedule-history-summary");
    if (!history) {
      target.innerHTML = `<div class="empty-note">目前沒有可用的同站歷史資料；資料補齊後會在此顯示。</div>`;
      return;
    }
    const strategyCards = (history.strategies || []).slice(0, 2).map((strategy) => `<div class="strategy-preview-card"><small>${escapeHtml(strategy.label)} · ${escapeHtml(String(strategy.stops))} 停</small><strong>${escapeHtml(strategy.driver)}</strong><span>${strategy.tyres.map(escapeHtml).join(" → ")}</span></div>`).join("");
    target.innerHTML = `<div class="history-summary-card"><span class="history-year-mark">${history.year}</span><div class="history-summary-copy"><strong>${escapeHtml(history.winner || "資料未提供")}</strong><span>${escapeHtml(history.eventName)}正賽冠軍 · ${historyTypeLabel(history)}</span></div></div>${strategyCards ? `<div class="strategy-preview">${strategyCards}</div>` : `<div class="empty-note compact-note">${escapeHtml(history.year)} 年賽果已載入，輪胎策略資料尚未提供。</div>`}`;
  }
  function renderTrackPage() {
    const event = selectedEvent();
    $("#track-detail-location").textContent = `${event.circuitNameEn} · ${event.city.toUpperCase()}`;
    $("#track-detail-name").textContent = event.circuitName;
    $("#track-description").textContent = event.description;
    $("#track-facts").innerHTML = [
      ["賽道長度", `${event.lengthKm.toFixed(3)} 公里`],
      ["正賽圈數", `${event.laps} 圈`],
      ["單圈紀錄", event.lapRecord.split(" · ")[0]],
      ["紀錄車手／年份", event.lapRecord.split(" · ").slice(1).join(" · ")]
    ].map(([label, value]) => `<div class="fact-chip"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
    $("#track-detail-map").innerHTML = window.F1MapRenderer.renderTrackSvg(event);
    $("#mode-detail-list").innerHTML = renderModeStatus(event, true);
    $("#mode-release-chip").textContent = event.modeZones.status === "published" ? "已公布" : "等待官方資料";
    $("#mode-source-line").textContent = event.modeZones.sourceUrl ? `資料來源：官方公告 · 更新 ${event.modeZones.publishedAt || ""}` : "資料來源：官方發布後同步 · 目前尚未公布";
    $("#track-note-body").innerHTML = `<p>${escapeHtml(event.description)}</p><ul>${event.trackNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>`;
    $("#track-source-line").textContent = "賽道基本資料：前端模擬內容；正式資料來源待串接。";
  }
  function renderTyres(tyres) {
    return (tyres || []).map((tyre, index) => {
      const lower = tyre.toLowerCase();
      const tone = lower.includes("硬") || lower.includes("hard") ? "hard" : lower.includes("軟") || lower.includes("soft") ? "soft" : "medium";
      return `${index ? `<span class="tyre-arrow" aria-hidden="true">→</span>` : ""}<span class="tyre-chip ${tone}">${escapeHtml(tyre)}</span>`;
    }).join("");
  }
  function renderHistoryPage() {
    const event = selectedEvent();
    const history = services.repository.getHistory(event.id);
    const target = $("#history-detail");
    if (!history) {
      target.innerHTML = `<section class="panel"><div class="empty-note">目前沒有 ${escapeHtml(event.name)} 的可用歷史資料。若上一年沒有舉辦，系統會改查同一賽道最近一次賽事；仍無資料時顯示此狀態。</div></section>`;
      return;
    }
    const strategies = history.strategies || [];
    const strategyMarkup = strategies.length ? strategies.map((strategy) => `<article class="strategy-card ${strategy.kind === "special" ? "is-special" : ""}">
      <div class="strategy-card-head"><span class="strategy-tag">${escapeHtml(strategy.label)}</span><span class="stop-pill">${strategy.stops} 停</span></div>
      <div class="strategy-driver">${escapeHtml(strategy.driver)}</div>
      <div class="tyre-sequence">${renderTyres(strategy.tyres)}</div>
      <p class="strategy-detail">${escapeHtml(strategy.detail)}</p>
      <p class="strategy-detail">樣本數：${strategy.sampleCount == null ? "來源未提供" : escapeHtml(strategy.sampleCount)}</p>
    </article>`).join("") : `<div class="empty-note">該場賽果已載入，但此模擬資料沒有輪胎 stint 明細；不以推測策略補值。</div>`;
    const source = history.sourceUrl
      ? `<a href="${escapeHtml(history.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(history.sourceLabel)}</a>`
      : escapeHtml(history.sourceLabel || "模擬資料");
    target.innerHTML = `<section class="panel history-feature-panel">
      <div class="panel-heading"><div><p class="eyebrow">${historyTypeLabel(history).toUpperCase()}</p><h2>${escapeHtml(event.name)}歷史賽事</h2></div><span class="quiet-chip">${history.year} 年</span></div>
      <div class="history-feature"><span class="history-year-large">${history.year}</span><div class="history-feature-copy"><span class="history-label">${escapeHtml(history.eventName)} · ${historyTypeLabel(history)}</span><h2>${escapeHtml(history.winner || "賽果未提供")}</h2><p>正賽冠軍 · 桿位 ${escapeHtml(history.pole || "未提供")}</p></div></div>
      <div class="history-meta-grid"><div class="history-meta-box"><span>歷史年度</span><strong>${history.year}</strong></div><div class="history-meta-box"><span>正賽圈數</span><strong>${history.raceLaps ? `${history.raceLaps} 圈` : "未提供"}</strong></div><div class="history-meta-box"><span>資料配對</span><strong>${historyTypeLabel(history)}</strong></div></div>
      <div class="history-section"><div class="panel-heading"><div><p class="eyebrow">RACE STRATEGY</p><h2>實際輪胎策略</h2></div><span class="quiet-chip">主流與特殊策略</span></div><div class="strategy-grid">${strategyMarkup}</div></div>
      <div class="strategy-disclaimer">策略資料依模擬來源欄位呈現。主流與特殊策略需由實際 stint 樣本彙整；來源未提供的車手數與樣本數不會自行推算。此展示版不連接外部資料 API。</div>
      <div class="strategy-source">資料來源：${source} · ${escapeHtml(history.year)} 年資料</div>
    </section>`;
  }
  function renderSettingsPage() {
    const target = $("#settings-content");
    const user = currentUser();
    if (!user) {
      target.innerHTML = `<section class="panel guest-settings"><span class="gate-icon" aria-hidden="true">♧</span><h2>登入後設定推播</h2><p>選擇想接收提醒的分站與場次，推播偏好會保存在此瀏覽器的模擬資料中。正式版將由 Firebase 同步至你的帳號。</p><button class="button button-primary" type="button" data-login>模擬 Google 登入</button></section>`;
      return;
    }
    const pushEnabled = services.notifications.isEnabled(user.uid);
    const eventCards = events.map((event) => `<article class="settings-event">
      <div class="settings-event-heading"><div><strong>第 ${String(event.round).padStart(2, "0")} 站　${escapeHtml(event.name)}</strong><small>${escapeHtml(event.circuitName)} · ${formatDateRange(event)} · 台北時間</small></div><button type="button" data-jump-event="${escapeHtml(event.id)}">查看分站</button></div>
      ${event.sessions.map((session) => {
        const reminderAt = services.notifications.calculateReminderAt(session.startsAtUtc, 10);
        const checked = draftSessionIds.has(session.id);
        return `<div class="settings-session"><input type="checkbox" data-setting-session="${escapeHtml(session.id)}" id="setting-${escapeHtml(session.id)}" ${checked ? "checked" : ""}><label for="setting-${escapeHtml(session.id)}">${escapeHtml(session.label)}</label><time>${formatTaipeiTime(session.startsAtUtc)}<small>提醒 ${formatTaipeiTime(reminderAt.toISOString(), false)}</small></time></div>`;
      }).join("")}
    </article>`).join("");
    target.innerHTML = `<div class="settings-layout">
      <div class="settings-side">
        <section class="panel"><p class="eyebrow">ACCOUNT</p><div class="settings-profile"><span class="profile-avatar">示</span><div><strong>${escapeHtml(user.displayName)}</strong><small>${escapeHtml(user.email)} · 模擬 Google 帳號</small></div></div>
          <div class="settings-toggle-row"><div class="settings-toggle-copy"><strong>啟用模擬推播</strong><small>不會向裝置發出通知</small></div><label class="switch"><input type="checkbox" id="push-enabled" ${pushEnabled ? "checked" : ""} aria-label="啟用模擬推播"><span class="switch-track"></span></label></div>
          <div class="push-status ${pushEnabled ? "is-ready" : ""}" id="push-status"><span class="push-status-icon" aria-hidden="true">${pushEnabled ? "✓" : "◷"}</span><div><strong>${pushEnabled ? "模擬推播已啟用" : "尚未啟用推播"}</strong><p>${pushEnabled ? "此狀態只保存在本瀏覽器；正式版需另外授權瀏覽器通知。" : "開啟後可預覽設定流程；目前不會呼叫通知服務。"}</p></div></div>
          <div class="settings-actions"><button class="button button-outline button-small" id="sign-out" type="button">登出</button></div>
        </section>
        <section class="settings-info"><h3>Apple 裝置使用說明</h3><p>正式網頁推播需 iOS／iPadOS 16.4 以上，將網站加入主畫面並允許通知。此展示版只模擬狀態，不會申請通知權限。</p></section>
        <div class="settings-note">提醒時間固定為預定開賽前 10 分鐘。正式版排程可能受 GitHub Actions 執行延遲影響。</div>
      </div>
      <section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION SELECTION</p><h2>選擇提醒場次</h2></div><span class="quiet-chip">${draftSessionIds.size} 個場次已選</span></div><div class="settings-event-list">${eventCards}</div><div class="settings-save-row"><span id="settings-save-status" aria-live="polite">設定尚未儲存</span><button class="button button-primary" id="save-settings" type="button">儲存提醒設定</button></div></section>
    </div>`;
    $("#push-enabled").addEventListener("change", (event) => {
      services.notifications.setEnabled(user.uid, event.target.checked);
      renderSettingsPage();
      showToast(event.target.checked ? "模擬推播已啟用" : "已關閉模擬推播");
    });
    $$("[data-setting-session]").forEach((input) => input.addEventListener("change", () => {
      if (input.checked) draftSessionIds.add(input.dataset.settingSession);
      else draftSessionIds.delete(input.dataset.settingSession);
      const count = $("#settings-content .quiet-chip");
      if (count) count.textContent = `${draftSessionIds.size} 個場次已選`;
      $("#settings-save-status").textContent = "有尚未儲存的變更";
      $("#settings-save-status").style.color = "var(--gold)";
    }));
    $("#save-settings").addEventListener("click", saveAllPreferences);
    $("#sign-out").addEventListener("click", handleSignOut);
    $$("[data-jump-event]").forEach((button) => button.addEventListener("click", () => {
      selectedEventId = button.dataset.jumpEvent;
      populateEventSelects();
      renderAll();
      showPage("schedule");
    }));
  }
  function saveAllPreferences() {
    const user = currentUser();
    if (!user) { openAuthDialog(); return; }
    services.preferences.saveSelectedSessionIds(user.uid, [...draftSessionIds]);
    $("#settings-save-status").textContent = "已儲存至此瀏覽器（模擬）";
    $("#settings-save-status").style.color = "var(--green)";
    renderSchedule();
    showToast("提醒設定已儲存（模擬）");
  }
  function saveCurrentEventPreferences() {
    const user = currentUser();
    if (!user) { openAuthDialog(); return; }
    services.preferences.saveSelectedSessionIds(user.uid, [...draftSessionIds]);
    $("#schedule-save-status").textContent = "已儲存至此瀏覽器（模擬）";
    updateScheduleSummary();
    showToast("此分站提醒設定已儲存");
  }
  function openAuthDialog() {
    const dialog = $("#auth-dialog");
    if (!dialog.open) dialog.showModal();
  }
  function handleLogin() {
    services.auth.mockSignIn();
    selectedForUser();
    $("#auth-dialog").close();
    renderAll();
    showToast("已進入模擬帳號；資料只儲存在此瀏覽器");
  }
  function handleSignOut() {
    services.auth.signOut();
    selectedForUser();
    renderAll();
    showPage("schedule");
    showToast("已登出模擬帳號");
  }
  function renderAll() {
    populateEventSelects();
    renderAccount();
    renderSchedule();
    renderTrackPage();
    renderHistoryPage();
    renderSettingsPage();
    renderNavigation();
  }
  function handleEventChange(event) {
    selectedEventId = event.target.value;
    $("#schedule-save-status").textContent = "";
    populateEventSelects();
    renderAll();
  }

  document.addEventListener("click", (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton) { showPage(pageButton.dataset.page); return; }
    const pageLink = event.target.closest("[data-page-link]");
    if (pageLink) { event.preventDefault(); showPage(pageLink.dataset.pageLink); return; }
    if (event.target.closest("[data-login]")) { openAuthDialog(); return; }
  });
  $("#account-button").addEventListener("click", () => currentUser() ? handleSignOut() : openAuthDialog());
  $("#demo-login").addEventListener("click", handleLogin);
  $("#event-select").addEventListener("change", handleEventChange);
  $$('select[data-event-select]').forEach((select) => select.addEventListener("change", handleEventChange));
  $("#schedule-session-list").addEventListener("change", (event) => {
    const input = event.target.closest("[data-session-id]");
    if (!input) return;
    if (input.checked) draftSessionIds.add(input.dataset.sessionId);
    else draftSessionIds.delete(input.dataset.sessionId);
    updateScheduleSummary();
    $("#schedule-save-status").textContent = "有尚未儲存的變更";
    $("#schedule-save-status").style.color = "var(--gold)";
  });
  $("#save-schedule").addEventListener("click", saveCurrentEventPreferences);

  selectedForUser();
  renderAll();
})();
