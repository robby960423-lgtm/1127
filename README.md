# F1資訊通

使用原生 HTML、CSS 與 JavaScript 的響應式 Web App，包含賽程總覽、賽道資訊、歷史資料及登入後的逐分站／逐場提醒偏好。

## 本階段行為

- 使用 `js/mock-data.js` 提供示範賽程、賽道、上一年同站賽果與策略資料；首頁會自動顯示進行中的賽站，週末結束後切到最近的未來賽站。
- 分站瀏覽頁不提供手動選站下拉選單；登入後可在推播設定中勾選最近一站的提醒場次。
- 推播設定僅顯示首頁目前的最近一站；賽事結束後會隨首頁自動切換至下一站。
- 賽站切換會在時間到達後自動更新，使用者返回頁面時也會重新確認下一站。
- 若官方公布了賽事日期但還沒公布場次時間，場次先列出日期並停用提醒勾選；精確時間同步後即可設定開賽前 10 分鐘提醒。
- 使用 Firebase Authentication 的 Google 登入，以及 Firestore 同步個人提醒偏好。
- 賽程、賽道、歷史賽果與策略仍為展示資料；本階段尚未接外部賽程 API、AI API 或實際推播派送。
- 所有賽事時間由 UTC 轉為 `Asia/Taipei` 顯示；提醒時間以開賽前 10 分鐘計算。
- 歷史資料先配對上一年同站；找不到時回退同賽道最近一次賽事；沒有資料時顯示空狀態。
- 賽道圖在直線模式區或攻擊模式檢查點未公布時仍會顯示底圖。

## 本機開啟

直接開啟 `index.html`，或在此資料夾執行：

```sh
python -m http.server 8000
```

再瀏覽 `http://localhost:8000`。

## Firebase 設定

Firebase 專案 ID 為 `f1-info-1127`，Firestore 區域為 `asia-east1`。前端公開設定放在 `js/firebase-config.js`；Firebase Web API key 是用來識別專案的公開設定值，存取保護由 Firestore Rules 負責。服務帳戶私鑰不得放進這個公開 Repo。

- `js/firebase-service.js` 負責 Google 登入、使用者資料載入、場次偏好與推播意願保存。
- `js/mock-service.js` 保留賽程、賽道與歷史資料的 repository，等後續資料匯入時可替換。
- Firestore 使用 `users/{uid}`、`users/{uid}/sessionPreferences/{sessionId}` 與 `users/{uid}/settings/notifications`。
- `firestore.rules` 限制使用者只能讀寫自己的帳號資料，其他集合預設拒絕。
- Firebase 專案尚未連結 Cloud Billing；維持 Spark 免費方案，不啟用 Blaze。

### Google 登入網域

Firebase Console 的 Authentication → Settings → Authorized domains 需包含 `robby960423-lgtm.github.io`，登入才可從 GitHub Pages 使用。Firebase 的授權設定以整個網域為單位，不能只限制在 `/1127/`。本設定需由專案管理者在 Console 加入。

### 本階段未涵蓋

推播選擇及接收意願可寫入 Firestore，但尚未註冊裝置通知權限、FCM token 或排程派送。賽程、賽道與歷史策略目前也尚未自動同步；GitHub Actions 賽程同步與推播排程留待後續階段。
