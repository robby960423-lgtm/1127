(function (root) {
  const events = [
    {
      id: "china-2026",
      seasonYear: 2026,
      round: 2,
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
      modeZones: { status: "unpublished", straightModeZones: [], attackModeCheckpoints: [], publishedAt: null, sourceUrl: null },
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
    }
  ];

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

  const api = { events, resolveHistory };
  root.F1MockData = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
