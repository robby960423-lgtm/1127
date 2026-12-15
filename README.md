# F1資訊通

使用原生 HTML、CSS 與 JavaScript 的響應式 Web App，支援訪客瀏覽、Google 登入、個人場次提醒及 Google 行事曆同步。

## 自動工作

- `scripts/sync-calendar.mjs` 每日讀取 OpenF1 當年度與下一年度賽程，排除取消的分站，同步練習、衝刺、排位與正賽時間。
- 每日更新最近兩個未結束分站的賽道介紹與數據，並檢查 FIA 官方賽道圖 PDF。取得官方圖時顯示官方圖；尚未發布或載入失敗時，賽道資訊頁沿用賽程總覽的同一份自製輪廓。
- `.github/workflows/sync-calendar.yml` 每日台北時間 11:13 執行。資料有變更時，會提交 `js/calendar-data.js` 至 `main`，GitHub Pages 隨之更新；也可手動執行 workflow。
- 賽道線圖優先取自 MultiViewer 公開賽道資料；來源暫缺時保留靜態或通用底圖。賽道長度、圈數與單圈紀錄每日從 F1DB 資料更新，賽道介紹由中文維基百科摘要更新。
- 每日同步會讀取 Pirelli 官方新聞室的分站輪胎選擇公告；找到對應年度與分站的三種乾胎配方才更新，來源未公布或格式無法確認時保留既有值，空值在頁面顯示「沒有資訊」。
- FIA 官方圖面包含模式區標註時優先顯示該圖；缺少官方圖時沿用賽程總覽自製輪廓，另外顯示從 FIA 文件擷取的模式區文字。只有取得官方向量座標時才在自製圖上疊加標記，不推算位置。
- 目前最近一站的歷史正賽、冠軍、桿位及輪胎策略會從 OpenF1 匯入；優先找上一年同賽道，沒有該年比賽時回查同賽道最近一次有結果的賽事。
- 場次提醒同步至使用者的 Google 主要行事曆；事件設有開賽前 10 分鐘的彈出提醒。

## Firebase 資料

- Firebase 專案：`f1-info-1127`；Firestore Standard、`asia-east1`、Spark 免費方案，未連結 Cloud Billing。
- `js/firebase-service.js` 負責 Google 登入、提醒偏好與 Google Calendar API 同步。
- Firestore 使用 `users/{uid}`、`users/{uid}/sessionPreferences/{sessionId}` 及 `users/{uid}/settings/calendar`。行事曆同步清單僅允許擁有人存取。
- Firestore 安全規則限制使用者只能存取自己的偏好與行事曆同步清單；每日賽程資料由同步工作流程寫入 Repo，不透過網站管理頁修改。

## 自動化資料更新

- `.github/workflows/sync-calendar.yml` 每日台北時間 11:13 執行 `scripts/sync-calendar.mjs`。同步成功後只提交 `js/calendar-data.js` 與下載的官方賽道圖到 `main`，GitHub Pages 隨之更新；不需登入網站手動修改分站資料。
- 賽程與場次取自 OpenF1，賽道路線取自 MultiViewer，幾何與長度資料取自 F1DB，介紹摘要取自維基百科，歷史賽果與輪胎 stint 取自 OpenF1，分站乾胎配方取自 Pirelli 官方公告。
- 每個欄位保留資料來源；來源失敗時同步記錄警告並沿用可用的既有資料。找不到可靠值時保留空值，頁面明確顯示「沒有資訊」，不以猜測補上。
- 賽季頁列出年度分站、場次台北時間與各站已取得的輪胎配方。需要改變資料擷取方式時，調整同步程式或來源解析器，再由每日工作流程更新網站。

## Google 行事曆提醒

首次使用者登入時，網站會一併要求 Google 行事曆授權；之後儲存提醒會重用登入取得的短期 token，不再每次開啟登入視窗。token 僅在目前分頁工作階段保存，最長 50 分鐘；登出或 token 過期後需重新登入。舊登入狀態若沒有該 token，登出並登入一次即可更新。程式只使用 `calendar.events.owned` scope（可檢視、建立、修改及刪除使用者擁有的行事曆事件），實際只會建立、更新或移除 F1資訊通自己的賽事事件。事件設於 Google 主要行事曆，設定開賽前 10 分鐘的彈出提醒，長度為 1 小時。若賽程時間更新，再同步一次即可更新現有事件。

Google Calendar API Standard Tier 不需連結 Cloud Billing，且不會產生 Google Cloud 帳單費用；API 仍受每分鐘用量配額限制。官方說明：[Calendar API 配額與計費](https://developers.google.com/workspace/calendar/api/guides/quotas)。

部署前需在 Google Cloud Console 的 `f1-info-1127` 專案啟用 Google Calendar API。公開服務若讓一般使用者授權 Calendar scope，還需完成 Google OAuth 驗證；個人或測試用途可使用 Google 文件所列的例外，但未驗證應用有使用者數限制。官方說明：[OAuth 敏感 scope 驗證](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)。同步成功後，提醒是否顯示仍依使用者的 Google 行事曆及裝置通知設定而定。

## 資料限制

OpenF1、MultiViewer、F1DB 與維基百科是公開資料來源，可能晚於官方更正。直線模式／超車檢查點以 FIA 官方賽道圖為準；FIA 尚未發布或文件版面無法解析時，保留現有資料並標示待補，不以推測值覆寫。歷史結果及策略只同步目前最近一站。

## 本機開啟

直接開啟 `index.html`，或執行：

```sh
python -m http.server 8000
```

再瀏覽 `http://localhost:8000`。
