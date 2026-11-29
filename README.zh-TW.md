# SmartSearch-Cloud

[English](https://github.com/ericericsw/eric-s-SmartSearch/blob/main/README.md)

用來搜尋 E-Hentai 論壇 WTS 與 Isekai Trade 版塊待售裝備的腳本工具。
它從本 repo 的 Releases 下載整理好的資料庫，不需要在瀏覽器裡自己爬論壇。

## 安裝

1. 安裝瀏覽器用的 [Tampermonkey](https://www.tampermonkey.net/)，並完成它要求的設定（部分瀏覽器需要允許執行使用者腳本或開啟擴充功能的開發人員模式）。
2. 開啟 [安裝 SmartSearch-Cloud](https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js)。
3. 在 Tampermonkey 的畫面按 **Install（安裝）**。
4. 開啟 WTS 或 Isekai Trade 版塊，按一次 **Update Database** 下載該版塊的資料庫。

如果連結只顯示原始碼，表示 Tampermonkey 尚未啟用或還不能執行使用者腳本；請檢查設定後再開一次連結。

## 更新

- 安裝連結不會變。腳本標頭的 `@updateURL`／`@downloadURL` 就是這個連結，Tampermonkey 會自動從這裡檢查新版並更新。
- 想立即檢查：開啟 Tampermonkey 選單，選 **Check for userscript updates（檢查使用者腳本更新）**。
- 資料庫與腳本分開更新：在版塊頁按 **Update Database** 取得最新資料；按鈕會顯示目前使用的版本，已是最新時不會重複下載。

維護者：每次發布腳本都要調高 `@version`，並覆蓋 `main` 上的 `SmartSearch-Cloud.user.js`；`@version` 沒有調高時 Tampermonkey 不會更新。
不要再改檔名，玩家的更新網址就是這個檔案。
資料庫 Releases 由伺服器自動發布，請勿手動修改或刪除。

## 資料庫

- 伺服器約每 6 小時讀取 WTS 與 Isekai Trade 每個可見討論串的樓主貼文（最多到第 20 樓），向 HentaiVerse 查詢貼文中連結的裝備，
  再發布一個名為 `SmartSearch DB <版本號>` 的 Release，內含 `SmartSearch_77.json`（WTS）、`SmartSearch_90.json`（Isekai Trade）、
  兩者的 `.json.gz` 壓縮版，以及 `manifest.json`。
- 腳本只下載你正在看的版塊，並優先下載壓縮版（WTS 約 0.7 MB）。
- 腳本先讀最新 Release 裡的小檔 `manifest.json` 比對版本，不使用 GitHub API，因此多人共用同一個 IP 也不會碰到 API 的每小時上限。
- 裝備每 5～9 天會向 HentaiVerse 重查一次，已售出的裝備可能還會顯示幾天。

## 功能

- **關鍵字**：輸入每個字的開頭即可，順序與大小寫不拘：`pha elem` 找到 Phase … of the Elementalist、`leg fiery oak` 找到 Legendary Fiery Oak Staff …；
  `*` 代表字內任意字母（`*sword`）。只比對看得到的文字，不比對連結網址。勾選 **RegEx** 改用正規表示式。按關鍵字框旁的 **?** 可看範例。
- **Filter Search** 直接用關鍵字搜尋；**Open Search Window** 開啟空白搜尋分頁，先設定條件再搜尋。
- 搜尋結果開在搜尋頁 `https://forums.e-hentai.org/smartsearch-cloud`（Isekai Trade 加 `?f=ISK`），也可以直接輸入網址、加書籤或重新整理；
  頁面上可切換 WTS／ISK，也有更新資料庫與設定。篩選列固定在頂端，條件在按下 **Search** 時才套用。
- **Equipment filter**：分類、類型、字首、字尾、部位與主屬性；與已選條件不可能同時成立的選項會反灰。
- 品質、等級、價格、Roll%（Base 百分比）範圍篩選，並可依貼文時間、價格、等級或 Roll% 排序。
- 每列有 **MM** 與 **論壇** 兩顆按鈕：預先填好 MoogleMail 或論壇回覆內容（都要你自己按送出）：
  - 一般賣家：**MM** 開啟 MoogleMail 填好給賣家的 `WTB <EID>` 信；**論壇**開啟該討論串的回覆頁並填好同樣文字。
  - 租借店（**HVEquipRental**）：只開**論壇**回覆（`[<EID>] 7days`）。
  - 交換店（**HVEquipExchange**）：只開**論壇**回覆（`Claim <EID>`）。
  - eric 的拍賣（**HVEquipAuction**）：只開 **MM** 出價（主旨 `Auction Bid`、內文 `<品項ID> start`；尚未分配品項 ID 前按鈕反灰）。
  - 其他拍賣（討論串標題含 `Auction`）：只開**論壇**回覆並填好品項代碼（或 EID），出價請自己補。
- **Show Stats** 會加上品質、PAB、Roll%、Base avg 欄位。
- 結果分頁右上角的 **Export／Import** 把搜尋條件存成一行文字，可自己保存或分享；用 Import 貼上即還原同樣的條件並搜尋。
- Lowest EID 與討論串標題過濾、忽略討論串或貼文，以及各版塊資料庫的備份／還原／刪除。
- 設定中的 **優先店家**：輸入店主名稱或 UID，這些店家的裝備依你拖曳排好的順序排在搜尋結果最前面，不論選哪種排序。
- **連續同店主折疊**：同一店主連續出現時，最左邊有 `-`／`+` 按鈕可折疊或展開該區段（折疊時顯示 `(+N)` 隱藏筆數），篩選列另提供 **全部摺疊** 與 **全部展開** 按鈕。重新排序時會先全部展開，再依新順序重新分組。
- 設定：語系（預設英文，選「中文」時整個腳本顯示中文）、完全重建或增量合併、排除置頂討論串、隱藏已鎖定討論串、顯示被刪除線劃掉的行、寬鬆猜測沒有單位的價格、標示過舊的貼文，以及要排除的發文者（UID 或名稱）。

只在 WTS（77）與 Isekai Trade（90）版塊啟用，WTB 暫不支援。

設定與資料庫都只存在你的瀏覽器裡；本腳本不會讀取或修改原版 SmartSearch 的資料。

## 當前過濾條件

- **後端資料庫收錄**：
  - 收錄版塊：僅爬 **WTS** 與 **Isekai Trade**（WTB 暫不支援），僅抓取各版塊預設視圖看得到的討論串，並略過 `Moved:` 移串重導向與失效討論串。
  - 收錄樓層：每串最多爬到第 **20** 樓（第 1 頁）且**僅保留樓主（OP）貼文**，移除引用區塊、編輯註記與非 HV 連結，並略過特定自動化店家的非商品公告／紀錄樓層（交換店 #20、租借店 #8、拍賣店黑名單公告）。
  - 裝備查詢：已被刪除線劃掉的裝備與主世界低於 **67180000**（0.82 前）的裝備不向 HentaiVerse 查詢（異世界不限最低 EID）。有效裝備每 5～9 天重查一次（或有新發文者連結時立即重查）；已銷毀或 key 錯誤的裝備（**No such item**）不重查，除非貼文更換 key。
  - 置頂串、鎖定串與所有發文者皆保留在資料庫中，交由玩家於設定面板自行決定是否排除。
- **待售裝備自動過濾規則**（同時套用於 **WTS** 與 **Isekai Trade**）：
  - 須包含有效的 HentaiVerse 裝備連結：不含裝備連結的純文字行會被隱藏。
  - 須為 **Tradeable**：僅顯示資料庫中為數字等級或 **Unassigned** 且連結 key 相符的裝備；**Soulbound**、**Untradeable**、**No such item**、尚未快取及 key 不符的裝備都會隱藏。
  - 須**由樓主持有**：伺服器檢查過持有者後，若裝備已不在發文者手上（如已售出或轉移）會被隱藏（於下次 5～9 天重查後反映；尚未檢查持有者的舊列暫時照常顯示）。
- **預設用戶端過濾條件**（預設啟用，可於設定調整）：
  - **排除置頂討論串**：設定中預設開啟。
  - **刪除線行**：預設隱藏（可在設定開啟 **顯示被 `[s]` 刪除線劃掉的裝備**）。
  - **最低 EID**：WTS 預設為 **67180000**，隱藏低於此編號的裝備（Isekai Trade 不套用）。
  - **空白關鍵字**：關鍵字留空時列出所有含裝備連結的項目；輸入非空關鍵字則至少須 3 個字元。
- **可選過濾條件**（於設定面板與搜尋頁調整）：
  - 設定面板：**隱藏已鎖定的討論串**（預設關閉）與**排除特定發文者（UID／名稱）**（預設空白）。
  - 搜尋頁：單串／單篇 **忽略**（完全重建更新後仍保留）、**討論串標題**篩選（包含／排除）、**價格**區間（無可解析價格的行會隱藏）與**裝備篩選**（品質、數字等級區間〔不含 `Unassigned`〕、Roll% 區間、分類、類型、前綴、後綴、部位、主要屬性）。同一區塊多選為任一符合（`OR`），唯有**主要屬性**須全部具備（`AND`），不同區塊之間須全部符合（`AND`）；啟用任一裝備屬性條件時，無快取裝備資料的行會隱藏。

## 致謝

本腳本以 [SmartSearch](https://forums.e-hentai.org/index.php?showtopic=211111) 為基礎改寫。
搜尋頁面、正規表示式搜尋、Lowest EID、討論串標題過濾與忽略功能都來自原版。
感謝原作者 Superlatanium，以及提供修改版的 nekolor。

## 授權條款

[Apache License 2.0](LICENSE)
