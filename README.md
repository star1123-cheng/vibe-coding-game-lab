# 小學生也能 Vibe Coding｜六堂課互動學習單 ＋ Google 試算表後端

本專案依據《小學生也能 Vibe Coding：一週一堂資訊課，從表達開始做出自己的遊戲》改編，專為**國小高年級（五、六年級）資訊基礎尚在起步階段**的學生設計。將原本 6 個創作階段拆分為 **6 個獨立單節課互動網頁（每課 40–80 分鐘）**，搭配統一的 **Google Apps Script（GAS）試算表後端**實現跨節課、跨電腦進度接力。

---

## 一、 專案結構

```text
vibe-coding-game-lab/
├── .gitignore                 # 防護憑證、金鑰與 .clasprc.json 誤傳
├── index.html                 # 課程總入口（6 堂課地圖、共用身分設定、一鍵同步進度）
├── shared/
│   ├── config.js              # ★ 老師只需改這 1 個檔：填入 GAS_URL 與 GEM 連結
│   ├── theme.css              # 六堂課統一視覺樣式（含鍵盤按鍵 kbd、急救箱與 A4 列印樣式）
│   └── engine.js              # 共用互動核心（身分防誤蓋、集星引擎、GAS 存取、Zero-XSS）
├── lessons/
│   ├── L01-blueprint.html     # 第 1 課（40–80 分鐘）：遊戲藍圖小規劃師
│   ├── L02-coding-debug.html  # 第 2 課（40–80 分鐘）：AI 寫程式 ＋ 實戰除錯
│   ├── L03-art-studio.html    # 第 3 課（40–80 分鐘）：美術圖咒語 ＋ Canva 去背
│   ├── L04-assets-cloud.html  # 第 4 課（40–80 分鐘）：素材整理與雲端整合
│   ├── L05-publish-site.html  # 第 5 課（40–80 分鐘）：上架個人作品網站
│   └── L06-share-reflect.html # 第 6 課（40–80 分鐘）：遊戲試玩會與上台發表
├── gas-backend/
│   ├── appsscript.json        # 最小權限設定檔（僅限 spreadsheets，純 UTF-8 無 BOM）
│   └── Code.gs                # 自動建立 7 張工作表、PIN 雜湊防窺、LockService 防併發碰撞
└── README.md                  # 本說明文件
```

---

## 二、 Google Apps Script（試算表後端）5 分鐘部署指南

### 1. 建立試算表與貼上後端程式
1. 在您的 Google 雲端硬碟新建一份空白 **Google 試算表**（建議命名為：`VibeCoding_學習單進度表`）。
2. 點選上方選單：**擴充功能 → Apps Script**。
3. 將預設的 `Code.gs` 內容全數清空，貼上本專案 [gas-backend/Code.gs](gas-backend/Code.gs) 的完整程式碼並存檔。
4. 點選左側齒輪 **「專案設定」**，勾選 **「在編輯器中顯示『appsscript.json』資訊清單檔案」**。
5. 回到編輯器點開 `appsscript.json`，將內容替換為 [gas-backend/appsscript.json](gas-backend/appsscript.json)（僅宣告最小權限 `https://www.googleapis.com/auth/spreadsheets.currentonly` 並搭配 `/** @OnlyCurrentDoc */`，僅可存取本份試算表，完全不使用 `DriveApp`）。
6. 回到原本的 Google 試算表重新整理（F5），點選上方出現的新選單 **「🎮 Vibe Coding 課堂管理 → 1. 初始化 7 張課程工作表」**，完成首次授權後即自動建立 `總進度總覽` 與 `L01`～`L06` 共 7 張工作表。

### 2. 部署為 Web App（雙層資安權限說明）
1. 回到 Apps Script 編輯器，點右上角 **「部署 → 新增部署作業」**，類型選 **「網頁應用程式」**。
2. 權限設定與安全邊界說明：
   * **執行身分（Execute as）**：選 `我（老師帳號）` — 代表程式以老師名義寫入這份綁定試算表（因已嚴格限定 `oauthScopes` 僅限試算表，不會存取您的雲端硬碟其他檔案或 Gmail）。
   * **誰可以存取（Who has access）**：
     * **最嚴格建議（若全校學生皆登入學校 Google 網域帳號）**：可選 `僅限貴機構（學校網域）的使用者`。
     * **免登入教室通用模式**：選 `所有人（Anyone）`。因公開發佈具跨網域呼叫風險，本後端已於應用層實作 **四重防線**：
       1. 學生 4 碼暗號（PIN）以 **SHA-256 ＋ 隨機鹽值雜湊** 鎖定，防止他生猜座號竊看或覆蓋。
       2. 支援選配 **`CLASS_PASSCODE` 班級通關密語**（透過試算表選單寫入 `PropertiesService`，不寫死於程式碼）。
       3. 後端強制二次驗證課程白名單、班級／座號範圍與 `payload` 字數上限（防灌爆）。
       4. `LockService` 鎖定機制防止全班 30 人同時繳交發生覆蓋衝突。
3. 按下「部署」，複製產出的 **網頁應用程式網址**（`https://script.google.com/macros/s/.../exec`）。

### 3. 連接前端學習單（只需改 1 行）
打開 [shared/config.js](shared/config.js)，將剛剛複製的網址貼入 `GAS_URL`：

```javascript
GAS_URL: 'https://script.google.com/macros/s/您的部署ID/exec',
```

存檔後，全部 6 堂課與首頁入口就會自動顯示「● 已連線 Google 試算表」！您也可以在同一檔案的 `LINKS` 區段替換為自己建立的公開 Gem 連結。

---

## 三、 課堂教學與管理小技巧

1. **教師投影預覽模式（`#admin`）**：在首頁或任一課網址後方加上 `#admin`（例如 `L01-blueprint.html#admin`），就會自動帶入示範身分（`5 年 1 班 1 號`）並展開所有作答區，方便上課投影示範。
2. **學生忘記 4 碼暗號怎麼辦？**：開啟 Google 試算表的 **`總進度總覽`** 工作表，找到該生那一列，將 **第 5 欄 `PIN_Hash`** 清空留白，學生下次按「先存檔交一次」即可重新設定一組新暗號。
3. **共用電腦防誤蓋**：若電腦教室上一節課留有 A 同學的紀錄，B 同學修改頂部年級／班級／座號時，系統會跳出確認對話框詢問是否清空舊草稿，避免兩人進度混在一起。
4. **零後端離線備案**：就算網路臨時斷線或尚未部署 GAS，每堂課皆內建本機自動暫存與「下載／讀取 `.json` 備份檔」，第 6 課也支援一鍵列印 A4 完整創作歷程報告。

---

## 四、 上線前安全檢查與個資治理

1. 部署至 GitHub Pages 前，請先執行 `git status` 確認僅提交本專案前端檔案（切勿上傳 `.env`、`.clasprc.json` 或任何個人憑證檔）。
2. 全系統落實國小個資最小化原則，**僅使用「年級、班級、座號」**，不蒐集學生真實姓名與身分證字號。
3. **資料生命週期管理**：學期結束或完成評量後，建議將 Google 試算表匯出離線封存，並清除雲端試算表上的學生作答紀錄。

---

## 五、 課程完整擴充規劃紀錄

* **課前導引（第 0 課，80 分鐘）**：[L00-intro-lesson-plan.md](L00-intro-lesson-plan.md) — 透過簡報、影片、平板自主探索與學習單，建立「好玩、值得玩、玩得久」三原力。
* **Google Classroom 整合教案包**：[classroom-pack.md](classroom-pack.md) — 含學校 Google 帳號登入教學與規定、第 1～6 課訊息串公告、成果作業說明與評量規準。
* **第二輪自主實戰專題（備忘）**：[capstone-newyear-math.md](capstone-newyear-math.md) — 完成第一輪完整帶領操作後，由學生自行設計並製作「**新年融合數學**」跨領域遊戲。
