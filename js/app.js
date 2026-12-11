(function () {
  "use strict";

  const usingFirebase = Boolean(window.F1FirebaseServices && window.firebase && window.F1FirebaseConfig);
  const services = usingFirebase
    ? window.F1FirebaseServices.createFirebaseServices(window.firebase)
    : window.F1MockServices.createMockServices(window.localStorage);
  const pages = {
    schedule: { id: "page-schedule", title: "賽程總覽" },
    season: { id: "page-season", title: "賽季賽程" },
    track: { id: "page-track", title: "賽道資訊" },
    history: { id: "page-history", title: "歷史資料" },
    settings: { id: "page-settings", title: "推播設定" },
    admin: { id: "page-admin", title: "管理維護" }
  };
  let currentPage = "schedule";
  let selectedEventId = null;
  let draftSessionIds = new Set();
  let toastTimer;

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

  function currentUser() { return services.auth.getCurrentUser(); }
  function selectedEvent() { return selectedEventId ? services.repository.getEvent(selectedEventId) : null; }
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
    const dates = event.calendarStartDate && event.calendarEndDate
      ? [event.calendarStartDate, event.calendarEndDate].map((day) => new Date(`${day}T12:00:00Z`))
      : event.sessions.map((session) => session.startsAtUtc ? new Date(session.startsAtUtc) : null).filter((date) => date && Number.isFinite(date.getTime())).sort((a, b) => a - b);
    if (!dates.length) return "日期待公布";
    const first = dateParts(dates[0]);
    const last = dateParts(dates[dates.length - 1]);
    const month = Number(first.month);
    const startDay = Number(first.day);
    const endMonth = Number(last.month);
    const endDay = Number(last.day);
    const firstYear = Number(first.year);
    const lastYear = Number(last.year);
    const year = firstYear === lastYear ? `${firstYear} 年 ` : `${firstYear}–${lastYear} 年 `;
    return month === endMonth && firstYear === lastYear
      ? `${year}${month} 月 ${startDay}–${endDay} 日`
      : `${year}${month} 月 ${startDay} 日–${endMonth} 月 ${endDay} 日`;
  }
  function historyTimeLabel(value) {
    if (typeof value !== "string" || !Number.isFinite(new Date(value).getTime())) return "暫無資料";
    return formatTaipeiTime(new Date(value).toISOString());
  }

  function sessionCode(session) {
    if (session.type === "race") return "R";
    if (session.type === "sprint") return "S";
    if (session.type === "qualifying" || session.type === "sprintQualifying") return "Q";
    return "P";
  }
  function sessionDay(utc) {
    if (!utc) return "日期待公布";
    const date = new Date(utc);
    const parts = dateParts(date);
    const day = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", weekday: "short" }).format(date);
    return `${day} · ${parts.month} 月 ${parts.day} 日`;
  }
  function renderAccount() {
    const user = currentUser();
    const avatar = $("#account-avatar");
    $("#account-label").textContent = user ? "登出 Google 帳號" : "Google 登入";
    avatar.textContent = user ? (user.displayName || "G").trim().charAt(0) : "訪";
    avatar.classList.toggle("is-user", Boolean(user));
    if (!usingFirebase) {
      $("#service-banner").innerHTML = `<span class="demo-banner-icon">i</span><span>Firebase SDK 尚未載入；目前使用本機模擬登入與偏好資料，請確認網路連線後重新整理。</span>`;
    }
  }
  function renderNavigation() {
    const canManage = Boolean(services.admin && services.admin.isAllowed());
    $$(".admin-nav-item").forEach((button) => { button.hidden = !canManage; });
    if (currentPage === "admin" && !canManage) currentPage = "schedule";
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
    if (name === "admin" && !(services.admin && services.admin.isAllowed())) {
      showToast("此功能只開放給已授權的管理者。");
      return;
    }
    currentPage = name;
    renderNavigation();
    if (name === "settings" && !currentUser()) {
      window.setTimeout(() => $("#auth-dialog").showModal(), 0);
    }
    if (name === "admin") renderAdminPage();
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
      const hasStartTime = Boolean(session.startsAtUtc && Number.isFinite(new Date(session.startsAtUtc).getTime()));
      const reminderAt = hasStartTime ? services.notifications.calculateReminderAt(session.startsAtUtc, 10) : null;
      const timeLabel = hasStartTime ? formatTaipeiTime(session.startsAtUtc, false) : "時間待公布";
      const dayLabel = session.dateLabel || sessionDay(session.startsAtUtc);
      const reminderLabel = reminderAt ? `提醒 ${formatTaipeiTime(reminderAt.toISOString(), false)}` : "開賽時間公布後開放提醒";
      return `<div class="session-row">
        <span class="session-marker ${session.type === "race" ? "is-race" : ""}" aria-hidden="true">${sessionCode(session)}</span>
        <div class="session-main"><strong>${escapeHtml(session.label)}</strong><small>${escapeHtml(dayLabel)} · ${escapeHtml(reminderLabel)}</small></div>
        <div class="session-time"><strong>${timeLabel}</strong><small>台北時間</small></div>
        ${editable ? `<span class="session-toggle-cell"><input class="session-toggle" type="checkbox" data-session-id="${escapeHtml(session.id)}" aria-label="設定${escapeHtml(session.label)}提醒" ${checked ? "checked" : ""} ${hasStartTime ? "" : "disabled"}></span>` : `<span class="session-toggle-cell empty-cell" aria-hidden="true"></span>`}
      </div>`;
    }).join("");
  }
  function renderSchedule() {
    const event = selectedEvent();
    if (!event) return;
    $("#event-round").textContent = `ROUND ${String(event.round).padStart(2, "0")}`;
    $("#event-country").textContent = event.country;
    $("#event-name").textContent = event.name;
    $("#event-circuit-name").textContent = event.circuitName;
    $("#event-date-range").textContent = formatDateRange(event);
    $("#event-art-year").textContent = String(event.seasonYear);
    $("#event-sessions-count").textContent = `${event.sessions.length} 個場次`;
    const tyreCompounds = Array.isArray(event.tyreCompounds)
      ? event.tyreCompounds.filter((compound) => typeof compound === "string" && compound.trim())
      : typeof event.tyreCompounds === "string" && event.tyreCompounds.trim()
        ? [event.tyreCompounds.trim()]
        : [];
    $("#event-tyre-compounds").textContent = tyreCompounds.length
      ? `輪胎配方：${tyreCompounds.join("、")}`
      : "輪胎配方：沒有資訊";
    const now = Date.now();
    const sessionStarts = event.sessions.map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : NaN).filter(Number.isFinite);
    const calendarStart = event.calendarStartDate ? new Date(`${event.calendarStartDate}T12:00:00Z`).getTime() : NaN;
    const startsAt = sessionStarts.length ? Math.min(...sessionStarts) : calendarStart;
    const endsAt = new Date(event.endsAtUtc || Math.max(...sessionStarts) + 3 * 60 * 60 * 1000).getTime();
    $("#event-status").innerHTML = `<span class="status-dot"></span>${now >= startsAt && now < endsAt ? "賽事進行中" : "即將開賽"}`;
    $("#schedule-session-list").innerHTML = renderSessionRows(event);
    const signedIn = Boolean(currentUser());
    $("#schedule-login-gate").hidden = signedIn;
    $("#save-schedule").hidden = !signedIn;
    updateScheduleSummary();
    renderTrackSummary(event);
    renderHistorySummaryComplete(event);
  }
  function tyreCompoundLabel(event) {
    const compounds = Array.isArray(event.tyreCompounds)
      ? event.tyreCompounds.filter((value) => typeof value === "string" && value.trim())
      : typeof event.tyreCompounds === "string" && event.tyreCompounds.trim() ? [event.tyreCompounds.trim()] : [];
    return compounds.length ? compounds.join("、") : "沒有資訊";
  }

  function renderSeasonPage() {
    const select = $("#season-year-select");
    const target = $("#season-schedule-list");
    if (!select || !target) return;
    const events = services.repository.listEvents();
    const years = [...new Set(events.map((event) => event.seasonYear).filter(Number.isFinite))].sort((a, b) => b - a);
    const currentYear = Number(select.value);
    const nextEvent = services.repository.getNextEvent();
    const selectedYear = years.includes(currentYear) ? currentYear : (nextEvent?.seasonYear || years[0]);
    select.innerHTML = years.map((year) => '<option value="' + year + '">' + year + " 賽季</option>").join("");
    select.value = String(selectedYear || "");
    const seasonEvents = events.filter((event) => event.seasonYear === selectedYear).sort((a, b) => a.round - b.round);
    if (!seasonEvents.length) {
      target.innerHTML = '<div class="empty-note">目前沒有 ' + escapeHtml(String(selectedYear || "")) + " 賽季的賽程資料。</div>";
      return;
    }
    target.innerHTML = seasonEvents.map((event) => {
      const sessions = (event.sessions || []).map((session) => {
        const time = session.startsAtUtc ? formatTaipeiTime(session.startsAtUtc) : escapeHtml(session.dateLabel || "日期待公布") + " · 時間待公布";
        return '<li><span>' + escapeHtml(session.label || "場次") + '</span><time>' + time + "</time></li>";
      }).join("");
      return '<article class="season-event-card"><div class="season-event-heading"><span class="season-round">第 ' +
        String(event.round).padStart(2, "0") + ' 站</span><div><h3>' + escapeHtml(event.name) + "</h3><p>" +
        escapeHtml(event.circuitName || "賽道待公布") + " · " + escapeHtml(event.country || "") + " · " +
        escapeHtml(formatDateRange(event)) + '</p></div></div><p class="season-tyres"><strong>輪胎配方</strong><span>' +
        escapeHtml(tyreCompoundLabel(event)) + '</span></p><ul class="season-session-list">' + sessions + "</ul></article>";
    }).join("");
  }

  function updateScheduleSummary() {
    const user = currentUser();
    const event = selectedEvent();
    const count = event ? event.sessions.filter((session) => draftSessionIds.has(session.id)).length : 0;
    $("#schedule-reminder-summary").textContent = user
      ? `已選 ${count} 個場次 · 固定於開賽前 10 分鐘提醒`
      : event ? "登入後可選擇個別場次提醒" : "目前沒有可設定的未來場次";
  }
  function renderModeStatus(event) {
    const modes = [
      { key: "straightModeZones", label: "直線模式區" },
      { key: "attackModeCheckpoints", label: "攻擊模式檢查點" }
    ];
    return modes.map((mode) => {
      const items = event.modeZones[mode.key] || [];
      const published = event.modeZones.status === "published" && items.length > 0;
      const validationWarning = (event.modeZones.geometryWarnings || []).some((warning) => /FIA/.test(warning) || (mode.key === "straightModeZones" ? /^A\d+/.test(warning) : /偵測點|啟動點/.test(warning)));
      const detail = published ? items.map((item, index) => {
        if (typeof item === "string") return item;
        const label = item.label || `${mode.label} ${index + 1}`;
        return item.description ? `${label}｜${item.description}` : label;
      }).join("、") : validationWarning ? "來源資料未通過完整性檢查，暫不列出模式資訊。" : "官方公告發布後於此更新。";
      const symbol = mode.key === "straightModeZones" ? "legend-straight-line" : "legend-attack-point";
      const status = !published ? validationWarning ? "資料待校驗" : "尚未公布" : "已公布";
      return `<div class="mode-detail-item"><div class="mode-detail-copy"><span class="mode-name"><i class="legend-mark ${symbol}" aria-hidden="true"></i><strong>${mode.label}</strong></span><small>${escapeHtml(detail)}</small></div><span class="mode-badge ${published ? "is-published" : ""}">${status}</span></div>`;
    }).join("");
  }
  function renderCircuitOutline(target, event) {
    target.classList.remove("is-official");
    if (event.mapPath) {
      target.innerHTML = window.F1MapRenderer.renderTrackOutlineSvg(event);
    } else if (event.circuitImage) {
      target.classList.add("is-official");
      const label = `${event.circuitName || event.name}F1 賽道圖`;
      target.innerHTML = `<a class="official-map-link" href="${escapeHtml(event.circuitImage)}" target="_blank" rel="noopener noreferrer" aria-label="開啟${escapeHtml(label)}"><img class="official-circuit-map" src="${escapeHtml(event.circuitImage)}" alt="${escapeHtml(label)}" decoding="async"></a>`;
      target.querySelector(".official-circuit-map")?.addEventListener("error", () => {
        target.innerHTML = `<div class="official-map-empty">目前沒有可用的賽道圖。</div>`;
      }, { once: true });
    } else {
      target.innerHTML = `<div class="official-map-empty">目前沒有可用的賽道輪廓。</div>`;
    }
  }
  function renderOfficialCircuitMap(target, event) {
    const officialMap = event.officialCircuitMap;
    const modeZones = event.modeZones || {};
    const hasPublishedMarkers = modeZones.status === "published" &&
      ((modeZones.straightModeZones || []).length > 0 || (modeZones.attackModeCheckpoints || []).length > 0);
    if (hasPublishedMarkers && event.mapPath) {
      renderCircuitOutline(target, event);
      return;
    }
    if (!officialMap) {
      renderCircuitOutline(target, event);
      return;
    }
    target.classList.add("is-official");
    const alt = escapeHtml(`${event.circuitName || event.name}官方賽道圖`);
    target.innerHTML = `<a class="official-map-link" href="${escapeHtml(officialMap)}" target="_blank" rel="noopener noreferrer" aria-label="開啟官方賽道圖"><img class="official-circuit-map" src="${escapeHtml(officialMap)}" alt="${alt}" decoding="async"></a>`;
    const image = target.querySelector(".official-circuit-map");
    image?.addEventListener("error", () => {
      renderCircuitOutline(target, event);
    });
  }
  function renderTrackSummary(event) {
    $("#track-summary-name").textContent = event.circuitName;
    $("#track-summary-length").textContent = Number.isFinite(event.lengthKm) ? `${event.lengthKm.toFixed(3)} 公里` : "長度待補";
    renderCircuitOutline($("#schedule-track-map"), event);
  }
  function historyTypeLabel(history) {
    return history.matchType === "previous-year-same-event" ? "上一年同站" : "同賽道最近一次賽事";
  }
  function renderHistorySummaryComplete(event) {
    const history = services.repository.getHistory(event.id);
    const target = $("#schedule-history-summary");
    if (!history) {
      target.innerHTML = '<div class="empty-note">目前沒有可用的同站歷史資料；資料補齊後會在此顯示。</div>';
      return;
    }
    const strategyCards = (history.strategies || []).slice(0, 2).map((strategy) => {
      const tyres = Array.isArray(strategy.tyres) && strategy.tyres.length ? strategy.tyres.map(escapeHtml).join(" → ") : "暫無資料";
      return '<div class="strategy-preview-card"><small>' + escapeHtml(strategy.label || "策略") + " · " +
        escapeHtml(String(strategy.stops ?? "暫無資料")) + ' 停</small><strong>' + escapeHtml(strategy.driver || "暫無資料") +
        "</strong><span>" + tyres + "</span></div>";
    }).join("");
    target.innerHTML = '<div class="history-summary-card"><span class="history-year-mark">' + escapeHtml(history.year || "暫無資料") +
      '</span><div class="history-summary-copy"><strong>' + escapeHtml(history.winner || "暫無資料") + "</strong><span>" +
      escapeHtml(history.eventName || "暫無資料") + "正賽冠軍 · " + historyTypeLabel(history) + "</span></div></div>" +
      (strategyCards ? '<div class="strategy-preview">' + strategyCards + "</div>" :
        '<div class="empty-note compact-note">' + escapeHtml(history.year || "暫無資料") + " 年賽果已載入，輪胎策略資料暫無資料。</div>");
  }

  function renderTrackPage() {
    const event = selectedEvent();
    if (!event) return;
    $("#track-detail-location").textContent = `${event.circuitNameEn} · ${event.city.toUpperCase()}`;
    $("#track-detail-name").textContent = event.circuitName;
    $("#track-description").textContent = event.description;
    const lapRecord = event.lapRecord || "待同步";
    $("#track-facts").innerHTML = [
      ["賽道長度", Number.isFinite(event.lengthKm) ? `${event.lengthKm.toFixed(3)} 公里` : "待同步"],
      ["彎道數", Number.isFinite(event.trackTurns) ? `${event.trackTurns} 個彎` : "待同步"],
      ["賽道方向", event.trackDirection || "待同步"],
      ["賽道類型", event.trackType || "待同步"],
      ["正賽圈數", Number.isFinite(event.laps) ? `${event.laps} 圈` : "待同步"],
      ["單圈紀錄", lapRecord.split(" · ")[0]],
      ["紀錄車手／年份", lapRecord.split(" · ").slice(1).join(" · ") || (lapRecord === "待同步" ? "待同步" : "")]
    ].map(([label, value]) => `<div class="fact-chip"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
    renderOfficialCircuitMap($("#track-detail-map"), event);
    const publishedModes = event.modeZones.status === "published" &&
      ((event.modeZones.straightModeZones || []).length > 0 || (event.modeZones.attackModeCheckpoints || []).length > 0);
    const mapLegend = $("#track-map-legend");
    mapLegend.hidden = !publishedModes;
    mapLegend.innerHTML = publishedModes
      ? '<span><i class="legend-mark legend-straight-line" aria-hidden="true"></i>直線模式區</span><span><i class="legend-mark legend-attack-point" aria-hidden="true"></i>攻擊模式檢查點</span>'
      : "";
    $("#mode-detail-list").innerHTML = renderModeStatus(event);
    $("#mode-release-chip").textContent = event.modeZones.status === "published" ? "已公布" : event.modeZones.geometryWarnings?.length ? "資料待校驗" : "等待公告";
    if (event.modeZones.sourceUrl) {
      const officialLink = `<a href="${escapeHtml(event.modeZones.sourceUrl)}" target="_blank" rel="noopener noreferrer">FIA 模式區公告資料</a>`;
      const referenceLink = event.modeZones.referenceUrl
        ? ` · <a href="${escapeHtml(event.modeZones.referenceUrl)}" target="_blank" rel="noopener noreferrer">F1 賽道指南</a>`
        : "";
      const reviewNote = event.modeZones.geometryWarnings?.length ? " · 資料待校驗" : "";
      $("#mode-source-line").innerHTML = `資料來源：${officialLink}${referenceLink} · 更新 ${escapeHtml(event.modeZones.publishedAt || "")}${reviewNote}`;
    } else {
      $("#mode-source-line").textContent = "資料來源：賽事公告 · 目前尚未公布";
    }
    $("#track-note-body").innerHTML = `<p>${escapeHtml(event.description)}</p><ul>${event.trackNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join("")}</ul>`;
    const trackSources = [];
    if (event.modeZones?.sourceUrl) trackSources.push(`<a href="${escapeHtml(event.modeZones.sourceUrl)}" target="_blank" rel="noopener noreferrer">FIA 官方賽道圖與模式公告</a>`);
    else if (event.circuitImage) trackSources.push(`<a href="${escapeHtml(event.circuitImage)}" target="_blank" rel="noopener noreferrer">F1 官方賽道圖</a>`);
    if (event.dataSources?.circuitMap) trackSources.push(`<a href="${escapeHtml(event.dataSources.circuitMap)}" target="_blank" rel="noopener noreferrer">自製賽道圖路線資料（MultiViewer）</a>`);
    if (event.dataSources?.circuitDetails) trackSources.push(`<a href="${escapeHtml(event.dataSources.circuitDetails)}" target="_blank" rel="noopener noreferrer">F1DB 賽道數據</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>）`);
    if (event.dataSources?.trackOverview) trackSources.push(`<a href="${escapeHtml(event.dataSources.trackOverview)}" target="_blank" rel="noopener noreferrer">維基百科賽道介紹</a>（<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>）`);
    $("#track-source-line").innerHTML = `${trackSources.length ? `資料來源：${trackSources.join(" · ")}` : "賽道資料來源尚未取得。"}${event.trackInfoUpdatedAt ? ` · 每日同步 ${escapeHtml(event.trackInfoUpdatedAt)}` : ""}`;
  }
  function renderTyres(tyres) {
    return (tyres || []).map((tyre, index) => {
      const lower = String(tyre).toLowerCase();
      const tone = lower.includes("intermediate") || lower.includes("半雨") || lower.includes("中雨") ? "intermediate"
        : lower.includes("wet") || lower.includes("全雨") ? "wet"
          : lower.includes("硬") || lower.includes("hard") || lower.includes("白胎") || lower.includes("white") ? "hard"
            : lower.includes("軟") || lower.includes("soft") || lower.includes("紅胎") || lower.includes("red") ? "soft"
              : lower.includes("中性") || lower.includes("medium") || lower.includes("黃胎") || lower.includes("yellow") ? "medium"
                : "unknown";
      const label = escapeHtml(tyre);
      return `${index ? `<span class="tyre-arrow" aria-hidden="true">→</span>` : ""}<span class="tyre-stint ${tone}" title="${label}"><span class="tyre-mark ${tone}" aria-hidden="true"></span><span class="tyre-name">${label}</span></span>`;
    }).join("");
  }
  function renderHistoryPageComplete() {
    const event = selectedEvent();
    if (!event) return;
    const history = services.repository.getHistory(event.id);
    const target = $("#history-detail");
    if (!history) {
      target.innerHTML = '<section class="panel"><div class="empty-note">目前沒有 ' + escapeHtml(event.name) +
        " 的可用歷史資料；資料補齊後會在此顯示。</div></section>";
      return;
    }
    const strategies = Array.isArray(history.strategies) ? history.strategies : [];
    const strategyMarkup = strategies.length ? strategies.map((strategy) => {
      const tyres = renderTyres(Array.isArray(strategy.tyres) ? strategy.tyres : []);
      return '<article class="strategy-card ' + (strategy.kind === "special" ? "is-special" : "") +
        '"><div class="strategy-card-head"><span class="strategy-tag">' + escapeHtml(strategy.label || "策略") +
        '</span><span class="stop-pill">' + escapeHtml(String(strategy.stops ?? "暫無資料")) + ' 停</span></div><div class="strategy-driver">' +
        escapeHtml(strategy.driver || "暫無資料") + '</div><div class="tyre-sequence">' +
        (tyres || '<span class="empty-value">暫無資料</span>') + '</div><p class="strategy-detail">' +
        escapeHtml(strategy.detail || "暫無資料") + '</p><p class="strategy-detail">樣本數：' +
        escapeHtml(strategy.sampleCount == null ? "暫無資料" : strategy.sampleCount) + "</p></article>";
    }).join("") : '<div class="empty-note">該場賽果已載入，但目前沒有輪胎 stint 明細；不以推測策略補值。</div>';
    const source = history.sourceUrl
      ? '<a href="' + escapeHtml(history.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(history.sourceLabel || "資料來源") + "</a>"
      : escapeHtml(history.sourceLabel || "暫無資料");
    const raceTime = escapeHtml(historyTimeLabel(history.raceDateTime));
    target.innerHTML = '<section class="panel history-feature-panel"><div class="panel-heading"><div><p class="eyebrow">' +
      escapeHtml(historyTypeLabel(history).toUpperCase()) + '</p><h2>' + escapeHtml(event.name) +
      '歷史賽事</h2></div><span class="quiet-chip">' + escapeHtml(history.year || "暫無資料") +
      ' 年</span></div><div class="history-feature"><span class="history-year-large">' +
      escapeHtml(history.year || "暫無資料") + '</span><div class="history-feature-copy"><span class="history-label">' +
      escapeHtml(history.eventName || "暫無資料") + " · " + historyTypeLabel(history) + '</span><h2>' +
      escapeHtml(history.winner || "暫無資料") + '</h2><p>正賽冠軍 · 桿位 ' + escapeHtml(history.pole || "暫無資料") +
      '</p></div></div><div class="history-meta-grid"><div class="history-meta-box"><span>歷史年度</span><strong>' +
      escapeHtml(history.year || "暫無資料") + '</strong></div><div class="history-meta-box"><span>賽事時間</span><strong>' +
      raceTime + '</strong></div><div class="history-meta-box"><span>正賽圈數</span><strong>' +
      escapeHtml(history.raceLaps ? String(history.raceLaps) + " 圈" : "暫無資料") +
      '</strong></div><div class="history-meta-box"><span>資料配對</span><strong>' +
      historyTypeLabel(history) + '</strong></div></div><div class="history-section"><div class="panel-heading"><div><p class="eyebrow">RACE STRATEGY</p><h2>實際輪胎策略</h2></div><span class="quiet-chip">主流與特殊策略</span></div><div class="strategy-grid">' +
      strategyMarkup + '</div></div><div class="strategy-disclaimer">輪胎策略依正賽 stint 記錄彙整；主流策略採用人數最多的輪胎序列，特殊策略優先顯示不同停站數的次高樣本。未提供的樣本數不推測補值。</div><div class="strategy-source">資料來源：' +
      source + " · " + escapeHtml(history.year || "暫無資料") + " 年資料</div></section>";
  }

  function renderSettingsPage() {
    const target = $("#settings-content");
    const user = currentUser();
    if (!user) {
      target.innerHTML = `<section class="panel guest-settings"><span class="gate-icon" aria-hidden="true">♧</span><h2>登入後設定推播</h2><p>選擇最近一站要接收提醒的場次，提醒偏好會同步保存在你的 Firebase 帳號。</p><button class="button button-primary" type="button" data-login>Google 登入以設定提醒</button></section>`;
      return;
    }
    const pushEnabled = services.notifications.isEnabled(user.uid);
    const nearestEvent = services.repository.getNextEvent();
    const upcomingEvents = nearestEvent ? [nearestEvent] : [];
    const eventCards = upcomingEvents.map((event) => `<article class="settings-event">
      <div class="settings-event-heading"><div><strong>${event.seasonYear} 賽季 · 第 ${String(event.round).padStart(2, "0")} 站　${escapeHtml(event.name)}</strong><small>${escapeHtml(event.circuitName)} · ${formatDateRange(event)} · 台北時間</small></div></div>
      ${event.sessions.map((session) => {
        const hasStartTime = Boolean(session.startsAtUtc && Number.isFinite(new Date(session.startsAtUtc).getTime()));
        const reminderAt = hasStartTime ? services.notifications.calculateReminderAt(session.startsAtUtc, 10) : null;
        const checked = draftSessionIds.has(session.id);
        const scheduledTime = hasStartTime ? formatTaipeiTime(session.startsAtUtc) : `${escapeHtml(session.dateLabel || "日期待公布")} · 時間待公布`;
        const reminderLabel = reminderAt ? `提醒 ${formatTaipeiTime(reminderAt.toISOString(), false)}` : "開賽時間公布後開放設定";
        return `<div class="settings-session"><input type="checkbox" data-setting-session="${escapeHtml(session.id)}" id="setting-${escapeHtml(session.id)}" ${checked ? "checked" : ""} ${hasStartTime ? "" : "disabled"}><label for="setting-${escapeHtml(session.id)}">${escapeHtml(session.label)}</label><time>${scheduledTime}<small>${escapeHtml(reminderLabel)}</small></time></div>`;
      }).join("")}
    </article>`).join("");
    target.innerHTML = `<div class="settings-layout">
      <div class="settings-side">
        <section class="panel"><p class="eyebrow">ACCOUNT</p><div class="settings-profile"><span class="profile-avatar">${escapeHtml((user.displayName || "G").trim().charAt(0))}</span><div><strong>${escapeHtml(user.displayName)}</strong><small>${escapeHtml(user.email)} · Google 帳號</small></div></div>
          <div class="settings-toggle-row"><div class="settings-toggle-copy"><strong>希望接收賽事推播</strong><small>同步保存接收偏好</small></div><label class="switch"><input type="checkbox" id="push-enabled" ${pushEnabled ? "checked" : ""} ${services.notifications.isConfigured() || pushEnabled ? "" : "disabled"} aria-label="設定接收賽事推播"><span class="switch-track"></span></label></div>
          <div class="push-status ${pushEnabled && services.notifications.isConfigured() ? "is-ready" : ""}" id="push-status"><span class="push-status-icon" aria-hidden="true">${pushEnabled && services.notifications.isConfigured() ? "✓" : "◷"}</span><div><strong>${services.notifications.isConfigured() ? (pushEnabled ? "已保存推播偏好" : "尚未訂閱賽事推播") : "推播服務待完成設定"}</strong><p>${services.notifications.isConfigured() ? "此裝置通知權限、FCM Token 與帳號偏好會同步至 Firebase。" : "尚缺 Firebase Web Push 公開金鑰；設定完成後即可註冊本裝置通知。"}</p></div></div>
          <div class="settings-actions"><button class="button button-outline button-small" id="sign-out" type="button">登出</button></div>
        </section>
        <section class="settings-info"><h3>Apple 裝置使用說明</h3><p>iPhone／iPad 請使用 iOS／iPadOS 16.4 以上，先將網站加入主畫面，再從主畫面開啟並允許通知。</p></section>
        <div class="settings-note">提醒時間固定為預定開賽前 10 分鐘。正式版排程可能受 GitHub Actions 執行延遲影響。</div>
      </div>
      <section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION SELECTION</p><h2>選擇提醒場次</h2></div><span class="quiet-chip">${draftSessionIds.size} 個場次已選</span></div><div class="settings-event-list">${eventCards || `<div class="empty-note">目前沒有已公布的未來場次。</div>`}</div><div class="settings-save-row"><span id="settings-save-status" aria-live="polite">設定尚未儲存</span><button class="button button-primary" id="save-settings" type="button">儲存提醒設定</button></div></section>
    </div>`;
    const pushToggle = $("#push-enabled");
    if (pushToggle) pushToggle.addEventListener("change", (event) => {
      const enabled = event.target.checked;
      event.target.disabled = true;
      services.notifications.setEnabled(user.uid, enabled).then(() => {
        renderSettingsPage();
        showToast(enabled ? "推播偏好已同步" : "已取消推播偏好");
      }).catch((error) => {
        console.error("Unable to save notification preference.", error);
        renderSettingsPage();
        showToast(error?.message || "同步失敗，請稍後再試");
      });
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

  }
  async function saveAllPreferences() {
    const user = currentUser();
    if (!user) { openAuthDialog(); return; }
    const button = $("#save-settings");
    if (button) button.disabled = true;
    try {
      await services.preferences.saveSelectedSessionIds(user.uid, [...draftSessionIds]);
      $("#settings-save-status").textContent = "已同步至 Firebase 帳號";
      $("#settings-save-status").style.color = "var(--green)";
      renderSchedule();
      showToast("提醒設定已同步");
    } catch (error) {
      console.error("Unable to save session preferences.", error);
      const status = $("#settings-save-status");
      if (status) { status.textContent = "同步失敗，請檢查網路或稍後重試"; status.style.color = "var(--red)"; }
      showToast("提醒設定同步失敗");
    } finally {
      if (button) button.disabled = false;
    }
  }
  async function saveCurrentEventPreferences() {
    const user = currentUser();
    if (!user) { openAuthDialog(); return; }
    const button = $("#save-schedule");
    button.disabled = true;
    try {
      await services.preferences.saveSelectedSessionIds(user.uid, [...draftSessionIds]);
      $("#schedule-save-status").textContent = "已同步至 Firebase 帳號";
      updateScheduleSummary();
      showToast("此分站提醒設定已同步");
    } catch (error) {
      console.error("Unable to save schedule preferences.", error);
      $("#schedule-save-status").textContent = "同步失敗，請檢查網路或稍後重試";
      showToast("提醒設定同步失敗");
    } finally {
      button.disabled = false;
    }
  }
  function openAuthDialog() {
    const dialog = $("#auth-dialog");
    if (!dialog.open) dialog.showModal();
  }
  async function handleLogin() {
    const button = $("#demo-login");
    let signedIn = false;
    button.disabled = true;
    try {
      await services.auth.signInWithGoogle();
      signedIn = true;
    } catch (error) {
      console.error("Google sign-in failed.", error);
      const message = error && error.code === "auth/unauthorized-domain"
        ? "此網站網域尚未加入 Firebase 授權網域。"
        : error && error.code === "auth/popup-closed-by-user"
          ? "登入視窗已關閉。"
          : "Google 登入失敗，請稍後重試。";
      showToast(message);
    } finally {
      button.disabled = false;
    }
    selectedForUser();
    if (signedIn) $("#auth-dialog").close();
    renderAll();
    if (signedIn && currentUser()) showToast("已登入 Google 帳號");
  }
  async function handleSignOut() {
    try {
      await services.auth.signOut();
    } catch (error) {
      console.error("Sign-out failed.", error);
      showToast("登出失敗，請稍後重試");
      return;
    }
    selectedForUser();
    renderAll();
    showPage("schedule");
    showToast("已登出 Google 帳號");
  }
  const adminEditableFields = [
    "name", "country", "city", "circuitName", "circuitNameEn", "lengthKm", "trackTurns",
    "laps", "lapRecord", "trackDirection", "trackType", "description", "trackNotes", "mapPath",
    "officialCircuitMap", "circuitImage", "calendarStartDate", "calendarEndDate", "endsAtUtc",
    "sessions", "modeZones", "historyRecords", "dataSources", "trackInfoUpdatedAt", "tyreCompounds"
  ];

  function adminPayloadForEvent(event) {
    const payload = {};
    adminEditableFields.forEach((field) => {
      if (event[field] !== undefined) payload[field] = event[field];
    });
    return JSON.parse(JSON.stringify(payload));
  }

  function validateAdminPayload(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return "資料必須是 JSON 物件。";
    const keys = Object.keys(payload);
    if (keys.some((key) => !adminEditableFields.includes(key))) return "資料包含不支援的欄位。";
    if (JSON.stringify(payload).length > 180000) return "資料過大，請精簡後再儲存。";
    if (payload.sessions !== undefined && (!Array.isArray(payload.sessions) || payload.sessions.some((session) =>
      !session || typeof session.id !== "string" || typeof session.label !== "string" ||
      !(session.startsAtUtc === null || typeof session.startsAtUtc === "string")))) return "場次資料格式不正確。";
    if (payload.modeZones !== undefined) {
      const modes = payload.modeZones;
      if (!modes || !["published", "unpublished"].includes(modes.status) ||
        !Array.isArray(modes.straightModeZones) || !Array.isArray(modes.attackModeCheckpoints)) return "模式區資料需包含狀態、直線模式區與攻擊檢查點陣列。";
      if (modes.status === "published" && !/^https?:\/\//i.test(modes.sourceUrl || "")) return "已發布模式資料需附官方來源網址。";
      if (modes.status === "published" && modes.straightModeZones.some((zone) => !zone || typeof zone.path !== "string" || !zone.path.trim())) return "已發布的直線模式區都需提供經核對的圖面路徑。";
      if (modes.attackModeCheckpoints.some((point) => !Number.isFinite(Number(point.x)) || !Number.isFinite(Number(point.y)))) return "攻擊模式檢查點須提供 x、y 座標。";
    }
    if (payload.historyRecords !== undefined && (!Array.isArray(payload.historyRecords) || payload.historyRecords.some((record) => !record || !Number.isFinite(Number(record.year))))) return "歷史資料格式不正確。";
    for (const key of ["officialCircuitMap", "circuitImage"]) {
      const value = payload[key];
      if (value && (!/^https?:\/\//i.test(value))) return key + " 僅接受 http 或 https 網址。";
    }
    return "";
  }

  function renderAdminPage() {
    const target = $("#admin-content");
    if (!services.admin || !services.admin.isAllowed()) {
      target.innerHTML = '<section class="panel"><div class="empty-note">此頁僅供已授權的管理者使用。</div></section>';
      return;
    }
    const events = services.repository.listEvents().sort((a, b) => a.seasonYear - b.seasonYear || a.round - b.round);
    const options = events.map((event) => '<option value="' + escapeHtml(event.id) + '">' +
      escapeHtml(event.seasonYear + " · 第 " + String(event.round).padStart(2, "0") + " 站 · " + event.name) + "</option>").join("");
    target.innerHTML = '<div class="admin-layout"><section class="panel"><div class="panel-heading"><div><p class="eyebrow">EVENT CONTENT</p><h2>賽事資料維護</h2></div><span class="quiet-chip">草稿不會公開</span></div>' +
      '<div class="admin-toolbar"><label>分站<select id="admin-event-select">' + options + '</select></label><button class="button button-outline button-small" id="admin-load-draft" type="button">載入草稿</button></div>' +
      '<p class="admin-editor-hint">編輯 JSON 中的賽程、賽道、歷史與模式資料。模式區發布前請核對官方來源、路徑與檢查點；按「發布」後訪客頁面及提醒排程會採用新資料。</p>' +
      '<label class="admin-editor-label" for="admin-json-editor">分站資料 JSON<textarea id="admin-json-editor" class="admin-json-editor" spellcheck="false"></textarea></label>' +
      '<div class="admin-actions"><button class="button button-outline" id="admin-save-draft" type="button">儲存草稿</button><button class="button button-primary" id="admin-publish" type="button">發布資料</button><button class="button button-danger" id="admin-unpublish" type="button">撤下已發布資料</button></div><p id="admin-editor-status" class="admin-status" role="status"></p></section>' +
      '<section class="panel"><div class="panel-heading"><div><p class="eyebrow">PUSH DISPATCH</p><h2>推播派送紀錄</h2></div><button class="button button-outline button-small" id="admin-refresh-logs" type="button">重新整理</button></div><p class="admin-editor-hint">只顯示分站、場次、送達數與錯誤數，不列出使用者或裝置識別資料。</p><div id="admin-log-list" class="admin-log-list"><div class="empty-note">載入派送紀錄中。</div></div></section></div>';
    const selector = $("#admin-event-select");
    function putPayload(payload) {
      $("#admin-json-editor").value = JSON.stringify(payload, null, 2);
    }
    function currentEvent() { return services.repository.getEvent(selector.value); }
    function showStatus(message, isError = false) {
      const status = $("#admin-editor-status");
      status.textContent = message;
      status.style.color = isError ? "var(--red)" : "var(--green)";
    }
    async function loadEventData(preferDraft) {
      const event = currentEvent();
      if (!event) return;
      try {
        const draft = preferDraft ? await services.admin.getDraft(event.id) : null;
        putPayload(draft?.payload || services.repository.getPublicOverride(event.id) || adminPayloadForEvent(event));
        showStatus(draft ? "已載入草稿。" : "已載入目前公開資料；尚無草稿時顯示基礎資料。");
      } catch (error) {
        showStatus(error.message || "無法載入資料。", true);
      }
    }
    function readPayload() {
      let payload;
      try { payload = JSON.parse($("#admin-json-editor").value); }
      catch (_error) { showStatus("JSON 格式錯誤，請修正後再儲存。", true); return null; }
      const error = validateAdminPayload(payload);
      if (error) { showStatus(error, true); return null; }
      return payload;
    }
    selector.addEventListener("change", () => loadEventData(true));
    $("#admin-load-draft").addEventListener("click", () => loadEventData(true));
    $("#admin-save-draft").addEventListener("click", async () => {
      const payload = readPayload();
      if (!payload) return;
      try {
        await services.admin.saveDraft(selector.value, payload);
        showStatus("草稿已儲存，尚未公開。");
      } catch (error) { showStatus(error.message || "草稿儲存失敗。", true); }
    });
    $("#admin-publish").addEventListener("click", async () => {
      const payload = readPayload();
      if (!payload) return;
      try {
        await services.admin.publishEvent(selector.value, payload);
        showStatus("資料已發布；賽程、賽道與提醒排程將採用此版本。");
        renderAll();
      } catch (error) { showStatus(error.message || "發布失敗，公開資料未更新。", true); }
    });
    $("#admin-unpublish").addEventListener("click", async () => {
      if (!window.confirm("確定撤下此站公開覆寫資料，並回復由賽程同步檔提供的資料？")) return;
      try {
        await services.admin.unpublishEvent(selector.value);
        putPayload(adminPayloadForEvent(currentEvent()));
        showStatus("公開覆寫已撤下，頁面回復基礎資料。");
        renderAll();
      } catch (error) { showStatus(error.message || "撤下失敗。", true); }
    });
    $("#admin-refresh-logs").addEventListener("click", loadAdminDispatchLogs);
    loadEventData(true);
    loadAdminDispatchLogs();
  }

  async function loadAdminDispatchLogs() {
    const target = $("#admin-log-list");
    if (!target || !services.admin || !services.admin.isAllowed()) return;
    target.innerHTML = '<div class="empty-note">載入派送紀錄中。</div>';
    try {
      const logs = await services.admin.getDispatchLogs();
      if (!logs.length) {
        target.innerHTML = '<div class="empty-note">目前沒有推播派送紀錄。</div>';
        return;
      }
      const labels = { sent: "已送出", partial: "部分送出", failed: "失敗", no_device: "沒有裝置", no_subscribers: "無人訂閱" };
      target.innerHTML = logs.map((log) => {
        const dateValue = log.startsAtUtc && typeof log.startsAtUtc.toDate === "function" ? log.startsAtUtc.toDate() : new Date(log.startsAtUtc);
        const time = Number.isFinite(dateValue.getTime()) ? formatTaipeiTime(dateValue.toISOString()) : "時間暫無資料";
        return '<article class="admin-log-row"><div><strong>' + escapeHtml(log.eventName || "賽事") + " · " +
          escapeHtml(log.sessionLabel || log.sessionId || "場次") + "</strong><small>" + escapeHtml(time) +
          " · 送達 " + escapeHtml(log.sentDeviceCount || 0) + " 部 · 失敗 " + escapeHtml(log.failureCount || 0) + " 部</small></div><span class=\"admin-log-status\">" +
          escapeHtml(labels[log.status] || log.status || "狀態未知") + "</span></article>";
      }).join("");
    } catch (error) {
      target.innerHTML = '<div class="empty-note">無法讀取派送紀錄：' + escapeHtml(error.message || "權限或網路錯誤") + "</div>";
    }
  }

  function renderAll() {
    const nextEvent = services.repository.getNextEvent();
    selectedEventId = nextEvent ? nextEvent.id : null;
    renderAccount();
    if (nextEvent) {
      renderSchedule();
      renderTrackPage();
      renderHistoryPageComplete();
    } else {
      renderNoUpcomingEvent();
    }
    renderSettingsPage();
    renderSeasonPage();
    if (currentPage === "admin" && services.admin?.isAllowed()) renderAdminPage();
    renderNavigation();
  }
  function renderNoUpcomingEvent() {
    const note = `<div class="empty-note">目前沒有已公布的未來場次；新賽季賽程資料更新後，首頁會自動切換至下一站。</div>`;
    $("#event-round").textContent = "NEXT RACE";
    $("#event-country").textContent = "賽程資料待更新";
    $("#event-name").textContent = "下一站賽事尚未公布";
    $("#event-circuit-name").textContent = "官方賽程發布後自動更新";
    $("#event-date-range").textContent = "等待賽程資料";
    $("#event-art-year").textContent = "—";
    $("#event-sessions-count").textContent = "目前沒有未來場次";
    $("#event-status").innerHTML = `<span class="status-dot"></span>等待新賽程`;
    $("#schedule-session-list").innerHTML = note;
    $("#schedule-login-gate").hidden = true;
    $("#save-schedule").hidden = true;
    $("#schedule-reminder-summary").textContent = "目前沒有可設定的未來場次";
    $("#schedule-track-map").innerHTML = "";
    $("#track-summary-name").textContent = "等待賽道資料";
    $("#track-summary-length").textContent = "—";
    $("#schedule-history-summary").innerHTML = note;
    $("#track-detail-location").textContent = "等待新賽季賽程";
    $("#track-detail-name").textContent = "下一站賽道尚未公布";
    $("#track-description").textContent = "官方公布下一站後，這裡會自動顯示賽道介紹。";
    $("#track-facts").innerHTML = "";
    $("#track-detail-map").innerHTML = "";
    $("#mode-detail-list").innerHTML = note;
    $("#mode-release-chip").textContent = "等待資料";
    $("#mode-source-line").textContent = "";
    $("#track-note-body").innerHTML = note;
    $("#track-source-line").textContent = "";
    $("#history-detail").innerHTML = `<section class="panel">${note}</section>`;
  }
  function refreshUpcomingEvent() {
    const nextEvent = services.repository.getNextEvent();
    if ((nextEvent ? nextEvent.id : null) === selectedEventId) return;
    $("#schedule-save-status").textContent = "";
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
  $("#season-year-select").addEventListener("change", renderSeasonPage);

  let appReady = false;
  services.auth.onChange(() => {
    if (!appReady) return;
    selectedForUser();
    renderAll();
  });
  services.auth.ready.then(async () => {
    await services.repository.ready;
    appReady = true;
    selectedForUser();
    renderAll();
  }).catch((error) => {
    console.error("Service initialization failed.", error);
    renderAll();
  });
  window.setInterval(refreshUpcomingEvent, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshUpcomingEvent();
  });
})();
