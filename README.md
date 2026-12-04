# F1資訊通前端展示版

依照《F1資訊通最終系統規格書》實作的原生 HTML、CSS 與 JavaScript 前端。頁面包含賽程總覽、賽道資訊、歷史資料、Google 登入流程示意，以及逐分站／逐場推播偏好設定。

## 本階段行為

- 使用 `js/mock-data.js` 提供示範賽程、賽道、上一年同站賽果與策略資料。
- 使用 `js/mock-service.js` 模擬登入、偏好儲存及推播狀態，資料僅保存在目前瀏覽器的 `localStorage`。
- 不連接 Firebase、Google OAuth、外部 AI API 或實際通知服務。
- 所有賽事時間由 UTC 轉為 `Asia/Taipei` 顯示；提醒時間以開賽前 10 分鐘計算。
- 歷史資料先配對上一年同站；找不到時回退同賽道最近一次賽事；沒有資料時顯示空狀態。
- 賽道圖在直線模式區或攻擊模式檢查點未公布時仍會顯示底圖。

## 本機開啟

直接開啟 `index.html`，或在此資料夾執行：

```sh
python -m http.server 8000
```

再瀏覽 `http://localhost:8000`。

## 功能測試

使用 Node.js 內建測試執行：

```sh
node --test tests/mock-service.test.cjs
```

## 串接 Firebase 的邊界

前端透過 `F1MockServices` 使用認證、賽程資料、偏好及通知服務介面。後續可替換 `js/mock-service.js` 的模擬實作，保留頁面與操作流程；Firebase 設定及憑證不應放入公開靜態前端。
