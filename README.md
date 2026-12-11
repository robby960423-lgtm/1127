# F1資訊通

使用原生 HTML、CSS 與 JavaScript 的響應式 Web App，支援訪客瀏覽、Google 登入、個人場次提醒及 Apple 主畫面網頁 App。

## 自動工作

- `scripts/sync-calendar.mjs` 每日讀取 OpenF1 當年度與下一年度賽程，排除取消的分站，同步練習、衝刺、排位與正賽時間。
- 每日亦更新最近兩個未結束分站的賽道介紹與數據，並檢查 FIA 該站文件頁的官方賽道圖 PDF。賽道資訊頁優先顯示官方 PDF 圖面；尚未發布或載入失敗時，沿用賽程總覽的自製賽道輪廓。
- `.github/workflows/sync-calendar.yml` 每日台北時間 11:13 執行。資料有變更時，會提交 `js/calendar-data.js` 至 `main`，GitHub Pages 隨之更新；也可手動執行 workflow。
- 賽道線圖優先取自 MultiViewer 公開賽道資料；來源暫缺時保留靜態或通用底圖。賽道長度、圈數與單圈紀錄每日從 F1DB 資料更新，賽道介紹由中文維基百科摘要更新。
- 賽道頁以自製賽道輪廓作為備援；模式資料未公布時只顯示狀態，已發布且有官方核對的向量資料時，會把模式區與檢查點標記疊加在賽道圖上。
- 目前最近一站的歷史正賽、冠軍、桿位及輪胎策略會從 OpenF1 匯入；優先找上一年同賽道，沒有該年比賽時回查同賽道最近一次有結果的賽事。
- `.github/workflows/dispatch-reminders.yml` 每 5 分鐘檢查目前提醒窗口，透過 Firebase Admin SDK 派送推播。GitHub Actions 可能延遲，無法保證剛好在預定時間執行。

## Firebase 資料

- Firebase 專案：`f1-info-1127`；Firestore Standard、`asia-east1`、Spark 免費方案，未連結 Cloud Billing。
- `js/firebase-service.js` 負責 Google 登入、提醒偏好與裝置 Token 註冊。
- `firebase-messaging-sw.js` 負責網頁背景通知；`manifest.webmanifest` 提供主畫面網頁 App 資訊。
- Firestore 使用 `users/{uid}`、`users/{uid}/sessionPreferences/{sessionId}`、`users/{uid}/settings/notifications` 及 `users/{uid}/devices/{sha256Token}`。裝置 Token 只允許擁有人存取。
- `users/{uid}/notificationDispatches/{sessionId}` 由 Admin SDK 保存派送紀錄，避免同一場次重複寄送；前端規則預設拒絕存取。
- 舊版 Firestore 安全規則已部署，限制使用者只能存取自己的偏好與推播 Token；本次新增的管理草稿、公開覆寫與派送紀錄集合，需部署本 Repo 的 `firestore.rules` 後才會啟用。

## 賽季賽程與管理維護

- 「賽季賽程」頁依年度列出各站、場次台北時間與輪胎配方；缺資料時明示「沒有資訊」或「時間待公布」。
- 「管理維護」頁只對具有 Firebase Auth 自訂宣告 admin=true 的帳號顯示。管理者可編輯分站 JSON、儲存私有草稿、發布或撤下公開資料，以及檢視不含個資的推播派送紀錄。
- 管理草稿儲存在 adminEventDrafts，已發布覆寫儲存在 publicEventOverrides，派送狀態儲存在 notificationDispatchLogs。個人資料仍只限本人存取；只有管理者能發布內容或讀取派送紀錄。
- 發布資料前需以官方或可信來源核對時間、賽道圖、模式區及檢查點。已發布的向量座標會疊加在自製賽道輪廓；未公布資料不會繪製標記。
- 初次授權管理者時，先部署本 Repo 的 Firestore 規則，再從 Firebase Authentication 複製目標帳號 UID。設定環境變數 `ADMIN_TARGET_UID`、`ADMIN_ENABLE=true` 及 `FIREBASE_SERVICE_ACCOUNT` 後，執行 `node scripts/set-admin-claim.cjs`。不得把服務帳戶 JSON 提交至 Repo。完成後管理者需重新登入以更新 ID Token。
- 撤銷權限時使用相同 UID 並將 ADMIN_ENABLE=false。此工具只更新明確指定 UID 的 admin 自訂宣告，並保留其他自訂宣告。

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
