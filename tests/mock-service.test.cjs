const test = require("node:test");
const assert = require("node:assert/strict");

require("../js/mock-data.js");
const { createMockServices } = require("../js/mock-service.js");
const { renderTrackSvg } = require("../js/map-renderer.js");

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

test("訪客可讀取賽程與分站資料，不需要登入", () => {
  const services = createMockServices(new MemoryStorage());
  const events = services.repository.listEvents();
  assert.equal(events.length, 4);
  assert.ok(events.every((event) => event.sessions.length > 0));
  assert.equal(services.auth.getCurrentUser(), null);
});

test("登入後逐場提醒可儲存並在重新載入服務後保留", () => {
  const storage = new MemoryStorage();
  const first = createMockServices(storage);
  const user = first.auth.mockSignIn();
  first.preferences.saveSelectedSessionIds(user.uid, ["abu-dhabi-2026-fp1", "abu-dhabi-2026-race", "abu-dhabi-2026-race"]);

  const reloaded = createMockServices(storage);
  assert.deepEqual(reloaded.preferences.getSelectedSessionIds(user.uid), ["abu-dhabi-2026-fp1", "abu-dhabi-2026-race"]);
});

test("未登入不能儲存提醒偏好", () => {
  const services = createMockServices(new MemoryStorage());
  assert.throws(() => services.preferences.saveSelectedSessionIds(null, ["abu-dhabi-2026-race"]), /請先登入/);
});

test("推播狀態是明確的本機模擬值", () => {
  const services = createMockServices(new MemoryStorage());
  const user = services.auth.mockSignIn();
  assert.equal(services.notifications.isEnabled(user.uid), false);
  services.notifications.setEnabled(user.uid, true);
  assert.equal(services.notifications.isEnabled(user.uid), true);
  services.auth.signOut();
  assert.equal(services.notifications.setEnabled(user.uid, false), false);
});

test("固定提醒時間計算為開賽前十分鐘", () => {
  const services = createMockServices(new MemoryStorage());
  const reminder = services.notifications.calculateReminderAt("2026-12-06T13:00:00Z", 10);
  assert.equal(reminder.toISOString(), "2026-12-06T12:50:00.000Z");
  assert.equal(services.notifications.calculateReminderAt("not-a-date"), null);
  assert.equal(services.notifications.calculateReminderAt(null), null);
});

test("首頁賽站自動選目前週末，完賽後切到 2027 首站", () => {
  const data = globalThis.F1MockData;
  assert.equal(data.getNextEvent(new Date("2026-12-06T15:59:59Z")).id, "abu-dhabi-2026");
  assert.equal(data.getNextEvent(new Date("2026-12-06T16:00:00Z")).id, "bahrain-2027");
  assert.equal(data.getNextEvent(new Date("2027-03-15T00:00:00Z")), null);
  assert.ok(data.events.find((event) => event.id === "bahrain-2027").sessions.every((session) => session.startsAtUtc === null));
});

test("歷史資料先配對上一年同站，否則回退同賽道最近一場", () => {
  const sameYear = globalThis.F1MockData.resolveHistory(globalThis.F1MockData.events.find((event) => event.id === "abu-dhabi-2026"));
  assert.equal(sameYear.matchType, "previous-year-same-event");
  assert.equal(sameYear.winner, "Max Verstappen");

  const fallback = globalThis.F1MockData.resolveHistory({
    seasonYear: 2026,
    name: "示範分站",
    historyRecords: [
      { year: 2024, eventName: "同賽道舊賽事", winner: "車手 A" },
      { year: 2022, eventName: "更早賽事", winner: "車手 B" }
    ]
  });
  assert.equal(fallback.matchType, "latest-at-circuit");
  assert.equal(fallback.year, 2024);
  assert.equal(globalThis.F1MockData.resolveHistory({ seasonYear: 2026, historyRecords: [] }), null);
});

test("地圖將直線模式區畫成線段，攻擊模式檢查點畫成圓點", () => {
  const svg = renderTrackSvg({
    circuitName: "示範賽道",
    mapPath: "M 10 20 L 90 20",
    modeZones: {
      status: "published",
      straightModeZones: [{ label: "直線模式區 1", path: "M 20 20 L 60 20" }],
      attackModeCheckpoints: [{ label: "攻擊模式檢查點 1", x: 60, y: 20 }]
    }
  });
  assert.match(svg, /<path class="map-mode-segment" d="M 20 20 L 60 20"/);
  assert.match(svg, /<circle class="map-attack-checkpoint" cx="60" cy="20"/);
  assert.doesNotMatch(svg, /track-start/);
});

test("未公布模式區時只畫底圖，不產生誤導性紅色模式點", () => {
  const event = globalThis.F1MockData.events.find((item) => item.id === "abu-dhabi-2026");
  const svg = renderTrackSvg(event);
  assert.match(svg, /class="track-route"/);
  assert.doesNotMatch(svg, /map-mode-segment|map-attack-checkpoint|track-start/);
});

