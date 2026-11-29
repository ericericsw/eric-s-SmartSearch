# SmartSearch-Cloud

A script tool for searching equipment for sale in the E-Hentai forums' WTS and Isekai Trade boards.
It downloads a ready-made database from this repo's Releases instead of crawling the forums in your browser.

用來搜尋 E-Hentai 論壇 WTS 與 Isekai Trade 版塊待售裝備的腳本工具。
它從本 repo 的 Releases 下載整理好的資料庫，不需要在瀏覽器裡自己爬論壇。

## Install / 安裝

1. Install [Tampermonkey](https://www.tampermonkey.net/) for your browser and finish the setup it asks for
   (some browsers require you to allow userscripts / extensions developer mode).
   安裝瀏覽器用的 Tampermonkey，並完成它要求的設定（部分瀏覽器需要允許執行使用者腳本或開啟擴充功能的開發人員模式）。
2. Open [Install SmartSearch-Cloud](https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js).
   開啟上面的安裝連結。
3. Click **Install** in Tampermonkey.
   在 Tampermonkey 的畫面按 **Install（安裝）**。
4. Open the WTS or Isekai Trade board and click **Update Database** once to download that board's database.
   開啟 WTS 或 Isekai Trade 版塊，按一次 **Update Database** 下載該版塊的資料庫。

If the link only shows the source code, Tampermonkey is not enabled or not allowed to run userscripts yet.
Check its settings, then open the link again.

如果連結只顯示原始碼，表示 Tampermonkey 尚未啟用或還不能執行使用者腳本；請檢查設定後再開一次連結。

## Updates / 更新

- The install link never changes. The script declares it as its `@updateURL` / `@downloadURL`,
  so Tampermonkey checks it for new versions on its own and updates the script.
  安裝連結不會變。腳本標頭的 `@updateURL`／`@downloadURL` 就是這個連結，Tampermonkey 會自動從這裡檢查新版並更新。
- To check right away: open the Tampermonkey menu and choose **Check for userscript updates**.
  想立即檢查：開啟 Tampermonkey 選單，選 **Check for userscript updates（檢查使用者腳本更新）**。
- The database is separate from the script. Click **Update Database** on a board to get its newest data;
  the button shows the version you are using and skips the download when you are already up to date.
  資料庫與腳本分開更新：在版塊頁按 **Update Database** 取得最新資料；按鈕會顯示目前使用的版本，已是最新時不會重複下載。

For maintainers: every script release must raise `@version` and replace `SmartSearch-Cloud.user.js` on `main`;
Tampermonkey only updates when `@version` goes up. Keep the file name: it is the update URL players already have.
The database Releases are published by the server; do not edit or delete them by hand.

維護者：每次發布腳本都要調高 `@version`，並覆蓋 `main` 上的 `SmartSearch-Cloud.user.js`；`@version` 沒有調高時 Tampermonkey 不會更新。
不要再改檔名，玩家的更新網址就是這個檔案。
資料庫 Releases 由伺服器自動發布，請勿手動修改或刪除。

## Database / 資料庫

- A server reads the thread starter's posts (up to post #20) of every visible thread in WTS and Isekai Trade
  about every 6 hours, looks up each linked equipment on HentaiVerse, and publishes one Release named
  `SmartSearch DB <version>`. Each Release holds `SmartSearch_77.json` (WTS), `SmartSearch_90.json` (Isekai Trade),
  a compressed `.json.gz` copy of each, and `manifest.json`.
  伺服器約每 6 小時讀取 WTS 與 Isekai Trade 每個可見討論串的樓主貼文（最多到第 20 樓），向 HentaiVerse 查詢貼文中連結的裝備，
  再發布一個名為 `SmartSearch DB <版本號>` 的 Release，內含 `SmartSearch_77.json`（WTS）、`SmartSearch_90.json`（Isekai Trade）、
  兩者的 `.json.gz` 壓縮版，以及 `manifest.json`。
- The script downloads only the board you are viewing, preferring the compressed copy (about 0.7 MB for WTS).
  腳本只下載你正在看的版塊，並優先下載壓縮版（WTS 約 0.7 MB）。
- It first reads the latest Release's small `manifest.json` to check the version, and does not use GitHub's API,
  so players sharing one IP address do not run into the API's hourly limit.
  腳本先讀最新 Release 裡的小檔 `manifest.json` 比對版本，不使用 GitHub API，因此多人共用同一個 IP 也不會碰到 API 的每小時上限。
- Equipment is re-checked on HentaiVerse every 5-9 days, so a sold item can stay listed for a few days.
  裝備每 5～9 天會向 HentaiVerse 重查一次，已售出的裝備可能還會顯示幾天。

## Features / 功能

- **Keyword**: type the start of each word, in any order and any case: `pha elem` finds *Phase ... of the Elementalist*,
  `leg fiery oak` finds *Legendary Fiery Oak Staff ...*; `*` stands for any letters inside a word (`*sword`).
  Only the text you see is searched, not link addresses. Tick **RegEx** to type a regular expression instead.
  Press the **?** button next to the keyword box for examples.
  **關鍵字**：輸入每個字的開頭即可，順序與大小寫不拘：`pha elem` 找到 Phase … of the Elementalist、`leg fiery oak` 找到 Legendary Fiery Oak Staff …；
  `*` 代表字內任意字母（`*sword`）。只比對看得到的文字，不比對連結網址。勾選 **RegEx** 改用正規表示式。按關鍵字框旁的 **?** 可看範例。
- **Filter Search** searches your keyword right away; **Open Search Window** opens an empty search tab so you can set the conditions first.
  **Filter Search** 直接用關鍵字搜尋；**Open Search Window** 開啟空白搜尋分頁，先設定條件再搜尋。
- Results open on the search page `https://forums.e-hentai.org/smartsearch-cloud` (`?f=ISK` for Isekai Trade). You can also type that address,
  bookmark it or reload it; it switches between WTS and ISK and has Update Database and Settings too. The filter bar stays at the top,
  and conditions are applied when you press **Search**.
  搜尋結果開在搜尋頁 `https://forums.e-hentai.org/smartsearch-cloud`（Isekai Trade 加 `?f=ISK`），也可以直接輸入網址、加書籤或重新整理；
  頁面上可切換 WTS／ISK，也有更新資料庫與設定。篩選列固定在頂端，條件在按下 **Search** 時才套用。
- **Equipment filter**: Category, Type, Prefix, Suffix, Slot and Primary attributes. Choices that cannot occur with what you picked are greyed out.
  **Equipment filter**：分類、類型、字首、字尾、部位與主屬性；與已選條件不可能同時成立的選項會反灰。
- Quality, Level, Price and Roll% (base percentage) ranges, and sorting by post time, price, level or Roll%.
  品質、等級、價格、Roll%（Base 百分比）範圍篩選，並可依貼文時間、價格、等級或 Roll% 排序。
- **MM** and **Forum** buttons on each result: pre-fill a MoogleMail or forum reply for the equipment (nothing is sent until you press Send yourself):
  每列有 **MM** 與 **論壇** 兩顆按鈕：預先填好 MoogleMail 或論壇回覆內容（都要你自己按送出）：
  - Regular sellers: **MM** opens MoogleMail with a ready-made `WTB <EID>` message to the seller; **Forum** opens a reply in the thread with the same text.
    一般賣家：**MM** 開啟 MoogleMail 填好給賣家的 `WTB <EID>` 信；**論壇**開啟該討論串的回覆頁並填好同樣文字。
  - Rental shop (**HVEquipRental**): **Forum** reply only (`[<EID>] 7days`).
    租借店（**HVEquipRental**）：只開**論壇**回覆（`[<EID>] 7days`）。
  - Exchange shop (**HVEquipExchange**): **Forum** reply only (`Claim <EID>`).
    交換店（**HVEquipExchange**）：只開**論壇**回覆（`Claim <EID>`）。
  - eric's auction (**HVEquipAuction**): **MM** bid only (subject `Auction Bid`, body `<item ID> start`; disabled until an item ID is assigned).
    eric 的拍賣（**HVEquipAuction**）：只開 **MM** 出價（主旨 `Auction Bid`、內文 `<品項ID> start`；尚未分配品項 ID 前按鈕反灰）。
  - Other auctions (thread title contains `Auction`): **Forum** reply only with the line's item code (or EID), leaving the bid amount for you to add.
    其他拍賣（討論串標題含 `Auction`）：只開**論壇**回覆並填好品項代碼（或 EID），出價請自己補。
- **Show Stats** adds Quality, PAB, Roll% and Base avg columns.
  **Show Stats** 會加上品質、PAB、Roll%、Base avg 欄位。
- **Export / Import** (top right of the results tab) saves the search conditions as one line of text, to keep or to share;
  pasting it with Import restores the same conditions and searches.
  結果分頁右上角的 **Export／Import** 把搜尋條件存成一行文字，可自己保存或分享；用 Import 貼上即還原同樣的條件並搜尋。
- Lowest EID and thread title filters, Ignore for threads and posts, and Backup / Restore / Delete for each board's database.
  Lowest EID 與討論串標題過濾、忽略討論串或貼文，以及各版塊資料庫的備份／還原／刪除。
- **Priority Shops** (in Settings): shop owners by name or UID; their lines are listed first in the results, in the order you drag them into, whatever sort you pick.
  設定中的 **優先店家**：輸入店主名稱或 UID，這些店家的裝備依你拖曳排好的順序排在搜尋結果最前面，不論選哪種排序。
- **Consecutive shop-owner folding**: when the same poster appears in consecutive rows, a `-` / `+` button on the left collapses or expands that group (showing `(+N)` hidden rows when collapsed), alongside **Collapse All** and **Expand All** buttons. Re-sorting expands everything first and regroups in the new order.
  **連續同店主折疊**：同一店主連續出現時，最左邊有 `-`／`+` 按鈕可折疊或展開該區段（折疊時顯示 `(+N)` 隱藏筆數），篩選列另提供 **全部摺疊** 與 **全部展開** 按鈕。重新排序時會先全部展開，再依新順序重新分組。
- Settings: language (English by default; 中文 shows the whole script in Chinese), Full Rebuild or Incremental update, exclude pinned threads, hide locked threads, show struck-out lines,
  wild guess prices without units, highlight old posts, and a list of posters (UID or name) to exclude.
  設定：語系（預設英文，選「中文」時整個腳本顯示中文）、完全重建或增量合併、排除置頂討論串、隱藏已鎖定討論串、顯示被刪除線劃掉的行、寬鬆猜測沒有單位的價格、標示過舊的貼文，以及要排除的發文者（UID 或名稱）。

It only activates on the WTS (77) and Isekai Trade (90) boards. WTB is not supported for now.
只在 WTS（77）與 Isekai Trade（90）版塊啟用，WTB 暫不支援。

Your settings and databases stay in your browser. The script does not read or change the original SmartSearch's data.
設定與資料庫都只存在你的瀏覽器裡；本腳本不會讀取或修改原版 SmartSearch 的資料。

## Current Filtering Rules / 當前過濾條件

- **Database collection (server-side) / 後端資料庫收錄**：
  - Boards crawled: **WTS** and **Isekai Trade** only (WTB is not supported). Only threads visible in each board's default forum view are crawled; `Moved:` redirects and deleted/unavailable threads are skipped.
    收錄版塊：僅爬 **WTS** 與 **Isekai Trade**（WTB 暫不支援），僅抓取各版塊預設視圖看得到的討論串，並略過 `Moved:` 移串重導向與失效討論串。
  - Posts crawled: up to **post #20** (page 1) per thread, **thread starter (OP) posts only**. Quotes, edit notices, and non-HentaiVerse links are stripped. Certain non-listing utility/log posts from automated shops (exchange shop system info #20, rental shop warning log #8, and auction shop blacklist announcements) are also skipped.
    收錄樓層：每串最多爬到第 **20** 樓（第 1 頁）且**僅保留樓主（OP）貼文**，移除引用區塊、編輯註記與非 HV 連結，並略過特定自動化店家的非商品公告／紀錄樓層（交換店 #20、租借店 #8、拍賣店黑名單公告）。
  - Equipment lookups: struck-out items and main-world items with EID below **67180000** (pre-0.82) are not queried on HentaiVerse (Isekai equipment has no minimum EID). Valid items are re-checked every 5-9 days (or when linked by a new poster); destroyed or invalid-key items (**No such item**) are not re-checked unless the link key changes.
    裝備查詢：已被刪除線劃掉的裝備與主世界低於 **67180000**（0.82 前）的裝備不向 HentaiVerse 查詢（異世界不限最低 EID）。有效裝備每 5～9 天重查一次（或有新發文者連結時立即重查）；已銷毀或 key 錯誤的裝備（**No such item**）不重查，除非貼文更換 key。
  - Pinned threads, locked threads, and all posters are kept in the database so you can control exclusions locally in Settings.
    置頂串、鎖定串與所有發文者皆保留在資料庫中，交由玩家於設定面板自行決定是否排除。
- **Automatic equipment-for-sale rules / 待售裝備自動過濾規則** (applies to both **WTS** and **Isekai Trade** / 同時套用於 **WTS** 與 **Isekai Trade**)：
  - Must include a valid HentaiVerse equipment link: plain-text lines without an equipment link are hidden.
    須包含有效的 HentaiVerse 裝備連結：不含裝備連結的純文字行會被隱藏。
  - Must be **Tradeable**: only equipment in the database with a numeric level or **Unassigned** (and a matching link key) is shown. **Soulbound**, **Untradeable**, **No such item**, uncached equipment, and mismatched keys are hidden.
    須為 **Tradeable**：僅顯示資料庫中為數字等級或 **Unassigned** 且連結 key 相符的裝備；**Soulbound**、**Untradeable**、**No such item**、尚未快取及 key 不符的裝備都會隱藏。
  - Must be **held by the thread starter**: once the server checks the equipment's current owner, items no longer held by the poster (e.g. already sold or transferred) are hidden (reflected after the next 5-9 day re-check; items not yet ownership-checked remain visible until checked).
    須**由樓主持有**：伺服器檢查過持有者後，若裝備已不在發文者手上（如已售出或轉移）會被隱藏（於下次 5～9 天重查後反映；尚未檢查持有者的舊列暫時照常顯示）。
- **Default client-side filters / 預設用戶端過濾條件** (active by default, configurable / 預設啟用，可於設定調整)：
  - **Exclude Pinned Threads**: enabled by default in Settings.
    **排除置頂討論串**：設定中預設開啟。
  - **Struck-out lines**: hidden by default (enable **Show Strikeouts** in Settings to display them).
    **刪除線行**：預設隱藏（可在設定開啟 **顯示被 `[s]` 刪除線劃掉的裝備**）。
  - **Lowest EID**: defaults to **67180000** on WTS, hiding equipment with a lower EID (not applied on Isekai Trade).
    **最低 EID**：WTS 預設為 **67180000**，隱藏低於此編號的裝備（Isekai Trade 不套用）。
  - **Empty keyword**: leaving the keyword box empty lists only lines containing an equipment link; non-empty keywords require at least 3 characters.
    **空白關鍵字**：關鍵字留空時列出所有含裝備連結的項目；輸入非空關鍵字則至少須 3 個字元。
- **Optional filters / 可選過濾條件** (in Settings and the search page / 於設定面板與搜尋頁調整)：
  - Settings: **Hide Locked Threads** (off by default) and **Excluded Poster UIDs / Names** (empty by default).
    設定面板：**隱藏已鎖定的討論串**（預設關閉）與**排除特定發文者（UID／名稱）**（預設空白）。
  - Search page: per-thread / per-post **Ignore** (kept across Full Rebuild updates), **Thread title** filter (`Includes` / `Excludes`), **Price** range (hides lines without a parseable price), and **Equipment filters** (Quality, numeric Level range excluding `Unassigned`, Roll% range, plus Category, Type, Prefix, Suffix, Slot, and Primary attributes). Multiple picks within one section match any of them (`OR`), except **Primary attributes** which requires all picked stats (`AND`); different sections must all match (`AND`). When any equipment-attribute filter is active, lines without cached equipment data are hidden.
    搜尋頁：單串／單篇 **忽略**（完全重建更新後仍保留）、**討論串標題**篩選（包含／排除）、**價格**區間（無可解析價格的行會隱藏）與**裝備篩選**（品質、數字等級區間〔不含 `Unassigned`〕、Roll% 區間、分類、類型、前綴、後綴、部位、主要屬性）。同一區塊多選為任一符合（`OR`），唯有**主要屬性**須全部具備（`AND`），不同區塊之間須全部符合（`AND`）；啟用任一裝備屬性條件時，無快取裝備資料的行會隱藏。

## Credits / 致謝

Based on [SmartSearch](https://forums.e-hentai.org/index.php?showtopic=211111) by Superlatanium (original author),
with the modified version by nekolor. The search page, regular-expression search, Lowest EID,
thread title filters and Ignore all come from the original script. Thank you both.

本腳本以 [SmartSearch](https://forums.e-hentai.org/index.php?showtopic=211111) 為基礎改寫。
搜尋頁面、正規表示式搜尋、Lowest EID、討論串標題過濾與忽略功能都來自原版。
感謝原作者 Superlatanium，以及提供修改版的 nekolor。

## License

[Apache License 2.0](LICENSE)
