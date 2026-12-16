# KAJIANG

免費線上台灣十六張麻將。南部台、無花牌，朋友用房間代碼連線；人不到四個就由電腦補位。手機優先，介面是繁體中文。

網站：<https://kajiang.web.app>（也可用 <https://kajiang.firebaseapp.com>）。舊網址 <https://hsuyujung.github.io/KAJIANG/> 仍會部署，邀請連結跟你當下打開的網址走。

## 給房主的一次設定

資料庫目前若還是測試模式，**任何人都能讀取全部資料，包含別人的手牌**。請先做完下面三步再把連結傳給朋友。

1. 打開 [Firebase 主控台](https://console.firebase.google.com/project/kajiang/authentication/providers)，進入 Authentication → Sign-in method，啟用 **Anonymous（匿名）**。
2. 打開 [Firebase 主控台的 Realtime Database](https://console.firebase.google.com/project/kajiang/database)，選上面的「規則」，把這個專案裡的 [`database.rules.json`](database.rules.json) 全部貼上，按「發布」。規則會讓每位玩家只能讀自己的 `hands/{座位}`，牌牆與他家手牌只放在房主才能讀的 `secret`。GitHub Pages 不會發布這份規則；這次多了過期房間與連線人數，沒重新發布的話，過期房刪不掉，額滿等候也不會提前出現。
3. 打開 GitHub 專案 **Settings → Pages → Build and deployment**，Source 選 **GitHub Actions**。合併到 `main` 之後，Actions 會把網站部署到上面的網址。GitHub Pages **不會**發布資料庫規則。
4. 要讓 <https://kajiang.web.app> 自動更新，在 GitHub **Settings → Secrets and variables → Actions** 新增 `FIREBASE_SERVICE_ACCOUNT_KAJIANG`（服務帳戶 JSON）。沒有這把金鑰時，Firebase Hosting 的工作會略過，測試和 GitHub Pages 照常。部署只用 Hosting，不會發布 `database.rules.json`。

## 看誰在玩

網站沒有內建流量評估 ID。要看流量和每一手紀錄，房主還要自己做這幾步（不要把假的 ID 寫進程式）：

1. Google Analytics 已啟用，評估 ID 寫在 `src/net/firebase.ts` 的 `firebaseConfig.measurementId`。這次合併並部署之後，才會送出 `page_view`、`room_created`、`room_joined`、`game_started`、`hand_finished`、`game_finished`。
2. 在 Authentication → Sign-in method 啟用 **Google**。管理頁是 `#/admin`，要用這個 Google 帳號登入。
3. 把 `database.rules.json` 裡的 `OWNER_GOOGLE_EMAIL` 換成房主的 Google 帳號（完整 email，不要猜、程式裡也沒有寫死）。然後到 Realtime Database → 規則，貼上整份檔案並發布。沒發布的話，對局紀錄寫不進去，管理頁也讀不到。

每一手結束時，房主的瀏覽器會寫一筆到 `records/年-月-日/…`（單機則由那台裝置寫，房間代碼是 `solo`）。同一手只寫一次。紀錄只有暱稱和匿名 uid，沒有真實姓名或聯絡方式。

房間超過一天沒有動靜會被刪除（打完的房間也一樣）。開啟網站或開新房間時，會清掉最多 50 間過期房。正在使用的房間不會刪。免費方案同時連線約 100 人，快滿時後來的人會看到「目前測試額滿中，請稍待」，有空位就自動進去。已經在打牌的人切到背景不會被送進這個畫面。

## 怎麼打

1. 輸入暱稱，選一圈或一將、底／台（預設 50／20），按「開新房間」。
2. 把連結或四字代碼傳給朋友。朋友打開後入座。
3. 房主可以先把空位設成電腦，或直接開始，剩下的空位會變成電腦。
4. 房主的瀏覽器負責洗牌、電腦與胡牌判定。其他人只送出打牌、吃、碰、槓、胡、過。
5. 碰、吃、槓約 9 秒沒按就自動過。胡和自摸會等到本人按。人離開很久才代打一張，切回來就恢復自己打。
6. 房主若要離開，先按「移交」給還在線的朋友。沒移交就關掉頁面的話，牌局會暫停，等房主回來；暗牌不會交給別人。

單機練習（出牌解析、猜聽牌、三家電腦）不用連線。

## 牌理

- 136 張，無花。16 張起手，五面子一對眼。
- 吃只吃上家。優先順序：胡 ＞ 碰／槓 ＞ 吃。多家胡牌時，靠近出牌者的人截胡。
- 明槓、暗槓、加槓都從牌尾補牌。加槓可搶槓，暗槓不行。
- 牌牆保留最後 16 張，輪到要摸或補牌時只剩這 16 張就流局。
- 莊家胡牌或流局連莊，最多連 3 次。一圈四家輪莊，一將東南西北四圈。
- 南部台不封頂。見字有台。邊張、中洞、單吊算獨聽。
- 付款＝底＋台數×每台。放槍付一筆，自摸另外三家各付一筆，莊家相關的那幾筆再加莊家台。任何胡牌至少 1 台。四家金額合計為 0。

## 開發

```bash
npm install
npm test
npm run dev
```

規則與模擬器：

```bash
npm run test:emu
```

需要本機的 Java。這個指令會開起 Realtime Database 模擬器，檢查手牌權限，並讓兩個人類加兩家電腦打完一局。
