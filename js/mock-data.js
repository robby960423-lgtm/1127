(function (root) {
  const fallbackEvents = [
    {
      id: "china-2026",
      seasonYear: 2026,
      round: 2,
      endsAtUtc: "2026-03-15T10:00:00Z",
      name: "中國大獎賽",
      country: "CHINA",
      city: "上海",
      circuitId: "shanghai",
      circuitName: "上海國際賽車場",
      circuitNameEn: "SHANGHAI INTERNATIONAL CIRCUIT",
      lengthKm: 5.451,
      laps: 56,
      lapRecord: "1:32.238 · Michael Schumacher · 2004",
      description: "上海國際賽車場以長弧形一號彎和多段高速彎聞名，長直線末端提供重要的超車機會。賽道布局在低速技術段與高速路段之間取得平衡。",
      trackNotes: ["一號彎連續收緊，考驗前輪抓地力與耐心。", "後段長直線連接重煞車區，是常見的攻防位置。"],
      mapPath: "M53 110 C35 92 42 67 68 61 C92 55 115 63 130 51 C144 39 161 27 179 38 C194 47 190 64 181 77 C168 94 168 114 187 124 C205 134 228 128 244 111 C257 97 273 82 290 91 C307 100 304 119 289 131 C271 146 245 143 226 151 C206 159 183 150 177 133 C169 111 155 92 137 94 C116 96 107 120 88 128 C73 135 61 127 53 110 Z",
      modeZones: { status: "unpublished", straightModeZones: [], attackModeCheckpoints: [], publishedAt: null, sourceUrl: null },
      sessions: [
        { id: "china-2026-fp1", type: "practice", label: "自由練習一", startsAtUtc: "2026-03-13T03:30:00Z" },
        { id: "china-2026-sprint-quali", type: "sprintQualifying", label: "衝刺排位賽", startsAtUtc: "2026-03-13T07:30:00Z" },
        { id: "china-2026-sprint", type: "sprint", label: "衝刺賽", startsAtUtc: "2026-03-14T03:00:00Z" },
        { id: "china-2026-quali", type: "qualifying", label: "排位賽", startsAtUtc: "2026-03-14T07:00:00Z" },
        { id: "china-2026-race", type: "race", label: "正賽", startsAtUtc: "2026-03-15T07:00:00Z" }
      ],
      historyRecords: [
        { year: 2025, eventName: "中國大獎賽", winner: "Oscar Piastri", pole: "Oscar Piastri", raceLaps: 56, strategies: [], sourceLabel: "示範資料；策略明細待同步", sourceUrl: null }
      ]
    },
    {
      id: "monaco-2026",
      seasonYear: 2026,
      round: 8,
      endsAtUtc: "2026-05-24T16:00:00Z",
      name: "摩納哥大獎賽",
      country: "MONACO",
      city: "蒙地卡羅",
      circuitId: "monaco",
      circuitName: "摩納哥賽道",
      circuitNameEn: "CIRCUIT DE MONACO",
      lengthKm: 3.337,
      laps: 78,
      lapRecord: "1:12.909 · Lewis Hamilton · 2021",
      description: "摩納哥賽道穿過蒙地卡羅街區，狹窄路面與護欄讓排位位置格外重要。低速彎、隧道及港灣區形成辨識度很高的街道賽道路線。",
      trackNotes: ["街道狹窄，排位賽表現對正賽位置影響明顯。", "隧道出口與港灣區的路面變化需要穩定的車身控制。"],
      mapPath: "M50 116 C40 103 51 88 66 85 L96 79 C108 76 110 58 126 55 C143 53 150 68 143 81 L132 101 C126 114 138 126 153 120 L177 110 C194 103 205 88 217 76 C228 65 244 66 250 79 C256 91 246 102 232 110 L210 122 C196 130 202 143 217 145 L246 149 C261 150 269 139 268 128 C267 115 280 107 291 114 C301 121 297 137 285 144 C267 155 244 157 222 153 L185 147 C164 143 147 151 132 144 L103 131 C87 124 66 131 50 116 Z",
      modeZones: { status: "unpublished", straightModeZones: [], attackModeCheckpoints: [], publishedAt: null, sourceUrl: null },
      sessions: [
        { id: "monaco-2026-fp1", type: "practice", label: "自由練習一", startsAtUtc: "2026-05-22T11:30:00Z" },
        { id: "monaco-2026-fp2", type: "practice", label: "自由練習二", startsAtUtc: "2026-05-22T15:00:00Z" },
        { id: "monaco-2026-fp3", type: "practice", label: "自由練習三", startsAtUtc: "2026-05-23T10:30:00Z" },
        { id: "monaco-2026-quali", type: "qualifying", label: "排位賽", startsAtUtc: "2026-05-23T14:00:00Z" },
        { id: "monaco-2026-race", type: "race", label: "正賽", startsAtUtc: "2026-05-24T13:00:00Z" }
      ],
      historyRecords: [
        { year: 2025, eventName: "摩納哥大獎賽", winner: "Lando Norris", pole: "Lando Norris", raceLaps: 78, strategies: [], sourceLabel: "示範資料；策略明細待同步", sourceUrl: null }
      ]
    },
    {
      id: "abu-dhabi-2026",
      seasonYear: 2026,
      round: 24,
      endsAtUtc: "2026-12-06T16:00:00Z",
      name: "阿布達比大獎賽",
      country: "UNITED ARAB EMIRATES",
      city: "阿布達比",
      circuitId: "yas-marina",
      circuitName: "亞斯碼頭賽道",
      circuitNameEn: "YAS MARINA CIRCUIT",
      lengthKm: 5.281,
      laps: 58,
      lapRecord: "1:26.103 · Max Verstappen · 2021",
      description: "亞斯碼頭賽道沿著碼頭與海灣而建，夜賽在日落後進入主賽段。賽道包含長直線、重煞車區與低速彎，車隊需要在直線速度及出彎牽引力之間取得平衡。",
      trackNotes: ["長直線接重煞車彎，對煞車穩定性與直線速度要求高。", "連續低速彎需要良好的後輪牽引力。", "歷史策略資料按該分站配對，不以整季資料替代。"],
      mapPath: "M49 109 C36 93 48 69 73 66 L117 61 C132 59 133 43 149 39 C164 35 174 48 181 59 L207 102 C215 115 234 121 250 111 L286 88 C302 78 323 84 326 101 C329 119 312 130 295 128 L267 125 C248 123 239 140 222 148 C203 157 181 147 174 129 L158 90 C153 77 137 75 128 88 L111 111 C98 128 64 128 49 109 Z",
      modeZones: {
        status: "published",
        straightModeZones: [
          { label: "A1｜主直道（T16–T1）", description: "一般抓地力啟動點：T16 後 70 m；低抓地力：T16 後 90 m。", path: "M174.3 101.0 L176.9 100.7 L179.6 100.4 L182.5 100.0 L185.1 99.8 L187.9 99.4 L190.8 99.1 L193.7 98.8 L196.0 98.4 L197.8 98.0 L199.1 97.2" },
          { label: "A2｜T3 至 T5", description: "一般抓地力啟動點：T4 前 75 m。", path: "M195.2 77.7 L193.1 76.6 L190.8 75.7 L188.5 74.8 L186.4 73.6 L184.6 71.9 L183.1 69.4 L182.6 66.7" },
          { label: "A3｜T5 至 T6", description: "一般抓地力啟動點：T5 後 90 m；低抓地力：T5 後 140 m。", path: "M182.6 66.7 L182.8 63.9 L183.3 61.1 L183.8 58.4 L184.3 55.6 L184.7 52.9 L184.8 50.0 L184.7 47.0 L184.6 44.0 L184.5 41.5 L184.4 38.6 L184.2 35.9 L183.9 33.2 L183.7 31.0" },
          { label: "A4｜T8 至 T9", description: "一般抓地力啟動點：進入 T8 後 70 m；低抓地力：T8 後 50 m。", path: "M176.7 28.2 L176.2 29.6 L175.8 31.2 L175.5 33.0 L175.1 35.0 L174.5 37.2 L173.7 39.5 L172.8 41.8 L172.0 44.2 L171.0 46.8 L170.2 49.1 L169.3 51.6 L168.4 53.9 L167.5 56.4 L166.6 59.0 L165.6 61.7 L164.6 64.6 L163.5 67.5 L162.4 70.5 L161.4 73.4 L160.3 76.4 L159.3 79.2 L158.3 82.0 L157.2 84.8 L156.2 87.6 L155.2 90.4 L154.2 93.1 L152.7 97.3 L151.7 100.1 L150.7 102.8" }
        ],
        attackModeCheckpoints: [
          { x: 169.7, y: 101.5, label: "偵測點｜T16 入口" },
          { x: 174.3, y: 101.0, label: "啟動點｜T16 後 75 m" }
        ],
        publishedAt: "2026-12-03",
        sourceUrl: "https://www.fia.com/system/files/decision-document/2026_abu_dhabi_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf",
        referenceUrl: "https://www.formula1.com/en/latest/article/circuit-guide-everything-you-need-to-know-about-the-yas-marina-circuit.1aaIXECMvzP6cSYaC79vaf"
      },
      sessions: [
        { id: "abu-dhabi-2026-fp1", type: "practice", label: "自由練習一", startsAtUtc: "2026-12-04T09:30:00Z" },
        { id: "abu-dhabi-2026-fp2", type: "practice", label: "自由練習二", startsAtUtc: "2026-12-04T13:00:00Z" },
        { id: "abu-dhabi-2026-fp3", type: "practice", label: "自由練習三", startsAtUtc: "2026-12-05T10:30:00Z" },
        { id: "abu-dhabi-2026-quali", type: "qualifying", label: "排位賽", startsAtUtc: "2026-12-05T14:00:00Z" },
        { id: "abu-dhabi-2026-race", type: "race", label: "正賽", startsAtUtc: "2026-12-06T13:00:00Z" }
      ],
      historyRecords: [
        {
          year: 2025,
          eventName: "阿布達比大獎賽",
          winner: "Max Verstappen",
          pole: "Max Verstappen",
          raceLaps: 58,
          sourceLabel: "Pirelli 賽後策略紀錄",
          sourceUrl: "https://press.pirelli.com/norris-chooses-a-different-tyre-strategy-to-seal-his-first-title/",
          strategies: [
            { kind: "mainstream", label: "主流策略", driver: "Max Verstappen", stops: 1, tyres: ["中性胎 C4", "硬胎 C3"], detail: "第 24 圈進站，其後使用硬胎至終點。", sampleCount: null },
            { kind: "special", label: "特殊策略", driver: "Lando Norris", stops: 2, tyres: ["中性胎 C4", "硬胎 C3", "硬胎 C3"], detail: "兩停替代策略；各車手使用人數未由目前展示資料統計。", sampleCount: null }
          ]
        }
      ]
    },
    {
      id: "bahrain-2027",
      seasonYear: 2027,
      round: 1,
      calendarStartDate: "2027-03-12",
      calendarEndDate: "2027-03-14",
      endsAtUtc: "2027-03-15T00:00:00Z",
      name: "巴林大獎賽",
      country: "BAHRAIN",
      city: "薩基爾",
      circuitId: "bahrain-international",
      circuitName: "巴林國際賽道",
      circuitNameEn: "BAHRAIN INTERNATIONAL CIRCUIT",
      lengthKm: 5.412,
      laps: 57,
      lapRecord: "1:31.447 · Pedro de la Rosa · 2005",
      description: "巴林國際賽道位於薩基爾沙漠，長直線末端的重煞車區提供多個超車機會。2027 年賽程已公布為 3 月 12–14 日；場次精確時間仍待官方公布。",
      trackNotes: ["多段長直線與重煞車彎讓煞車穩定性格外重要。", "沙塵與賽道溫度變化會影響抓地力與輪胎管理。"],
      mapPath: "M63 112 C47 100 46 80 60 68 L85 49 C99 39 117 42 125 56 L136 77 C142 90 156 94 167 85 L190 65 C203 54 222 57 229 72 C235 85 227 99 214 107 L193 120 C179 128 181 144 196 149 L226 159 C243 165 259 154 258 138 C257 124 269 115 283 120 C297 126 298 142 290 154 C278 173 258 181 235 176 L197 168 C177 164 159 155 150 138 L136 112 C128 98 113 96 102 107 L83 126 C77 132 68 122 63 112 Z",
      modeZones: { status: "unpublished", straightModeZones: [], attackModeCheckpoints: [], publishedAt: null, sourceUrl: null },
      sessions: [
        { id: "bahrain-2027-fp1", type: "practice", label: "自由練習一", startsAtUtc: null, dateLabel: "週五 · 3 月 12 日" },
        { id: "bahrain-2027-sprint-quali", type: "sprintQualifying", label: "衝刺排位賽", startsAtUtc: null, dateLabel: "週五 · 3 月 12 日" },
        { id: "bahrain-2027-sprint", type: "sprint", label: "衝刺賽", startsAtUtc: null, dateLabel: "週六 · 3 月 13 日" },
        { id: "bahrain-2027-quali", type: "qualifying", label: "排位賽", startsAtUtc: null, dateLabel: "週六 · 3 月 13 日" },
        { id: "bahrain-2027-race", type: "race", label: "正賽", startsAtUtc: null, dateLabel: "週日 · 3 月 14 日" }
      ],
      historyRecords: []
    }
  ];

  const calendarEvents = root.F1CalendarData && Array.isArray(root.F1CalendarData.events)
    ? root.F1CalendarData.events
    : null;
  const events = calendarEvents
    ? calendarEvents.map((event) => {
      const fallback = fallbackEvents.find((item) => item.id === event.id || (item.seasonYear === event.seasonYear && item.name === event.name));
      return fallback ? { ...fallback, ...event } : event;
    })
    : fallbackEvents;

  function getEventStart(event) {
    const starts = (event.sessions || []).map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : NaN).filter(Number.isFinite);
    if (starts.length) return Math.min(...starts);
    const calendarStart = event.calendarStartDate ? new Date(`${event.calendarStartDate}T12:00:00Z`).getTime() : NaN;
    return Number.isFinite(calendarStart) ? calendarStart : Infinity;
  }
  function getEventEnd(event) {
    const explicitEnd = event.endsAtUtc ? new Date(event.endsAtUtc).getTime() : NaN;
    if (Number.isFinite(explicitEnd)) return explicitEnd;
    const starts = (event.sessions || []).map((session) => session.startsAtUtc ? new Date(session.startsAtUtc).getTime() : NaN).filter(Number.isFinite);
    return starts.length ? Math.max(...starts) + 3 * 60 * 60 * 1000 : -Infinity;
  }
  function getUpcomingEvents(now = new Date()) {
    const nowMs = new Date(now).getTime();
    return events.filter((event) => getEventEnd(event) > nowMs).sort((a, b) => getEventStart(a) - getEventStart(b));
  }
  function getNextEvent(now = new Date()) {
    return getUpcomingEvents(now)[0] || null;
  }

  function resolveHistory(event) {
    if (!event || !Array.isArray(event.historyRecords) || event.historyRecords.length === 0) return null;
    const lastYear = event.seasonYear - 1;
    const sameEvent = event.historyRecords.find((record) => record.year === lastYear && record.eventName === event.name);
    if (sameEvent) return { ...sameEvent, matchType: "previous-year-same-event" };
    const latestAtCircuit = event.historyRecords
      .filter((record) => record.year < event.seasonYear)
      .sort((a, b) => b.year - a.year)[0];
    return latestAtCircuit ? { ...latestAtCircuit, matchType: "latest-at-circuit" } : null;
  }

  const api = { events, resolveHistory, getUpcomingEvents, getNextEvent };
  root.F1MockData = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
