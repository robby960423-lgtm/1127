# F1資訊通

使用原生 HTML、CSS 與 JavaScript 的響應式 Web App，支援訪客瀏覽、Google 登入、個人場次提醒及 Apple 主畫面網頁 App。

## 自動工作

- `scripts/sync-calendar.mjs` 每日讀取 OpenF1 當年度與下一年度賽程，排除取消的分站，同步練習、衝刺、排位與正賽時間。
- 每日更新最近兩個未結束分站的賽道介紹與數據，並檢查 FIA 官方賽道圖 PDF。取得官方圖時顯示官方圖；尚未發布或載入失敗時，賽道資訊頁沿用賽程總覽的同一份自製輪廓。
- `.github/workflows/sync-calendar.yml` 每日台北時間 11:13 執行。資料有變更時，會提交 `js/calendar-data.js` 至 `main`，GitHub Pages 隨之更新；也可手動執行 workflow。
- 賽道線圖優先取自 MultiViewer 公開賽道資料；來源暫缺時保留靜態或通用底圖。賽道長度、圈數與單圈紀錄每日從 F1DB 資料更新，賽道介紹由中文維基百科摘要更新。
- 每日同步會讀取 Pirelli 官方新聞室的分站輪胎選擇公告；找到對應年度與分站的三種乾胎配方才更新，來源未公布或格式無法確認時保留既有值，空值在頁面顯示「沒有資訊」。
- FIA 官方圖面包含模式區標註時優先顯示該圖；缺少官方圖時沿用賽程總覽自製輪廓，另外顯示從 FIA 文件擷取的模式區文字。只有取得官方向量座標時才在自製圖上疊加標記，不推算位置。
- 目前最近一站的歷史正賽、冠軍、桿位及輪胎策略會從 OpenF1 匯入；優先找上一年同賽道，沒有該年比賽時回查同賽道最近一次有結果的賽事。
- `.github/workflows/dispatch-reminders.yml` 每 5 分鐘檢查目前提醒窗口，透過 Firebase Admin SDK 派送推播。GitHub Actions 可能延遲，無法保證剛好在預定時間執行。

## Firebase 資料

- Firebase 專案：`f1-info-1127`；Firestore Standard、`asia-east1`、Spark 免費方案，未連結 Cloud Billing。
- `js/firebase-service.js` 負責 Google 登入、提醒偏好與裝置 Token 註冊。
- `firebase-messaging-sw.js` 負責網頁背景通知；`manifest.webmanifest` 提供主畫面網頁 App 資訊。
- Firestore 使用 `users/{uid}`、`users/{uid}/sessionPreferences/{sessionId}`、`users/{uid}/settings/notifications` 及 `users/{uid}/devices/{sha256Token}`。裝置 Token 只允許擁有人存取。
- `users/{uid}/notificationDispatches/{sessionId}` 由 Admin SDK 保存派送紀錄，避免同一場次重複寄送；前端規則預設拒絕存取。
- Firestore 安全規則限制使用者只能存取自己的偏好與推播 Token；每日賽程資料由同步工作流程寫入 Repo，不透過網站管理頁修改。

## 自動化資料更新

- `.github/workflows/sync-calendar.yml` 每日台北時間 11:13 執行 `scripts/sync-calendar.mjs`。同步成功後只提交 `js/calendar-data.js` 與下載的官方賽道圖到 `main`，GitHub Pages 隨之更新；不需登入網站手動修改分站資料。
- 賽程與場次取自 OpenF1，賽道路線取自 MultiViewer，幾何與長度資料取自 F1DB，介紹摘要取自維基百科，歷史賽果與輪胎 stint 取自 OpenF1，分站乾胎配方取自 Pirelli 官方公告。
- 每個欄位保留資料來源；來源失敗時同步記錄警告並沿用可用的既有資料。找不到可靠值時保留空值，頁面明確顯示「沒有資訊」，不以猜測補上。
- 賽季頁列出年度分站、場次台北時間與各站已取得的輪胎配方。需要改變資料擷取方式時，調整同步程式或來源解析器，再由每日工作流程更新網站。

## 啟用實際推播

Firebase／GitHub 的推播憑證尚未設定。完成以下項目後，網站才會開放裝置訂閱，排程工作才會派送通知：

1. Firebase Console → Project settings → Cloud Messaging → Web Push certificates，產生金鑰組，將**公開金鑰**填入 `js/firebase-config.js` 的 `vapidKey`。公開金鑰會隨網站程式部署；私鑰不可放進 Repo。
2. 在 Google Cloud IAM 建立專用服務帳戶，僅授予 `Cloud Datastore User` (`roles/datastore.user`) 及 `Firebase Cloud Messaging API Admin` (`roles/firebasecloudmessaging.admin`)，下載 JSON 金鑰。這兩項權限分別供 Firestore 讀寫與 FCM 發送使用。
3. GitHub Repo → Settings → Secrets and variables → Actions，新增 Secret `FIREBASE_SERVICE_ACCOUNT`，值為整份服務帳戶 JSON；新增 Repository variable `FCM_DISPATCH_ENABLED`，值設為 `true`。
4. 提交 `vapidKey` 公開設定後，可手動執行 `Dispatch F1 reminders` workflow 確認排程環境與帳戶連線。

推播程式只在預定開賽前 10 分鐘至開賽時間之間派送。這符合已選定的零費用方案，但 GitHub Actions 執行延遲可能影響提醒時間；Firestore 用量另受 Spark 免費配額限制。

Apple 裝置支援 iOS／iPadOS 16.4 以上：使用者需先將網站「加入主畫面」，再從主畫面開啟網站並允許通知。

## 資料限制

OpenF1、MultiViewer、F1DB 與維基百科是公開資料來源，可能晚於官方更正。直線模式／超車檢查點以 FIA 官方賽道圖為準；FIA 尚未發布或文件版面無法解析時，保留現有資料並標示待補，不以推測值覆寫。歷史結果及策略只同步目前最近一站。

## 本機開啟

直接開啟 `index.html`，或執行：

```sh
python -m http.server 8000
```

再瀏覽 `http://localhost:8000`。
