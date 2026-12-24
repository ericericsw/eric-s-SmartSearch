// ==UserScript==
// @name        SmartSearch-Cloud
// @description A script tool for searching equipment for sale on e-hentai trade forums (Cloud DB Sync Edition)
// @namespace   SmartSearch-Cloud
// @author      Superlatanium, nekolor, ericeric91, claude
// @include     https://forums.e-hentai.org/index.php*showforum=*
// @include     https://forums.e-hentai.org/smartsearch-cloud*
// @include     https://forums.e-hentai.org/index.php?act=post*
// @include     https://hentaiverse.org/?s=Bazaar&ss=mm&filter=new*
// @include     https://hentaiverse.org/isekai/?s=Bazaar&ss=mm&filter=new*
// @version     4.2.2
// @grant       GM_registerMenuCommand
// @grant       GM_xmlhttpRequest
// @grant       GM_getValue
// @grant       GM_setValue
// @grant       GM_deleteValue
// @grant       unsafeWindow
// @connect     github.com
// @connect     objects.githubusercontent.com
// @connect     release-assets.githubusercontent.com
// @connect     raw.githubusercontent.com
// @connect     hvdata.gisadan.dev
// @updateURL   https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js
// @downloadURL https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js
// ==/UserScript==

// Credits & Acknowledgements:
// - Original HV SmartSearch: Superlatanium, nekolor
// - Auction History online API & reference source code: 프레이 (https://forums.e-hentai.org/index.php?showuser=3950842)

// Shown in the Settings panel title: read from the header's @version so the two never drift apart (SMS-USR-085)
var version = (typeof GM_info !== 'undefined' && GM_info && GM_info.script && GM_info.script.version) || '4.2.2';

// Board 78 (WTB) is not supported for now: its posts only describe wanted equipment in free text (SMS-USR-080)
const FORUM_LABELS = {
  '77': 'WTS',
  '90': 'ISK'
};

const DEFAULT_SETTINGS = {
  githubRepo: 'ericericsw/eric-s-SmartSearch',
  customBaseUrl: '',
  syncMode: 'full', // 'full' (完全重建) or 'incremental' (增量合併)
  excludePinned: true,
  excludedUsers: [],
  showStrikeouts: false,
  daysAgoLimit: 60,
  wildGuess: false,
  hideLocked: false,
  language: 'en', // interface language: 'en' (default) or 'zh' (SMS-USR-087)
  priorityShops: [], // [{ displayName, uid }]: their lines are listed first, in this order (SMS-USR-088)
  forumVersions: { '77': '', '90': '', 'AUC': '' }
};

// Interface languages (SMS-USR-087). English is the default.
var UI_LANGUAGES = [['en', 'English'], ['zh', '中文']];

function uiLanguage(cfg) {
  return cfg && cfg.language === 'zh' ? 'zh' : 'en';
}

// Chinese interface texts (SMS-USR-087), keyed by the English text; {0}, {1} ... are filled in by tl().
// Equipment names are shown in Chinese too, but keywords still match the English names in the forum posts.
var I18N_ZH = {
  // forum bar
  '⚙️ Settings': '⚙️ 設定',
  '🔄 Update {0} Database': '🔄 更新 {0} 資料庫',
  'Use regular expression in search field? (unticked: words in any order, e.g. pha elem)': '關鍵字使用正規表示式？（未勾選：多個詞不分順序，例如 pha elem）',
  'e.g. pha elem (press ? for syntax)': '例如 pha elem（按 ? 看語法）',
  'Keyword syntax and examples': '關鍵字語法與範例',
  'Filter Search': '篩選搜尋',
  'Search this keyword now; more conditions can be added in the results tab': '立即搜尋這個關鍵字；可在結果分頁再加入其他條件',
  'Open Search Window': '開啟搜尋視窗',
  'Open an empty search tab: set the conditions there, then press Search': '開啟空白的搜尋分頁：在那裡設定條件後按「搜尋」',
  'String is too short': '關鍵字太短',
  "The browser blocked the new tab, so SmartSearch's results can't be opened. Please allow pop-ups from https://forums.e-hentai.org/": '瀏覽器擋下了新分頁，無法開啟 SmartSearch 的搜尋結果。請允許 https://forums.e-hentai.org/ 開啟彈出式視窗',
  'Not downloaded': '尚未下載',
  'not downloaded': '尚未下載',
  'Click to download the latest {0} database from GitHub Releases (skipped when already up to date)': '點擊從 GitHub Releases 下載最新的 {0} 資料庫（已是最新時略過）',
  'Update Database ({0})': '更新資料庫（{0}）',
  'Full Rebuild': '完全重建',
  'Incremental': '增量合併',
  '{0} DB [{1}]': '{0} 資料庫 [{1}]',
  'Busy, please wait...': '忙碌中，請稍候…',
  'Downloading {0}...': '正在下載 {0}…',
  'Downloading {0} from {1}...': '正在從 {1} 下載 {0}…',
  'Already up to date ({0})': '已是最新（{0}）',
  'Update complete ✓ ({0} threads, {1})': '更新完成 ✓（{0} 個討論串，{1}）',
  'Update failed': '更新失敗',
  'custom base URL': '自訂來源網址',
  'latest release': '最新發布',
  '{0} (no manifest)': '{0}（無 manifest）',
  'Invalid manifest.json': 'manifest.json 格式錯誤',
  '{0} is not in the latest database release {1}': '最新的資料庫發布 {1} 中沒有 {0}',
  'Invalid payload in {0}': '{0} 的內容格式錯誤',
  'Rejected {0}: file is for forum {1}, not {2}': '已拒絕 {0}：這是 {1} 版塊的檔案，不是 {2}',
  'Refusing empty cloud snapshot in Full Rebuild mode ({0} has 0 threads; keeping {1} local threads)': '完全重建模式不接受空的雲端資料（{0} 沒有討論串；保留本機 {1} 個討論串）',
  'Invalid gzip JSON from {0}': '{0} 的 gzip JSON 格式錯誤',
  'Invalid JSON from {0}': '{0} 的 JSON 格式錯誤',
  'HTTP {0} fetching {1}': '下載 {1} 時發生 HTTP {0}',
  'Network error fetching {0}': '下載 {0} 時網路錯誤',
  'Timeout fetching {0}': '下載 {0} 逾時',
  'Aborted fetching {0}': '下載 {0} 被中止',
  'Manage Database': '管理資料庫',
  'Backup': '備份',
  'Restore': '還原',
  'Delete': '刪除',
  'Another transaction is in progress, please wait.': '另一項資料庫作業進行中，請稍候。',
  'Backup failed: {0}': '備份失敗：{0}',
  'Database error': '資料庫錯誤',
  'Select a file first': '請先選擇檔案',
  'Invalid JSON': 'JSON 格式錯誤',
  'Failed to parse the file\n\nSelect a valid SmartSearch_*.json file': '無法解析檔案\n\n請選擇有效的 SmartSearch_*.json 檔案',
  'This file is for forum {0}, but you are currently in {1}.\nPlease navigate to the matching forum board to restore it.': '這是 {0} 版塊的檔案，但你目前在 {1}。\n請到對應的版塊還原。',
  '[OK] Just merge the file with the {0} database\n[Cancel] Other choices': '[確定] 把檔案合併進 {0} 資料庫\n[取消] 其他選擇',
  '[OK] Clear the {0} database and replace with the file\n[Cancel] Do nothing': '[確定] 清空 {0} 資料庫，改用檔案內容\n[取消] 什麼都不做',
  'Restored {0} threads': '已還原 {0} 個討論串',
  'Restored {0} SmartSearch Database successfully': '已成功還原 {0} SmartSearch 資料庫',
  'Failed to save restored database: {0}': '還原的資料庫儲存失敗：{0}',
  'Failed to open database for restore: {0}': '無法開啟資料庫進行還原：{0}',
  'Failed to read the file': '無法讀取檔案',
  'This will delete the {0} ({1}) Database in the browser.\nOther forum boards will NOT be affected.\nAre you sure?': '這會刪除瀏覽器中的 {0}（{1}）資料庫。\n其他版塊不受影響。\n確定要刪除嗎？',
  'Database deleted': '資料庫已刪除',
  'Deleted {0} database.': '已刪除 {0} 資料庫。',
  'Error deleting db {0}': '刪除資料庫失敗 {0}',
  'Blocked deleting db {0}': '刪除資料庫 {0} 被阻擋',
  '{0}: JSON stringify failed {1}': '{0}：JSON 序列化失敗 {1}',
  '{0}: Database blocked': '{0}：資料庫被阻擋',
  '{0}: Error on putReq {1}': '{0}：寫入失敗 {1}',
  '{0}: Error on getRequest {1}': '{0}：讀取失敗 {1}',
  '{0}: Error on transaction {1}': '{0}：交易失敗 {1}',
  '{0}: Transaction aborted {1}': '{0}：交易中止 {1}',
  '{0}: Error opening db {1}': '{0}：無法開啟資料庫 {1}',
  '{0}: Failed to parse stored JSON': '{0}：無法解析儲存的 JSON',
  // keyword syntax help
  '<b>Keyword syntax</b> (RegEx box unticked)': '<b>關鍵字語法</b>（未勾選 RegEx；請輸入論壇貼文裡的英文裝備名稱）',
  'Words in any order, each matching the start of a word, upper or lower case: <code>pha elem</code> finds <i>Legendary Phase Shoes of the Elementalist</i>': '多個詞不分順序，每個詞比對單字開頭，不分大小寫：<code>pha elem</code> 可找到 <i>Legendary Phase Shoes of the Elementalist</i>',
  'Every word must be on the line: <code>leg fiery oak</code>, <code>peer pha sh</code>, <code>mag shade arca</code>': '每個詞都必須出現在同一行：<code>leg fiery oak</code>、<code>peer pha sh</code>、<code>mag shade arca</code>',
  '<code>*</code> stands for any letters inside a word: <code>*sword</code> finds Shortsword, Longsword': '<code>*</code> 代表單字中的任意字母：<code>*sword</code> 可找到 Shortsword、Longsword',
  'Only the text you see is searched, not the link addresses. Numbers work too: <code>lv.500</code>, <code>500k</code>': '只搜尋看得到的文字，不搜尋連結網址。數字也可以：<code>lv.500</code>、<code>500k</code>',
  'Leave it empty to list every equipment line; otherwise type at least 3 characters.': '留空會列出所有裝備行；否則至少輸入 3 個字元。',
  '<b>RegEx box ticked</b>: the keyword is a JavaScript regular expression, matched anywhere on the line: ': '<b>勾選 RegEx</b>：關鍵字是 JavaScript 正規表示式，比對整行任何位置：',
  'Quality, type, prefix, suffix, slot and primary attributes are easier with the <b>Equipment filter</b> in the results tab.': '品質、類型、前綴、後綴、部位與主要屬性，用結果分頁的 <b>裝備篩選</b> 更方便。',
  // results tab
  'Search': '搜尋',
  'Keyword, e.g. pha elem (empty = all lines)': '關鍵字，例如 pha elem（留空＝全部）',
  'Use regular expression in the keyword box': '關鍵字使用正規表示式',
  'All qualities': '全部品質',
  'Level': '等級',
  'Price': '價格',
  'min': '最小',
  'max': '最大',
  'Sort: post edited (newest)': '排序：貼文編輯時間（新到舊）',
  'Price: high to low': '價格：高到低',
  'Price: low to high': '價格：低到高',
  'Level: high to low': '等級：高到低',
  'Level: low to high': '等級：低到高',
  'Roll%: high to low': 'Roll%：高到低',
  'Roll%: low to high': 'Roll%：低到高',
  'Clear filters': '清除篩選',
  'Search the database with the conditions above': '用上方條件搜尋資料庫',
  'Show Stats': '顯示屬性欄',
  'Hide Stats': '隱藏屬性欄',
  'Collapse All': '全部摺疊',
  'Expand All': '全部展開',
  'Collapse consecutive rows from the same poster': '摺疊連續出現的同一店主',
  'Expand all collapsed poster groups': '展開所有已摺疊的店主群組',
  'Collapse {0} more from {1}': '摺疊 {1} 的另外 {0} 筆',
  'Expand {0} hidden from {1}': '展開 {1} 隱藏的 {0} 筆',
  '{0} match': '{0} 筆符合',
  'Export': '匯出',
  'Import': '匯入',
  'Copy these search conditions as text, to keep or share': '把目前的搜尋條件複製成文字，方便保存或分享',
  'Paste conditions made by Export, then search': '貼上「匯出」產生的條件後搜尋',
  'Lowest EID': '最低 EID',
  'Thread title': '討論串標題',
  'Any': '不限',
  'Includes': '包含',
  'Excludes': '排除',
  'Apply and search': '套用並搜尋',
  'Close': '關閉',
  'Copy this line to keep or share the conditions above (Lowest EID and thread title are not included).': '複製這一行即可保存或分享上方的條件（不含最低 EID 與討論串標題）。',
  'Press Ctrl+C to copy': '按 Ctrl+C 複製',
  'Copied to clipboard': '已複製到剪貼簿',
  'Paste a line made by Export. It replaces the conditions above, then searches.': '貼上「匯出」產生的一行文字，會取代上方的條件並立即搜尋。',
  'Imported; not found in this version and skipped: {0}': '已匯入；以下項目在這個版本不存在，已略過：{0}',
  'This is not SmartSearch-Cloud filter text: paste the whole line made by Export': '這不是 SmartSearch-Cloud 的篩選條件文字：請貼上「匯出」產生的整行文字',
  'Equipment filter': '裝備篩選',
  'Category': '分類',
  'Type': '類型',
  'Prefix': '前綴',
  'Suffix': '後綴',
  'Slot': '部位',
  'Primary attributes (must have all picked)': '主要屬性（須全部具備）',
  'No prefix': '無前綴',
  'No suffix': '無後綴',
  'Several in one section = any of them; different sections must all match': '同一區塊多選＝符合任一即可；不同區塊須全部符合',
  'Done': '完成',
  'Set the conditions above, then press Search.': '設定上方條件後按「搜尋」。',
  'Another transaction is in progress, please wait and press Search again': '另一項資料庫作業進行中，請稍候再按「搜尋」',
  'Keyword is too short: use at least 3 characters, or leave it empty': '關鍵字太短：至少 3 個字元，或留空',
  'Invalid regular expression: {0}': '正規表示式無效：{0}',
  'Searching...': '搜尋中…',
  '{0} threads saved in {1} database': '{1} 資料庫已儲存 {0} 個討論串',
  'The {0} database is not downloaded yet. Click "Update Database" above to download it.': '尚未下載 {0} 資料庫。請點擊上方「更新資料庫」下載。',
  'lowestEid is not an integer': '最低 EID 不是整數',
  '{0} hidden': '已隱藏 {0}',
  'Poster': '發文者',
  'Thread': '討論串',
  'Line content': '內容',
  'Post edited': '貼文編輯',
  'Quality': '品質',
  'Ignore': '忽略',
  '{0} results': '{0} 筆結果',
  'Unknown': '未知',
  '{0} days ago': '{0} 天前',
  '{0} years ago': '{0} 年前',
  'Unassigned': '未分配',
  'Soulbound': '靈魂綁定',
  'Untradeable': '不可交易',
  'No such item': '查無此裝備',
  'Error': '錯誤',
  'Failed to open IndexedDB for {0}: {1}': '無法開啟 {0} 的 IndexedDB：{1}',
  'Another transaction is in progress, please wait': '另一項資料庫作業進行中，請稍候',
  'Database error, please retry': '資料庫錯誤，請重試',
  'Always ignore thread by {0} titled "{1}"?': '永遠忽略 {0} 的討論串「{1}」？',
  'Always ignore the post in this thread that includes "{0}"?': '永遠忽略這個討論串中包含「{0}」的貼文？',
  'Completely remove this thread from the database?': '從資料庫完全移除這個討論串？',
  'Ignored threads': '已忽略的討論串',
  'Ignored posts': '已忽略的貼文',
  'Remove from ignoredThreads': '從已忽略的討論串移除',
  'Remove from ignoredPosts': '從已忽略的貼文移除',
  'Reload interface': '重新載入介面',
  'Board: ': '版塊：',
  'Forum': '論壇',
  'Open MoogleMail with a WTB message to the poster': '開啟 MoogleMail，寫好給發文者的 WTB 信',
  'Open a reply in this thread with a WTB message': '開啟這個討論串的回覆頁，寫好 WTB 訊息',
  'Open a reply in this rental shop thread with the rental request ({0} days)': '開啟這家租借店主題的回覆頁，填好租借叫號（{0} 天）',
  'Open a reply in this exchange shop thread with the claim command': '開啟這家交換店主題的回覆頁，填好領取指令',
  'This shop takes requests only as replies in its thread': '這家店只受理在主題中回覆的指令',
  'Open MoogleMail with an Auction Bid for {0} at the start price': '開啟 MoogleMail，寫好 {0} 的 Auction Bid（底價出價）',
  'No auction item ID (like 001Sta01) on this line yet': '這一行還沒有拍賣品項編號（如 001Sta01）',
  'The auction takes bids only by MoogleMail': '拍賣只受理 MoogleMail 出價',
  'Open a reply in this auction thread with the item code; add your bid': '開啟這個拍賣討論串的回覆頁並填好品項代碼，請自行補上出價',
  'Other auctions: reply in their thread': '其他拍賣請在其討論串回覆',
  'This auction has ended': '這場拍賣已經結束',
  'This thread is locked: replies are closed': '這個討論串已鎖定，無法回覆',
  'SmartSearch-Cloud filled this in. Check it, then send it yourself.': 'SmartSearch-Cloud 已自動填好內容，請確認後自行送出。',
  // Settings panel
  '⚙️ SmartSearch-Cloud Settings (v{0} — Current Board: {1})': '⚙️ SmartSearch-Cloud 設定（v{0} — 目前版塊：{1}）',
  'Language: ': '語系：',
  'Database Update Mode': '資料庫更新模式（按下「更新資料庫」時）',
  "Clear old threads in the current board's DB ({0}) and replace with latest Cloud DB. Your personal Ignored threads/posts &amp; Search History are preserved.": '清空目前版塊資料庫（{0}）的舊討論串，改用最新的雲端資料庫。個人的已忽略討論串／貼文與搜尋紀錄會保留。',
  'Incremental Merge': '增量合併',
  "Keep older threads already in the current board's DB ({0}) and merge/overwrite updated threads from Cloud DB.": '保留目前版塊資料庫（{0}）已有的舊討論串，再合併／覆寫雲端資料庫中更新過的討論串。',
  'Independent Forum Databases &amp; Cloud Source': '各版塊獨立資料庫與雲端來源',
  'Each forum board maintains its own isolated IndexedDB database and is only downloaded when you click <strong>Update Database</strong> inside that board:': '每個版塊各有獨立的 IndexedDB 資料庫，只有在該版塊按下 <strong>更新資料庫</strong> 時才會下載：',
  'GitHub Repo (owner/name): ': 'GitHub 儲存庫（owner/name）：',
  'Search Display &amp; Thread Filtering': '搜尋顯示與討論串過濾',
  'Exclude Pinned Threads': '排除置頂討論串',
  'Hide forum announcement and pinned threads from search results. Auctions still running are always listed.': '搜尋結果不顯示版塊公告與置頂討論串；進行中的拍賣一律列出。',
  'Hide Locked Threads': '隱藏已鎖定的討論串',
  'Show Strikeouts': '顯示被 [s] 刪除線劃掉的裝備',
  'Wild Guess Price': '寬鬆猜測未標單位的價格數字',
  'Highlight posts older than (days): ': '標示超過幾天的舊貼文（天）：',
  'Priority Shops': '優先店家',
  'Their lines are listed first in the search results, in this order. Drag ☰ to reorder.': '這些店家的裝備在搜尋結果中排在最前面，依此順序。拖曳 ☰ 調整順序。',
  'Shop Owner Name': '店主名稱',
  'Drag to reorder': '拖曳調整順序',
  'Add Shop': '新增店家',
  'Excluded Poster UIDs / Names': '排除特定發文者（UID／名稱）',
  'Display Name': '顯示名稱',
  'Active?': '啟用',
  'Seller Name': '賣家名稱',
  'Remove': '移除',
  'Add User': '新增使用者',
  'Save &amp; Update {0} DB Now': '儲存並立即更新 {0} 資料庫',
  'Save Settings': '儲存設定',
  'Invalid GitHub Repo format. Expected "owner/repo" (or full GitHub repo URL).': 'GitHub 儲存庫格式錯誤，應為「owner/repo」（或完整的 GitHub 儲存庫網址）。',
  // equipment filter groups, categories and slots
  '1H': '單手武器',
  '2H': '雙手武器',
  'Staff': '法杖',
  'Shield': '盾牌',
  'Cloth': '布甲',
  'Light': '輕甲',
  'Heavy': '重甲',
  'Head': '頭',
  'Body': '身',
  'Hands': '手',
  'Legs': '腿',
  'Feet': '腳',
  'Weapon / staff': '武器／法杖',
  'Armor / shield': '護甲／盾牌',
  'Mitigation': '緩傷',
  'Weapon': '武器',
  'Staff / magic': '法杖／魔法',
  'Proficiency': '熟練度',
  'Defence': '防禦',
  'Primary attributes': '主要屬性',
  // equipment qualities
  'Peerless': '無雙',
  'Legendary': '傳奇',
  'Magnificent': '史詩',
  'Exquisite': '精良',
  'Superior': '上等',
  'Average': '普通',
  'Fair': '尚可',
  'Crude': '粗糙',
  // equipment types
  'Axe': '斧',
  'Club': '棍棒',
  'Dagger': '匕首',
  'Rapier': '西洋劍',
  'Shortsword': '短劍',
  'Wakizashi': '脇差',
  'Estoc': '刺劍',
  'Katana': '太刀',
  'Longsword': '長劍',
  'Mace': '錘矛',
  'Scythe': '鐮刀',
  'Swordchucks': '鎖鏈雙劍',
  'Oak': '橡木',
  'Redwood': '紅杉木',
  'Willow': '柳木',
  'Katalox': '鐵木',
  'Ebony': '烏木',
  'Buckler': '小圓盾',
  'Kite': '鳶盾',
  'Tower': '塔盾',
  'Force': '原力盾',
  'Cotton': '棉製',
  'Gossamer': '薄紗',
  'Ironsilk': '鐵絲絨',
  'Phase': '相位',
  'Leather': '皮革',
  'Drakehide': '龍鱗甲',
  'Kevlar': '凱夫拉',
  'Shade': '暗影',
  'Plate': '板甲',
  'Chain': '鎖子甲',
  'Reactive': '反應裝甲',
  'Power': '動力甲',
  // prefixes
  'Ethereal': '空靈',
  'Fiery': '紅蓮',
  'Arctic': '北極',
  'Shocking': '雷鳴',
  'Tempestuous': '風暴',
  'Hallowed': '聖光',
  'Demonic': '魔性',
  'Radiant': '魔光',
  'Charged': '速充',
  'Mystic': '神秘',
  'Frugal': '節能',
  'Reinforced': '強固',
  'Agile': '敏捷',
  'Savage': '殘暴',
  'Mithril': '秘銀',
  'Shielding': '盾化',
  'Ruby': '紅寶石',
  'Cobalt': '鈷石',
  'Amber': '琥珀',
  'Jade': '翡翠',
  'Zircon': '鋯石',
  'Onyx': '縞瑪瑙',
  // suffixes
  'Slaughter': '殺戮',
  'Balance': '平衡',
  'Swiftness': '迅捷',
  'the Nimble': '鬼靈',
  'the Battlecaster': '戰法師',
  'the Vampire': '吸血鬼',
  'the Illithid': '靈吸怪',
  'the Banshee': '報喪女妖',
  'Destruction': '毀滅',
  'Focus': '專注',
  'Surtr': '史爾特爾',
  'Niflheim': '尼福爾海姆',
  'Mjolnir': '妙爾尼爾',
  'Freyr': '弗雷',
  'Heimdall': '海姆達爾',
  'Fenrir': '芬里爾',
  'the Elementalist': '元素使',
  'the Heaven-sent': '天國賜物',
  'the Demon-fiend': '煉獄妖魔',
  'the Earth-walker': '地行者',
  'the Curse-weaver': '織咒者',
  'Protection': '防護',
  'Warding': '結界',
  'Dampening': '抗震',
  'Deflection': '偏曲',
  'Stoneskin': '硬皮',
  'Negation': '抹煞',
  'the Barrier': '屏障',
  'the Fleet': '機動隊',
  'the Shadowdancer': '影舞者',
  'the Arcanist': '奧術師',
  'the Fire-eater': '食火者',
  'the Frost-born': '霜生者',
  'the Thunder-child': '雷霆之子',
  'the Wind-waker': '喚風者',
  'the Thrice-blessed': '三重祝福者',
  'the Spirit-ward': '靈魂守護者',
  'the Ox': '公牛',
  'the Raccoon': '浣熊',
  'the Cheetah': '獵豹',
  'the Fox': '狐狸',
  'the Owl': '貓頭鷹',
  'the Turtle': '烏龜',
  // auction history dual-track mode (Local DB default + opt-in Online Query, SMS-USR-101)
  'Mode: ': '模式：',
  'For Sale': '待售裝備',
  'Auction History': '拍賣歷史',
  'Open the Auction History price lookup mode': '開啟拍賣歷史查價模式',
  'Online Query': '線上查詢',
  'Default: search the local Auction History DB (zero API calls). Tick to query live APIs directly.': '預設從本地拍賣歷史資料庫搜尋（不呼叫 API）；勾選後才會直接呼叫即時 API 查詢。',
  'Update Auction DB ({0})': '更新拍賣資料庫（{0}）',
  'Click to download the compressed Auction History database from GitHub Releases': '點擊從 GitHub Releases 下載壓縮版拍賣歷史資料庫',
  'Auction History is not in the latest database release {0}': '最新的資料庫發布 {0} 中沒有拍賣歷史',
  'Refusing empty Auction History snapshot ({0} has 0 records; keeping {1} local records)': '不接受空的拍賣歷史資料（{0} 沒有紀錄；保留本機 {1} 筆紀錄）',
  'Update complete ✓ ({0} records, {1})': '更新完成 ✓（{0} 筆紀錄，{1}）',
  'Auction History DB is not downloaded yet. Click "Update Auction DB" above to download, or tick "Online Query" to search live APIs.': '尚未下載拍賣歷史資料庫。請點擊上方「更新拍賣資料庫」下載，或勾選「線上查詢」改用即時 API。',
  'Local DB ({0} records, {1} threads)': '本地資料庫（{0} 筆紀錄，{1} 個討論串）',
  'Online Query (Live API)': '線上查詢（即時 API）',
  'All': '全部',
  'All worlds': '全部世界',
  'Main': '主世界',
  'Isekai': '異世界',
  'All sources': '全部來源',
  'All time': '全部時間',
  'Last 30 days': '近 30 天',
  'Last 90 days': '近 90 天',
  'Last 180 days': '近 180 天',
  'Last 1 year': '近 1 年',
  'Last 2 years': '近 2 年',
  'Sort: date (newest)': '排序：日期（新到舊）',
  'Date: oldest first': '日期：舊到新',
  'Quality: high to low': '品質：高到低',
  'Date': '日期',
  'Source': '來源',
  'Equipment': '裝備',
  'Median': '中位數',
  'Min–Max': '最低–最高',
  'Latest': '最近得標',
  '(+{0} sealed-bid floor ≥ excluded from median)': '（另含 {0} 筆密封標下限 ≥，未計入中位數）',
  'Sealed-bid floor price ≥ (2nd-highest valid bid or solo-bid start price; excluded from median)': '第一價格密封標下限 ≥（第 2 高有效出價或單人得標起標價；未計入中位數）',
  '2nd-highest valid bid (floor price ≥) from a first-price sealed-bid auction': '第一價格密封標的第 2 高有效出價（成交價下限 ≥）',
  'Starting price (solo-bid floor ≥) from a first-price sealed-bid auction': '第一價格密封標的起標價（單人出價得標，成交價下限 ≥）',
  'Second-price (Vickrey) sealed-bid auction: exact price paid': '第二價格密封標：確切實付成交價',
  'First-price disclosed sealed-bid auction: exact price paid': '第一價格（公開成交價）密封標：確切實付成交價',
  'First-price sealed-bid': '第一價格密封標',
  'Second-price (Vickrey)': '第二價格（Vickrey）',
  'First-price (disclosed)': '第一價格（公開成交價）',
  'Showing {0} of {1} results': '顯示前 {0} 筆，共 {1} 筆結果',
  'Load more (+{0})': '載入更多（+{0}）',
  'Show all ({0})': '顯示全部（{0}）',
  'No matching auction records.': '沒有符合條件的拍賣歷史紀錄。',
  'Filter thread title...': '篩選討論串標題…',
  'Querying live APIs...': '正在查詢即時 API…',
  'Query is too broad for full history: enter a keyword, pick Quality / Equipment filter, or narrow Source / Date range.': '查詢範圍過廣：請輸入關鍵字、選擇品質／裝備篩選條件，或縮小來源／時間範圍後再搜尋。',
  'Some sources failed: {0}': '部分來源查詢失敗：{0}',
  'All sources failed: {0}': '所有來源查詢失敗：{0}',
  '{0}: cannot read "{1}" as a number': '{0}：看不懂「{1}」，請輸入數字',
  '{0}: min cannot be greater than max': '{0}：最小值不可大於最大值',
  'Keyword, e.g. pha elem': '關鍵字，例如 pha elem',
  'Forum Auction records are only available in Local DB mode. Untick "Online Query" to search them.': '論壇自爬拍賣紀錄僅提供於本地資料庫模式。請取消勾選「線上查詢」以搜尋本地資料庫。',
  'Import DB': '匯入資料庫',
  'Import a local SmartSearch_auction.json or .json.gz file into browser IndexedDB': '從本機匯入 SmartSearch_auction.json 或 .json.gz 至瀏覽器 IndexedDB',
  'Imported ✓ ({0} records)': '已匯入 ✓（{0} 筆）',
  'Import failed: {0}': '匯入失敗：{0}',
  'Browser does not support gzip decompression; please import the plain .json file.': '此瀏覽器不支援 gzip 解壓縮，請改匯入未壓縮的 .json 檔案。',
  'Date range': '時間範圍',
  'Custom range': '自訂範圍',
  'Start date (UTC)': '起始日期（UTC）',
  'End date (UTC)': '結束日期（UTC）',
  'Start date cannot be after end date': '起始日期不可晚於結束日期',
  'Querying live APIs ({0}/{1})...': '正在查詢即時 API（{0}/{1}）…',
  '{0} sub-queries': '{0} 組子查詢',
  '{0}/{1} sub-queries failed: {2}': '{0}/{1} 組子查詢失敗：{2}',
  'Too many Online Query combinations ({0}, max {1}): narrow Equipment filter / Date range, or untick "Online Query" to search the Local DB.': '線上查詢拆解組合過多（需要 {0} 組，上限 {1} 組）：請縮小裝備篩選或時間範圍，或取消勾選「線上查詢」改查本地資料庫。',
  'Not available in Auction History (equipment stats are not stored)': '拍賣歷史無法使用（不保存裝備素質）',
  'Ended / closed thread': '已結束／關閉的討論串',
  'Older than {0} days': '超過 {0} 天的舊貼文',
  'Credits: Based on HV SmartSearch by Superlatanium & nekolor. Special thanks to {0} for providing the online API and source code for Auction History.': '貢獻致謝：改寫自 Superlatanium 與 nekolor 之 HV SmartSearch；特別感謝 {0} 提供線上 API 與原始碼，協助快速完成拍賣歷史查詢功能。'
};

// English text -> the chosen language's text, with {0}, {1} ... replaced by the following arguments (SMS-USR-087)
function tl(en) {
  var text = uiLanguage(settings) === 'zh' && Object.prototype.hasOwnProperty.call(I18N_ZH, en) ? I18N_ZH[en] : en;
  var args = arguments;
  return String(text).replace(/\{(\d+)\}/g, function(m, i) {
    return Number(i) + 1 < args.length ? String(args[Number(i) + 1]) : m;
  });
}

// SmartSearch-Cloud keeps its own storage and never reads the original HV SmartSearch's or 2.x's (SMS-USR-078)
var SETTINGS_KEY = 'SmartSearchCloudSettings';
var RECENT_KEY = 'SmartSearchCloud';

function loadSettings() {
  var raw = null;
  try {
    if (typeof GM_getValue === 'function') {
      raw = GM_getValue(SETTINGS_KEY, null);
    }
  } catch (e) {}
  if (!raw) {
    try {
      raw = localStorage.getItem(SETTINGS_KEY);
    } catch (e) {}
  }
  var parsed = {};
  if (raw) {
    try {
      parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch (e) {
      parsed = {};
    }
  }
  var cfg = Object.assign({}, DEFAULT_SETTINGS, parsed);
  cfg.forumVersions = Object.assign({}, DEFAULT_SETTINGS.forumVersions, parsed.forumVersions || {});
  if (!Array.isArray(cfg.excludedUsers)) {
    cfg.excludedUsers = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.excludedUsers));
  }
  if (!Array.isArray(cfg.priorityShops)) cfg.priorityShops = [];
  return cfg;
}

function saveSettings(cfg) {
  var str = JSON.stringify(cfg);
  try {
    if (typeof GM_setValue === 'function') {
      GM_setValue(SETTINGS_KEY, str);
    }
  } catch (e) {}
  try {
    localStorage.setItem(SETTINGS_KEY, str);
  } catch (e) {}
}

var settings = loadSettings();

function clampDaysLimit(val) {
  var n = parseInt(val, 10);
  if (isNaN(n) || n < 1) return 60;
  return Math.min(n, 3650);
}

function normalizeGithubRepo(raw) {
  var s = String(raw == null ? '' : raw).trim();
  s = s.replace(/^https?:\/\/(?:www\.)?github\.com\//i, '').replace(/\/+$/, '').replace(/\.git$/i, '');
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(s)) {
    return s;
  }
  return '';
}

var showStrikeouts = !!settings.showStrikeouts;
var daysAgoLimit = clampDaysLimit(settings.daysAgoLimit);
var wildGuess = !!settings.wildGuess;
var hideLocked = !!settings.hideLocked;

function applyRuntimeSettings() {
  showStrikeouts = !!settings.showStrikeouts;
  daysAgoLimit = clampDaysLimit(settings.daysAgoLimit);
  wildGuess = !!settings.wildGuess;
  hideLocked = !!settings.hideLocked;
}

const recent_searches_max = 18;

// ── WTB button (SMS-USR-090) ──
// Shops with their own command syntax (SMS-USR-093)
var RENTAL_SHOP = { name: 'HVEquipRental', uid: '7912010' }; // forum reply only: "[<EID>] <N>days"
var EXCHANGE_SHOP = { name: 'HVEquipExchange', uid: '10063793' }; // forum reply only: "Claim <EID>"
var AUCTION_SHOP = { name: 'HVEquipAuction', uid: '10151793' }; // MoogleMail only: "Auction Bid" / "<item ID> <bid>"
var RENTAL_DAYS = 7;

function isShopThread(thread, shop) {
  if (!thread) return false;
  if (String(thread.opUid || '').trim() === shop.uid) return true;
  return String(thread.opName || '').trim().toLowerCase() === shop.name.toLowerCase();
}

// What the MM and Forum buttons send for one equipment line (SMS-USR-090, 093). The forum is in English, so
// these texts are English only. Returns { mm, forum }: each is { kind: 'mm', recipient, subject, body } /
// { kind: 'reply', text }, or { locked: reason } (an English key for tl()) when that way is not offered.
// lineText is the visible text of the line, for auction item IDs and codes.
function buildContactRequests(thread, eid, equipName, priceText, lineText) {
  var onlyForum = { locked: 'This shop takes requests only as replies in its thread' };
  if (isShopThread(thread, EXCHANGE_SHOP)) return { mm: onlyForum, forum: { kind: 'reply', text: 'Claim ' + eid } };
  if (isShopThread(thread, RENTAL_SHOP)) {
    return { mm: onlyForum, forum: { kind: 'reply', text: '[' + eid + '] ' + RENTAL_DAYS + 'days' } };
  }
  var text = String(lineText || '');
  var isAuction = isShopThread(thread, AUCTION_SHOP) || /auction/i.test(String((thread && thread.title) || ''));
  if (isAuction && !isOpenAuctionThread(thread)) {
    var ended = { locked: 'This auction has ended' };
    return { mm: ended, forum: ended };
  }
  if (isShopThread(thread, AUCTION_SHOP)) {
    // Bids go by MoogleMail with the official item ID (AUC-CMD-100); forum replies are not taken (I-AUC-333)
    // World prefix: P (main world, D-624), I (Isekai); older main-world IDs have none
    var itemId = text.match(/\b([IiPp]?\d{3}[A-Za-z]{3}\d{2,})\b/);
    return {
      mm: itemId ? { kind: 'mm', recipient: AUCTION_SHOP.name, subject: 'Auction Bid', body: itemId[1] + ' start' }
        : { locked: 'No auction item ID (like 001Sta01) on this line yet' },
      forum: { locked: 'The auction takes bids only by MoogleMail' }
    };
  }
  if (isAuction) {
    // Other auctions: forum only, with the line's own code (e.g. "[sola01] ...") or the EID; the bid is left to the player
    var code = text.match(/^\s*\[([^\]\s]+)\]/);
    return { mm: { locked: 'Other auctions: reply in their thread' }, forum: { kind: 'reply', text: (code ? code[1] : eid) + ' ' } };
  }
  var name = String(equipName || '').trim();
  var price = String(priceText || '').trim();
  var body = 'I Want to buy equip : ' + eid + (name ? ' ' + name : '') + (price ? ' @ ' + price : '');
  return {
    mm: { kind: 'mm', recipient: String((thread && thread.opName) || '').trim(), subject: 'WTB ' + eid, body: body },
    forum: thread && thread.locked === true ? { locked: 'This thread is locked: replies are closed' } : { kind: 'reply', text: body }
  };
}

// The results tab stores the draft and opens the page; this script fills it in there. GM storage is shared
// between the forum and HentaiVerse; the URL hash carries a copy for script managers without it.
var WTB_DRAFT_KEY = 'SmartSearchCloudWtbDraft';
var WTB_DRAFT_HASH = '#ss_wtb=';
var WTB_DRAFT_MAX_AGE_MS = 60 * 1000;

function storeWtbDraft(draft) {
  try {
    if (typeof GM_setValue === 'function') GM_setValue(WTB_DRAFT_KEY, JSON.stringify(draft));
  } catch (e) {}
  return WTB_DRAFT_HASH + encodeURIComponent(JSON.stringify(draft));
}

function takeWtbDraft(kind) {
  // The hash belongs to the click that opened this tab. GM storage holds one draft for every tab, so a second click
  // overwrites it before the first tab has loaded: only fall back to it when the hash is gone (e.g. a redirect ate it).
  var draft = null;
  var hashRaw = null;
  if (window.location.hash.indexOf(WTB_DRAFT_HASH) === 0) {
    try {
      hashRaw = decodeURIComponent(window.location.hash.slice(WTB_DRAFT_HASH.length));
      draft = JSON.parse(hashRaw);
    } catch (e) {}
    history.replaceState(null, document.title, window.location.pathname + window.location.search);
  }
  try {
    if (typeof GM_getValue === 'function') {
      var stored = GM_getValue(WTB_DRAFT_KEY, null);
      if (stored && (!draft || stored === hashRaw)) {
        if (!draft) draft = JSON.parse(stored);
        if (typeof GM_deleteValue === 'function') GM_deleteValue(WTB_DRAFT_KEY);
      }
    }
  } catch (e) {}
  if (!draft || draft.kind !== kind || !(Date.now() - Number(draft.at) < WTB_DRAFT_MAX_AGE_MS)) return null;
  return draft;
}

function setFieldValue(selector, value) {
  var field = document.querySelector(selector);
  if (!field || !value) return false;
  field.value = value;
  return true;
}

function showDraftBanner() {
  var banner = document.body.appendChild(document.createElement('div'));
  banner.textContent = tl('SmartSearch-Cloud filled this in. Check it, then send it yourself.');
  banner.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;background:#1b4332;' +
    'color:#d8f3dc;border:1px solid #40916c;padding:8px 16px;border-radius:6px;font:13px sans-serif;';
  setTimeout(function() { banner.remove(); }, 8000);
}

if (window.location.hostname === 'hentaiverse.org') {
  // MoogleMail compose page (the normal page, and HV Utils' own compose form)
  var mmDraft = takeWtbDraft('mm');
  if (mmDraft) {
    var mmFilled = setFieldValue('input[name="message_to_name"]', mmDraft.recipient);
    setFieldValue('input[name="message_subject"]', mmDraft.subject);
    setFieldValue('textarea[name="message_body"]', mmDraft.body);
    mmFilled = setFieldValue('.hvut-mm-left input[tabindex="1"]', mmDraft.recipient) || mmFilled;
    setFieldValue('.hvut-mm-left input[tabindex="2"]', mmDraft.subject);
    setFieldValue('.hvut-mm-left textarea[tabindex="3"]', mmDraft.body);
    if (mmFilled) showDraftBanner();
  }
  return;
}
if (/[?&]act=post\b/i.test(window.location.search)) {
  // Forum reply page: the rental / exchange command goes into the reply box
  var replyDraft = takeWtbDraft('reply');
  if (replyDraft && setFieldValue('textarea[name="Post"]', replyDraft.text)) showDraftBanner();
  return;
}

// ── Search page (SMS-USR-092) ──
// https://forums.e-hentai.org/smartsearch-cloud is a plain 404 page of the forum; the script replaces it with the
// search page, so the address can be typed, bookmarked or reloaded. ?f=WTS / ?f=ISK picks the board (WTS by
// default). Same origin as the boards, so it reads the same databases and settings.
var SEARCH_PAGE_PATH = '/smartsearch-cloud';
var isSearchPage = /^\/smartsearch-cloud\/?$/i.test(window.location.pathname);
var isAuctionHistoryPage = isSearchPage && (/[?&]mode=auction(?:&|$)/i.test(window.location.search) || /[?&]f=(?:AUC|AUCTION)(?:&|$)/i.test(window.location.search));
var AUCTION_DB_NAME = 'SmartSearchCloudDb_AUC';
var AMYBOT_API_BASE = 'https://hvdata.gisadan.dev';
var OPENDATA_RAW_BASE = 'https://raw.githubusercontent.com/ericericsw/EquipAuction_OpenData/main';
var AUCTION_SOURCE_LABELS = {
  sirius: "Noni & Friends' DIY",
  lisieuxing: 'Lisieuxing',
  ngnlayy: 'ngnlAYY',
  hvea: 'HVEquipAuction',
  super: 'Super',
  kedama: 'Kedama',
  misc: 'Misc',
  forum: 'Forum Auction'
};
// Frozen historical AmyBot sources: skip them automatically when min_date is strictly newer
var AMYBOT_SOURCE_MAX_TS = {
  kedama: 1599868800, // 2020-09-11 UTC
  super: 1780790400   // 2026-06-07 UTC
};
// Sources with known start date: skip when maxTs is strictly older
var AMYBOT_SOURCE_MIN_TS = {
  sirius: 1780272000  // 2026-06-01 UTC
};
// Frozen historical AmyBotV2 sources that contain only persistent (main-world) auctions (0 Isekai records):
// skip them in Online Query when World = Isekai to avoid wasted requests and false broad-query blocks.
// Active source `misc` stays included so Online Query remains aligned with Local DB if Isekai misc auctions appear later.
var AMYBOT_MAIN_ONLY_SOURCES = {
  super: true,
  kedama: true
};
var LIVE_API_AUCTION_SOURCES = ['sirius', 'super', 'kedama', 'misc', 'hvea'];
var AUCTION_INCOMPLETE_GRACE_SEC = 7 * 86400;
var MAX_AMYBOT_SUBQUERIES = 16;
var MAX_AMYBOT_QUALITY_FANOUT = 6;
var AMYBOT_QUERY_CONCURRENCY = 4;
var FOR_SALE_BATCH_SIZE = 500;

// ?f= value -> board id: 'ISK' or '90' is ISK, anything else WTS
function searchPageForum(query) {
  var m = String(query || '').match(/[?&]f=([^&#]*)/i);
  var value = m ? decodeURIComponent(m[1]).trim().toUpperCase() : '';
  return value === 'ISK' || value === '90' ? '90' : '77';
}

// Address of the search page for a board; with runNow the keyword goes in the hash (never sent to the server)
function searchPageUrl(forumId, keyword, useRegEx, runNow) {
  var url = window.location.origin + SEARCH_PAGE_PATH + '?f=' + (FORUM_LABELS[forumId] || 'WTS');
  if (!runNow) return url;
  return url + '#q=' + encodeURIComponent(keyword || '') + (useRegEx ? '&re=1' : '') + '&run=1';
}

// Auction History ?b= / ?f= board selector: 'all' (default), '77' (WTS / Main), or '90' (ISK / Isekai)
function auctionPageBoard(query) {
  var q = String(query || '');
  var m = q.match(/[?&]b=([^&#]*)/i);
  var raw = m ? decodeURIComponent(m[1]).trim().toUpperCase() : '';
  if (!raw) {
    var mf = q.match(/[?&]f=([^&#]*)/i);
    var fVal = mf ? decodeURIComponent(mf[1]).trim().toUpperCase() : '';
    if (fVal === 'WTS' || fVal === '77' || fVal === 'ISK' || fVal === '90') raw = fVal;
  }
  if (raw === 'WTS' || raw === '77' || raw === 'MAIN') return '77';
  if (raw === 'ISK' || raw === '90' || raw === 'ISEKAI') return '90';
  return 'all';
}

function auctionBoardToWorld(boardKey) {
  if (boardKey === '77') return 'main';
  if (boardKey === '90') return 'isekai';
  return '';
}

function worldToAuctionBoard(worldVal) {
  if (worldVal === 'main') return '77';
  if (worldVal === 'isekai') return '90';
  return 'all';
}

// Address of the Auction History mode (SMS-USR-101); defaults to All boards (?mode=auction)
function auctionHistoryUrl(params, boardKey) {
  var url = window.location.origin + SEARCH_PAGE_PATH + '?mode=auction';
  if (boardKey === '77' || boardKey === '90') {
    url += '&b=' + FORUM_LABELS[boardKey];
  }
  if (!params || typeof params !== 'object') return url;
  var pairs = [];
  Object.keys(params).forEach(function(k) {
    var v = params[k];
    if (v !== undefined && v !== null && String(v) !== '') {
      pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
    }
  });
  return pairs.length ? url + '#' + pairs.join('&') : url;
}

var auctionBoard = isAuctionHistoryPage ? auctionPageBoard(window.location.search) : 'all';

var forumMatch = isSearchPage ? [null, searchPageForum(window.location.search)] : window.location.href.match(/showforum=(\d+)/);
if (!forumMatch || (forumMatch[1] !== '77' && forumMatch[1] !== '90'))
  return;
var forum = forumMatch[1];
var forumLabel = FORUM_LABELS[forum] || ('Forum ' + forum);

// Independent IndexedDB database per forum board (77=WTS, 90=ISK) (SMS-USR-022)
var DB_NAME = 'SmartSearchCloudDb_' + forum;

// Register Tampermonkey menu commands (SMS-USR-031)
try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand(tl('⚙️ Settings'), function() {
      openSettingsModal();
    });
    GM_registerMenuCommand(tl('🔄 Update {0} Database', isAuctionHistoryPage ? tl('Auction History') : forumLabel), function() {
      if (isAuctionHistoryPage) updateAuctionHistoryDatabase();
      else updateCurrentForumDatabase();
    });
  }
} catch (e) {}

var needsStorageInit = true;
if (typeof localStorage[RECENT_KEY] === 'string' && localStorage[RECENT_KEY]) {
  try {
    var parsedStorage = JSON.parse(localStorage[RECENT_KEY]);
    if (
      parsedStorage &&
      typeof parsedStorage === 'object' &&
      !Object.prototype.hasOwnProperty.call(parsedStorage, 'ignored') &&
      Array.isArray(parsedStorage.recentSearches)
    ) {
      needsStorageInit = false;
    }
  } catch (e) {
    needsStorageInit = true;
  }
}
if (needsStorageInit) {
  localStorage[RECENT_KEY] = '{"recentSearches":["pha elem"], "lowestEid":"67180000"}';
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeHtmlEntities(str) {
  var entityMap = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"'
  };
  return String(str == null ? '' : str).replace(
    /&(?:amp|lt|gt|quot|#0*39|#x0*27);/gi,
    function(m) {
      var lower = m.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(entityMap, lower)) {
        return entityMap[lower];
      }
      return "'";
    }
  );
}

function isAllowedHvUrl(url) {
  try {
    var parsed = new URL(String(url || '').trim());
    var proto = parsed.protocol.toLowerCase();
    if (proto !== 'http:' && proto !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    var host = parsed.hostname.toLowerCase();
    return host === 'hentaiverse.org' || host === 'alt.hentaiverse.org';
  } catch (e) {
    return false;
  }
}

function isAllowedForumUrl(url) {
  try {
    var parsed = new URL(String(url || '').trim());
    var proto = parsed.protocol.toLowerCase();
    if (proto !== 'http:' && proto !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return parsed.hostname.toLowerCase() === 'forums.e-hentai.org';
  } catch (e) {
    return false;
  }
}

function appendSafePostLine(doc, container, line, startsWithStrike) {
  if (startsWithStrike && line.indexOf('[s]') !== 0) {
    container.appendChild(doc.createTextNode('[s]'));
  }
  var linkRe = /<a\s+href=(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  var lastIdx = 0;
  var match;
  while ((match = linkRe.exec(line)) !== null) {
    if (match.index > lastIdx) {
      container.appendChild(doc.createTextNode(decodeHtmlEntities(line.slice(lastIdx, match.index))));
    }
    var rawHref = decodeHtmlEntities(match[1] || match[2] || '').trim();
    var normalizedHref = rawHref.replace(
      /https?:\/\/(?:alt\.)?hentaiverse\.org\/(isekai\/)?pages\/showequip\.php\?eid=(\d+)&key=(\w+)/i,
      'https://hentaiverse.org/$1equip/$2/$3'
    );
    var innerPlain = decodeHtmlEntities(
      (match[3] || '').replace(/<\/?(?:a|b|i|u|s|span|font|div|strike|del|br|strong|em)\b[^>]*>/gi, '')
    );
    if (isAllowedHvUrl(normalizedHref)) {
      var aEl = doc.createElement('a');
      aEl.href = normalizedHref;
      aEl.target = '_blank';
      aEl.dataset.windowFlags = 'popup,width=450,height=520';
      aEl.textContent = innerPlain;
      aEl.onclick = linkClickPopup;
      container.appendChild(aEl);
    } else {
      container.appendChild(doc.createTextNode(innerPlain));
    }
    lastIdx = linkRe.lastIndex;
  }
  if (lastIdx < line.length) {
    container.appendChild(doc.createTextNode(decodeHtmlEntities(line.slice(lastIdx))));
  }
}

var lastStorage = JSON.parse(localStorage[RECENT_KEY]);
var recentSearches = Array.isArray(lastStorage.recentSearches) ? lastStorage.recentSearches : [];
var lowestEid = lastStorage.lowestEid || '67180000';
var include = 0;

var aucBoardLinks = {};
var forSaleModeLinkEl = null;

function renderAuctionBoardSelection(boardKey) {
  auctionBoard = (boardKey === '77' || boardKey === '90') ? boardKey : 'all';
  Object.keys(aucBoardLinks).forEach(function(k) {
    var el = aucBoardLinks[k];
    if (!el) return;
    if (k === auctionBoard) {
      el.style.cssText = 'margin-right:6px; padding:1px 6px; background:#2f5866; color:#fff; border-radius:3px; text-decoration:none; cursor:default;';
      el.setAttribute('aria-current', 'page');
    } else {
      el.style.cssText = 'margin-right:6px; text-decoration:underline; cursor:pointer;';
      el.removeAttribute('aria-current');
    }
  });
  if (forSaleModeLinkEl) {
    forSaleModeLinkEl.href = searchPageUrl(auctionBoard === '90' ? '90' : '77', '', false, false);
  }
}

if (isSearchPage) {
  // Replace the forum's 404 page while preserving <style> tags injected into <head> by other userscripts
  // (e.g. Percentage Ranges running at document-end via GM_addStyle, SMS-USR-099).
  if (document.head) {
    [].slice.call(document.head.children).forEach(function(el) {
      if (el.tagName !== 'STYLE') el.remove();
    });
  }
  document.body.innerHTML = '';
  var boardBar = document.body.appendChild(document.createElement('div'));
  boardBar.className = 'ipbtable';
  boardBar.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:6px; text-align:left; margin:4px 2px 6px 2px; font:bold 14px arial; color:#23404a;';
  boardBar.appendChild(document.createTextNode('SmartSearch-Cloud — ' + tl('Mode: ')));

  var modePillStyle = 'padding:2px 8px; background:#2f5866; color:#fff; border-radius:3px;';
  var modeLinkStyle = 'padding:2px 8px; border:1px solid #2f5866; color:#2f5866; border-radius:3px; text-decoration:none; background:#fff;';
  var forSaleModeEl = boardBar.appendChild(document.createElement(isAuctionHistoryPage ? 'a' : 'span'));
  forSaleModeEl.textContent = tl('For Sale');
  forSaleModeEl.style.cssText = isAuctionHistoryPage ? modeLinkStyle : modePillStyle;
  if (isAuctionHistoryPage) {
    forSaleModeLinkEl = forSaleModeEl;
    forSaleModeEl.href = searchPageUrl(auctionBoard === '90' ? '90' : '77', '', false, false);
  }

  var auctionModeEl = boardBar.appendChild(document.createElement(isAuctionHistoryPage ? 'span' : 'a'));
  auctionModeEl.textContent = tl('Auction History');
  auctionModeEl.style.cssText = isAuctionHistoryPage ? modePillStyle : modeLinkStyle;
  if (!isAuctionHistoryPage) auctionModeEl.href = auctionHistoryUrl();

  var sep = boardBar.appendChild(document.createElement('span'));
  sep.textContent = '|';
  sep.style.cssText = 'color:#9fb8bd; margin:0 4px;';
  boardBar.appendChild(document.createTextNode(tl('Board: ')));

  if (!isAuctionHistoryPage) {
    Object.keys(FORUM_LABELS).forEach(function(id) {
      var link = boardBar.appendChild(document.createElement(id === forum ? 'span' : 'a'));
      link.textContent = FORUM_LABELS[id];
      link.style.marginRight = '6px';
      if (id === forum) link.style.cssText = 'margin-right:6px; padding:1px 6px; background:#2f5866; color:#fff; border-radius:3px;';
      else link.href = searchPageUrl(id, '', false, false);
    });
  } else {
    [
      ['all', tl('All')],
      ['77', FORUM_LABELS['77']],
      ['90', FORUM_LABELS['90']]
    ].forEach(function(pair) {
      var bKey = pair[0];
      var link = boardBar.appendChild(document.createElement('a'));
      link.textContent = pair[1];
      link.href = auctionHistoryUrl(null, bKey);
      link.dataset.aucBoard = bKey;
      aucBoardLinks[bKey] = link;
    });
    renderAuctionBoardSelection(auctionBoard);
  }
}

var headTable = document.querySelector('.ipbtable');
if (!headTable) return;
var searchDiv = headTable.parentNode.insertBefore(document.createElement('div'), headTable.nextSibling);

var useRE = searchDiv.appendChild(document.createElement('input'));
useRE.type = 'checkbox';
useRE.title = tl('Use regular expression in search field? (unticked: words in any order, e.g. pha elem)');
useRE.checked = !!lastStorage.useSearchRegEx;

var input = searchDiv.appendChild(document.createElement('input'));
input.type = 'search';
input.style.width = '350px';
input.setAttribute('list', 'recent-searches');
input.autocomplete = 'off';

var dataRecent = searchDiv.appendChild(document.createElement('datalist'));
dataRecent.id = 'recent-searches';
input.placeholder = tl('e.g. pha elem (press ? for syntax)');

// Keyword syntax help for players who never read the forum post or the README (SMS-USR-083)
var forumHelpBtn = searchDiv.appendChild(document.createElement('button'));
forumHelpBtn.textContent = '?';
forumHelpBtn.title = tl('Keyword syntax and examples');
forumHelpBtn.style.marginLeft = '4px';
var forumHelpPanel = searchDiv.parentNode.insertBefore(buildSyntaxHelp(document), searchDiv.nextSibling);
forumHelpBtn.addEventListener('click', function() {
  forumHelpPanel.style.display = forumHelpPanel.style.display === 'none' ? 'block' : 'none';
});

function updateRecentList() {
  dataRecent.innerHTML = '';
  recentSearches.forEach(function(item) {
    var option = document.createElement('option');
    option.value = item;
    dataRecent.appendChild(option);
  });
}
updateRecentList();

if (recentSearches.length && !(input.list instanceof HTMLDataListElement)) input.value = recentSearches[0];

var selectOnce = true;
input.addEventListener('click', function() {
  if (selectOnce) { input.select(); selectOnce = false; }
});

function pushRecentSearch(val) {
  if (val) {
    recentSearches = recentSearches.filter(function(x) { return x !== val; });
    recentSearches.unshift(val);
    if (recentSearches.length > recent_searches_max) recentSearches.length = recent_searches_max;
    updateRecentList();
  }
}

function deleteRecentSearch(val) {
  if (val) {
    recentSearches = recentSearches.filter(function(x) { return x !== val; });
    updateRecentList();
  }
}

input.onkeyup = function(event) {
  if (event.keyCode === 13) {
    search.click();
  } else if (event.keyCode === 46 && event.shiftKey) {
    deleteRecentSearch(input.value);
    input.select();
  }
};

function updateStorage() {
  lastStorage.recentSearches = recentSearches;
  lastStorage.lowestEid = lowestEid;
  lastStorage.useSearchRegEx = useRE.checked;
  localStorage[RECENT_KEY] = JSON.stringify(lastStorage);
}

const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
function linkClickPopup(e) {
  e.preventDefault();
  e.stopPropagation();
  const targetLink = e.currentTarget || e.target;
  const flags = (targetLink.dataset && targetLink.dataset.windowFlags) || 'popup';
  win.open(targetLink.href, '_blank', flags);
}

// An auction that is still running (SMS-USR-104). The forum pins it, and its items stay with their sellers instead of
// the thread's poster until they are sold, so neither rule may hide it.
function isOpenAuctionThread(thread) {
  if (!thread || thread.locked === true) return false;
  var title = String(thread.title || '');
  // HVEquipAuction stops taking bids at [Pending]: the bidding is over and only the deliveries are left
  if (isShopThread(thread, AUCTION_SHOP) && /\[pending\]/i.test(title)) return false;
  return /auction/i.test(title) && !/\b(?:settled|finished)\b/i.test(title) && !isEndedThreadTitle(title);
}

function isThreadExcludedBySettings(thread) {
  if (!thread) return false;
  if (settings.excludePinned && !isOpenAuctionThread(thread)) {
    if (thread.pinned === true || /^Pinned:\s*/i.test(thread.title || '')) {
      return true;
    }
  }
  if (Array.isArray(settings.excludedUsers)) {
    var tUid = String(thread.opUid || '').trim();
    var tName = String(thread.opName || '').trim().toLowerCase();
    for (var i = 0; i < settings.excludedUsers.length; i++) {
      var u = settings.excludedUsers[i];
      if (!u || !u.active) continue;
      var exUid = String(u.uid || '').trim();
      var exName = String(u.displayName || '').trim().toLowerCase();
      if (exUid && tUid && exUid === tUid) return true;
      if (exName && tName && exName === tName) return true;
    }
  }
  return false;
}

// Position of the thread's poster in the Priority Shops list (SMS-USR-088), -1 = not listed.
// A name or a UID matches, like the exclusions.
function priorityShopRank(thread, shops) {
  if (!thread || !Array.isArray(shops)) return -1;
  var tUid = String(thread.opUid || '').trim();
  var tName = String(thread.opName || '').trim().toLowerCase();
  for (var i = 0; i < shops.length; i++) {
    var shop = shops[i] || {};
    var uid = String(shop.uid || '').trim();
    var name = String(shop.displayName || '').trim().toLowerCase();
    if ((uid && uid === tUid) || (name && name === tName)) return i;
  }
  return -1;
}

// Thread titles that mark a closed / ended shop or auction (SMS-USR-095):
// match whole words only so names like "Senda's" or words like "Legend" / "Vendor" do not trigger `.ended`.
var ENDED_THREAD_TITLE_RE = /\b(?:closed?|deleted?|end(?:ed)?|done)\b/i;

function isEndedThreadTitle(title) {
  return ENDED_THREAD_TITLE_RE.test(String(title || ''));
}

// Identity key for collapsing consecutive rows from the same shop owner (SMS-USR-096).
// Prefer UID so renamed posters still group together; fall back to case-insensitive name.
function shopOwnerKey(thread) {
  if (!thread) return '';
  var uid = String(thread.opUid || '').trim();
  if (uid) return 'uid:' + uid;
  var name = String(thread.opName || '').trim().toLowerCase();
  return name ? 'name:' + name : '';
}

// Maximal contiguous runs of >= 2 rows sharing a non-empty owner key: [{ start, end }] (inclusive).
function findConsecutiveOwnerRuns(ownerKeys) {
  var runs = [];
  if (!Array.isArray(ownerKeys) || ownerKeys.length < 2) return runs;
  var i = 0;
  while (i < ownerKeys.length) {
    var key = ownerKeys[i];
    var j = i + 1;
    if (key) {
      while (j < ownerKeys.length && ownerKeys[j] === key) j++;
      if (j - i >= 2) runs.push({ start: i, end: j - 1 });
    }
    i = j;
  }
  return runs;
}

function getEquipFromLink(href) {
  if (!href) return false;
  var isIsekai = /\/isekai\//i.test(href);
  var eidRe = href.match(/(?:isekai\/)?pages\/showequip\.php\?eid=(\d+)&(?:amp;)?key=([0-9a-fA-F]{10})(?![0-9a-fA-F])/i);
  if (!eidRe)
    eidRe = href.match(/hentaiverse\.org\/(?:isekai\/)?equip\/(\d+)\/([0-9a-fA-F]{10})(?![0-9a-fA-F])/i);
  if (!eidRe)
    return false;
  return { eid: eidRe[1], key: eidRe[2].toLowerCase(), isIsekai: isIsekai };
}

// What a player sees on a line: HTML and BBCode tags removed (link targets are not searched), entities decoded
function lineVisibleText(line) {
  var text = String(line == null ? '' : line)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[\/?(?:url|b|i|u|s|color|size|font|img|quote|code|center|left|right|indent|email|list|sub|sup|\*)(?:=[^\]]*)?\]/gi, ' ');
  return decodeHtmlEntities(text);
}

// Keyword matcher (SMS-USR-082). Returns null for an empty keyword (every equipment line, SMS-USR-061),
// otherwise a function(line) -> boolean. Throws on an invalid regular expression.
//  - Default (fuzzy): words separated by spaces, all required, in any order, case-insensitive. A word that
//    starts with a letter or digit must match the start of a word in the visible text ('pha elem' finds
//    'Phase ... of the Elementalist'); '*' inside a word stands for any letters ('*sword' finds 'Shortsword').
//  - RegEx box ticked: the keyword is a JavaScript regular expression tested against the raw line, as before.
function buildKeywordMatcher(query, useRegEx) {
  var q = String(query == null ? '' : query).trim();
  if (!q) return null;
  if (useRegEx) {
    var strict = new RegExp(q, 'i');
    return function(line) { return strict.test(line); };
  }
  var parts = q.split(/\s+/).filter(function(word) { return /[^*]/.test(word); }).map(function(word) {
    var body = word.split('*').map(function(piece) {
      return piece.replace(/[.*+?^${}()|[\]\\\/\-]/g, '\\$&');
    }).join('\\S*');
    return new RegExp((/^[A-Za-z0-9_]/.test(word) ? '\\b' : '') + body, 'i');
  });
  if (!parts.length) return null;
  return function(line) {
    var text = lineVisibleText(line);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i].test(text)) return false;
    }
    return true;
  };
}

// ── Filter import / export (SMS-USR-086) ──
// One line of JSON that a player can keep or share. Only the search conditions are included; Lowest EID,
// the thread title filter and Show Stats are view settings of each board and stay as they are.
var FILTER_SHARE_TAG = 'SmartSearchCloudFilter';
var FILTER_SHARE_TEXT_FIELDS = ['keyword', 'quality', 'levelMin', 'levelMax', 'priceMin', 'priceMax', 'rollMin', 'rollMax', 'sort'];
var FILTER_SHARE_SELECT_FIELDS = ['quality', 'sort'];
var FILTER_SHARE_MAPS = ['cats', 'types', 'prefixes', 'suffixes', 'slots', 'stats'];

function exportFilterText(state) {
  var out = {};
  out[FILTER_SHARE_TAG] = 1;
  FILTER_SHARE_TEXT_FIELDS.forEach(function(field) {
    var value = String(state[field] == null ? '' : state[field]).trim();
    if (value) out[field] = value;
  });
  if (state.useRE === true) out.useRE = true;
  FILTER_SHARE_MAPS.forEach(function(mapName) {
    var map = state[mapName] || {};
    var picked = Object.keys(map).filter(function(key) { return map[key]; });
    if (picked.length) out[mapName] = picked;
  });
  return JSON.stringify(out);
}

// Reads text made by exportFilterText() into a fresh filter. isAllowed(field, value) says whether this script
// has that select option or chip; anything else is skipped (a newer or older script may differ).
// Returns { filter, skipped: [labels] }; throws an Error when the text is not an exported filter.
function parseFilterText(text, isAllowed) {
  var notFilter = tl('This is not SmartSearch-Cloud filter text: paste the whole line made by Export');
  var obj;
  try {
    obj = JSON.parse(String(text == null ? '' : text).trim());
  } catch (parseErr) {
    throw new Error(notFilter);
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj[FILTER_SHARE_TAG] !== 1) throw new Error(notFilter);
  var filter = emptyEquipFilter();
  var skipped = [];
  FILTER_SHARE_TEXT_FIELDS.forEach(function(field) {
    if (obj[field] == null || typeof obj[field] === 'object') return;
    var value = String(obj[field]).trim();
    if (FILTER_SHARE_SELECT_FIELDS.indexOf(field) !== -1 && !isAllowed(field, value)) {
      skipped.push(field + ' ' + value);
      return;
    }
    filter[field] = value;
  });
  filter.useRE = obj.useRE === true;
  FILTER_SHARE_MAPS.forEach(function(mapName) {
    if (!Array.isArray(obj[mapName])) return;
    obj[mapName].forEach(function(key) {
      key = String(key);
      if (isAllowed(mapName, key)) filter[mapName][key] = true;
      else skipped.push(key);
    });
  });
  return { filter: filter, skipped: skipped };
}

// Keyword syntax help panel (SMS-USR-083), shared by the forum bar and the results tab; hidden until '?' is pressed
function buildSyntaxHelp(d) {
  // Built inside the function: the forum bar calls it before a top-level var would be assigned
  var html =
  tl('<b>Keyword syntax</b> (RegEx box unticked)') +
  '<ul style="margin:4px 0 4px 18px; padding:0;">' +
  '<li>' + tl('Words in any order, each matching the start of a word, upper or lower case: <code>pha elem</code> finds <i>Legendary Phase Shoes of the Elementalist</i>') + '</li>' +
  '<li>' + tl('Every word must be on the line: <code>leg fiery oak</code>, <code>peer pha sh</code>, <code>mag shade arca</code>') + '</li>' +
  '<li>' + tl('<code>*</code> stands for any letters inside a word: <code>*sword</code> finds Shortsword, Longsword') + '</li>' +
  '<li>' + tl('Only the text you see is searched, not the link addresses. Numbers work too: <code>lv.500</code>, <code>500k</code>') + '</li>' +
  '<li>' + tl('Leave it empty to list every equipment line; otherwise type at least 3 characters.') + '</li>' +
  '</ul>' +
  tl('<b>RegEx box ticked</b>: the keyword is a JavaScript regular expression, matched anywhere on the line: ') +
  '<code>peerless.*(phase|cotton)</code>, <code>\\bof the (arcanist|elementalist)\\b</code>' +
  '<div style="margin-top:4px;">' + tl('Quality, type, prefix, suffix, slot and primary attributes are easier with the <b>Equipment filter</b> in the results tab.') + '</div>';
  var panel = d.createElement('div');
  panel.className = 'ssHelp';
  panel.style.cssText = 'display:none; text-align:left; margin:6px 0; padding:6px 10px; border:1px solid #9fb8bd; ' +
    'border-radius:3px; background:#f4f9fa; color:#23404a; font-size:12px; line-height:1.6;';
  panel.innerHTML = html;
  return panel;
}

// ─────────────────────────────────────────────────────────────────────────────
// Equipment filter for the search results tab (SMS-USR-062, 063)
// Several picks in one section = any of them; different sections must all match.
// ─────────────────────────────────────────────────────────────────────────────
var EQUIP_QUALITIES = ['Peerless', 'Legendary', 'Magnificent', 'Exquisite', 'Superior', 'Average', 'Fair', 'Crude'];
var EQUIP_CATEGORIES = [
  { key: 'One-handed', label: '1H', types: ['Rapier', 'Club', 'Axe', 'Shortsword', 'Wakizashi', 'Dagger'] },
  { key: 'Two-handed', label: '2H', types: ['Estoc', 'Mace', 'Scythe', 'Longsword', 'Katana', 'Swordchucks'] },
  { key: 'Staff', label: 'Staff', types: ['Oak', 'Willow', 'Katalox', 'Redwood', 'Ebony'] },
  { key: 'Shield', label: 'Shield', types: ['Force', 'Tower', 'Kite', 'Buckler'] },
  { key: 'Cloth', label: 'Cloth', types: ['Phase', 'Gossamer', 'Ironsilk', 'Cotton'] },
  { key: 'Light', label: 'Light', types: ['Shade', 'Drakehide', 'Kevlar', 'Leather'] },
  { key: 'Heavy', label: 'Heavy', types: ['Power', 'Reactive', 'Chain', 'Plate'] }
];
var EQUIP_ARMOR_CATEGORIES = ['Cloth', 'Light', 'Heavy'];
var EQUIP_SLOTS = [
  { label: 'Head', words: ['Cap', 'Helmet'] },
  { label: 'Body', words: ['Robe', 'Breastplate', 'Cuirass', 'Armor'] },
  { label: 'Hands', words: ['Gloves', 'Gauntlets'] },
  { label: 'Legs', words: ['Pants', 'Leggings', 'Greaves'] },
  { label: 'Feet', words: ['Shoes', 'Boots', 'Sabatons'] }
];
var EQUIP_PREFIX_GROUPS = [
  { label: 'Weapon / staff', items: ['Ethereal', 'Fiery', 'Arctic', 'Shocking', 'Tempestuous', 'Hallowed', 'Demonic'] },
  { label: 'Armor / shield', items: ['Radiant', 'Charged', 'Mystic', 'Frugal', 'Savage', 'Agile', 'Reinforced', 'Shielding', 'Mithril'] },
  { label: 'Mitigation', items: ['Ruby', 'Cobalt', 'Amber', 'Jade', 'Zircon', 'Onyx'] }
];
// A suffix may sit in more than one group (e.g. the Battlecaster on weapons and on light armor / shields);
// every copy toggles the same condition (SMS-USR-079)
var EQUIP_SUFFIX_GROUPS = [
  { label: 'Weapon', items: ['Slaughter', 'Balance', 'Swiftness', 'the Nimble', 'the Battlecaster', 'the Vampire', 'the Illithid', 'the Banshee'] },
  { label: 'Staff / magic', items: ['Destruction', 'Focus', 'Surtr', 'Niflheim', 'Mjolnir', 'Freyr', 'Heimdall', 'Fenrir'] },
  { label: 'Proficiency', items: ['the Elementalist', 'the Heaven-sent', 'the Demon-fiend', 'the Earth-walker', 'the Curse-weaver'] },
  { label: 'Defence', items: ['Slaughter', 'Balance', 'the Barrier', 'the Nimble', 'the Battlecaster', 'the Shadowdancer', 'the Fleet', 'the Arcanist', 'Negation', 'Protection', 'Warding', 'Dampening', 'Stoneskin', 'Deflection'] },
  { label: 'Mitigation', items: ['the Fire-eater', 'the Frost-born', 'the Thunder-child', 'the Wind-waker', 'the Thrice-blessed', 'the Spirit-ward'] },
  { label: 'Primary attributes', items: ['the Ox', 'the Raccoon', 'the Cheetah', 'the Turtle', 'the Fox', 'the Owl'] }
];
var EQUIP_PRIMARY_STATS = ['S', 'D', 'A', 'E', 'I', 'W'];
// Which equipment types each prefix / suffix occurs on (SMS-USR-066). Generated from the backend equip cache
// (11204 equips, 2026-11-21); types with < 100 samples also inherit every affix seen in their category.
var EQUIP_AFFIX_TYPES = {
  prefix: {
    "Ethereal": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Fiery": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Arctic": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Shocking": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Tempestuous": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Hallowed": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Demonic": ['Axe', 'Club', 'Dagger', 'Ebony', 'Estoc', 'Katalox', 'Katana', 'Longsword', 'Mace', 'Oak', 'Rapier', 'Redwood', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi', 'Willow'],
    "Radiant": ['Ironsilk', 'Phase'],
    "Charged": ['Cotton', 'Ironsilk', 'Phase'],
    "Mystic": ['Ironsilk', 'Phase'],
    "Frugal": ['Cotton', 'Ironsilk', 'Phase'],
    "Reinforced": ['Buckler', 'Chain', 'Drakehide', 'Ironsilk', 'Kevlar', 'Kite', 'Leather', 'Tower'],
    "Agile": ['Buckler', 'Drakehide', 'Kevlar', 'Kite', 'Leather', 'Shade'],
    "Savage": ['Chain', 'Drakehide', 'Kevlar', 'Power', 'Shade'],
    "Mithril": ['Buckler', 'Chain', 'Kite', 'Plate', 'Power', 'Reactive', 'Tower'],
    "Shielding": ['Chain', 'Plate'],
    "Ruby": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade'],
    "Cobalt": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade'],
    "Amber": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade'],
    "Jade": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade'],
    "Zircon": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade'],
    "Onyx": ['Chain', 'Cotton', 'Drakehide', 'Force', 'Gossamer', 'Ironsilk', 'Kevlar', 'Leather', 'Phase', 'Plate', 'Power', 'Reactive', 'Shade']
  },
  suffix: {
    "Slaughter": ['Axe', 'Chain', 'Club', 'Dagger', 'Estoc', 'Katana', 'Longsword', 'Mace', 'Power', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi'],
    "Balance": ['Axe', 'Chain', 'Club', 'Dagger', 'Estoc', 'Katana', 'Longsword', 'Mace', 'Power', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi'],
    "Swiftness": ['Club', 'Dagger', 'Rapier', 'Shortsword', 'Wakizashi'],
    "the Nimble": ['Buckler', 'Club', 'Dagger', 'Rapier', 'Wakizashi'],
    "the Battlecaster": ['Axe', 'Buckler', 'Club', 'Dagger', 'Drakehide', 'Estoc', 'Katana', 'Kevlar', 'Kite', 'Longsword', 'Mace', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi'],
    "the Vampire": ['Axe', 'Club', 'Estoc', 'Longsword', 'Mace', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks'],
    "the Illithid": ['Axe', 'Club', 'Estoc', 'Longsword', 'Mace', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks'],
    "the Banshee": ['Axe', 'Club', 'Estoc', 'Longsword', 'Mace', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks'],
    "the Ox": ['Axe', 'Estoc', 'Katana', 'Longsword', 'Mace', 'Scythe', 'Shortsword', 'Swordchucks'],
    "the Raccoon": ['Axe', 'Club', 'Dagger', 'Ironsilk', 'Phase', 'Rapier', 'Scythe', 'Shortsword', 'Swordchucks', 'Wakizashi'],
    "the Cheetah": ['Club', 'Dagger', 'Ironsilk', 'Phase', 'Rapier'],
    "Destruction": ['Ebony', 'Katalox', 'Oak', 'Redwood', 'Willow'],
    "Focus": ['Dagger', 'Ebony', 'Katalox', 'Oak', 'Redwood', 'Shortsword', 'Willow'],
    "Surtr": ['Ebony', 'Ironsilk', 'Phase', 'Redwood'],
    "Niflheim": ['Ebony', 'Ironsilk', 'Phase', 'Redwood'],
    "Mjolnir": ['Ebony', 'Ironsilk', 'Phase', 'Redwood'],
    "Freyr": ['Ebony', 'Ironsilk', 'Phase', 'Redwood'],
    "Heimdall": ['Ebony', 'Ironsilk', 'Katalox', 'Oak', 'Phase'],
    "Fenrir": ['Ebony', 'Ironsilk', 'Katalox', 'Phase', 'Willow'],
    "the Elementalist": ['Cotton', 'Ebony', 'Gossamer', 'Ironsilk', 'Phase', 'Redwood'],
    "the Heaven-sent": ['Cotton', 'Ebony', 'Gossamer', 'Ironsilk', 'Katalox', 'Phase'],
    "the Demon-fiend": ['Cotton', 'Ebony', 'Gossamer', 'Ironsilk', 'Katalox', 'Phase'],
    "the Earth-walker": ['Cotton', 'Ebony', 'Gossamer', 'Ironsilk', 'Oak', 'Phase'],
    "the Curse-weaver": ['Cotton', 'Ebony', 'Gossamer', 'Ironsilk', 'Phase', 'Willow'],
    "the Fox": ['Ebony', 'Gossamer', 'Ironsilk', 'Katalox', 'Oak', 'Phase', 'Redwood', 'Willow'],
    "the Owl": ['Ebony', 'Gossamer', 'Ironsilk', 'Phase', 'Redwood', 'Willow'],
    "Protection": ['Buckler', 'Chain', 'Cotton', 'Drakehide', 'Force', 'Ironsilk', 'Kevlar', 'Kite', 'Leather', 'Plate', 'Power', 'Reactive', 'Tower'],
    "Warding": ['Buckler', 'Chain', 'Cotton', 'Drakehide', 'Force', 'Ironsilk', 'Kevlar', 'Kite', 'Leather', 'Plate', 'Power', 'Reactive', 'Tower'],
    "Dampening": ['Buckler', 'Chain', 'Drakehide', 'Force', 'Kevlar', 'Kite', 'Leather', 'Plate', 'Reactive', 'Tower'],
    "Deflection": ['Buckler', 'Chain', 'Drakehide', 'Force', 'Kevlar', 'Kite', 'Leather', 'Plate', 'Reactive', 'Tower'],
    "Stoneskin": ['Buckler', 'Chain', 'Drakehide', 'Force', 'Kevlar', 'Kite', 'Leather', 'Plate', 'Reactive', 'Tower'],
    "Negation": ['Drakehide', 'Kevlar', 'Leather', 'Shade'],
    "the Barrier": ['Buckler', 'Chain', 'Kite', 'Reactive', 'Tower'],
    "the Fleet": ['Buckler', 'Drakehide', 'Ironsilk', 'Kevlar', 'Shade'],
    "the Shadowdancer": ['Drakehide', 'Kevlar', 'Shade'],
    "the Arcanist": ['Drakehide', 'Kevlar', 'Shade'],
    "the Turtle": ['Force', 'Kite', 'Tower'],
    "the Fire-eater": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive'],
    "the Frost-born": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive'],
    "the Thunder-child": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive'],
    "the Wind-waker": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive'],
    "the Thrice-blessed": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive'],
    "the Spirit-ward": ['Chain', 'Cotton', 'Drakehide', 'Ironsilk', 'Kevlar', 'Leather', 'Plate', 'Reactive']
  }
};
var EQUIP_NONE = '(none)'; // 'No prefix' / 'No suffix' pick

function emptyEquipFilter() {
  return {
    name: '', quality: '', levelMin: '', levelMax: '', priceMin: '', priceMax: '', rollMin: '', rollMax: '',
    stats: {}, cats: {}, types: {}, slots: {}, prefixes: {}, suffixes: {}, sort: '',
    keyword: '', useRE: false // results-tab search box (SMS-USR-064)
  };
}

// Types still possible after the picked prefixes / suffixes: those on which at least one picked affix occurs.
// 'No prefix' / 'No suffix' fits every type. types === null means "no restriction yet" (SMS-USR-079)
function narrowTypesByAffix(kind, picked, types) {
  var keys = Object.keys(picked || {}).filter(function(k) { return !!picked[k]; });
  if (!keys.length || keys.indexOf(EQUIP_NONE) !== -1) return types;
  var base = types;
  if (base === null) {
    base = [];
    EQUIP_CATEGORIES.forEach(function(c) { base = base.concat(c.types); });
  }
  return base.filter(function(t) {
    return keys.some(function(k) { return (EQUIP_AFFIX_TYPES[kind][k] || []).indexOf(t) !== -1; });
  });
}

function isSlotAvailable(types) {
  if (types === null) return true;
  return types.some(function(t) { return EQUIP_ARMOR_CATEGORIES.indexOf(categoryOfType(t)) !== -1; });
}

// kind: 'prefix' | 'suffix'; 'No prefix' / 'No suffix' are always available
function isAffixAvailable(kind, affix, types) {
  if (types === null || affix === EQUIP_NONE) return true;
  var allowed = EQUIP_AFFIX_TYPES[kind][affix] || [];
  return types.some(function(t) { return allowed.indexOf(t) !== -1; });
}

// Sections of the Equipment filter that narrow each other (SMS-USR-089); Primary attributes never do
var EQUIP_NARROWING_SECTIONS = ['cats', 'types', 'prefixes', 'suffixes', 'slots'];

// Equipment types that the picks of one section allow; null = nothing picked there (no restriction)
function sectionEquipTypes(f, mapName) {
  var out = [];
  if (mapName === 'cats' || mapName === 'slots') {
    if (!anyPicked(f[mapName])) return null;
    EQUIP_CATEGORIES.forEach(function(c) {
      // Slots exist only on armor: any picked slot allows every armor type
      var ok = mapName === 'cats' ? !!f.cats[c.key] : EQUIP_ARMOR_CATEGORIES.indexOf(c.key) !== -1;
      if (ok) out = out.concat(c.types);
    });
    return out;
  }
  if (mapName === 'types') {
    if (!anyPicked(f.types)) return null;
    return Object.keys(f.types).filter(function(t) { return !!f.types[t]; });
  }
  if (mapName === 'prefixes') return narrowTypesByAffix('prefix', f.prefixes, null);
  if (mapName === 'suffixes') return narrowTypesByAffix('suffix', f.suffixes, null);
  return null;
}

// Types allowed by the picks of every narrowing section except `skip`; null = no restriction
function equipTypesExcept(f, skip) {
  var types = null;
  EQUIP_NARROWING_SECTIONS.forEach(function(mapName) {
    if (mapName === skip) return;
    var allowed = sectionEquipTypes(f, mapName);
    if (allowed === null) return;
    types = types === null ? allowed.slice() : types.filter(function(t) { return allowed.indexOf(t) !== -1; });
  });
  return types;
}

// A choice stays available while some equipment type fits it and the picks of every other section (SMS-USR-089)
function isChipAvailable(f, mapName, key) {
  if (EQUIP_NARROWING_SECTIONS.indexOf(mapName) === -1) return true;
  var types = equipTypesExcept(f, mapName);
  if (types === null) return true;
  if (mapName === 'cats') {
    return EQUIP_CATEGORIES.some(function(c) {
      return c.key === key && c.types.some(function(t) { return types.indexOf(t) !== -1; });
    });
  }
  if (mapName === 'types') return types.indexOf(key) !== -1;
  if (mapName === 'prefixes') return isAffixAvailable('prefix', key, types);
  if (mapName === 'suffixes') return isAffixAvailable('suffix', key, types);
  return isSlotAvailable(types);
}

// Equipment-for-sale listing rules (SMS-USR-067, 097): apply to both WTS (77) and Isekai Trade (90)
var WTS_RULE_FORUMS = ['77', '90'];

// Tradeable = numeric or Unassigned level ('Soulbound' / 'Untradeable' / 'No such item' / 'Error' are not)
function isTradeableItem(item) {
  return !!item && /^(\d+|Unassigned)$/.test(String(item.level || ''));
}

// A listing line on WTS / Isekai Trade is shown only when it links an equipment that is Tradeable and, when the
// backend checked the holder, held by the thread's poster (savedEquips[eid].own, SMS-EXP-028 / SMS-EQP-048).
// Items of a running auction are held by their sellers, so the holder is not checked there (SMS-USR-104).
function passesWtsRules(line, thread, savedEquips) {
  var eq = getEquipFromLink(line);
  if (!eq) return false;
  var item = savedEquips ? savedEquips[eq.eid] : null;
  if (!isTradeableItem(item)) return false;
  if (item.key && eq.key && String(item.key).toLowerCase() !== eq.key) return false;
  if (item.own && item.own !== String((thread && thread.opUid) || '') && !isOpenAuctionThread(thread)) return false;
  return true;
}

// Stats columns (SMS-USR-069, 074, 091): [Quality, PAB, Roll%, Base avg]
function statCellTexts(item) {
  var d = describeEquip(item);
  if (!d) return ['', '', '', ''];
  var avg = parseFloat(item && item.avg);
  return [
    tl(d.quality),
    d.pab,
    d.pct === null ? '' : d.pct.toFixed(1),
    isNaN(avg) ? '' : avg.toFixed(2)
  ];
}

// Text left for Wild Guess (SMS-USR-075): equipment links, bracketed tags with digits ([123456], [_123456]), URLs,
// levels ("Lv.287", a leading "(285, ..."), AVG/Ave/Base notes and percentages are removed first.
// ISK equipment IDs restart every season, so they are short enough to look like prices.
function wildGuessText(line) {
  return String(line)
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')
    .replace(/\[url[^\]]*\][\s\S]*?\[\/url\]/gi, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\[[^\]\n]*\d[^\]\n]*\]/g, ' ')
    .replace(/\b(?:lv|lvl|level)\s*\.?\s*\d+/gi, ' ')
    .replace(/\b(?:avg|ave|average|base)\s*[:=]?\s*-?\d+(?:\.\d+)?%?(?:\s*\/\s*\d{1,3}(?:\.\d+)?%?(?![\d.,]*[\dkmc]))?/gi, ' ') // also "AVG: 40.3% / 182.1"
    .replace(/-?\d+(?:\.\d+)?\s*%/g, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*(?:pts?|points?)\b/gi, ' ') // exchange-shop points, not prices
    .replace(/\b(?:seller|buyer|by)\s*:\s*[^\s)]+/gi, ' ')
    .replace(/\b[SDEAIW]{1,6}\s+\d+\b/g, ' ') // primary-stat values such as "IW 25"
    .replace(/^\s*\d+\s*[.)]/, ' ')            // list numbering "2)" / "1."
    .replace(/\d+\s*\/\s*\d+/g, ' ')           // fractions / counters "0/1"
    .replace(/\(\s*\d{1,3}\s*(?=[,)])/g, '( ')
    .replace(/[^\s()]*[A-Za-z_][^\s()]*/g, ' '); // words with digits in them, e.g. seller names "hentai2024-1"
}

// Price text of one post line (also used to pre-filter lines before rendering)
function linePriceText(line) {
  line = String(line).replace(/\b(?:seller|buyer)\s*:\s*[^\s)]+/gi, '#'); // names may look like prices: '7k7k...' (SMS-USR-105)
  // Never start inside a number: '0.25m' is 0.25m, not '25m' (SMS-USR-100)
  var priceRe = line.replace(/start(\s?bid)?\s?:\s?[0-9,.]+\s?[kmc]/ig, '#').match(/(?<![\d.,])((?:[1-9]\d*|0(?=[\.,]\d))(?:[\.,]\d+)?\s?[kmc])(?:[^\w"]|$)/i);
  // The amount after '@' is the asking price, whatever other amounts are on the line: '(upgrade cost 25m) @ 50m' (SMS-USR-105)
  var askRe = line.match(/@\s?((?:[1-9]\d*|0(?=[\.,]\d))(?:[\.,]\d+)*\s?[kmc])(?:[^\w"]|$)/i);
  if (askRe) priceRe = askRe;
  if (!priceRe)
    // Without a unit: the whole number ('1,500,000'), and nothing when letters follow it ('@25kpC' is not 25 credits)
    priceRe = line.match(/@\s?([1-9]\d*(?:[\.,]\d+)*)(?![\d.,]*[A-Za-z_])/i);
  if (!priceRe && wildGuess)
    // A bare number only: not glued to a word (seller names like "Jake643"), '=', '.' or another digit
    priceRe = wildGuessText(line).match(/(?:^|[^\w=.])([1-9]\d*(?:[\.,]\d+)?)([^\w"]|$)/i);
  return priceRe && (priceRe[1].length < 9 || priceRe[1].indexOf(',') !== -1) ? priceRe[1] : '';
}

// Price text -> credits: '1.5m' 1500000, '500k' 500000, '300c' 300, '1,500,000' 1500000, '1,5m' 1500000; null if unparseable
function parsePriceAmount(text) {
  var s = String(text === undefined || text === null ? '' : text).trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return null;
  s = /,\d{3}(?!\d)/.test(s) ? s.replace(/,/g, '') : s.replace(/,/g, '.');
  var m = s.match(/^(\d+(?:\.\d+)?)([kmc]?)$/);
  if (!m) return null;
  var n = parseFloat(m[1]);
  if (m[2] === 'k') n *= 1000;
  else if (m[2] === 'm') n *= 1000000;
  return Math.round(n);
}

function parseBound(text) {
  var s = String(text === undefined || text === null ? '' : text).trim();
  if (!s) return null;
  var n = parseFloat(s);
  return isNaN(n) ? null : n;
}

// Why these range conditions cannot be used, or '' when they can (SMS-USR-108): a value that cannot be read would
// otherwise be ignored without a word, and a reversed range would look like an empty result
function rangeInputError(f) {
  var ranges = [['Price', 'priceMin', 'priceMax', parsePriceAmount], ['Level', 'levelMin', 'levelMax', parseBound], ['Roll%', 'rollMin', 'rollMax', parseBound]];
  for (var i = 0; i < ranges.length; i++) {
    var label = tl(ranges[i][0]);
    var bounds = [f[ranges[i][1]], f[ranges[i][2]]].map(function(raw) {
      var text = String(raw == null ? '' : raw).trim();
      return { text: text, value: text ? ranges[i][3](text) : null };
    });
    for (var j = 0; j < 2; j++) {
      if (bounds[j].text && bounds[j].value === null) return tl('{0}: cannot read "{1}" as a number', label, bounds[j].text);
    }
    if (bounds[0].value !== null && bounds[1].value !== null && bounds[0].value > bounds[1].value) {
      return tl('{0}: min cannot be greater than max', label);
    }
  }
  return '';
}

function anyPicked(map) {
  return Object.keys(map || {}).some(function(k) { return !!map[k]; });
}

// Auction threads are typed by hand: 'The Shadowdancer', 'Nimble' or a leftover '[b]' are the same suffix as the
// filter's 'the Shadowdancer' / 'the Nimble' (SMS-USR-110). An unknown suffix is kept as written.
function suffixKey(suffix) {
  return suffix.replace(/\[[^\]]*\]?/g, '').replace(/^\s*the\s+/i, '').trim().toLowerCase();
}
var EQUIP_SUFFIX_BY_KEY = {};
EQUIP_SUFFIX_GROUPS.forEach(function(g) {
  g.items.forEach(function(sx) { EQUIP_SUFFIX_BY_KEY[suffixKey(sx)] = sx; });
});

function normalizeEquipType(type) {
  var t = String(type || '').trim();
  return t === 'Great Mace' ? 'Mace' : t; // HV lists two-handed maces as both 'Mace' and 'Great Mace'
}

function categoryOfType(type) {
  for (var i = 0; i < EQUIP_CATEGORIES.length; i++) {
    if (EQUIP_CATEGORIES[i].types.indexOf(type) !== -1) return EQUIP_CATEGORIES[i].key;
  }
  return '';
}

// savedEquips item -> structured description, or null when the equip name is unknown
function describeEquip(item) {
  if (!item || !item.name || item.name === 'No such item' || item.name === 'Error') return null;
  var fullName = String(item.name);
  var name = fullName;
  var inner = fullName.match(/\(([^()]*)\)\s*$/); // renamed equips: 'Holy II(Legendary Hallowed Oak Staff of Destruction)'
  if (inner) name = inner[1];
  name = name.trim();
  var ofIdx = name.indexOf(' of ');
  var head = ofIdx === -1 ? name : name.slice(0, ofIdx);
  var suffix = ofIdx === -1 ? '' : name.slice(ofIdx + 4).trim();
  suffix = EQUIP_SUFFIX_BY_KEY[suffixKey(suffix)] || suffix;
  var words = head.split(/\s+/);
  var spaced = ' ' + head + ' ';
  var type = normalizeEquipType(item.type);
  if (!type) {
    if (spaced.indexOf(' Great Mace ') !== -1) type = 'Mace';
    EQUIP_CATEGORIES.forEach(function(c) {
      c.types.forEach(function(t) {
        if (!type && spaced.indexOf(' ' + t + ' ') !== -1) type = t;
      });
    });
  }
  var cat = String(item.cat || '') || categoryOfType(type);
  var prefix = '';
  EQUIP_PREFIX_GROUPS.forEach(function(g) {
    g.items.forEach(function(p) {
      if (!prefix && words.indexOf(p) !== -1) prefix = p;
    });
  });
  var slot = '';
  if (EQUIP_ARMOR_CATEGORIES.indexOf(cat) !== -1) {
    var last = words[words.length - 1];
    EQUIP_SLOTS.forEach(function(s) {
      if (!slot && s.words.indexOf(last) !== -1) slot = s.label;
    });
  }
  var levelText = String(item.level || '');
  var pct = parseFloat(item.pct);
  return {
    fullName: fullName,
    quality: String(item.rarity || '') || (EQUIP_QUALITIES.indexOf(words[0]) !== -1 ? words[0] : ''),
    cat: cat,
    type: type,
    slot: slot,
    prefix: prefix,
    suffix: suffix,
    pab: String(item.pab || '').toUpperCase(),
    pct: isNaN(pct) ? null : pct,
    level: /^\d+$/.test(levelText) ? parseInt(levelText, 10) : null
  };
}

// Any condition that needs equipment data; rows without it are hidden while one is active
function equipFilterNeedsEquip(f) {
  return !!(String(f.name || '').trim() || f.quality ||
    parseBound(f.levelMin) !== null || parseBound(f.levelMax) !== null ||
    parseBound(f.rollMin) !== null || parseBound(f.rollMax) !== null ||
    anyPicked(f.stats) || anyPicked(f.cats) || anyPicked(f.types) || anyPicked(f.slots) ||
    anyPicked(f.prefixes) || anyPicked(f.suffixes));
}

function equipFilterIsActive(f) {
  return equipFilterNeedsEquip(f) || parsePriceAmount(f.priceMin) !== null || parsePriceAmount(f.priceMax) !== null;
}

// f: filter state, desc: describeEquip() result or null, price: credits or null
function matchEquipFilter(f, desc, price) {
  var pMin = parsePriceAmount(f.priceMin);
  var pMax = parsePriceAmount(f.priceMax);
  if (pMin !== null || pMax !== null) {
    if (price === null || price === undefined || isNaN(price)) return false;
    if (pMin !== null && price < pMin) return false;
    if (pMax !== null && price > pMax) return false;
  }
  if (!equipFilterNeedsEquip(f)) return true;
  if (!desc) return false;
  var nameQuery = String(f.name || '').trim().toLowerCase();
  if (nameQuery && desc.fullName.toLowerCase().indexOf(nameQuery) === -1) return false;
  if (f.quality && desc.quality !== f.quality) return false;
  var lMin = parseBound(f.levelMin), lMax = parseBound(f.levelMax);
  if (lMin !== null || lMax !== null) {
    if (desc.level === null) return false;
    if (lMin !== null && desc.level < lMin) return false;
    if (lMax !== null && desc.level > lMax) return false;
  }
  var rMin = parseBound(f.rollMin), rMax = parseBound(f.rollMax);
  if (rMin !== null || rMax !== null) {
    if (desc.pct === null) return false;
    if (rMin !== null && desc.pct < rMin) return false;
    if (rMax !== null && desc.pct > rMax) return false;
  }
  var statsOk = EQUIP_PRIMARY_STATS.every(function(s) {
    return !f.stats[s] || desc.pab.indexOf(s) !== -1; // every picked primary stat must be present
  });
  if (!statsOk) return false;
  if (anyPicked(f.cats) && !f.cats[desc.cat]) return false;
  if (anyPicked(f.types) && !f.types[desc.type]) return false;
  if (anyPicked(f.slots) && !f.slots[desc.slot]) return false;
  if (anyPicked(f.prefixes) && !f.prefixes[desc.prefix || EQUIP_NONE]) return false;
  if (anyPicked(f.suffixes) && !f.suffixes[desc.suffix || EQUIP_NONE]) return false;
  return true;
}

var SmartSearch;

// Two entry points on the forum bar (SMS-USR-064):
//  - Filter Search: search the forum keyword at once; the keyword is put into the results tab's search box,
//    where it can be edited together with the other conditions.
//  - Open Search Window: open an empty results tab; nothing is searched until its Search button is pressed.
var search = searchDiv.appendChild(document.createElement('button'));
search.textContent = tl('Filter Search');
search.style['margin-left'] = '30px';
search.title = tl('Search this keyword now; more conditions can be added in the results tab');
search.addEventListener('click', function() {
  openSearchTab(true);
});

var openSearchWindowBtn = searchDiv.appendChild(document.createElement('button'));
openSearchWindowBtn.textContent = tl('Open Search Window');
openSearchWindowBtn.style.marginLeft = '10px';
openSearchWindowBtn.title = tl('Open an empty search tab: set the conditions there, then press Search');
openSearchWindowBtn.addEventListener('click', function() {
  openSearchTab(false);
});

var auctionHistoryBtn = searchDiv.appendChild(document.createElement('button'));
auctionHistoryBtn.textContent = tl('Auction History');
auctionHistoryBtn.style.marginLeft = '10px';
auctionHistoryBtn.title = tl('Open the Auction History price lookup mode');
auctionHistoryBtn.addEventListener('click', function() {
  win.open(auctionHistoryUrl(), '_blank');
});

// On the search page the keyword box and the entry buttons live in the search controls instead;
// in Auction History mode the entire For Sale database toolbar is hidden for complete mode separation.
if (isSearchPage) {
  [useRE, input, forumHelpBtn, search, openSearchWindowBtn, auctionHistoryBtn].forEach(function(el) { el.style.display = 'none'; });
}
if (isAuctionHistoryPage) {
  searchDiv.style.display = 'none';
}

function openSearchTab(runNow) {
  settings = loadSettings();
  applyRuntimeSettings();
  updateStatusSpan();
  var entryBtn = runNow ? search : openSearchWindowBtn;
  var entryLabel = runNow ? tl('Filter Search') : tl('Open Search Window');
  entryBtn.disabled = true;
  setTimeout(function() {
    entryBtn.textContent = entryLabel;
    entryBtn.disabled = false;
  }, 1500);
  var forumQuery = runNow ? input.value : '';
  if (forumQuery.length >= 3) pushRecentSearch(forumQuery); // too short is refused below, so not worth keeping
  updateStorage();
  // An empty keyword lists every line with an equipment link (SMS-USR-061)
  if (forumQuery.length > 0 && forumQuery.length < 3) {
    entryBtn.textContent = tl('String is too short');
    return;
  }
  // Results open on the search page in a new tab (SMS-USR-092; until 3.6.0 an about:blank tab, SMS-USR-060)
  var w = win.open(searchPageUrl(forum, forumQuery, !!useRE.checked, runNow), '_blank');
  if (w === null || w === undefined) {
    error(tl("The browser blocked the new tab, so SmartSearch's results can't be opened. Please allow pop-ups from https://forums.e-hentai.org/"));
  }
}

// Builds the search controls and results into the search page `w` (SMS-USR-060 ~ 069, 092)
function buildSearchPage(w, forumQuery, useRegEx, runNow) {
  // This page's conditions. They are drafts: nothing is searched until Search is pressed (SMS-USR-062)
  var tabState = emptyEquipFilter();
  tabState.keyword = forumQuery;
  tabState.useRE = !!useRegEx;
  var applySortHook = null;
  var ownerFoldHook = null;
  var hasSearched = false;
  onForSaleDbChanged = function() { if (hasSearched) runSearch(); }; // (SMS-USR-106)
  function updateTabTitle() {
    w.document.title = (tabState.keyword || tl('Search')) + ' • SmartSearch-Cloud (' + forumLabel + ')';
  }
  updateTabTitle();

  function reopenCurrentSearch() {
    runSearch(); // Ignore panel writes and 'Reload interface' re-run the search in this tab
  }

  function buildCSS() {
    var cssSource = `
body {background:#DFEBED; font-family:arial; text-align:center;}
ul {text-align:left;}

input::-webkit-inner-spin-button {-webkit-appearance: none; margin:0;}
input[type='number'] {-moz-appearance:textfield;}

.filterInput {margin-left:3px; margin-right:20px;}
#filterThreadCheckboxDiv {display:inline-block; vertical-align:middle;}
#filterThreadResult {width:270px}

table {border-collapse:collapse; width:100%; table-layout:fixed; margin-top:20px;}
tr {border:1px solid black; font-size:80%;}
tr:hover {background-color:#ccd9ff;}
td {padding:0 10px; overflow:hidden; white-space:nowrap;}
.main th:nth-child(1) {width:64px; padding:0 4px;}
.main td:nth-child(1) {text-align:left; padding:0 4px;}
.main th:nth-child(2) {width:100px;}
.main th:nth-child(3) {width:220px;}
.main th:nth-child(4) {width:80px; color:blue; text-decoration:underline; cursor:pointer;}
.main th:nth-child(5) {width:70px; color:blue; text-decoration:underline; cursor:pointer;}
.main td:nth-child(4) {text-align:right;}
.main td:nth-child(2), .main td:nth-child(5), .main td:nth-child(6) {text-align:center;}
.main th:nth-child(6) {width:90px; color:blue; text-decoration:underline; cursor:pointer;}
.main th:nth-child(8) {width:110px;}
.main td:nth-child(8) {text-align:center;}
.main th:nth-child(9) {width:90px; color:blue; text-decoration:underline; cursor:pointer;}
.main th:nth-child(10) {width:90px; color:blue; text-decoration:underline; cursor:pointer;}
.main th:nth-child(11) {width:55px;}
.main th:nth-child(12) {width:65px; color:blue; text-decoration:underline; cursor:pointer;}
.main th:nth-child(13) {width:60px; color:blue; text-decoration:underline; cursor:pointer;}
.main td:nth-child(12) {text-align:center;}
.main td:nth-child(13) {text-align:right;}
.main th:nth-child(14) {width:70px;}
.main .st {display:none;}
.showStats .main .st {display:table-cell;}
.main td:nth-child(7) {white-space:normal; overflow-wrap:anywhere;}
.main {min-width:1160px;}
.showStats .main {min-width:1400px;}
.ssFoldBtn {width:18px; height:18px; line-height:14px; padding:0; border:1px solid #6b8a94; border-radius:3px; background:#f4f9fa; color:#23404a; font-family:monospace; font-weight:bold; font-size:13px; cursor:pointer; vertical-align:middle;}
.ssFoldBtn:hover {background:#2f5866; color:#fff; border-color:#2f5866;}
.ssFoldCount {margin-left:3px; font-size:11px; color:#2f5866; font-weight:bold; cursor:pointer; vertical-align:middle;}
tr.ssFolded {display:none;}
.warn {background:#fdb;}
.ended {background:#e2e7ea; color:#5c6f78;}
.ended td:nth-child(3) a {text-decoration:line-through; color:#5c6f78;}
.ssLegend {display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:14px; margin:6px 0 -10px 0; font-size:12px; color:#4b6870;}
.ssLegendSwatch {display:inline-block; width:12px; height:12px; border:1px solid #7a8d94; border-radius:2px; vertical-align:-2px; margin-right:4px;}

.ignoredDiv {text-align:center; background:white; width:95%; border:3px solid black; padding:20px; margin-bottom:100px;}
.ignoredDiv td:nth-child(1) {width:70px;}
.ignoredDiv td:nth-child(2) {width:200px;}
.ignoredPosts td:nth-child(3) {width:170px;}

a:visited {color:#c06}

.ssBar {position:sticky; top:0; z-index:20; text-align:left; background:#DFEBED; border-bottom:1px solid #9fb8bd; padding:6px 2px 8px 2px; margin:0 0 12px 0; font-size:13px; color:#23404a;}
.ssBarRow {display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:3px 0;}
.ssBar input[type='text'] {padding:5px 8px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:13px;}
.ssBar input[type='date'] {padding:3px 6px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:12px; color:#23404a;}
.ssBar .ssNum {width:70px;}
.ssBar .ssKeyword {width:260px;}
.ssBar select {padding:4px 6px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:13px;}
.ssBar .ssLbl {margin-left:8px;}
.ssBtn {padding:3px 9px; border:1px solid #2f5866; border-radius:3px; background:#fff; color:#2f5866; font-weight:bold; cursor:pointer; font-size:13px;}
.ssBtnDark {background:#2f5866; color:#fff;}
.ssChip {padding:3px 9px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; color:#23404a; font-weight:bold; cursor:pointer; font-size:13px; margin:2px 4px 2px 0;}
.ssChip.on {background:#2f5866; border-color:#2f5866; color:#fff;}
.ssChip:disabled {background:#e6ecee; border-color:#d0dadd; color:#a9b8bc; cursor:not-allowed;}
.ssPanel {position:absolute; left:0; right:0; top:100%; z-index:10; background:#eef5f6; border:1px solid #2f5866; border-radius:4px; box-shadow:0 4px 14px rgba(0,0,0,.25); max-height:70vh; display:flex; flex-direction:column;}
.ssPanelBody {overflow-y:auto; padding:10px 14px;}
.ssSection {border-bottom:1px solid #c8d8db; padding:8px 0;}
.ssSection:last-child {border-bottom:none;}
.ssSectionTitle {font-weight:bold; margin-bottom:4px;}
.ssGroup {display:flex; align-items:center; flex-wrap:wrap;}
.ssGroupLabel {width:95px; font-size:12px; color:#4b6870;}
.ssPanelFoot {display:flex; align-items:center; gap:10px; border-top:1px solid #c8d8db; padding:8px 14px;}
.ssPanelFoot .ssSpacer {flex:1;}
.ssBarMain {display:flex; align-items:flex-start; gap:12px;}
.ssBarLeft {flex:1; min-width:0;}
.ssBarSide {display:flex; flex-direction:column; gap:4px; align-items:flex-end; white-space:nowrap;}
.ssBarSide .ssSideRow {display:flex; align-items:center; gap:6px;}
.ssBarSide .ssEid {width:90px;}
.ssBarSide .ssTitleText {width:110px;}
.ssSideNote {font-size:11px; color:#4b6870; min-width:60px;}
.ssHint {color:#4b6870; margin-top:30px;}
.ssShare {text-align:left; margin:6px 0; padding:6px 10px; border:1px solid #9fb8bd; border-radius:3px; background:#f4f9fa; font-size:12px;}
.ssShare textarea {width:100%; box-sizing:border-box; font-family:monospace; font-size:12px; margin:4px 0;}
.ssShareFoot {display:flex; align-items:center; gap:8px;}
.ssPager {margin:14px 0 28px 0; display:flex; align-items:center; justify-content:center; gap:10px; font-size:13px; color:#23404a;}
`;
    w.document.head.appendChild(w.document.createElement('style')).innerHTML = cssSource;
  }
  buildCSS();

  // ── Filter bar (SMS-USR-062): keyword box, conditions and Search; the option panel stays collapsed ──
  var doc = w.document;
  var matchCountEls = [];
  var filterSyncers = [];
  function updateMatchCount(n) {
    matchCountEls.forEach(function(span) { span.textContent = tl('{0} match', n); });
  }
  function mk(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function addTextFilter(row, cls, field, placeholder) {
    var box = row.appendChild(mk('input', cls));
    box.type = 'text';
    box.placeholder = placeholder;
    box.value = tabState[field];
    box.addEventListener('input', function() {
      tabState[field] = box.value; // draft only: applied when Search is pressed
    });
    box.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') runSearchFromBar();
    });
    filterSyncers.push(function() { box.value = tabState[field]; });
    return box;
  }
  function addRangeFilter(row, label, minField, maxField, minPh, maxPh) {
    row.appendChild(mk('span', 'ssLbl', label));
    addTextFilter(row, 'ssNum', minField, minPh);
    row.appendChild(mk('span', '', '–'));
    addTextFilter(row, 'ssNum', maxField, maxPh);
  }
  function addSelect(row, field, options, onChange) {
    var sel = row.appendChild(mk('select'));
    options.forEach(function(o) {
      var opt = sel.appendChild(mk('option', '', o[1]));
      opt.value = o[0];
    });
    sel.value = tabState[field];
    sel.addEventListener('change', function() {
      tabState[field] = sel.value;
      if (onChange) onChange(sel.value);
    });
    filterSyncers.push(function() { sel.value = tabState[field]; });
    return sel;
  }
  var chipRegistry = []; // { chip, mapName, key }
  function addChip(container, label, mapName, key) {
    var chip = container.appendChild(mk('button', 'ssChip', label));
    function sync() {
      chip.className = tabState[mapName][key] ? 'ssChip on' : 'ssChip';
    }
    chip.addEventListener('click', function() {
      if (chip.disabled) return;
      tabState[mapName][key] = !tabState[mapName][key];
      // Redraw every chip of this condition: a suffix can appear in more than one group (SMS-USR-079)
      chipRegistry.forEach(function(entry) {
        if (entry.mapName === mapName && entry.key === key) {
          entry.chip.className = tabState[mapName][key] ? 'ssChip on' : 'ssChip';
        }
      });
      refreshChipAvailability();
      updateFilterToggleLabel();
    });
    filterSyncers.push(sync);
    chipRegistry.push({ chip: chip, mapName: mapName, key: key });
    sync();
  }
  // Grey out choices that cannot occur with the picks of the other sections, in every direction (SMS-USR-089)
  function refreshChipAvailability() {
    // A disabled choice cannot stay picked; unpicking one can narrow the other sections further, so repeat until
    // nothing changes. Each round judges every chip against the same snapshot of the picks.
    for (var round = 0; round < 10; round++) {
      var picks = JSON.parse(JSON.stringify(tabState));
      var changed = false;
      chipRegistry.forEach(function(entry) {
        var ok = isChipAvailable(picks, entry.mapName, entry.key);
        entry.chip.disabled = !ok;
        if (!ok && tabState[entry.mapName][entry.key]) {
          tabState[entry.mapName][entry.key] = false;
          entry.chip.className = 'ssChip';
          changed = true;
        }
      });
      if (!changed) break;
    }
  }
  function clearEquipFilter() {
    var keep = { keyword: tabState.keyword, useRE: tabState.useRE, sort: tabState.sort, showStats: tabState.showStats };
    tabState = Object.assign(emptyEquipFilter(), keep);
    filterSyncers.forEach(function(fn) { fn(); });
    refreshChipAvailability();
    updateFilterToggleLabel();
  }

  var filterBar = doc.body.appendChild(mk('div', 'ssBar'));
  var barMain = filterBar.appendChild(mk('div', 'ssBarMain'));
  var barLeft = barMain.appendChild(mk('div', 'ssBarLeft'));
  var barRow1 = barLeft.appendChild(mk('div', 'ssBarRow'));
  addTextFilter(barRow1, 'ssKeyword', 'keyword', tl('Keyword, e.g. pha elem (empty = all lines)'));
  var reLabel = barRow1.appendChild(mk('label'));
  reLabel.title = tl('Use regular expression in the keyword box');
  var reCbox = reLabel.appendChild(mk('input'));
  reCbox.type = 'checkbox';
  reCbox.checked = tabState.useRE;
  reCbox.addEventListener('change', function() { tabState.useRE = reCbox.checked; });
  filterSyncers.push(function() { reCbox.checked = tabState.useRE; });
  reLabel.appendChild(doc.createTextNode('RegEx'));
  var helpBtn = barRow1.appendChild(mk('button', 'ssBtn', '?'));
  helpBtn.title = tl('Keyword syntax and examples');
  var helpPanel = filterBar.appendChild(buildSyntaxHelp(doc));
  helpBtn.addEventListener('click', function() {
    helpPanel.style.display = helpPanel.style.display === 'none' ? 'block' : 'none';
  });
  var filterToggle = barRow1.appendChild(mk('button', 'ssBtn ssBtnDark'));
  var qualitySel = addSelect(barRow1, 'quality', [['', tl('All qualities')]].concat(EQUIP_QUALITIES.map(function(q) { return [q, tl(q)]; })), null);
  addRangeFilter(barRow1, tl('Level'), 'levelMin', 'levelMax', tl('min'), tl('max'));
  addRangeFilter(barRow1, tl('Price'), 'priceMin', 'priceMax', tl('min'), tl('max'));
  addRangeFilter(barRow1, 'Roll%', 'rollMin', 'rollMax', '0', '100');

  var barRow2 = barLeft.appendChild(mk('div', 'ssBarRow'));
  var sortSel = addSelect(barRow2, 'sort', [
    ['', tl('Sort: post edited (newest)')],
    ['price-desc', tl('Price: high to low')],
    ['price-asc', tl('Price: low to high')],
    ['level-desc', tl('Level: high to low')],
    ['level-asc', tl('Level: low to high')],
    ['roll-desc', tl('Roll%: high to low')],
    ['roll-asc', tl('Roll%: low to high')]
  ], function(mode) {
    if (applySortHook) applySortHook(mode); // re-orders the current results only, no new search
  });
  var barClear = barRow2.appendChild(mk('button', 'ssBtn', tl('Clear filters')));
  barClear.addEventListener('click', clearEquipFilter);
  var barSearch = barRow2.appendChild(mk('button', 'ssBtn ssBtnDark', tl('Search')));
  barSearch.title = tl('Search the database with the conditions above');
  barSearch.addEventListener('click', runSearchFromBar);
  // Show Stats (SMS-USR-069, 091): toggles the Quality / PAB / Roll% / Base avg columns, no new search
  var statsBtn = barRow2.appendChild(mk('button', 'ssBtn', tl('Show Stats')));
  statsBtn.addEventListener('click', function() {
    tabState.showStats = !tabState.showStats;
    resultsDiv.className = tabState.showStats ? 'showStats' : '';
    statsBtn.textContent = tabState.showStats ? tl('Hide Stats') : tl('Show Stats');
  });
  var collapseAllBtn = barRow2.appendChild(mk('button', 'ssBtn', tl('Collapse All')));
  collapseAllBtn.title = tl('Collapse consecutive rows from the same poster');
  collapseAllBtn.addEventListener('click', function() {
    if (ownerFoldHook) ownerFoldHook.collapseAll();
  });
  var expandAllBtn = barRow2.appendChild(mk('button', 'ssBtn', tl('Expand All')));
  expandAllBtn.title = tl('Expand all collapsed poster groups');
  expandAllBtn.addEventListener('click', function() {
    if (ownerFoldHook) ownerFoldHook.expandAll();
  });
  var barCount = barRow2.appendChild(mk('b', 'ssLbl'));
  matchCountEls.push(barCount);

  // Top-right: Lowest EID and thread-title filter, applied when Search is pressed (SMS-USR-068)
  var barSide = barMain.appendChild(mk('div', 'ssBarSide'));
  var eidRow = barSide.appendChild(mk('div', 'ssSideRow'));
  // Filter import / export (SMS-USR-086), left of Lowest EID; the text box opens under the bar
  // On the search page the forum bar's Update Database button moves here, left of Export (SMS-USR-092)
  if (isSearchPage && w === window) {
    updateDbBtn.style.marginLeft = '0';
    eidRow.appendChild(updateDbBtn);
  }
  var exportBtn = eidRow.appendChild(mk('button', 'ssBtn', tl('Export')));
  exportBtn.title = tl('Copy these search conditions as text, to keep or share');
  var importBtn = eidRow.appendChild(mk('button', 'ssBtn', tl('Import')));
  importBtn.title = tl('Paste conditions made by Export, then search');
  eidRow.appendChild(mk('span', '', tl('Lowest EID')));
  var lowestEidInput = eidRow.appendChild(mk('input', 'ssEid'));
  lowestEidInput.type = 'text';
  lowestEidInput.value = forum === '90' ? '0' : String(lowestEid);
  var filterEidResult = eidRow.appendChild(mk('span', 'ssSideNote'));
  var titleRow = barSide.appendChild(mk('div', 'ssSideRow'));
  titleRow.appendChild(mk('span', '', tl('Thread title')));
  var threadModeSel = titleRow.appendChild(mk('select'));
  [['0', tl('Any')], ['1', tl('Includes')], ['-1', tl('Excludes')]].forEach(function(o) {
    var opt = threadModeSel.appendChild(mk('option', '', o[1]));
    opt.value = o[0];
  });
  threadModeSel.value = String(include);
  var filterThreadInput = titleRow.appendChild(mk('input', 'ssTitleText'));
  filterThreadInput.type = 'text';
  filterThreadInput.value = 'auction';
  var filterThreadResult = titleRow.appendChild(mk('span', 'ssSideNote'));
  [lowestEidInput, filterThreadInput].forEach(function(box) {
    box.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') runSearchFromBar();
    });
  });

  var sharePanel = filterBar.appendChild(mk('div', 'ssShare'));
  sharePanel.style.display = 'none';
  var shareNote = sharePanel.appendChild(mk('div'));
  var shareText = sharePanel.appendChild(mk('textarea'));
  shareText.rows = 3;
  shareText.spellcheck = false;
  var shareFoot = sharePanel.appendChild(mk('div', 'ssShareFoot'));
  var shareApply = shareFoot.appendChild(mk('button', 'ssBtn ssBtnDark', tl('Apply and search')));
  var shareClose = shareFoot.appendChild(mk('button', 'ssBtn', tl('Close')));
  var shareStatus = shareFoot.appendChild(mk('span', 'ssSideNote'));
  function setShareStatus(text, isError) {
    shareStatus.textContent = text;
    shareStatus.style.color = isError ? 'red' : '';
  }
  function isShareValueAllowed(field, value) {
    if (field === 'quality' || field === 'sort') {
      var sel = field === 'quality' ? qualitySel : sortSel;
      return Array.prototype.some.call(sel.options, function(o) { return o.value === value; });
    }
    return chipRegistry.some(function(entry) { return entry.mapName === field && entry.key === value; });
  }
  exportBtn.addEventListener('click', function() {
    var text = exportFilterText(tabState);
    shareNote.textContent = tl('Copy this line to keep or share the conditions above (Lowest EID and thread title are not included).');
    shareText.value = text;
    shareApply.style.display = 'none';
    sharePanel.style.display = 'block';
    shareText.focus();
    shareText.select();
    setShareStatus(tl('Press Ctrl+C to copy'), false);
    var clip = w.navigator && w.navigator.clipboard;
    if (clip && clip.writeText) {
      clip.writeText(text).then(function() { setShareStatus(tl('Copied to clipboard'), false); }, function() {});
    }
  });
  importBtn.addEventListener('click', function() {
    shareNote.textContent = tl('Paste a line made by Export. It replaces the conditions above, then searches.');
    shareText.value = '';
    shareApply.style.display = '';
    sharePanel.style.display = 'block';
    setShareStatus('', false);
    shareText.focus();
  });
  shareClose.addEventListener('click', function() { sharePanel.style.display = 'none'; });
  shareApply.addEventListener('click', function() {
    var result;
    try {
      result = parseFilterText(shareText.value, isShareValueAllowed);
    } catch (importErr) {
      setShareStatus(importErr && importErr.message ? importErr.message : String(importErr), true);
      return;
    }
    tabState = Object.assign(result.filter, { showStats: tabState.showStats });
    filterSyncers.forEach(function(fn) { fn(); });
    refreshChipAvailability();
    updateFilterToggleLabel();
    if (result.skipped.length) {
      setShareStatus(tl('Imported; not found in this version and skipped: {0}', result.skipped.join(', ')), true);
    } else {
      sharePanel.style.display = 'none';
    }
    runSearchFromBar();
  });

  var filterPanel = filterBar.appendChild(mk('div', 'ssPanel'));
  filterPanel.style.display = 'none';
  var panelBody = filterPanel.appendChild(mk('div', 'ssPanelBody'));
  function addSection(title) {
    var sec = panelBody.appendChild(mk('div', 'ssSection'));
    sec.appendChild(mk('div', 'ssSectionTitle', title));
    return sec;
  }
  function addGroup(sec, label) {
    var group = sec.appendChild(mk('div', 'ssGroup'));
    group.appendChild(mk('span', 'ssGroupLabel', label));
    return group;
  }
  var catSec = addSection(tl('Category'));
  var catRow = catSec.appendChild(mk('div', 'ssGroup'));
  EQUIP_CATEGORIES.forEach(function(c) { addChip(catRow, tl(c.label), 'cats', c.key); });
  var typeSec = addSection(tl('Type'));
  EQUIP_CATEGORIES.forEach(function(c) {
    var g = addGroup(typeSec, tl(c.label));
    c.types.forEach(function(t) { addChip(g, tl(t), 'types', t); });
  });
  // Section order follows the narrowing order Category → Type → Prefix → Suffix → Slot → Primary attributes (SMS-USR-079)
  var prefixSec = addSection(tl('Prefix'));
  EQUIP_PREFIX_GROUPS.forEach(function(pg) {
    var g = addGroup(prefixSec, tl(pg.label));
    pg.items.forEach(function(p) { addChip(g, tl(p), 'prefixes', p); });
  });
  addChip(addGroup(prefixSec, ''), tl('No prefix'), 'prefixes', EQUIP_NONE);
  var suffixSec = addSection(tl('Suffix'));
  EQUIP_SUFFIX_GROUPS.forEach(function(sg) {
    var g = addGroup(suffixSec, tl(sg.label));
    sg.items.forEach(function(sx) { addChip(g, tl(sx), 'suffixes', sx); });
  });
  addChip(addGroup(suffixSec, ''), tl('No suffix'), 'suffixes', EQUIP_NONE);
  var slotSec = addSection(tl('Slot'));
  var slotRow = slotSec.appendChild(mk('div', 'ssGroup'));
  EQUIP_SLOTS.forEach(function(sl) { addChip(slotRow, tl(sl.label), 'slots', sl.label); });
  // Unlike the other sections, every picked primary attribute must be present (SMS-USR-063)
  var statsSec = addSection(tl('Primary attributes (must have all picked)'));
  var statsRow = statsSec.appendChild(mk('div', 'ssGroup'));
  EQUIP_PRIMARY_STATS.forEach(function(st) { addChip(statsRow, st, 'stats', st); });

  var panelFoot = filterPanel.appendChild(mk('div', 'ssPanelFoot'));
  matchCountEls.push(panelFoot.appendChild(mk('b')));
  panelFoot.appendChild(mk('span', '', tl('Several in one section = any of them; different sections must all match')));
  panelFoot.appendChild(mk('span', 'ssSpacer'));
  var panelClear = panelFoot.appendChild(mk('button', 'ssBtn', tl('Clear filters')));
  panelClear.addEventListener('click', clearEquipFilter);
  var panelDone = panelFoot.appendChild(mk('button', 'ssBtn', tl('Done')));
  var panelSearch = panelFoot.appendChild(mk('button', 'ssBtn ssBtnDark', tl('Search')));
  panelSearch.addEventListener('click', runSearchFromBar);

  function updateFilterToggleLabel() {
    var picks = 0;
    ['cats', 'types', 'slots', 'prefixes', 'suffixes', 'stats'].forEach(function(m) {
      Object.keys(tabState[m]).forEach(function(k) { if (tabState[m][k]) picks++; });
    });
    filterToggle.textContent = tl('Equipment filter') + (picks ? ' (' + picks + ')' : '') + (filterPanel.style.display === 'none' ? ' ▾' : ' ▴');
  }
  filterToggle.addEventListener('click', function() {
    filterPanel.style.display = filterPanel.style.display === 'none' ? 'flex' : 'none';
    updateFilterToggleLabel();
  });
  panelDone.addEventListener('click', function() {
    filterPanel.style.display = 'none';
    updateFilterToggleLabel();
  });
  refreshChipAvailability();
  updateFilterToggleLabel();

  var resultsDiv = doc.body.appendChild(mk('div'));
  function showResultsMessage(text, isError) {
    resultsDiv.innerHTML = '';
    var h = resultsDiv.appendChild(mk('h3', isError ? '' : 'ssHint', text));
    if (!isError) return;
    h.style.color = 'red';
    matchCountEls.forEach(function(span) { span.textContent = ''; }); // not the previous search's count (SMS-USR-108)
  }

  function runSearchFromBar() {
    filterPanel.style.display = 'none';
    updateFilterToggleLabel();
    runSearch();
  }

  if (runNow)
    runSearch();
  else
    showResultsMessage(tl('Set the conditions above, then press Search.'), false);

  // Search the database with this tab's current conditions (SMS-USR-062): keyword AND equipment conditions
  function runSearch() {
  if (inProgress !== false || isUpdatingDb) {
    showResultsMessage(tl('Another transaction is in progress, please wait and press Search again'), true);
    return;
  }
  var popupQuery = String(tabState.keyword || '').trim();
  if (popupQuery.length > 0 && popupQuery.length < 3) {
    showResultsMessage(tl('Keyword is too short: use at least 3 characters, or leave it empty'), true);
    return;
  }
  var matcher = null; // null = empty keyword: every line with an equipment link matches (SMS-USR-061)
  try {
    matcher = buildKeywordMatcher(popupQuery, tabState.useRE === true); // fuzzy unless RegEx (SMS-USR-082)
  } catch (regexErr) {
    showResultsMessage(tl('Invalid regular expression: {0}', regexErr && regexErr.message ? regexErr.message : String(regexErr)), true);
    return;
  }
  var rangeError = rangeInputError(tabState);
  if (rangeError) {
    showResultsMessage(rangeError, true);
    return;
  }
  if (ignoredDiv && ignoredDiv.parentNode) ignoredDiv.parentNode.removeChild(ignoredDiv);
  ignoredDiv = null;
  updateTabTitle();
  include = parseInt(threadModeSel.value, 10) || 0;
  if (forum !== '90') {
    lowestEid = lowestEidInput.value;
    updateStorage();
  }
  var wtsRules = WTS_RULE_FORUMS.indexOf(forum) !== -1;
  var f = JSON.parse(JSON.stringify(tabState)); // conditions of this search
  var filterActive = equipFilterIsActive(f);
  applySortHook = null;
  ownerFoldHook = null;
  hasSearched = true;
  showResultsMessage(tl('Searching...'), false);
  updateMatchCount('…');

  dbGet(function(obj) {
    SmartSearch = obj;
    if (!SmartSearch[forum]) SmartSearch[forum] = {};
    if (!SmartSearch.savedEquips) SmartSearch.savedEquips = {};
    if (!SmartSearch.ignored) SmartSearch.ignored = { threads: {}, posts: {} };
    if (!Object.keys(SmartSearch[forum]).length) {
      updateMatchCount(0);
      showResultsMessage(tl('The {0} database is not downloaded yet. Click "Update Database" above to download it.', forumLabel), false);
      return;
    }
    resultsDiv.innerHTML = '';

    var navStrip = document.getElementById('navstrip');
    var navText = navStrip ? navStrip.textContent + ':\n' : ''; // the search page has no forum nav strip
    resultsDiv.appendChild(w.document.createElement('h3')).textContent = navText + tl('{0} threads saved in {1} database', Object.keys(SmartSearch[forum]).length, forumLabel);
    var resultsCountDiv = resultsDiv.appendChild(w.document.createElement('div'));
    var legendDiv = resultsDiv.appendChild(w.document.createElement('div'));
    legendDiv.className = 'ssLegend';
    [
      ['#e2e7ea', tl('Ended / closed thread')],
      ['#fdb', tl('Older than {0} days', daysAgoLimit)]
    ].forEach(function(item) {
      var seg = legendDiv.appendChild(w.document.createElement('span'));
      var sw = seg.appendChild(w.document.createElement('span'));
      sw.className = 'ssLegendSwatch';
      sw.style.background = item[0];
      seg.appendChild(w.document.createTextNode(item[1]));
    });
    function resetStatsToggle() {} // stats are columns now (SMS-USR-069): sorting no longer has info rows to drop

    var table = resultsDiv.appendChild(w.document.createElement('table'));
    table.className = 'main';
    table.appendChild(w.document.createElement('thead')).innerHTML = '<tr><th></th><th>' + tl('Poster') + '</th><th>' + tl('Thread') + '</th><th>eid</th><th>' + tl('Price') + '</th><th>' + tl('Level') +
      '</th><th>' + tl('Line content') + '</th><th>WTB</th><th>' + tl('Post edited') + '</th><th class="st">' + tl('Quality') +
      '</th><th class="st">PAB</th><th class="st">Roll%</th><th class="st">Base avg</th><th>' + tl('Ignore') + '</th></tr>';
    resultsDiv.className = tabState.showStats ? 'showStats' : '';
    var tbody = table.appendChild(w.document.createElement('tbody'));
    var pagerDiv = resultsDiv.appendChild(w.document.createElement('div'));
    pagerDiv.className = 'ssPager';
    var now = Date.now();

    function ago(num) {
      if (!num || isNaN(num) || num <= 0)
        return [tl('Unknown'), true];
      var daysAgo = Math.round((now - num) / (1000 * 3600 * 24));
      if (daysAgo < 364) {
        if (daysAgo < daysAgoLimit)
          return [tl('{0} days ago', daysAgo), false];
        else
          return [tl('{0} days ago', daysAgo), true];
      } else
        return [tl('{0} years ago', Math.round(daysAgo / 36.5) / 10), 1];
    }

    // Collect lightweight row descriptors in pure JS first; DOM <tr> elements are built lazily in batches
    // of FOR_SALE_BATCH_SIZE (500) after filtering and sorting across the full result set (SMS-USR-102).
    var allEntries = [];
    Object.keys(SmartSearch[forum]).forEach(function(threadId) {
      if (threadId === 'ignored' || Object.keys(SmartSearch.ignored.threads).indexOf(threadId) !== -1)
        return;
      var thread = SmartSearch[forum][threadId];
      if (!thread || !Array.isArray(thread.posts))
        return;
      if (thread.locked && hideLocked)
        return;
      // Client-side pinned & UID exclusions from Settings (SMS-USR-050)
      if (isThreadExcludedBySettings(thread))
        return;

      var threadPrio = priorityShopRank(thread, settings.priorityShops);
      var threadOwner = shopOwnerKey(thread);
      var threadTitleLower = String(thread.title || '').toLowerCase();

      thread.posts.forEach(function(post) {
        if (Object.keys(SmartSearch.ignored.posts).indexOf(post.postId) !== -1)
          return;
        var lines = (post.postText || '').split('\n');
        var lineStartsWithStrikethrough = false;
        lines.forEach(function(line) {
          var prevStartsWithS = lineStartsWithStrikethrough;
          var openIdx = line.lastIndexOf('[s]');
          var closeIdx = line.lastIndexOf('[/s]');
          var lineEndsWithStrikethrough = prevStartsWithS;
          if (openIdx !== -1 || closeIdx !== -1) {
            lineEndsWithStrikethrough = openIdx > closeIdx;
          }
          lineStartsWithStrikethrough = lineEndsWithStrikethrough;
          if (matcher === null ? !getEquipFromLink(line) : !matcher(line)) {
            return;
          }
          if (!showStrikeouts && (prevStartsWithS || lineEndsWithStrikethrough || openIdx !== -1)) {
            return;
          }
          // WTS & Isekai Trade: equipment URL required, Tradeable only, held by the thread's poster (SMS-USR-067, 097)
          if (wtsRules && !passesWtsRules(line, thread, SmartSearch.savedEquips)) return;
          var equip = getEquipFromLink(line);
          var item = (equip && equip.eid && SmartSearch.savedEquips) ? SmartSearch.savedEquips[equip.eid] : null;
          var desc = item ? describeEquip(item) : null;
          var priceText = linePriceText(line);
          var priceAmount = parsePriceAmount(priceText);
          if (filterActive && !matchEquipFilter(f, desc, priceAmount)) return;
          var eidStr = (equip && equip.eid) ? String(equip.eid) : '';
          var eidNum = eidStr ? parseInt(eidStr, 10) : NaN;
          var avgVal = item ? parseFloat(item.avg) : NaN;
          var qualIdx = desc ? EQUIP_QUALITIES.indexOf(desc.quality) : -1;
          allEntries.push({
            threadId: threadId,
            thread: thread,
            post: post,
            line: line,
            prevStartsWithS: prevStartsWithS,
            equip: equip,
            eidStr: eidStr,
            eidNum: eidNum,
            priceText: priceText,
            priceAmount: priceAmount,
            item: item,
            levelRaw: item ? String(item.level || '') : '',
            pct: desc ? desc.pct : null,
            avg: isNaN(avgVal) ? null : avgVal,
            qualRank: qualIdx === -1 ? null : EQUIP_QUALITIES.length - qualIdx,
            edited: parseInt(post.lastEdited || 0, 10) || 0,
            prio: threadPrio,
            owner: threadOwner,
            titleLower: threadTitleLower,
            tr: null
          });
        });
      });
    });
    resultsCountDiv.textContent = tl('{0} results', allEntries.length);

    var visibleEntries = [];
    function filterVisibleEntries() {
      visibleEntries = [];
      var activeLowest = parseInt(lowestEidInput.value, 10); // NaN hides nothing by EID; the title filter still applies
      var hideEidCount = 0;
      var hideTitleCount = 0;
      var filterVal = filterThreadInput.value ? filterThreadInput.value.toLowerCase() : '';
      for (var i = 0; i < allEntries.length; i++) {
        var entry = allEntries[i];
        var hidden = false;
        // Plain-text lines without equipment URLs have empty eid (isNaN), so they are NEVER hidden by lowestEid
        if (!isNaN(entry.eidNum) && entry.eidNum < activeLowest) {
          hidden = true;
          hideEidCount++;
        }
        if (filterVal) {
          if (include === -1 && entry.titleLower.indexOf(filterVal) !== -1) {
            hidden = true;
            hideTitleCount++;
          } else if (include === 1 && entry.titleLower.indexOf(filterVal) === -1) {
            hidden = true;
            hideTitleCount++;
          }
        }
        if (!hidden) visibleEntries.push(entry);
      }
      if (isNaN(activeLowest))
        filterEidResult.textContent = tl('lowestEid is not an integer');
      else if (hideEidCount === 0)
        filterEidResult.textContent = '';
      else
        filterEidResult.textContent = tl('{0} hidden', hideEidCount);
      if (hideTitleCount === 0) {
        filterThreadResult.textContent = tl('{0} hidden', 0);
        filterThreadResult.style.visibility = 'hidden';
      } else {
        filterThreadResult.style.visibility = '';
        filterThreadResult.textContent = tl('{0} hidden', hideTitleCount);
      }
      updateMatchCount(visibleEntries.length);
    }
    filterVisibleEntries();

    function buildRowElement(entry) {
      if (entry.tr) return entry.tr;
      var threadId = entry.threadId;
      var thread = entry.thread;
      var post = entry.post;
      var tr = w.document.createElement('tr');
      tr.dataset.prio = String(entry.prio);
      tr.dataset.owner = entry.owner;
      tr.appendChild(w.document.createElement('td'));
      tr.appendChild(w.document.createElement('td')).textContent = thread.opName;
      var titleTd = tr.appendChild(w.document.createElement('td'));

      const a = w.document.createElement('a');
      a.href = 'https://forums.e-hentai.org/index.php?showtopic=' + threadId + '&view=findpost&p=' + post.postId;
      a.textContent = thread.title;
      a.onclick = linkClickPopup;
      titleTd.appendChild(a);

      titleTd.title = thread.title;
      if (isEndedThreadTitle(thread.title))
        tr.className = 'ended';
      var eidTd = tr.appendChild(w.document.createElement('td'));
      if (entry.eidStr)
        eidTd.textContent = entry.eidStr;
      tr.appendChild(w.document.createElement('td')).textContent = entry.priceText;
      tr.dataset.price = entry.priceAmount === null ? '' : String(entry.priceAmount);
      var levelTd = tr.appendChild(w.document.createElement('td'));
      if (entry.item) {
        tr.dataset.level = entry.levelRaw;
        levelTd.textContent = tl(entry.levelRaw);
      }

      let itemEl = tr.appendChild(w.document.createElement('td'));
      appendSafePostLine(w.document, itemEl, entry.line, entry.prevStartsWithS);

      // WTB (SMS-USR-090): only lines that link an equipment
      var wtbTd = tr.appendChild(w.document.createElement('td'));
      if (entry.equip && entry.equip.eid) addContactButtons(wtbTd, threadId, thread, entry.equip, entry.priceText, entry.line);

      var agoObj = ago(post.lastEdited);
      tr.dataset.edited = post.lastEdited;
      tr.appendChild(w.document.createElement('td')).textContent = agoObj[0];
      if (agoObj[1])
        tr.className = 'warn';
      for (var sc = 0; sc < 4; sc++) tr.appendChild(w.document.createElement('td')).className = 'st';
      if (entry.item) {
        statCellTexts(entry.item).forEach(function(text, i) {
          if (tr.children[9 + i]) tr.children[9 + i].textContent = text;
        });
      }
      var ignoreBtn = tr.appendChild(w.document.createElement('td')).appendChild(w.document.createElement('button'));
      ignoreBtn.textContent = tl('Ignore');
      ignoreBtn.addEventListener('click', function() {
        makeIgnoreInterface(threadId, post, entry.line);
      });
      entry.tr = tr;
      return tr;
    }

    // Rows of the Priority Shops come first, in the list's order; the chosen sort applies within them (SMS-USR-088)
    function entryPriority(entry) {
      return entry.prio >= 0 ? entry.prio : Infinity;
    }
    function byPriority(cmp) {
      return function(a, b) {
        var pa = entryPriority(a), pb = entryPriority(b);
        return pa !== pb ? (pa < pb ? -1 : 1) : cmp(a, b);
      };
    }

    // Consecutive same-owner folding (SMS-USR-096):
    // Always uses CSS class `.ssFolded` (never `tr.style.display`) so filter-hidden rows stay hidden.
    // Sorting and batch loading call `resetOwnerGroups()` / `rebuildOwnerGroups()` so runs are recomputed
    // cleanly across all currently rendered rows and start expanded by default.
    var ownerGroups = [];
    function setGroupCollapsed(group, collapsed) {
      group.collapsed = !!collapsed;
      group.followers.forEach(function(tr) {
        tr.classList.toggle('ssFolded', group.collapsed);
      });
      group.leader.classList.toggle('ssGroupCollapsed', group.collapsed);
      group.btn.textContent = group.collapsed ? '+' : '-';
      var tip = group.collapsed
        ? tl('Expand {0} hidden from {1}', group.followers.length, group.ownerLabel)
        : tl('Collapse {0} more from {1}', group.followers.length, group.ownerLabel);
      group.btn.title = tip;
      group.badge.title = tip;
      group.badge.style.display = group.collapsed ? '' : 'none';
    }
    function resetOwnerGroups() {
      ownerGroups = [];
      [].slice.call(tbody.children).forEach(function(tr) {
        tr.classList.remove('ssFolded', 'ssGroupCollapsed');
        if (tr.children[0]) tr.children[0].innerHTML = '';
      });
    }
    function rebuildOwnerGroups() {
      resetOwnerGroups();
      var visibleRows = [].slice.call(tbody.children).filter(function(tr) {
        return tr.className !== 'info' && tr.style.display !== 'none';
      });
      var runs = findConsecutiveOwnerRuns(visibleRows.map(function(tr) { return tr.dataset.owner || ''; }));
      runs.forEach(function(run) {
        var leader = visibleRows[run.start];
        var followers = visibleRows.slice(run.start + 1, run.end + 1);
        var foldTd = leader.children[0];
        if (!foldTd || !followers.length) return;
        var ownerLabel = leader.children[1] ? leader.children[1].textContent : '';
        var btn = w.document.createElement('button');
        btn.type = 'button';
        btn.className = 'ssFoldBtn';
        var badge = w.document.createElement('span');
        badge.className = 'ssFoldCount';
        badge.textContent = '(+' + followers.length + ')';
        foldTd.appendChild(btn);
        foldTd.appendChild(badge);
        var group = {
          leader: leader,
          followers: followers,
          btn: btn,
          badge: badge,
          ownerLabel: ownerLabel,
          collapsed: false
        };
        function toggleGroup() {
          setGroupCollapsed(group, !group.collapsed);
        }
        btn.addEventListener('click', toggleGroup);
        badge.addEventListener('click', toggleGroup);
        setGroupCollapsed(group, false);
        ownerGroups.push(group);
      });
    }
    function collapseAllOwnerGroups() {
      ownerGroups.forEach(function(group) { setGroupCollapsed(group, true); });
    }
    function expandAllOwnerGroups() {
      ownerGroups.forEach(function(group) { setGroupCollapsed(group, false); });
    }

    // Batched DOM rendering for For Sale results (default 500, Load more +500, Show all; SMS-USR-102)
    var rendered = 0;
    function updatePager() {
      pagerDiv.innerHTML = '';
      if (rendered >= visibleEntries.length) return;
      var infoSpan = w.document.createElement('span');
      infoSpan.textContent = tl('Showing {0} of {1} results', rendered, visibleEntries.length);
      pagerDiv.appendChild(infoSpan);
      var remaining = visibleEntries.length - rendered;
      var moreBtn = w.document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'ssBtn';
      moreBtn.textContent = tl('Load more (+{0})', Math.min(FOR_SALE_BATCH_SIZE, remaining));
      moreBtn.addEventListener('click', function() {
        appendBatch(rendered + FOR_SALE_BATCH_SIZE);
      });
      pagerDiv.appendChild(moreBtn);
      var allBtn = w.document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = 'ssBtn';
      allBtn.textContent = tl('Show all ({0})', visibleEntries.length);
      allBtn.addEventListener('click', function() {
        appendBatch(visibleEntries.length);
      });
      pagerDiv.appendChild(allBtn);
    }
    function appendBatch(limit) {
      var end = Math.min(visibleEntries.length, limit);
      if (end > rendered) {
        var frag = w.document.createDocumentFragment();
        for (var i = rendered; i < end; i++) {
          frag.appendChild(buildRowElement(visibleEntries[i]));
        }
        tbody.appendChild(frag);
        rendered = end;
      }
      rebuildOwnerGroups();
      updatePager();
    }
    function renderVisibleEntries() {
      resetStatsToggle();
      resetOwnerGroups();
      tbody.innerHTML = '';
      rendered = 0;
      appendBatch(FOR_SALE_BATCH_SIZE);
    }

    // Sort by level
    table.children[0].children[0].children[5].addEventListener('click', function() {
      function levelValue(levelText) {
        if (levelText === 'Error')
          return -4;
        else if (levelText === 'No such item')
          return -3;
        else if (levelText === 'Soulbound' || levelText === 'Untradeable')
          return -2;
        else if (!levelText)
          return -1;
        else if (levelText === 'Unassigned')
          return 501;
        var parsedLvl = parseInt(levelText, 10);
        if (isNaN(parsedLvl))
          return -4;
        return 500 - parsedLvl;
      }
      visibleEntries.sort(byPriority(function(a, b) {
        return levelValue(b.levelRaw) - levelValue(a.levelRaw);
      }));
      renderVisibleEntries();
    });

    // Sort by price (same parsed amount as the price filter and the sort dropdown)
    table.children[0].children[0].children[4].addEventListener('click', function() {
      function priceValue(entry) { return entry.priceAmount === null ? -1 : entry.priceAmount; }
      visibleEntries.sort(byPriority(function(a, b) {
        return priceValue(b) - priceValue(a);
      }));
      renderVisibleEntries();
    });

    // Sort by eid
    table.children[0].children[0].children[3].addEventListener('click', function() {
      visibleEntries.sort(byPriority(function(a, b) {
        return (isNaN(b.eidNum) ? 0 : b.eidNum) - (isNaN(a.eidNum) ? 0 : a.eidNum);
      }));
      renderVisibleEntries();
    });

    // Sort by date
    table.children[0].children[0].children[8].addEventListener('click', function() {
      visibleEntries.sort(byPriority(function(a, b) {
        return b.edited - a.edited;
      }));
      renderVisibleEntries();
    });
    function applySort(mode) {
      function sortKey(entry) {
        if (mode.indexOf('price') === 0)
          return entry.priceAmount;
        if (mode.indexOf('level') === 0)
          return /^\d+$/.test(entry.levelRaw) ? parseInt(entry.levelRaw, 10) : null;
        if (mode.indexOf('roll') === 0)
          return entry.pct;
        if (mode.indexOf('avg') === 0)
          return entry.avg;
        if (mode.indexOf('quality') === 0)
          return entry.qualRank; // Peerless first
        return entry.edited || null; // default: post edited, newest first
      }
      var asc = /-asc$/.test(mode);
      visibleEntries.sort(byPriority(function(a, b) {
        var ka = sortKey(a), kb = sortKey(b);
        if (ka === null && kb === null) return 0;
        if (ka === null) return 1; // rows without a value always go last
        if (kb === null) return -1;
        return asc ? ka - kb : kb - ka;
      }));
      renderVisibleEntries();
    }

    // Stats column headers sort high to low (SMS-USR-069)
    [[9, 'quality-desc'], [11, 'roll-desc'], [12, 'avg-desc']].forEach(function(hs) {
      table.children[0].children[0].children[hs[0]].addEventListener('click', function() { applySort(hs[1]); });
    });
    applySortHook = applySort;
    ownerFoldHook = { collapseAll: collapseAllOwnerGroups, expandAll: expandAllOwnerGroups };
    if (f.sort) applySort(f.sort);
    else table.children[0].children[0].children[8].click();
  }, function(dbErr) {
    resultsDiv.innerHTML = '';
    var dbErrHeading = resultsDiv.appendChild(w.document.createElement('h3'));
    dbErrHeading.style.color = 'red';
    dbErrHeading.textContent = tl('Failed to open IndexedDB for {0}: {1}', forumLabel, dbErr && dbErr.message ? dbErr.message : tl('Database error'));
  });
  } // end runSearch

  // Opens MoogleMail (or, for the rental / exchange shop, a reply in its thread) filled in for this equipment
  // MM and Forum buttons (SMS-USR-090, 093): open MoogleMail or a reply in this thread, filled in for this equipment
  function addContactButtons(td, threadId, thread, equip, priceText, line) {
    var item = SmartSearch && SmartSearch.savedEquips ? SmartSearch.savedEquips[equip.eid] : null;
    var requests = buildContactRequests(thread, equip.eid, item && item.name, priceText, lineVisibleText(line));
    function forumTitle() {
      if (isShopThread(thread, RENTAL_SHOP)) return tl('Open a reply in this rental shop thread with the rental request ({0} days)', RENTAL_DAYS);
      if (isShopThread(thread, EXCHANGE_SHOP)) return tl('Open a reply in this exchange shop thread with the claim command');
      if (/auction/i.test(String(thread.title || ''))) return tl('Open a reply in this auction thread with the item code; add your bid');
      return tl('Open a reply in this thread with a WTB message');
    }
    [['mm', 'MM'], ['forum', tl('Forum')]].forEach(function(way) {
      var request = requests[way[0]];
      var btn = td.appendChild(w.document.createElement('button'));
      btn.textContent = way[1];
      btn.style.margin = '0 1px';
      if (request.locked) {
        btn.disabled = true;
        btn.title = tl(request.locked);
        return;
      }
      if (request.kind === 'mm') {
        btn.title = request.subject === 'Auction Bid' ? tl('Open MoogleMail with an Auction Bid for {0} at the start price', request.body.split(' ')[0])
          : tl('Open MoogleMail with a WTB message to the poster');
      } else {
        btn.title = forumTitle();
      }
      btn.addEventListener('click', function() {
        var url;
        if (request.kind === 'mm') {
          url = 'https://hentaiverse.org/' + (equip.isIsekai ? 'isekai/' : '') + '?s=Bazaar&ss=mm&filter=new&hvut=disabled';
        } else {
          url = 'https://forums.e-hentai.org/index.php?act=post&do=reply_post&f=' + forum + '&t=' + encodeURIComponent(threadId);
        }
        win.open(url + storeWtbDraft(Object.assign({ at: Date.now() }, request)), '_blank');
      });
    });
  }

  var ignoredDiv;
  function makeIgnoreInterface(threadId, post, str) {
    var thread = SmartSearch && SmartSearch[forum] && SmartSearch[forum][threadId];
    if (!thread)
      return;
    // Always for the row just clicked: a panel left open would still offer to ignore the previous poster (SMS-USR-107)
    if (ignoredDiv && ignoredDiv.parentNode) ignoredDiv.parentNode.removeChild(ignoredDiv);

    ignoredDiv = w.document.body.insertBefore(w.document.createElement('div'), w.document.body.children[0]);
    ignoredDiv.className = 'ignoredDiv';
    var ignoreRemoved = false;

    function runFreshDbMutation(btn, defaultLabel, mutatorFn, onDone) {
      if (inProgress !== false || isUpdatingDb) {
        btn.textContent = tl('Another transaction is in progress, please wait');
        setTimeout(function() {
          btn.textContent = defaultLabel;
        }, 1500);
        return;
      }
      function onDbErr() {
        btn.textContent = tl('Database error, please retry');
        setTimeout(function() {
          btn.textContent = defaultLabel;
        }, 2000);
      }
      dbGet(function(freshObj) {
        if (!freshObj.ignored) freshObj.ignored = { threads: {}, posts: {} };
        if (!freshObj.ignored.threads) freshObj.ignored.threads = {};
        if (!freshObj.ignored.posts) freshObj.ignored.posts = {};
        if (!freshObj[forum]) freshObj[forum] = {};
        mutatorFn(freshObj);
        dbSet(freshObj, function() {
          SmartSearch = freshObj;
          onDone();
        }, onDbErr);
      }, onDbErr);
    }

    var addToIgnoredThreads = ignoredDiv.appendChild(w.document.createElement('button'));
    var ignoreThreadLabel = tl('Always ignore thread by {0} titled "{1}"?', thread.opName, thread.title);
    addToIgnoredThreads.textContent = ignoreThreadLabel;
    addToIgnoredThreads.addEventListener('click', function() {
      runFreshDbMutation(addToIgnoredThreads, ignoreThreadLabel, function(freshObj) {
        freshObj.ignored.threads[thread.threadId] = thread;
      }, reopenCurrentSearch);
    });
    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    var addToIgnoredPosts = ignoredDiv.appendChild(w.document.createElement('button'));
    str = str.replace(/<\/?[^>]+(>|$)/g, '');
    var ignorePostLabel = tl('Always ignore the post in this thread that includes "{0}"?', str);
    addToIgnoredPosts.textContent = ignorePostLabel;
    addToIgnoredPosts.addEventListener('click', function() {
      var ignoredPost = { postId: post.postId, threadId: thread.threadId, opName: thread.opName, title: thread.title, str: str };
      runFreshDbMutation(addToIgnoredPosts, ignorePostLabel, function(freshObj) {
        freshObj.ignored.posts[post.postId] = ignoredPost;
      }, reopenCurrentSearch);
    });
    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    var deleteFromDb = ignoredDiv.appendChild(w.document.createElement('button'));
    var deleteThreadLabel = tl('Completely remove this thread from the database?');
    deleteFromDb.textContent = deleteThreadLabel;
    deleteFromDb.addEventListener('click', function() {
      runFreshDbMutation(deleteFromDb, deleteThreadLabel, function(freshObj) {
        if (freshObj[forum]) delete freshObj[forum][threadId];
      }, reopenCurrentSearch);
    });

    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    ignoredDiv.appendChild(w.document.createElement('span')).textContent = tl('Ignored threads');
    var ignoredThreadsTable = ignoredDiv.appendChild(w.document.createElement('table'));
    Object.keys(SmartSearch.ignored.threads).forEach(function(tId) {
      var ignoredThread = SmartSearch.ignored.threads[tId];
      var tr = ignoredThreadsTable.appendChild(w.document.createElement('tr'));
      tr.appendChild(w.document.createElement('td')).textContent = ignoredThread.opName;
      var ignoredThreadTd = tr.appendChild(w.document.createElement('td'));
      var ignoredThreadLink = ignoredThreadTd.appendChild(w.document.createElement('a'));
      ignoredThreadLink.href = 'https://forums.e-hentai.org/index.php?showtopic=' + encodeURIComponent(ignoredThread.threadId);
      ignoredThreadLink.textContent = ignoredThread.title;
      var removeIgnoreButton = tr.appendChild(w.document.createElement('td')).appendChild(w.document.createElement('button'));
      removeIgnoreButton.textContent = tl('Remove from ignoredThreads');
      removeIgnoreButton.addEventListener('click', function() {
        runFreshDbMutation(removeIgnoreButton, tl('Remove from ignoredThreads'), function(freshObj) {
          if (freshObj.ignored && freshObj.ignored.threads) delete freshObj.ignored.threads[tId];
        }, function() {
          ignoreRemoved = true;
          if (tr.parentNode === ignoredThreadsTable) ignoredThreadsTable.removeChild(tr);
        });
      });
    });
    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    ignoredDiv.appendChild(w.document.createElement('span')).textContent = tl('Ignored posts');
    var ignoredPostsTable = ignoredDiv.appendChild(w.document.createElement('table'));
    ignoredPostsTable.className = 'ignoredPosts';
    Object.keys(SmartSearch.ignored.posts).forEach(function(postId) {
      var ignoredPost = SmartSearch.ignored.posts[postId];
      var tr = ignoredPostsTable.appendChild(w.document.createElement('tr'));
      tr.appendChild(w.document.createElement('td')).textContent = ignoredPost.opName;
      var ignoredPostTd = tr.appendChild(w.document.createElement('td'));
      var ignoredPostLink = ignoredPostTd.appendChild(w.document.createElement('a'));
      ignoredPostLink.href = 'https://forums.e-hentai.org/index.php?showtopic=' + encodeURIComponent(ignoredPost.threadId) + '&view=findpost&p=' + encodeURIComponent(ignoredPost.postId);
      ignoredPostLink.textContent = ignoredPost.title;

      var removeIgnoreButton = tr.appendChild(w.document.createElement('td')).appendChild(w.document.createElement('button'));
      removeIgnoreButton.textContent = tl('Remove from ignoredPosts');
      removeIgnoreButton.addEventListener('click', function() {
        runFreshDbMutation(removeIgnoreButton, tl('Remove from ignoredPosts'), function(freshObj) {
          if (freshObj.ignored && freshObj.ignored.posts) delete freshObj.ignored.posts[postId];
        }, function() {
          ignoreRemoved = true;
          if (tr.parentNode === ignoredPostsTable) ignoredPostsTable.removeChild(tr);
        });
      });

      tr.appendChild(w.document.createElement('td')).textContent = '...' + ignoredPost.str.substring(0, 80) + '...';
    });
    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    var close = ignoredDiv.appendChild(w.document.createElement('button'));
    close.textContent = tl('Close');
    close.addEventListener('click', function() {
      w.document.body.removeChild(ignoredDiv);
      ignoredDiv = null;
      if (ignoreRemoved) reopenCurrentSearch(); // list the lines that are no longer ignored (SMS-USR-109)
    });
    ignoredDiv.appendChild(w.document.createElement('br'));
    ignoredDiv.appendChild(w.document.createElement('br'));

    var reload = ignoredDiv.appendChild(w.document.createElement('button'));
    reload.textContent = tl('Reload interface');
    reload.addEventListener('click', function() {
      reopenCurrentSearch();
    });
    w.scrollTo(0, 0);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Auction History Mode — Dual Track: Local Compressed DB (default) + Online Query
// Completely separated from For Sale (WTS / ISK) IndexedDB boards (SMS-USR-101).
// Default searches SmartSearchCloudDb_AUC (downloaded from GitHub Releases) with zero
// API calls; only when "Online Query" is ticked does it hit AmyBotV2 / OpenData APIs.
// ─────────────────────────────────────────────────────────────────────────────

var auctionDbCache = null;
var auctionApiCache = {};
var openDataIndexCache = null;
var openDataSessionCache = {};
var aucUiControls = null;

function formatCredits(amount) {
  var n = Number(amount);
  if (!isFinite(n) || n <= 0) return '';
  if (n >= 1000000) {
    var m = n / 1000000;
    return (Number.isInteger(m) ? String(m) : m.toFixed(2).replace(/\.?0+$/, '')) + 'm';
  }
  if (n >= 1000) {
    var k = n / 1000;
    return (Number.isInteger(k) ? String(k) : k.toFixed(1).replace(/\.0$/, '')) + 'k';
  }
  return Math.round(n) + 'c';
}

function formatAuctionDate(tsSec) {
  var ts = Number(tsSec);
  if (!isFinite(ts) || ts <= 0) return '';
  var d = new Date(ts * 1000);
  var y = d.getUTCFullYear();
  var mo = ('0' + (d.getUTCMonth() + 1)).slice(-2);
  var da = ('0' + d.getUTCDate()).slice(-2);
  return y + '-' + mo + '-' + da;
}

function auctionEquipUrl(eid, key, isIsekai) {
  return 'https://hentaiverse.org/' + (isIsekai ? 'isekai/' : '') + 'equip/' + encodeURIComponent(String(eid)) + '/' + encodeURIComponent(String(key));
}

function parseIsoToUnixSec(raw) {
  var s = String(raw || '').trim();
  if (!s) return 0;
  var ms = Date.parse(s);
  return isNaN(ms) || ms <= 0 ? 0 : Math.floor(ms / 1000);
}

function pushUniqueNameFrag(list, seen, val) {
  var s = String(val || '').replace(/,/g, '').trim();
  if (!s) return;
  var key = s.toLowerCase();
  if (!seen[key]) {
    seen[key] = true;
    list.push(s);
  }
}

// Push down unambiguous AND substrings to AmyBotV2's comma-separated `name=` filter
function buildAmyBotNameFragments(f) {
  var frags = [];
  var seen = {};
  if (f.quality) pushUniqueNameFrag(frags, seen, f.quality);
  var pickedTypes = Object.keys(f.types || {}).filter(function(k) { return !!f.types[k]; });
  if (pickedTypes.length === 1) {
    pushUniqueNameFrag(frags, seen, pickedTypes[0]);
  } else if (pickedTypes.length === 0) {
    var pickedCats = Object.keys(f.cats || {}).filter(function(k) { return !!f.cats[k]; });
    if (pickedCats.length === 1 && pickedCats[0] === 'Staff') pushUniqueNameFrag(frags, seen, 'Staff');
  }
  var pickedPre = Object.keys(f.prefixes || {}).filter(function(k) { return !!f.prefixes[k]; });
  if (pickedPre.length === 1 && pickedPre[0] !== EQUIP_NONE) pushUniqueNameFrag(frags, seen, pickedPre[0]);
  var pickedSuf = Object.keys(f.suffixes || {}).filter(function(k) { return !!f.suffixes[k]; });
  if (pickedSuf.length === 1 && pickedSuf[0] !== EQUIP_NONE) pushUniqueNameFrag(frags, seen, pickedSuf[0]);
  if (!f.useRE && f.keyword) {
    String(f.keyword).trim().split(/\s+/).forEach(function(word) {
      if (!word) return;
      if (word.indexOf('*') === -1) {
        if (word.length >= 2) pushUniqueNameFrag(frags, seen, word);
      } else {
        word.split('*').forEach(function(seg) {
          if (seg.length >= 3) pushUniqueNameFrag(frags, seen, seg);
        });
      }
    });
  }
  return frags;
}

// Decompose multi-select Equipment filter (OR within each section, AND across sections) into one or more
// AmyBotV2 AND-only `name=` sub-query plans (SMS-AUH-024 / SMS-USR-101).
// Returns { plans: string[][], selective: boolean, impossible: boolean, tooMany: boolean, needed: number }.
function buildAmyBotQueryPlans(f, maxSubqueries) {
  var limit = maxSubqueries || MAX_AMYBOT_SUBQUERIES;
  var base = [];
  var baseSeen = {};
  if (f && f.quality) pushUniqueNameFrag(base, baseSeen, f.quality);
  if (f && !f.useRE && f.keyword) {
    String(f.keyword).trim().split(/\s+/).forEach(function(word) {
      if (!word) return;
      if (word.indexOf('*') === -1) {
        if (word.length >= 2) pushUniqueNameFrag(base, baseSeen, word);
      } else {
        word.split('*').forEach(function(seg) {
          if (seg.length >= 3) pushUniqueNameFrag(base, baseSeen, seg);
        });
      }
    });
  }

  var dims = []; // { prio: number, tokens: string[] }
  function addDim(prio, rawTokens) {
    var tokens = [];
    var seen = {};
    for (var i = 0; i < rawTokens.length; i++) {
      pushUniqueNameFrag(tokens, seen, rawTokens[i]);
    }
    if (!tokens.length) return;
    // If any token is already in `base` (AND), `base` already covers this OR-group
    for (var j = 0; j < tokens.length; j++) {
      if (baseSeen[tokens[j].toLowerCase()]) return;
    }
    if (tokens.length === 1) {
      pushUniqueNameFrag(base, baseSeen, tokens[0]);
      return;
    }
    dims.push({ prio: prio, tokens: tokens });
  }

  // 1. Type / Category dimension (exact structural expansion matching describeEquip)
  var pickedCats = Object.keys((f && f.cats) || {}).filter(function(k) { return !!f.cats[k]; });
  var pickedTypes = Object.keys((f && f.types) || {}).filter(function(k) { return !!f.types[k]; });
  var pickedSlots = Object.keys((f && f.slots) || {}).filter(function(k) { return !!f.slots[k]; });
  var staffCat = null;
  for (var ci = 0; ci < EQUIP_CATEGORIES.length; ci++) {
    if (EQUIP_CATEGORIES[ci].key === 'Staff') {
      staffCat = EQUIP_CATEGORIES[ci];
      break;
    }
  }
  var typeTokens = [];
  if (pickedTypes.length > 0) {
    var effectiveTypes = pickedTypes.filter(function(t) {
      var cat = categoryOfType(t);
      if (pickedCats.length > 0 && pickedCats.indexOf(cat) === -1) return false;
      if (pickedSlots.length > 0 && EQUIP_ARMOR_CATEGORIES.indexOf(cat) === -1) return false;
      return true;
    });
    if (!effectiveTypes.length) {
      return { plans: [], selective: false, impossible: true, tooMany: false, needed: 0 };
    }
    // Collapse all 5 staff types into the single word 'Staff' to save 4 sub-queries
    var allStaffPicked = staffCat && staffCat.types.every(function(st) { return effectiveTypes.indexOf(st) !== -1; });
    if (allStaffPicked) {
      typeTokens.push('Staff');
      effectiveTypes.forEach(function(t) {
        if (staffCat.types.indexOf(t) === -1) typeTokens.push(t);
      });
    } else {
      typeTokens = effectiveTypes;
    }
  } else if (pickedCats.length > 0) {
    var effectiveCats = pickedCats.filter(function(catKey) {
      return !pickedSlots.length || EQUIP_ARMOR_CATEGORIES.indexOf(catKey) !== -1;
    });
    if (!effectiveCats.length) {
      return { plans: [], selective: false, impossible: true, tooMany: false, needed: 0 };
    }
    effectiveCats.forEach(function(catKey) {
      if (catKey === 'Staff') {
        typeTokens.push('Staff');
        return;
      }
      for (var k = 0; k < EQUIP_CATEGORIES.length; k++) {
        if (EQUIP_CATEGORIES[k].key === catKey) {
          typeTokens = typeTokens.concat(EQUIP_CATEGORIES[k].types);
          break;
        }
      }
    });
  }
  if (typeTokens.length) addDim(1, typeTokens);

  // 2. Suffix dimension (skip if EQUIP_NONE is included; client-side handles no-suffix rows)
  var pickedSuf = Object.keys((f && f.suffixes) || {}).filter(function(k) { return !!f.suffixes[k]; });
  if (pickedSuf.length > 0 && pickedSuf.indexOf(EQUIP_NONE) === -1) {
    addDim(2, pickedSuf);
  }

  // 3. Prefix dimension (skip if EQUIP_NONE is included; client-side handles no-prefix rows)
  var pickedPre = Object.keys((f && f.prefixes) || {}).filter(function(k) { return !!f.prefixes[k]; });
  if (pickedPre.length > 0 && pickedPre.indexOf(EQUIP_NONE) === -1) {
    addDim(3, pickedPre);
  }

  // 4. Slot dimension (armor slot trailing words from EQUIP_SLOTS)
  if (pickedSlots.length > 0) {
    var slotWords = [];
    EQUIP_SLOTS.forEach(function(sl) {
      if (pickedSlots.indexOf(sl.label) !== -1) {
        slotWords = slotWords.concat(sl.words);
      }
    });
    if (slotWords.length) addDim(4, slotWords);
  }

  // Check whether `base` already carries a selective non-quality fragment (type, affix, or specific keyword)
  var hasNonQualityBase = base.some(function(frag) {
    var lo = frag.toLowerCase();
    return EQUIP_QUALITIES.indexOf(frag) === -1 && lo !== 'of' && lo !== 'the';
  });

  if (hasNonQualityBase || !dims.length) {
    return {
      plans: [base],
      selective: base.length > 0,
      impossible: false,
      tooMany: false,
      needed: base.length > 0 ? 1 : 0
    };
  }

  // Pick the smallest OR-dimension (tie-break by selectivity priority) to minimize HTTP requests
  dims.sort(function(a, b) {
    return (a.tokens.length - b.tokens.length) || (a.prio - b.prio);
  });
  var chosen = dims[0];

  // When `base` already narrows by Quality, only fan out small groups (<= 6)
  // to avoid firing dozens of requests when a single quality-filtered query is already small enough.
  var hasQualityBase = !!(f && f.quality);
  if (hasQualityBase && chosen.tokens.length > MAX_AMYBOT_QUALITY_FANOUT) {
    return {
      plans: [base],
      selective: true,
      impossible: false,
      tooMany: false,
      needed: 1
    };
  }

  if (chosen.tokens.length > limit) {
    return {
      plans: [base],
      selective: base.length > 0,
      impossible: false,
      tooMany: true,
      needed: chosen.tokens.length
    };
  }

  var plans = chosen.tokens.map(function(tok) {
    return base.concat([tok]);
  });
  return {
    plans: plans,
    selective: true,
    impossible: false,
    tooMany: false,
    needed: plans.length
  };
}

// Build AmyBotV2 search URL. Always passes min_price >= 1 to exclude unsold rows server-side.
// Never sends max_date because /sirius/search_equips has a server-side SQL bug referencing a.end_time.
function buildAmyBotQueryUrl(base, source, f, minTs, fragsOverride) {
  var params = [];
  var frags = Array.isArray(fragsOverride) ? fragsOverride : buildAmyBotNameFragments(f);
  if (frags.length) params.push('name=' + encodeURIComponent(frags.join(',')));
  var pMin = parsePriceAmount(f.priceMin);
  var pMax = parsePriceAmount(f.priceMax);
  var effectiveMin = (pMin !== null && pMin > 1) ? pMin : 1;
  params.push('min_price=' + effectiveMin);
  if (pMax !== null && pMax >= effectiveMin) params.push('max_price=' + pMax);
  if (minTs > 0) params.push('min_date=' + minTs);
  return String(base || AMYBOT_API_BASE).replace(/\/+$/, '') + '/' + encodeURIComponent(source) + '/search_equips?' + params.join('&');
}

// Deduplicate merged auction rows from fanned-out sub-queries (e.g. 'Power' and 'Plate' both matching
// 'Power Breastplate'), while preserving re-auctions of the same equip in distinct threads.
function auctionRowDedupeKey(row) {
  return [
    row.src || '',
    row.threadUrl || row.threadName || '',
    row.isIsekai ? '1' : '0',
    String(row.eid || ''),
    String(row.ts || 0),
    String(row.price || 0),
    row.priceKind || 'f',
    row.floorBasis || ''
  ].join('|');
}

function dedupeAuctionRows(rows) {
  var out = [];
  var seen = {};
  if (!Array.isArray(rows)) return out;
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row) continue;
    var key = auctionRowDedupeKey(row);
    if (!seen[key]) {
      seen[key] = true;
      out.push(row);
    }
  }
  return out;
}

async function runWithConcurrency(taskFns, limit) {
  var results = new Array(taskFns.length);
  if (!taskFns.length) return results;
  var nextIdx = 0;
  var workers = [];
  var workerCount = Math.min(Math.max(1, limit || 4), taskFns.length);
  for (var w = 0; w < workerCount; w++) {
    workers.push((async function() {
      while (nextIdx < taskFns.length) {
        var idx = nextIdx++;
        try {
          results[idx] = { status: 'fulfilled', value: await taskFns[idx]() };
        } catch (err) {
          results[idx] = { status: 'rejected', reason: err };
        }
      }
    })());
  }
  await Promise.allSettled(workers);
  return results;
}

function parseDateInputToUtcSec(dateStr, isEndOfDay) {
  var s = String(dateStr || '').trim();
  if (!s) return 0;
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 0;
  var y = parseInt(m[1], 10);
  var mo = parseInt(m[2], 10);
  var da = parseInt(m[3], 10);
  var ms = Date.UTC(y, mo - 1, da, isEndOfDay ? 23 : 0, isEndOfDay ? 59 : 0, isEndOfDay ? 59 : 0);
  var d = new Date(ms);
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== da) return 0;
  return Math.floor(ms / 1000);
}

function computeAuctionDateBounds(f, nowSec) {
  var now = nowSec || Math.floor(Date.now() / 1000);
  var hasFrom = !!(f && String(f.dateFrom || '').trim());
  var hasTo = !!(f && String(f.dateTo || '').trim());
  if (hasFrom || hasTo) {
    var minTs = hasFrom ? parseDateInputToUtcSec(f.dateFrom, false) : 0;
    var maxTs = hasTo ? parseDateInputToUtcSec(f.dateTo, true) : 0;
    if (minTs > 0 && maxTs > 0 && minTs > maxTs) {
      return { minTs: 0, maxTs: 0, invalidOrder: true };
    }
    return { minTs: minTs, maxTs: maxTs, invalidOrder: false };
  }
  var daysNum = parseInt(f && f.days, 10);
  if (!isNaN(daysNum) && daysNum > 0) {
    return { minTs: Math.max(0, now - daysNum * 86400), maxTs: 0, invalidOrder: false };
  }
  return { minTs: 0, maxTs: 0, invalidOrder: false };
}

// Prevent accidental multi-year unfiltered 14 MB dumps from /super/search_equips
function isAuctionQueryTooBroad(f, selectedSources, minTs, maxTs, nowSec, planInfo) {
  if (selectedSources.indexOf('super') === -1) return false;
  var info = planInfo || buildAmyBotQueryPlans(f);
  if (info.impossible || info.selective) return false;
  var now = nowSec || Math.floor(Date.now() / 1000);
  var maxSpan = 185 * 86400;
  if (minTs > 0 && maxTs > 0 && maxTs >= minTs && (maxTs - minTs) <= maxSpan) return false;
  if (minTs > 0 && !maxTs && (now - minTs) <= maxSpan) return false;
  var daysNum = parseInt(f.days, 10);
  if (minTs > 0 && !isNaN(daysNum) && daysNum > 0 && daysNum <= 180) return false;
  return true;
}

// Normalize AmyBotV2 rows: keep only thread (name, URL), equipment (name, URL), price and timestamp.
// Drops buyer, seller and equip stats (SMS-AUH-011).
function normalizeAmyBotRows(source, rawRows, nowSec) {
  var out = [];
  if (!Array.isArray(rawRows)) return out;
  var now = nowSec || Math.floor(Date.now() / 1000);
  for (var i = 0; i < rawRows.length; i++) {
    var item = rawRows[i];
    if (!item || typeof item !== 'object') continue;
    var price = Number(item.price);
    if (!isFinite(price) || price <= 0) continue;
    var name = String(item.name || '').trim();
    var eid = String(item.eid == null ? '' : item.eid).trim();
    var key = String(item.key || '').trim().toLowerCase();
    if (!name || !/^\d+$/.test(eid) || !/^[0-9a-f]{10}$/.test(key)) continue;
    var auction = item.auction;
    if (!auction || typeof auction !== 'object') continue;
    var aid = String(auction.id != null ? auction.id : (item.id_auction != null ? item.id_auction : '')).trim();
    if (!aid) continue;
    var ts = Math.floor(Number(auction.end_time != null ? auction.end_time : auction.start_time) || 0);
    if (ts <= 0) continue;
    if (auction.is_complete !== undefined && auction.is_complete !== null && !auction.is_complete) {
      if (now - ts < AUCTION_INCOMPLETE_GRACE_SEC) continue;
    }
    var rawTitle = String(auction.title || '').trim();
    var threadName;
    if (source === 'super') {
      threadName = rawTitle ? ("Super's Auction #" + rawTitle) : ("Super's Auction (" + aid + ')');
    } else if (source === 'misc') {
      var mType = String(auction.type || '').trim();
      var prefix = mType ? (mType.charAt(0).toUpperCase() + mType.slice(1) + ' Auction') : 'Misc Auction';
      threadName = rawTitle ? (prefix + ' ' + rawTitle) : (prefix + ' (' + aid + ')');
    } else {
      threadName = rawTitle || (source + ' Auction (' + aid + ')');
    }
    var threadUrl = /^\d+$/.test(aid) ? ('https://forums.e-hentai.org/index.php?showtopic=' + aid) : '';
    out.push({
      src: source,
      threadName: threadName,
      threadUrl: threadUrl,
      ts: ts,
      name: name,
      eid: eid,
      key: key,
      isIsekai: !!item.is_isekai,
      price: Math.round(price),
      priceKind: 'f'
    });
  }
  return out;
}

function formatAuctionPricingMode(mode) {
  if (mode === 'FIRST_PRICE') return tl('First-price sealed-bid');
  if (mode === 'SECOND_PRICE') return tl('Second-price (Vickrey)');
  if (mode === 'FIRST_PRICE_DISCLOSED') return tl('First-price (disclosed)');
  return '';
}

// Normalize one HVEquipAuction OpenData session JSON (SMS-AUH-022):
// SOLD only; winning_price -> priceKind 'f', else second_price -> priceKind 's' (floorBasis 'second'),
// else start_price -> priceKind 's' (floorBasis 'start', solo-bid floor >=).
function normalizeOpenDataSession(relPath, sessionData, indexEntry) {
  var out = [];
  if (!sessionData || typeof sessionData !== 'object' || !Array.isArray(sessionData.items)) return out;
  var meta = indexEntry || {};
  var worldRaw = String(sessionData.world || meta.world || 'main').trim().toLowerCase();
  var worldLabel = worldRaw === 'isekai' ? 'Isekai' : 'Main';
  var sessionNo = String(sessionData.session_no || meta.session_no || relPath).trim();
  var threadName = 'HVEquipAuction (' + worldLabel + ') #' + sessionNo;
  var threadUrl = String(sessionData.thread_url || meta.thread_url || '').trim();
  var pricingMode = String(sessionData.pricing_mode || meta.pricing_mode || '').trim().toUpperCase() || 'FIRST_PRICE';
  var ts = parseIsoToUnixSec(sessionData.bidding_end || meta.bidding_end || sessionData.bidding_start || meta.bidding_start);
  if (ts <= 0) return out;
  for (var i = 0; i < sessionData.items.length; i++) {
    var item = sessionData.items[i];
    if (!item || typeof item !== 'object') continue;
    if (String(item.outcome || '').trim().toUpperCase() !== 'SOLD') continue;
    var winP = Number(item.winning_price);
    var secP = Number(item.second_price);
    var startP = Number(item.start_price);
    var price = 0;
    var priceKind = 'f';
    var floorBasis = '';
    if (isFinite(winP) && winP > 0) {
      price = Math.round(winP);
      priceKind = 'f';
    } else if (isFinite(secP) && secP > 0) {
      price = Math.round(secP);
      priceKind = 's';
      floorBasis = 'second';
    } else if (isFinite(startP) && startP > 0) {
      price = Math.round(startP);
      priceKind = 's';
      floorBasis = 'start';
    } else {
      continue;
    }
    var eq = getEquipFromLink(item.equip_url);
    var name = String(item.equip_name || '').trim();
    if (!eq || !name) continue;
    out.push({
      src: 'hvea',
      threadName: threadName,
      threadUrl: threadUrl,
      ts: ts,
      name: name,
      eid: eq.eid,
      key: eq.key,
      isIsekai: !!eq.isIsekai,
      price: price,
      priceKind: priceKind,
      floorBasis: floorBasis,
      pricingMode: pricingMode
    });
  }
  return out;
}

// Summary statistics over matched auction history records (SMS-USR-101).
// Sealed-bid 2nd-price floor rows (priceKind === 's') are counted separately and excluded from median/IQR.
function computeAuctionStats(rows) {
  var finalPrices = [];
  var floorCount = 0;
  var latestPrice = null;
  var latestTs = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r.priceKind === 's') {
      floorCount++;
      continue;
    }
    if (r.price > 0) {
      finalPrices.push(r.price);
      if (r.ts > latestTs) {
        latestTs = r.ts;
        latestPrice = r.price;
      }
    }
  }
  finalPrices.sort(function(a, b) { return a - b; });
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    var pos = (sorted.length - 1) * q;
    var base = Math.floor(pos);
    var rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return Math.round(sorted[base] + rest * (sorted[base + 1] - sorted[base]));
    }
    return sorted[base];
  }
  return {
    count: rows.length,
    finalCount: finalPrices.length,
    floorCount: floorCount,
    median: quantile(finalPrices, 0.5),
    p25: quantile(finalPrices, 0.25),
    p75: quantile(finalPrices, 0.75),
    min: finalPrices.length ? finalPrices[0] : null,
    max: finalPrices.length ? finalPrices[finalPrices.length - 1] : null,
    latestPrice: latestPrice,
    latestTs: latestTs
  };
}

async function fetchJsonCached(url, cacheMap, cacheKey) {
  var key = cacheKey || url;
  if (Object.prototype.hasOwnProperty.call(cacheMap, key)) {
    return cacheMap[key];
  }
  var data = await fetchJsonViaGM(url, false);
  cacheMap[key] = data;
  return data;
}

async function fetchOpenDataRowsLive(f, minTs, maxTs) {
  if (!openDataIndexCache) {
    var idx = await fetchJsonViaGM(OPENDATA_RAW_BASE + '/index.json', false);
    if (!idx || !Array.isArray(idx.sessions)) throw new Error('Invalid OpenData index.json');
    openDataIndexCache = idx.sessions;
  }
  var targets = openDataIndexCache.filter(function(s) {
    if (!s || typeof s !== 'object' || !s.path || s.path.indexOf('..') !== -1) return false;
    var w = String(s.world || 'main').toLowerCase();
    if (f.world && w !== f.world) return false;
    if (minTs > 0 || maxTs > 0) {
      var ts = parseIsoToUnixSec(s.bidding_end || s.bidding_start);
      if (minTs > 0 && ts > 0 && ts < minTs) return false;
      if (maxTs > 0 && ts > 0 && ts > maxTs) return false;
    }
    return true;
  });
  var rows = [];
  var sessionWarnings = [];
  var settled = await Promise.allSettled(targets.map(function(s) {
    var url = OPENDATA_RAW_BASE + '/' + String(s.path).replace(/^\/+/, '');
    return fetchJsonCached(url, openDataSessionCache, s.path).then(function(data) {
      return normalizeOpenDataSession(s.path, data, s);
    });
  }));
  for (var i = 0; i < settled.length; i++) {
    if (settled[i].status === 'fulfilled') {
      rows = rows.concat(settled[i].value);
    } else {
      sessionWarnings.push(targets[i].path);
    }
  }
  return { rows: rows, warnings: sessionWarnings };
}

function buildAuctionHistoryPage(w, initParams) {
  var doc = w.document;
  var params = initParams || {};
  var aucState = {
    keyword: params.q || '',
    useRE: params.re === '1',
    onlineQuery: params.online === '1', // default false: search local compressed DB (SMS-USR-101)
    quality: params.qual || '',
    priceMin: params.pmin || '',
    priceMax: params.pmax || '',
    world: params.w || auctionBoardToWorld(auctionBoard),
    source: params.src || '',
    days: (params.dfrom || params.dto) ? 'custom' : (params.days || ''),
    dateFrom: params.dfrom || '',
    dateTo: params.dto || '',
    threadTitle: params.thread || '',
    sort: 'date-desc',
    cats: {},
    types: {},
    slots: {},
    prefixes: {},
    suffixes: {},
    stats: {}
  };
  if (params.cat) aucState.cats[params.cat] = true;
  if (params.type) aucState.types[params.type] = true;
  if (params.pre) aucState.prefixes[params.pre] = true;
  if (params.suf) aucState.suffixes[params.suf] = true;
  if (params.slot) aucState.slots[params.slot] = true;

  function updateAucTabTitle() {
    var boardSuffix = aucState.world === 'main' ? ' - WTS' : (aucState.world === 'isekai' ? ' - ISK' : '');
    doc.title = (aucState.keyword || tl('Auction History')) + ' • SmartSearch-Cloud (' + tl('Auction History') + boardSuffix + ')';
  }
  renderAuctionBoardSelection(worldToAuctionBoard(aucState.world));
  updateAucTabTitle();

  var aucCss = `
body {background:#DFEBED; font-family:arial; text-align:center;}
ul {text-align:left;}
table {border-collapse:collapse; width:100%; table-layout:fixed; margin-top:12px;}
tr {border:1px solid #8aa4ab; font-size:85%;}
tr:hover {background-color:#ccd9ff;}
th, td {padding:4px 8px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;}
th {background:#c9dde1; color:#1f3840;}
a:visited {color:#c06;}
.ssBar {position:sticky; top:0; z-index:20; text-align:left; background:#DFEBED; border-bottom:1px solid #9fb8bd; padding:6px 2px 8px 2px; margin:0 0 12px 0; font-size:13px; color:#23404a;}
.ssBarRow {display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:3px 0;}
.ssBar input[type='text'] {padding:5px 8px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:13px;}
.ssBar input[type='date'] {padding:3px 6px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:12px; color:#23404a;}
.ssBar .ssNum {width:70px;}
.ssBar .ssKeyword {width:260px;}
.ssBar select {padding:4px 6px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; font-size:13px;}
.ssBar .ssLbl {font-weight:bold; margin-left:4px;}
.ssBtn {padding:5px 10px; border:1px solid #2f5866; border-radius:3px; background:#fff; color:#23404a; font-weight:bold; cursor:pointer; font-size:13px;}
.ssBtnDark {background:#2f5866; color:#fff;}
.ssChip {padding:3px 9px; border:1px solid #9fb8bd; border-radius:3px; background:#fff; color:#23404a; font-weight:bold; cursor:pointer; font-size:13px; margin:2px 4px 2px 0;}
.ssChip.on {background:#2f5866; border-color:#2f5866; color:#fff;}
.ssChip:disabled {background:#e6ecee; border-color:#d0dadd; color:#a9b8bc; cursor:not-allowed;}
.ssPanel {position:absolute; left:0; right:0; top:100%; z-index:10; background:#eef5f6; border:1px solid #2f5866; border-radius:4px; box-shadow:0 4px 14px rgba(0,0,0,.25); max-height:70vh; display:flex; flex-direction:column;}
.ssPanelBody {overflow-y:auto; padding:10px 14px;}
.ssSection {border-bottom:1px solid #c8d8db; padding:8px 0;}
.ssSection:last-child {border-bottom:none;}
.ssSectionTitle {font-weight:bold; margin-bottom:4px;}
.ssGroup {display:flex; align-items:center; flex-wrap:wrap;}
.ssGroupLabel {width:95px; font-size:12px; color:#4b6870;}
.ssPanelFoot {display:flex; align-items:center; gap:10px; border-top:1px solid #c8d8db; padding:8px 14px;}
.ssPanelFoot .ssSpacer {flex:1;}
.ssBarMain {display:flex; align-items:flex-start; gap:12px;}
.ssBarLeft {flex:1; min-width:0;}
.ssBarSide {display:flex; flex-direction:column; gap:4px; align-items:flex-end; white-space:nowrap;}
.ssBarSide .ssSideRow {display:flex; align-items:center; gap:6px;}
.ssBarSide .ssTitleText {width:160px;}
.ssHint {color:#4b6870; margin-top:30px;}
.aucWarn {color:#8a4b00; background:#fff4d9; border:1px solid #e0b860; border-radius:4px; padding:6px 12px; margin:8px auto; max-width:1100px; font-size:12px;}
.aucStats {display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:16px; background:#f4f9fa; border:1px solid #9fb8bd; border-radius:4px; padding:8px 14px; margin:8px auto; max-width:1100px; font-size:13px; color:#23404a;}
.aucStats strong {color:#163038;}
.aucMeta {font-size:12px; color:#4b6870; margin:4px 0;}
.aucTable {min-width:860px;}
.aucTable th:nth-child(1) {width:95px; color:blue; text-decoration:underline; cursor:pointer;}
.aucTable td:nth-child(1) {text-align:center;}
.aucTable th:nth-child(2) {width:115px;}
.aucTable td:nth-child(2) {text-align:center;}
.aucTable th:nth-child(3) {width:34%;}
.aucTable td:nth-child(3) {text-align:left;}
.aucTable th:nth-child(4) {width:36%;}
.aucTable td:nth-child(4) {text-align:left;}
.aucTable th:nth-child(5) {width:110px; color:blue; text-decoration:underline; cursor:pointer;}
.aucTable td:nth-child(5) {text-align:right; font-weight:bold;}
.aucFloor {color:#6b4c10;}
.aucSrc {display:inline-block; padding:1px 6px; border-radius:3px; background:#d7e7eb; color:#23404a; font-size:11px; font-weight:bold;}
.aucPager {margin:14px 0 28px 0; display:flex; align-items:center; justify-content:center; gap:10px; font-size:13px; color:#23404a;}
`;
  doc.head.appendChild(doc.createElement('style')).innerHTML = aucCss;

  var matchCountEls = [];
  var filterSyncers = [];
  var chipRegistry = [];
  var lastMatchedRows = null;
  var lastWarnings = [];
  var lastSourceSummary = '';
  var activeRequestSeq = 0;

  function mk(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function updateMatchCount(n) {
    matchCountEls.forEach(function(span) { span.textContent = tl('{0} match', n); });
  }
  function addText(row, cls, field, placeholder) {
    var box = row.appendChild(mk('input', cls));
    box.type = 'text';
    box.placeholder = placeholder;
    box.value = aucState[field];
    box.addEventListener('input', function() { aucState[field] = box.value; });
    box.addEventListener('keydown', function(e) { if (e.key === 'Enter') runAuctionSearchFromBar(); });
    filterSyncers.push(function() { box.value = aucState[field]; });
    return box;
  }
  function addSelect(row, field, options, onChange) {
    var sel = row.appendChild(mk('select'));
    options.forEach(function(o) {
      var opt = sel.appendChild(mk('option', '', o[1]));
      opt.value = o[0];
    });
    sel.value = aucState[field];
    sel.addEventListener('change', function() {
      aucState[field] = sel.value;
      if (onChange) onChange(sel.value);
    });
    filterSyncers.push(function() { sel.value = aucState[field]; });
    return sel;
  }
  function addChip(container, label, mapName, key) {
    var chip = container.appendChild(mk('button', 'ssChip', label));
    function sync() {
      chip.className = aucState[mapName][key] ? 'ssChip on' : 'ssChip';
    }
    chip.addEventListener('click', function() {
      if (chip.disabled) return;
      aucState[mapName][key] = !aucState[mapName][key];
      chipRegistry.forEach(function(entry) {
        if (entry.mapName === mapName && entry.key === key) {
          entry.chip.className = aucState[mapName][key] ? 'ssChip on' : 'ssChip';
        }
      });
      refreshAucChips();
      updateAucFilterLabel();
    });
    filterSyncers.push(sync);
    chipRegistry.push({ chip: chip, mapName: mapName, key: key });
    sync();
  }
  function refreshAucChips() {
    for (var round = 0; round < 10; round++) {
      var picks = JSON.parse(JSON.stringify(aucState));
      var changed = false;
      chipRegistry.forEach(function(entry) {
        var ok = isChipAvailable(picks, entry.mapName, entry.key);
        entry.chip.disabled = !ok;
        if (!ok && aucState[entry.mapName][entry.key]) {
          aucState[entry.mapName][entry.key] = false;
          entry.chip.className = 'ssChip';
          changed = true;
        }
      });
      if (!changed) break;
    }
  }
  var aucWorldSel = null;
  function applyAuctionBoard(boardKey, shouldReSearch) {
    var normalized = (boardKey === '77' || boardKey === '90') ? boardKey : 'all';
    var nextWorld = auctionBoardToWorld(normalized);
    aucState.world = nextWorld;
    if (aucWorldSel) aucWorldSel.value = nextWorld;
    renderAuctionBoardSelection(normalized);
    updateAucTabTitle();
    try {
      w.history.replaceState(null, doc.title, auctionHistoryUrl(null, normalized));
    } catch (e) {}
    // barSearch.disabled: the first online search is still pending, so there are no rows yet
    if (shouldReSearch && (lastMatchedRows !== null || barSearch.disabled)) {
      runAuctionSearch();
    }
  }
  Object.keys(aucBoardLinks).forEach(function(bKey) {
    var el = aucBoardLinks[bKey];
    if (!el) return;
    el.addEventListener('click', function(e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      if (bKey === auctionBoard) return;
      applyAuctionBoard(bKey, true);
    });
  });

  function clearAucFilter() {
    aucState.quality = '';
    aucState.priceMin = '';
    aucState.priceMax = '';
    aucState.world = '';
    aucState.source = '';
    aucState.days = '';
    aucState.dateFrom = '';
    aucState.dateTo = '';
    aucState.threadTitle = '';
    aucState.cats = {};
    aucState.types = {};
    aucState.slots = {};
    aucState.prefixes = {};
    aucState.suffixes = {};
    filterSyncers.forEach(function(fn) { fn(); });
    refreshAucChips();
    updateAucFilterLabel();
    applyAuctionBoard('all', false);
  }

  var filterBar = doc.body.appendChild(mk('div', 'ssBar'));
  var barMain = filterBar.appendChild(mk('div', 'ssBarMain'));
  var barLeft = barMain.appendChild(mk('div', 'ssBarLeft'));

  var row1 = barLeft.appendChild(mk('div', 'ssBarRow'));
  addText(row1, 'ssKeyword', 'keyword', tl('Keyword, e.g. pha elem'));
  var reLabel = row1.appendChild(mk('label'));
  reLabel.title = tl('Use regular expression in the keyword box');
  var reCbox = reLabel.appendChild(mk('input'));
  reCbox.type = 'checkbox';
  reCbox.checked = aucState.useRE;
  reCbox.addEventListener('change', function() { aucState.useRE = reCbox.checked; });
  filterSyncers.push(function() { reCbox.checked = aucState.useRE; });
  reLabel.appendChild(doc.createTextNode('RegEx'));
  var helpBtn = row1.appendChild(mk('button', 'ssBtn', '?'));
  helpBtn.title = tl('Keyword syntax and examples');
  var helpPanel = filterBar.appendChild(buildSyntaxHelp(doc));
  helpBtn.addEventListener('click', function() {
    helpPanel.style.display = helpPanel.style.display === 'none' ? 'block' : 'none';
  });
  var filterToggle = row1.appendChild(mk('button', 'ssBtn ssBtnDark'));
  addSelect(row1, 'quality', [['', tl('All qualities')]].concat(EQUIP_QUALITIES.map(function(q) { return [q, tl(q)]; })), null);
  row1.appendChild(mk('span', 'ssLbl', tl('Price')));
  addText(row1, 'ssNum', 'priceMin', tl('min'));
  row1.appendChild(mk('span', '', '–'));
  addText(row1, 'ssNum', 'priceMax', tl('max'));
  aucWorldSel = addSelect(row1, 'world', [
    ['', tl('All worlds')],
    ['main', tl('Main')],
    ['isekai', tl('Isekai')]
  ], function(val) {
    applyAuctionBoard(worldToAuctionBoard(val), false);
  });
  var aucSourceSel = addSelect(row1, 'source', [
    ['', tl('All sources')],
    ['sirius', AUCTION_SOURCE_LABELS.sirius],
    ['lisieuxing', AUCTION_SOURCE_LABELS.lisieuxing],
    ['ngnlayy', AUCTION_SOURCE_LABELS.ngnlayy],
    ['hvea', AUCTION_SOURCE_LABELS.hvea],
    ['super', AUCTION_SOURCE_LABELS.super],
    ['kedama', AUCTION_SOURCE_LABELS.kedama],
    ['misc', AUCTION_SOURCE_LABELS.misc],
    ['forum', AUCTION_SOURCE_LABELS.forum]
  ], null);

  function syncCustomSourcesFromDb(threads) {
    if (!Array.isArray(threads)) return;
    var existing = {};
    [].slice.call(aucSourceSel.options).forEach(function(opt) { existing[opt.value] = true; });
    threads.forEach(function(t) {
      var s = t && t[0] ? String(t[0]).trim() : '';
      if (!s || existing[s]) return;
      existing[s] = true;
      var opt = aucSourceSel.appendChild(mk('option', '', AUCTION_SOURCE_LABELS[s] || s));
      opt.value = s;
    });
  }

  var row2 = barLeft.appendChild(mk('div', 'ssBarRow'));
  row2.appendChild(mk('span', 'ssLbl', tl('Date range')));
  var aucDateFromInput;
  var aucDateToInput;
  var aucDaysSel = addSelect(row2, 'days', [
    ['', tl('All time')],
    ['30', tl('Last 30 days')],
    ['90', tl('Last 90 days')],
    ['180', tl('Last 180 days')],
    ['365', tl('Last 1 year')],
    ['730', tl('Last 2 years')],
    ['custom', tl('Custom range')]
  ], function(val) {
    if (!val) {
      aucState.dateFrom = '';
      aucState.dateTo = '';
    } else if (val !== 'custom') {
      var n = parseInt(val, 10);
      if (!isNaN(n) && n > 0) {
        aucState.dateFrom = formatAuctionDate(Math.floor(Date.now() / 1000) - n * 86400);
        aucState.dateTo = '';
      }
    }
    if (aucDateFromInput) aucDateFromInput.value = aucState.dateFrom;
    if (aucDateToInput) aucDateToInput.value = aucState.dateTo;
  });
  function addDateInput(row, field, titleText) {
    var box = row.appendChild(mk('input'));
    box.type = 'date';
    box.title = titleText;
    box.value = aucState[field];
    box.addEventListener('change', function() {
      aucState[field] = box.value;
      aucState.days = (aucState.dateFrom || aucState.dateTo) ? 'custom' : '';
      aucDaysSel.value = aucState.days;
    });
    box.addEventListener('keydown', function(e) { if (e.key === 'Enter') runAuctionSearchFromBar(); });
    filterSyncers.push(function() { box.value = aucState[field]; });
    return box;
  }
  aucDateFromInput = addDateInput(row2, 'dateFrom', tl('Start date (UTC)'));
  row2.appendChild(mk('span', '', '–'));
  aucDateToInput = addDateInput(row2, 'dateTo', tl('End date (UTC)'));
  var aucSortSel = addSelect(row2, 'sort', [
    ['date-desc', tl('Sort: date (newest)')],
    ['date-asc', tl('Date: oldest first')],
    ['price-desc', tl('Price: high to low')],
    ['price-asc', tl('Price: low to high')],
    ['quality-desc', tl('Quality: high to low')]
  ], function() {
    if (lastMatchedRows) renderAuctionTable(lastMatchedRows, lastWarnings, lastSourceSummary);
  });
  var barClear = row2.appendChild(mk('button', 'ssBtn', tl('Clear filters')));
  barClear.addEventListener('click', clearAucFilter);
  var barSearch = row2.appendChild(mk('button', 'ssBtn ssBtnDark', tl('Search')));
  barSearch.title = tl('Search the database with the conditions above');
  barSearch.addEventListener('click', runAuctionSearchFromBar);
  // Opt-in Online Query toggle (default unchecked = local DB, zero API calls; SMS-USR-101)
  var onlineLabel = row2.appendChild(mk('label'));
  onlineLabel.style.cssText = 'display:inline-flex; align-items:center; gap:3px; margin-left:4px; cursor:pointer; font-weight:bold;';
  onlineLabel.title = tl('Default: search the local Auction History DB (zero API calls). Tick to query live APIs directly.');
  var onlineCbox = onlineLabel.appendChild(mk('input'));
  onlineCbox.type = 'checkbox';
  onlineCbox.checked = aucState.onlineQuery;
  onlineCbox.addEventListener('change', function() { aucState.onlineQuery = onlineCbox.checked; });
  filterSyncers.push(function() { onlineCbox.checked = aucState.onlineQuery; });
  onlineLabel.appendChild(doc.createTextNode(tl('Online Query')));
  var barCount = row2.appendChild(mk('b', 'ssLbl'));
  matchCountEls.push(barCount);

  var barSide = barMain.appendChild(mk('div', 'ssBarSide'));
  var sideRow1 = barSide.appendChild(mk('div', 'ssSideRow'));
  var aucUpdateBtn = sideRow1.appendChild(mk('button', 'ssBtn'));
  aucUpdateBtn.title = tl('Click to download the compressed Auction History database from GitHub Releases');
  aucUpdateBtn.addEventListener('click', function() { updateAuctionHistoryDatabase(); });
  var aucImportInput = sideRow1.appendChild(mk('input'));
  aucImportInput.type = 'file';
  aucImportInput.accept = '.json,.gz,application/json,application/gzip';
  aucImportInput.style.display = 'none';
  var aucImportBtn = sideRow1.appendChild(mk('button', 'ssBtn', tl('Import DB')));
  aucImportBtn.title = tl('Import a local SmartSearch_auction.json or .json.gz file into browser IndexedDB');
  aucImportBtn.addEventListener('click', function() {
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    aucImportInput.value = '';
    aucImportInput.click();
  });
  aucImportInput.addEventListener('change', async function() {
    var file = aucImportInput.files && aucImportInput.files[0];
    if (!file) return;
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    try {
      var buf = await file.arrayBuffer();
      var bytes = new Uint8Array(buf);
      var isGzip = (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) || /\.gz$/i.test(file.name || '');
      var text;
      if (isGzip) {
        if (!canGunzip()) {
          throw new Error(tl('Browser does not support gzip decompression; please import the plain .json file.'));
        }
        text = await gunzipToText(buf);
      } else {
        text = new TextDecoder('utf-8').decode(bytes);
      }
      var parsed = JSON.parse(text);
      if (!parsed || parsed.key !== 'auction' || !Array.isArray(parsed.threads) || !Array.isArray(parsed.records)) {
        throw new Error(tl('Invalid payload in {0}', file.name || 'SmartSearch_auction.json'));
      }
      var importedVer = String(parsed.version || formatTimestampVersion(new Date()));
      await new Promise(function(resolve, reject) {
        auctionDbSet({ version: importedVer, threads: parsed.threads, records: parsed.records }, resolve, reject);
      });
      var latestSettings = loadSettings();
      if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
      latestSettings.forumVersions.AUC = importedVer;
      saveSettings(latestSettings);
      settings = latestSettings;
      auctionDbCache = null;
      refreshAucDbControls(tl('Imported ✓ ({0} records)', parsed.records.length));
      if (!aucState.onlineQuery) runAuctionSearch();
    } catch (importErr) {
      refreshAucDbControls(tl('Import failed: {0}', importErr && importErr.message ? importErr.message : String(importErr)));
    }
  });
  var aucDeleteBtn = sideRow1.appendChild(mk('button', 'ssBtn', tl('Delete')));
  aucDeleteBtn.addEventListener('click', function() {
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    if (!confirm(tl('This will delete the {0} ({1}) Database in the browser.\nOther forum boards will NOT be affected.\nAre you sure?', tl('Auction History'), AUCTION_DB_NAME))) {
      return;
    }
    auctionDbDelete(function() {
      var latestSettings = loadSettings();
      if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
      latestSettings.forumVersions.AUC = '';
      saveSettings(latestSettings);
      settings = latestSettings;
      auctionDbCache = null;
      refreshAucDbControls(tl('Database deleted'));
      if (lastMatchedRows && !aucState.onlineQuery) runAuctionSearch();
    }, function(err) {
      refreshAucDbControls(err.message);
    });
  });
  var aucSettingsBtn = sideRow1.appendChild(mk('button', 'ssBtn', tl('⚙️ Settings')));
  aucSettingsBtn.addEventListener('click', function() { openSettingsModal(); });
  var sideRow2 = barSide.appendChild(mk('div', 'ssSideRow'));
  sideRow2.appendChild(mk('span', '', tl('Thread title')));
  addText(sideRow2, 'ssTitleText', 'threadTitle', tl('Filter thread title...'));
  var aucStatusEl = barSide.appendChild(mk('div', 'aucMeta'));

  function refreshAucDbControls(statusMsg) {
    var curVer = (settings.forumVersions && settings.forumVersions.AUC) || '';
    aucUpdateBtn.textContent = tl('Update Auction DB ({0})', curVer ? 'v' + formatVersionLabel(curVer) : tl('not downloaded'));
    if (statusMsg !== undefined) aucStatusEl.textContent = statusMsg;
  }
  refreshAucDbControls('');
  aucUiControls = {
    updateBtn: aucUpdateBtn,
    refresh: refreshAucDbControls,
    setStatus: function(msg) { aucStatusEl.textContent = msg || ''; },
    onUpdated: function() {
      auctionDbCache = null;
      if (!aucState.onlineQuery) runAuctionSearch();
    }
  };

  // Collapsible Equipment filter panel (name-derived fields enabled; Primary attributes shown locked/disabled)
  var filterPanel = filterBar.appendChild(mk('div', 'ssPanel'));
  filterPanel.style.display = 'none';
  var panelBody = filterPanel.appendChild(mk('div', 'ssPanelBody'));
  function addSec(title) {
    var sec = panelBody.appendChild(mk('div', 'ssSection'));
    sec.appendChild(mk('div', 'ssSectionTitle', title));
    return sec;
  }
  function addGrp(sec, label) {
    var group = sec.appendChild(mk('div', 'ssGroup'));
    group.appendChild(mk('span', 'ssGroupLabel', label));
    return group;
  }
  var catSec = addSec(tl('Category'));
  var catRow = catSec.appendChild(mk('div', 'ssGroup'));
  EQUIP_CATEGORIES.forEach(function(c) { addChip(catRow, tl(c.label), 'cats', c.key); });
  var typeSec = addSec(tl('Type'));
  EQUIP_CATEGORIES.forEach(function(c) {
    var g = addGrp(typeSec, tl(c.label));
    c.types.forEach(function(t) { addChip(g, tl(t), 'types', t); });
  });
  var preSec = addSec(tl('Prefix'));
  EQUIP_PREFIX_GROUPS.forEach(function(pg) {
    var g = addGrp(preSec, tl(pg.label));
    pg.items.forEach(function(p) { addChip(g, tl(p), 'prefixes', p); });
  });
  addChip(addGrp(preSec, ''), tl('No prefix'), 'prefixes', EQUIP_NONE);
  var sufSec = addSec(tl('Suffix'));
  EQUIP_SUFFIX_GROUPS.forEach(function(sg) {
    var g = addGrp(sufSec, tl(sg.label));
    sg.items.forEach(function(sx) { addChip(g, tl(sx), 'suffixes', sx); });
  });
  addChip(addGrp(sufSec, ''), tl('No suffix'), 'suffixes', EQUIP_NONE);
  var slotSec = addSec(tl('Slot'));
  var slotRow = slotSec.appendChild(mk('div', 'ssGroup'));
  EQUIP_SLOTS.forEach(function(sl) { addChip(slotRow, tl(sl.label), 'slots', sl.label); });
  var statsSec = addSec(tl('Primary attributes (must have all picked)'));
  statsSec.style.color = '#8a9ca1';
  var statsUnavailableNote = tl('Not available in Auction History (equipment stats are not stored)');
  var statsRow = statsSec.appendChild(mk('div', 'ssGroup'));
  statsRow.title = statsUnavailableNote;
  EQUIP_PRIMARY_STATS.forEach(function(st) {
    var lockedChip = statsRow.appendChild(mk('button', 'ssChip', st));
    lockedChip.type = 'button';
    lockedChip.disabled = true;
    lockedChip.title = statsUnavailableNote;
  });
  var statsHint = statsRow.appendChild(mk('span', '', statsUnavailableNote));
  statsHint.style.cssText = 'font-size:12px; color:#7a9096; margin-left:6px;';

  var panelFoot = filterPanel.appendChild(mk('div', 'ssPanelFoot'));
  matchCountEls.push(panelFoot.appendChild(mk('b')));
  panelFoot.appendChild(mk('span', '', tl('Several in one section = any of them; different sections must all match')));
  panelFoot.appendChild(mk('span', 'ssSpacer'));
  var panelClear = panelFoot.appendChild(mk('button', 'ssBtn', tl('Clear filters')));
  panelClear.addEventListener('click', clearAucFilter);
  var panelDone = panelFoot.appendChild(mk('button', 'ssBtn', tl('Done')));
  var panelSearch = panelFoot.appendChild(mk('button', 'ssBtn ssBtnDark', tl('Search')));
  panelSearch.addEventListener('click', runAuctionSearchFromBar);

  function updateAucFilterLabel() {
    var picks = 0;
    ['cats', 'types', 'slots', 'prefixes', 'suffixes'].forEach(function(m) {
      Object.keys(aucState[m]).forEach(function(k) { if (aucState[m][k]) picks++; });
    });
    filterToggle.textContent = tl('Equipment filter') + (picks ? ' (' + picks + ')' : '') + (filterPanel.style.display === 'none' ? ' ▾' : ' ▴');
  }
  filterToggle.addEventListener('click', function() {
    filterPanel.style.display = filterPanel.style.display === 'none' ? 'flex' : 'none';
    updateAucFilterLabel();
  });
  panelDone.addEventListener('click', function() {
    filterPanel.style.display = 'none';
    updateAucFilterLabel();
  });
  refreshAucChips();
  updateAucFilterLabel();

  var resultsDiv = doc.body.appendChild(mk('div'));
  function showMessage(text, isError) {
    resultsDiv.innerHTML = '';
    var h = resultsDiv.appendChild(mk('h3', isError ? '' : 'ssHint', text));
    if (!isError) return;
    h.style.color = 'red';
    matchCountEls.forEach(function(span) { span.textContent = ''; }); // not the previous search's count (SMS-USR-108)
    lastMatchedRows = null; // changing the sort must not bring the previous results back
  }

  var descMemo = {};
  function getEquipDescByName(name) {
    if (!Object.prototype.hasOwnProperty.call(descMemo, name)) {
      descMemo[name] = describeEquip({ name: name });
    }
    return descMemo[name];
  }

  function sortMatchedRows(rows, mode) {
    var copy = rows.slice();
    copy.sort(function(a, b) {
      if (mode === 'date-asc') return (a.ts - b.ts) || (b.price - a.price);
      if (mode === 'price-desc') return (b.price - a.price) || (b.ts - a.ts);
      if (mode === 'price-asc') return (a.price - b.price) || (b.ts - a.ts);
      if (mode === 'quality-desc') {
        var da = getEquipDescByName(a.name);
        var db = getEquipDescByName(b.name);
        var qa = da ? EQUIP_QUALITIES.indexOf(da.quality) : -1;
        var qb = db ? EQUIP_QUALITIES.indexOf(db.quality) : -1;
        var va = qa === -1 ? -1 : EQUIP_QUALITIES.length - qa;
        var vb = qb === -1 ? -1 : EQUIP_QUALITIES.length - qb;
        return (vb - va) || (b.ts - a.ts);
      }
      return (b.ts - a.ts) || (b.price - a.price);
    });
    return copy;
  }

  function renderAuctionTable(matched, warnings, sourceSummary) {
    lastMatchedRows = matched;
    lastWarnings = warnings || [];
    lastSourceSummary = sourceSummary || '';
    var sorted = sortMatchedRows(matched, aucState.sort);
    resultsDiv.innerHTML = '';
    updateMatchCount(sorted.length);

    if (lastWarnings.length) {
      resultsDiv.appendChild(mk('div', 'aucWarn', tl('Some sources failed: {0}', lastWarnings.join(', '))));
    }
    if (lastSourceSummary) {
      resultsDiv.appendChild(mk('div', 'aucMeta', lastSourceSummary));
    }
    if (!sorted.length) {
      resultsDiv.appendChild(mk('div', 'ssHint', tl('No matching auction records.')));
      return;
    }

    var st = computeAuctionStats(sorted);
    var statsBar = resultsDiv.appendChild(mk('div', 'aucStats'));
    var countSpan = statsBar.appendChild(mk('span'));
    countSpan.innerHTML = '<strong>' + escapeHtml(tl('{0} results', st.count)) + '</strong>';
    if (st.finalCount > 0) {
      var medSpan = statsBar.appendChild(mk('span'));
      medSpan.innerHTML = escapeHtml(tl('Median')) + ': <strong>' + escapeHtml(formatCredits(st.median)) + '</strong>';
      var iqrSpan = statsBar.appendChild(mk('span'));
      iqrSpan.innerHTML = 'P25–P75: <strong>' + escapeHtml(formatCredits(st.p25)) + ' – ' + escapeHtml(formatCredits(st.p75)) + '</strong>';
      var mmSpan = statsBar.appendChild(mk('span'));
      mmSpan.innerHTML = escapeHtml(tl('Min–Max')) + ': <strong>' + escapeHtml(formatCredits(st.min)) + ' – ' + escapeHtml(formatCredits(st.max)) + '</strong>';
      if (st.latestPrice !== null) {
        var latSpan = statsBar.appendChild(mk('span'));
        latSpan.innerHTML = escapeHtml(tl('Latest')) + ': <strong>' + escapeHtml(formatCredits(st.latestPrice)) + '</strong> (' + escapeHtml(formatAuctionDate(st.latestTs)) + ')';
      }
    }
    if (st.floorCount > 0) {
      var flSpan = statsBar.appendChild(mk('span', 'aucFloor', tl('(+{0} sealed-bid floor ≥ excluded from median)', st.floorCount)));
      flSpan.title = tl('Sealed-bid floor price ≥ (2nd-highest valid bid or solo-bid start price; excluded from median)');
    }

    var table = resultsDiv.appendChild(mk('table', 'aucTable'));
    var thead = table.appendChild(doc.createElement('thead'));
    thead.innerHTML = '<tr><th>' + escapeHtml(tl('Date')) + '</th><th>' + escapeHtml(tl('Source')) + '</th><th>' + escapeHtml(tl('Thread')) +
      '</th><th>' + escapeHtml(tl('Equipment')) + '</th><th>' + escapeHtml(tl('Price')) + '</th></tr>';
    thead.children[0].children[0].addEventListener('click', function() {
      aucState.sort = aucState.sort === 'date-desc' ? 'date-asc' : 'date-desc';
      aucSortSel.value = aucState.sort;
      renderAuctionTable(matched, lastWarnings, lastSourceSummary);
    });
    thead.children[0].children[4].addEventListener('click', function() {
      aucState.sort = aucState.sort === 'price-desc' ? 'price-asc' : 'price-desc';
      aucSortSel.value = aucState.sort;
      renderAuctionTable(matched, lastWarnings, lastSourceSummary);
    });

    var tbody = table.appendChild(doc.createElement('tbody'));
    var BATCH_SIZE = 500;
    var rendered = 0;

    function appendBatch(limit) {
      var frag = doc.createDocumentFragment();
      var end = Math.min(sorted.length, limit);
      for (var i = rendered; i < end; i++) {
        var r = sorted[i];
        var tr = doc.createElement('tr');
        tr.appendChild(doc.createElement('td')).textContent = formatAuctionDate(r.ts);

        var srcTd = tr.appendChild(doc.createElement('td'));
        srcTd.appendChild(mk('span', 'aucSrc', AUCTION_SOURCE_LABELS[r.src] || r.src));

        var threadTd = tr.appendChild(doc.createElement('td'));
        var modeLabel = formatAuctionPricingMode(r.pricingMode);
        threadTd.title = modeLabel ? (r.threadName + ' — ' + modeLabel) : r.threadName;
        if (r.threadUrl && isAllowedForumUrl(r.threadUrl)) {
          var ta = doc.createElement('a');
          ta.href = r.threadUrl;
          ta.target = '_blank';
          ta.textContent = r.threadName || r.threadUrl;
          ta.onclick = linkClickPopup;
          threadTd.appendChild(ta);
        } else {
          threadTd.textContent = r.threadName;
        }

        var eqTd = tr.appendChild(doc.createElement('td'));
        eqTd.title = r.name;
        var eqHref = auctionEquipUrl(r.eid, r.key, r.isIsekai);
        if (isAllowedHvUrl(eqHref)) {
          var ea = doc.createElement('a');
          ea.href = eqHref;
          ea.target = '_blank';
          ea.dataset.windowFlags = 'popup,width=450,height=520';
          ea.textContent = r.name;
          ea.onclick = linkClickPopup;
          eqTd.appendChild(ea);
        } else {
          eqTd.textContent = r.name;
        }

        var priceTd = tr.appendChild(doc.createElement('td'));
        var priceLabel = formatCredits(r.price);
        if (r.priceKind === 's') {
          priceTd.className = 'aucFloor';
          priceTd.textContent = '≥ ' + priceLabel;
          priceTd.title = Number(r.price).toLocaleString() + 'c — ' + (
            r.floorBasis === 'start'
              ? tl('Starting price (solo-bid floor ≥) from a first-price sealed-bid auction')
              : tl('2nd-highest valid bid (floor price ≥) from a first-price sealed-bid auction')
          );
        } else {
          priceTd.textContent = priceLabel;
          if (r.pricingMode === 'SECOND_PRICE') {
            priceTd.title = Number(r.price).toLocaleString() + 'c — ' + tl('Second-price (Vickrey) sealed-bid auction: exact price paid');
          } else if (r.pricingMode === 'FIRST_PRICE_DISCLOSED') {
            priceTd.title = Number(r.price).toLocaleString() + 'c — ' + tl('First-price disclosed sealed-bid auction: exact price paid');
          } else {
            priceTd.title = Number(r.price).toLocaleString() + 'c';
          }
        }
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);
      rendered = end;
      updatePager();
    }

    var pagerDiv = resultsDiv.appendChild(mk('div', 'aucPager'));
    function updatePager() {
      pagerDiv.innerHTML = '';
      if (rendered >= sorted.length) return;
      pagerDiv.appendChild(mk('span', '', tl('Showing {0} of {1} results', rendered, sorted.length)));
      var moreBtn = pagerDiv.appendChild(mk('button', 'ssBtn', tl('Load more (+{0})', Math.min(BATCH_SIZE, sorted.length - rendered))));
      moreBtn.addEventListener('click', function() { appendBatch(rendered + BATCH_SIZE); });
      var allBtn = pagerDiv.appendChild(mk('button', 'ssBtn', tl('Show all ({0})', sorted.length)));
      allBtn.addEventListener('click', function() { appendBatch(sorted.length); });
    }

    appendBatch(BATCH_SIZE);
  }

  async function runAuctionSearch() {
    // Every search, local or online, supersedes a pending one: a late online reply must not overwrite newer results
    var reqSeq = ++activeRequestSeq;
    barSearch.disabled = false;
    panelSearch.disabled = false;
    var q = String(aucState.keyword || '').trim();
    if (q.length > 0 && q.length < 3) {
      showMessage(tl('Keyword is too short: use at least 3 characters, or leave it empty'), true);
      return;
    }
    var rangeError = rangeInputError(aucState);
    if (rangeError) {
      showMessage(rangeError, true);
      return;
    }
    var matcher = null;
    try {
      matcher = buildKeywordMatcher(q, aucState.useRE === true);
    } catch (regexErr) {
      showMessage(tl('Invalid regular expression: {0}', regexErr && regexErr.message ? regexErr.message : String(regexErr)), true);
      return;
    }

    var f = JSON.parse(JSON.stringify(aucState));
    var nowSec = Math.floor(Date.now() / 1000);
    var dateBounds = computeAuctionDateBounds(f, nowSec);
    if (dateBounds.invalidOrder) {
      showMessage(tl('Start date cannot be after end date'), true);
      return;
    }
    var minTs = dateBounds.minTs;
    var maxTs = dateBounds.maxTs;

    // Default track: search local compressed IndexedDB (zero external API calls; SMS-USR-101)
    if (!f.onlineQuery) {
      if (inProgress !== false || isUpdatingDb) {
        showMessage(tl('Another transaction is in progress, please wait and press Search again'), true);
        return;
      }
      updateAucTabTitle();
      showMessage(tl('Searching...'), false);
      updateMatchCount('…');

      function filterLocalAuctionDb(dbObj) {
        auctionDbCache = dbObj;
        var threads = Array.isArray(dbObj.threads) ? dbObj.threads : [];
        var records = Array.isArray(dbObj.records) ? dbObj.records : [];
        syncCustomSourcesFromDb(threads);
        if (!records.length) {
          lastMatchedRows = null;
          updateMatchCount(0);
          showMessage(tl('Auction History DB is not downloaded yet. Click "Update Auction DB" above to download, or tick "Online Query" to search live APIs.'), false);
          return;
        }
        var needEquipFilter = equipFilterIsActive(f);
        var titleSub = String(f.threadTitle || '').trim().toLowerCase();
        var matched = [];
        var countsBySrc = {};

        for (var i = 0; i < records.length; i++) {
          var rec = records[i];
          var t = threads[rec[0]];
          if (!t) continue;
          var src = t[0] || '';
          var threadName = t[1] || '';
          var threadUrl = t[2] || '';
          var ts = Number(t[3]) || 0;
          var pricingMode = String(t[4] || '').trim().toUpperCase();
          var name = rec[1] || '';
          var eid = rec[2];
          var key = rec[3] || '';
          var isIsekai = !!rec[4];
          var price = Number(rec[5]) || 0;
          var priceKind = rec[6] || 'f';
          var floorBasis = priceKind === 's' ? (rec[7] === 'r' ? 'start' : 'second') : '';

          if (minTs && ts < minTs) continue;
          if (maxTs && ts > maxTs) continue;
          if (f.source && src !== f.source) continue;
          if (f.world === 'main' && isIsekai) continue;
          if (f.world === 'isekai' && !isIsekai) continue;
          if (titleSub && threadName.toLowerCase().indexOf(titleSub) === -1) continue;
          if (matcher && !matcher(name)) continue;
          if (needEquipFilter && !matchEquipFilter(f, getEquipDescByName(name), price)) continue;

          matched.push({
            src: src,
            threadName: threadName,
            threadUrl: threadUrl,
            ts: ts,
            name: name,
            eid: eid,
            key: key,
            isIsekai: isIsekai,
            price: price,
            priceKind: priceKind,
            floorBasis: floorBasis,
            pricingMode: pricingMode
          });
          countsBySrc[src] = (countsBySrc[src] || 0) + 1;
        }
        var srcOrder = ['sirius', 'lisieuxing', 'ngnlayy', 'hvea', 'super', 'kedama', 'misc', 'forum'];
        Object.keys(countsBySrc).forEach(function(s) {
          if (srcOrder.indexOf(s) === -1) srcOrder.push(s);
        });
        var srcParts = srcOrder.filter(function(s) { return countsBySrc[s] > 0; }).map(function(s) {
          return (AUCTION_SOURCE_LABELS[s] || s) + ': ' + countsBySrc[s];
        });
        var summary = tl('Local DB ({0} records, {1} threads)', records.length, threads.length) + (srcParts.length ? ' — ' + srcParts.join(' · ') : '');
        renderAuctionTable(matched, [], summary);
      }

      if (auctionDbCache && Array.isArray(auctionDbCache.records) && auctionDbCache.records.length) {
        filterLocalAuctionDb(auctionDbCache);
        return;
      }
      auctionDbGet(function(dbObj) {
        if (reqSeq === activeRequestSeq) filterLocalAuctionDb(dbObj);
      }, function(dbErr) {
        if (reqSeq !== activeRequestSeq) return;
        showMessage(tl('Failed to open IndexedDB for {0}: {1}', tl('Auction History'), dbErr && dbErr.message ? dbErr.message : tl('Database error')), true);
      });
      return;
    }

    // Opt-in Online Query track: call AmyBotV2 & OpenData live APIs directly
    if (f.source && LIVE_API_AUCTION_SOURCES.indexOf(f.source) === -1) {
      updateMatchCount(0);
      showMessage(tl('Forum Auction records are only available in Local DB mode. Untick "Online Query" to search them.'), true);
      return;
    }
    var candidateSources = f.source ? [f.source] : LIVE_API_AUCTION_SOURCES.slice();
    var activeSources = candidateSources.filter(function(src) {
      if (f.world === 'isekai' && AMYBOT_MAIN_ONLY_SOURCES[src]) return false;
      if (minTs > 0 && AMYBOT_SOURCE_MAX_TS[src] && minTs > AMYBOT_SOURCE_MAX_TS[src]) return false;
      if (maxTs > 0 && AMYBOT_SOURCE_MIN_TS[src] && maxTs < AMYBOT_SOURCE_MIN_TS[src]) return false;
      return true;
    });

    var planInfo = buildAmyBotQueryPlans(f, MAX_AMYBOT_SUBQUERIES);
    if (planInfo.impossible) {
      updateAucTabTitle();
      renderAuctionTable([], [], tl('Online Query (Live API)'));
      return;
    }

    if (isAuctionQueryTooBroad(f, activeSources, minTs, maxTs, nowSec, planInfo)) {
      if (planInfo.tooMany) {
        showMessage(tl('Too many Online Query combinations ({0}, max {1}): narrow Equipment filter / Date range, or untick "Online Query" to search the Local DB.', planInfo.needed, MAX_AMYBOT_SUBQUERIES), true);
      } else {
        showMessage(tl('Query is too broad for full history: enter a keyword, pick Quality / Equipment filter, or narrow Source / Date range.'), true);
      }
      return;
    }

    var amyBotPlans = (planInfo.plans && planInfo.plans.length) ? planInfo.plans : [[]];
    updateAucTabTitle();
    barSearch.disabled = true;
    panelSearch.disabled = true;
    showMessage(tl('Querying live APIs...'), false);
    updateMatchCount('…');

    try {
      var taskDescriptors = [];
      activeSources.forEach(function(src) {
        if (src === 'hvea') {
          taskDescriptors.push({
            src: src,
            run: function() {
              return fetchOpenDataRowsLive(f, minTs, maxTs).then(function(res) {
                return { src: src, rows: res.rows, partialWarnings: res.warnings };
              });
            }
          });
          return;
        }
        amyBotPlans.forEach(function(frags) {
          var url = buildAmyBotQueryUrl(AMYBOT_API_BASE, src, f, minTs, frags);
          taskDescriptors.push({
            src: src,
            run: function() {
              return fetchJsonCached(url, auctionApiCache, url).then(function(raw) {
                return { src: src, rows: normalizeAmyBotRows(src, raw, nowSec), partialWarnings: [] };
              });
            }
          });
        });
      });

      var totalTasks = taskDescriptors.length;
      var completedTasks = 0;
      var showProgress = totalTasks > activeSources.length;
      var taskFns = taskDescriptors.map(function(desc) {
        return function() {
          return desc.run().finally(function() {
            completedTasks++;
            if (showProgress && reqSeq === activeRequestSeq && completedTasks < totalTasks) {
              showMessage(tl('Querying live APIs ({0}/{1})...', completedTasks, totalTasks), false);
            }
          });
        };
      });

      var settled = await runWithConcurrency(taskFns, AMYBOT_QUERY_CONCURRENCY);
      if (reqSeq !== activeRequestSeq) return; // superseded by a newer search

      var perSource = {};
      activeSources.forEach(function(s) {
        perSource[s] = { total: 0, ok: 0, failed: 0, firstErr: '', partialWarnings: [], rows: [] };
      });
      for (var i = 0; i < settled.length; i++) {
        var sKey = taskDescriptors[i].src;
        var st = perSource[sKey];
        st.total++;
        if (settled[i].status === 'fulfilled') {
          st.ok++;
          var val = settled[i].value;
          st.rows = st.rows.concat(val.rows);
          if (val.partialWarnings && val.partialWarnings.length) {
            st.partialWarnings = st.partialWarnings.concat(val.partialWarnings);
          }
        } else {
          st.failed++;
          if (!st.firstErr) {
            st.firstErr = settled[i].reason && settled[i].reason.message ? settled[i].reason.message : String(settled[i].reason);
          }
        }
      }

      var allRows = [];
      var warnings = [];
      var succeededSources = 0;
      var countsBySrc = {};

      activeSources.forEach(function(srcName) {
        var label = AUCTION_SOURCE_LABELS[srcName] || srcName;
        var st = perSource[srcName];
        if (st.ok > 0) {
          succeededSources++;
          allRows = allRows.concat(st.rows);
          if (st.failed > 0) {
            warnings.push(label + ' (' + tl('{0}/{1} sub-queries failed: {2}', st.failed, st.total, st.firstErr) + ')');
          }
          if (st.partialWarnings.length) {
            warnings.push(label + ' (' + st.partialWarnings.join(', ') + ')');
          }
        } else if (st.total > 0) {
          warnings.push(label + ': ' + st.firstErr);
        }
      });

      if (activeSources.length > 0 && succeededSources === 0) {
        updateMatchCount(0);
        showMessage(tl('All sources failed: {0}', warnings.join(' | ')), true);
        return;
      }

      allRows = dedupeAuctionRows(allRows);
      var needEquipFilter = equipFilterIsActive(f);
      var titleSub = String(f.threadTitle || '').trim().toLowerCase();
      var matched = [];
      for (var j = 0; j < allRows.length; j++) {
        var row = allRows[j];
        if (minTs && row.ts < minTs) continue;
        if (maxTs && row.ts > maxTs) continue;
        if (f.world === 'main' && row.isIsekai) continue;
        if (f.world === 'isekai' && !row.isIsekai) continue;
        if (titleSub && row.threadName.toLowerCase().indexOf(titleSub) === -1) continue;
        if (matcher && !matcher(row.name)) continue;
        if (needEquipFilter && !matchEquipFilter(f, getEquipDescByName(row.name), row.price)) continue;
        matched.push(row);
        countsBySrc[row.src] = (countsBySrc[row.src] || 0) + 1;
      }

      var summaryParts = activeSources.filter(function(s) { return countsBySrc[s] > 0; }).map(function(s) {
        return (AUCTION_SOURCE_LABELS[s] || s) + ': ' + countsBySrc[s];
      });
      var hasAmyBotSource = activeSources.some(function(s) { return s !== 'hvea'; });
      var planNote = (hasAmyBotSource && amyBotPlans.length > 1) ? (' [' + tl('{0} sub-queries', amyBotPlans.length) + ']') : '';
      var onlineSummary = tl('Online Query (Live API)') + planNote + (summaryParts.length ? ' — ' + summaryParts.join(' · ') : '');
      renderAuctionTable(matched, warnings, onlineSummary);
    } finally {
      if (reqSeq === activeRequestSeq) {
        barSearch.disabled = false;
        panelSearch.disabled = false;
      }
    }
  }

  function runAuctionSearchFromBar() {
    filterPanel.style.display = 'none';
    updateAucFilterLabel();
    runAuctionSearch();
  }

  if (params.run === '1') {
    runAuctionSearch();
  } else {
    showMessage(tl('Set the conditions above, then press Search.'), false);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-Forum Cloud DB Update & Settings Bar Buttons (SMS-USR-020 ~ 040)
// ─────────────────────────────────────────────────────────────────────────────

// Database versions are UTC+8 timestamps (the backend's clock); players see UTC, like the game (SMS-USR-111)
function formatVersionLabel(v) {
  if (!/^\d{14}$/.test(v || '')) return v || tl('Not downloaded');
  var utc = new Date(Date.UTC(v.slice(0, 4), v.slice(4, 6) - 1, v.slice(6, 8), v.slice(8, 10) - 8, v.slice(10, 12)));
  return utc.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

// The database is only downloaded when the user clicks this button; its label shows the version in use (SMS-USR-021, 023)
var updateDbBtn = searchDiv.appendChild(document.createElement('button'));
updateDbBtn.style.marginLeft = '20px';
updateDbBtn.title = tl('Click to download the latest {0} database from GitHub Releases (skipped when already up to date)', forumLabel);
updateDbBtn.addEventListener('click', function() {
  updateCurrentForumDatabase();
});

function refreshDbButtonLabel() {
  var curVer = (settings.forumVersions && settings.forumVersions[forum]) || '';
  updateDbBtn.textContent = tl('Update Database ({0})', curVer ? 'v' + formatVersionLabel(curVer) : tl('not downloaded'));
}
refreshDbButtonLabel();

var settingsBtn = searchDiv.appendChild(document.createElement('button'));
settingsBtn.textContent = tl('⚙️ Settings');
settingsBtn.style.marginLeft = '10px';
settingsBtn.addEventListener('click', function() {
  openSettingsModal();
});

var statusSpan = searchDiv.appendChild(document.createElement('span'));
statusSpan.style.marginLeft = '12px';
statusSpan.style.fontSize = '12px';

function updateStatusSpan(extraMsg) {
  var modeLabel = settings.syncMode === 'full' ? tl('Full Rebuild') : tl('Incremental');
  statusSpan.textContent = tl('{0} DB [{1}]', forumLabel, modeLabel) + (extraMsg ? ' — ' + extraMsg : '');
}
updateStatusSpan();

function getForumAssetUrl(forumId) {
  var assetName = 'SmartSearch_' + forumId + '.json';
  if (settings.customBaseUrl && settings.customBaseUrl.trim()) {
    return settings.customBaseUrl.trim().replace(/\/+$/, '') + '/' + assetName;
  }
  var repo = (settings.githubRepo || DEFAULT_SETTINGS.githubRepo).trim();
  // GitHub's own "latest release" link: every combined release carries all boards (SMS-EXP-051, 043)
  return 'https://github.com/' + repo + '/releases/latest/download/' + assetName;
}

function getAuctionAssetUrl() {
  var assetName = 'SmartSearch_auction.json';
  if (settings.customBaseUrl && settings.customBaseUrl.trim()) {
    return settings.customBaseUrl.trim().replace(/\/+$/, '') + '/' + assetName;
  }
  var repo = (settings.githubRepo || DEFAULT_SETTINGS.githubRepo).trim();
  return 'https://github.com/' + repo + '/releases/latest/download/' + assetName;
}

// gzip copies of the board files (SMS-EXP-054) need the browser's DecompressionStream
function canGunzip() {
  return typeof DecompressionStream === 'function' && typeof Blob === 'function' && typeof Response === 'function';
}

async function gunzipToText(buffer) {
  var stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

function fetchJsonViaGM(url, gz) {
  return new Promise(function(resolve, reject) {
    var bustUrl = url + (url.indexOf('?') === -1 ? '?' : '&') + '_t=' + Date.now();
    if (typeof GM_xmlhttpRequest === 'function') {
      GM_xmlhttpRequest({
        method: 'GET',
        url: bustUrl,
        headers: { 'Accept': gz ? 'application/gzip, application/octet-stream' : 'application/json' },
        responseType: gz ? 'arraybuffer' : undefined,
        timeout: 30000,
        onload: function(resp) {
          if (resp.status >= 200 && resp.status < 300) {
            if (gz) {
              gunzipToText(resp.response).then(function(text) {
                resolve(JSON.parse(text));
              }).catch(function() {
                reject(new Error(tl('Invalid gzip JSON from {0}', url)));
              });
              return;
            }
            try {
              resolve(JSON.parse(resp.responseText));
            } catch (e) {
              reject(new Error(tl('Invalid JSON from {0}', url)));
            }
          } else {
            var httpErr = new Error(tl('HTTP {0} fetching {1}', resp.status, url));
            httpErr.status = resp.status;
            reject(httpErr);
          }
        },
        onerror: function() {
          reject(new Error(tl('Network error fetching {0}', url)));
        },
        ontimeout: function() {
          reject(new Error(tl('Timeout fetching {0}', url)));
        },
        onabort: function() {
          reject(new Error(tl('Aborted fetching {0}', url)));
        }
      });
    } else {
      fetch(bustUrl)
        .then(function(r) {
          if (!r.ok) {
            var e = new Error('HTTP ' + r.status);
            e.status = r.status;
            throw e;
          }
          return gz ? r.arrayBuffer().then(gunzipToText).then(JSON.parse) : r.json();
        })
        .then(resolve)
        .catch(reject);
    }
  });
}

async function fetchForumJsonWithRetry(url, gz) {
  try {
    return await fetchJsonViaGM(url, gz);
  } catch (err) {
    var status = err && err.status;
    if (status === 404 || (status >= 500 && status < 600)) {
      await new Promise(function(r) { setTimeout(r, 1500); });
      return await fetchJsonViaGM(url, gz);
    }
    throw err;
  }
}

// Download a board: the .json.gz copy when the source offers one, else (or if it fails) the plain .json (SMS-USR-076)
async function fetchForumBoard(source) {
  if (source.gzUrl) {
    try {
      return await fetchForumJsonWithRetry(source.gzUrl, true);
    } catch (gzErr) {
      console.warn('[SmartSearch] gzip download failed, falling back to plain JSON', gzErr);
    }
  }
  return await fetchForumJsonWithRetry(source.url, false);
}

// ── Download source (SMS-USR-084) ──
// No GitHub API: it allows 60 requests per hour per IP without a token, which players behind a shared IP use up.
// The latest release's manifest.json (a plain release download) gives each board's version; the board file
// comes from the same 'releases/latest/download/' link. A custom base URL serves manifest.json next to the boards.
function getManifestUrl() {
  if (settings.customBaseUrl && String(settings.customBaseUrl).trim()) {
    return String(settings.customBaseUrl).trim().replace(/\/+$/, '') + '/manifest.json';
  }
  var repo = normalizeGithubRepo(settings.githubRepo) || DEFAULT_SETTINGS.githubRepo;
  return 'https://github.com/' + repo + '/releases/latest/download/manifest.json';
}

async function fetchLatestManifest() {
  var manifest = await fetchJsonViaGM(getManifestUrl());
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error(tl('Invalid manifest.json'));
  return manifest;
}

// Returns { url, gzUrl ('' = plain JSON only), version (the board's version in the manifest, '' = unknown), via }
async function resolveForumDownloadSource(forumId) {
  var gzOk = canGunzip();
  var url = getForumAssetUrl(forumId);
  var via = (settings.customBaseUrl && String(settings.customBaseUrl).trim()) ? tl('custom base URL') : tl('latest release');
  var manifest = null;
  try {
    manifest = await fetchLatestManifest();
  } catch (manifestErr) {
    // Without the manifest the board file itself is downloaded; its own version decides (SMS-USR-071)
    console.warn('[SmartSearch] manifest.json unavailable, downloading the board directly', manifestErr);
    return { url: url, gzUrl: gzOk ? url + '.gz' : '', version: '', via: tl('{0} (no manifest)', via) };
  }
  var entry = manifest.forums && manifest.forums[String(forumId)];
  if (!entry || typeof entry !== 'object') {
    throw new Error(tl('{0} is not in the latest database release {1}', FORUM_LABELS[forumId] || forumId, manifest.version || ''));
  }
  var version = String(entry.version || manifest.version || '');
  return {
    url: url,
    gzUrl: gzOk && entry.asset_gz ? url + '.gz' : '',
    version: version,
    via: via + (manifest.version ? ' ' + formatVersionLabel(String(manifest.version)) : '')
  };
}

// The recorded version only counts while this browser still holds the data: clearing site data drops IndexedDB,
// but the version lives in the script manager's storage and survives (SMS-USR-084)
async function versionIfStored(version, readDb, hasData) {
  if (!version) return '';
  return hasData(await new Promise(readDb)) ? version : '';
}

async function updateCurrentForumDatabase() {
  if (inProgress !== false || isUpdatingDb) {
    updateStatusSpan(tl('Busy, please wait...'));
    return;
  }
  settings = loadSettings();
  isUpdatingDb = true;
  updateDbBtn.disabled = true;
  updateDbBtn.style.backgroundColor = '';
  updateDbBtn.style.color = '';
  updateDbBtn.textContent = tl('Downloading {0}...', forumLabel);
  var assetName = 'SmartSearch_' + forum + '.json';
  var dbReady = false; // new data, or data another tab downloaded: the results on this page may be older
  updateStatusSpan(tl('Downloading {0}...', assetName));

  try {
    // Only the current forum board, version from the latest release's manifest.json (SMS-USR-084)
    var source = await resolveForumDownloadSource(forum);
    var localVersion = await versionIfStored(settings.forumVersions && settings.forumVersions[forum], dbGet, function(obj) {
      return Object.keys(obj[forum] || {}).length > 0;
    });
    if (source.version && source.version === localVersion) {
      refreshDbButtonLabel();
      updateStatusSpan(tl('Already up to date ({0})', source.via));
      dbReady = true;
      return;
    }
    updateStatusSpan(tl('Downloading {0} from {1}...', assetName, source.via));
    var json = await fetchForumBoard(source);
    if (!json || !json.value || typeof json.value !== 'object' || Array.isArray(json.value)) {
      throw new Error(tl('Invalid payload in {0}', assetName));
    }
    if (String(json.key) !== String(forum)) {
      throw new Error(tl('Rejected {0}: file is for forum {1}, not {2}', assetName, FORUM_LABELS[json.key] || json.key, forumLabel));
    }
    // Fallback / mirror sources carry no version up front: the file's own version decides (no rewrite when equal)
    if (json.version && String(json.version) === localVersion) {
      refreshDbButtonLabel();
      updateStatusSpan(tl('Already up to date ({0})', source.via));
      dbReady = true;
      return;
    }
    var remoteThreadCount = Object.keys(json.value).length;
    // Remember the board's version from the manifest when known, so a carried-over board is not downloaded again (SMS-USR-084)
    var remoteVersion = String(source.version || json.version || formatTimestampVersion(new Date()));

    await new Promise(function(resolve, reject) {
      dbGet(function(obj) {
        if (!obj.ignored) obj.ignored = { threads: {}, posts: {} };
        if (!obj.savedEquips) obj.savedEquips = {};

        var localThreadCount = (obj[forum] && typeof obj[forum] === 'object' && !Array.isArray(obj[forum])) ? Object.keys(obj[forum]).length : 0;
        if (settings.syncMode === 'full' && remoteThreadCount === 0 && localThreadCount > 0) {
          reject(new Error(tl('Refusing empty cloud snapshot in Full Rebuild mode ({0} has 0 threads; keeping {1} local threads)', assetName, localThreadCount)));
          return;
        }

        if (settings.syncMode === 'full' || !obj[forum]) {
          // 完全重建 (Full Rebuild)：清空本版塊舊討論串與裝備快取，保留個人 ignored 黑名單 (SMS-USR-040)
          obj[forum] = {};
          obj.savedEquips = {};
        }
        Object.assign(obj[forum], json.value);
        if (json.savedEquips && typeof json.savedEquips === 'object' && !Array.isArray(json.savedEquips)) {
          Object.assign(obj.savedEquips, json.savedEquips);
        }

        dbSet(obj, function() {
          resolve();
        }, reject);
      }, reject);
    });

    var latestSettings = loadSettings();
    if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
    latestSettings.forumVersions[forum] = remoteVersion;
    saveSettings(latestSettings);
    settings = latestSettings;

    refreshDbButtonLabel();
    updateDbBtn.style.cssText = (isSearchPage ? '' : 'margin-left:20px; ') + 'background-color:#33cccc; color:black;';
    updateStatusSpan(tl('Update complete ✓ ({0} threads, {1})', Object.keys(json.value).length, source.via));
    dbReady = true;
  } catch (err) {
    console.error('[SmartSearch Update Error]', err);
    refreshDbButtonLabel();
    updateDbBtn.style.backgroundColor = '';
    updateDbBtn.style.color = '';
    updateStatusSpan(err && err.message ? err.message : tl('Update failed'));
  } finally {
    isUpdatingDb = false;
    updateDbBtn.disabled = false;
    if (dbReady && onForSaleDbChanged) onForSaleDbChanged();
  }
}

async function resolveAuctionDownloadSource() {
  var gzOk = canGunzip();
  var url = getAuctionAssetUrl();
  var via = (settings.customBaseUrl && String(settings.customBaseUrl).trim()) ? tl('custom base URL') : tl('latest release');
  var manifest = null;
  try {
    manifest = await fetchLatestManifest();
  } catch (manifestErr) {
    console.warn('[SmartSearch] manifest.json unavailable, downloading Auction History DB directly', manifestErr);
    return { url: url, gzUrl: gzOk ? url + '.gz' : '', version: '', via: tl('{0} (no manifest)', via) };
  }
  var entry = manifest.auction;
  if (!entry || typeof entry !== 'object') {
    throw new Error(tl('Auction History is not in the latest database release {0}', manifest.version || ''));
  }
  var remoteVer = String(entry.version || manifest.version || '');
  return {
    url: url,
    gzUrl: gzOk && entry.asset_gz ? url + '.gz' : '',
    version: remoteVer,
    via: via + (manifest.version ? ' ' + formatVersionLabel(String(manifest.version)) : '')
  };
}

async function updateAuctionHistoryDatabase() {
  if (inProgress !== false || isUpdatingDb) {
    if (aucUiControls) aucUiControls.setStatus(tl('Busy, please wait...'));
    return;
  }
  settings = loadSettings();
  isUpdatingDb = true;
  if (aucUiControls) {
    aucUiControls.updateBtn.disabled = true;
    aucUiControls.updateBtn.style.backgroundColor = '';
    aucUiControls.updateBtn.style.color = '';
    aucUiControls.updateBtn.textContent = tl('Downloading {0}...', tl('Auction History'));
    aucUiControls.setStatus(tl('Downloading {0}...', 'SmartSearch_auction.json'));
  }
  var assetName = 'SmartSearch_auction.json';

  try {
    var source = await resolveAuctionDownloadSource();
    var localVersion = await versionIfStored(settings.forumVersions && settings.forumVersions.AUC, auctionDbGet, function(obj) {
      return Array.isArray(obj.records) && obj.records.length > 0;
    });
    if (source.version && source.version === localVersion) {
      auctionDbCache = null; // another tab may have downloaded it
      if (aucUiControls) aucUiControls.refresh(tl('Already up to date ({0})', source.via));
      return;
    }
    if (aucUiControls) aucUiControls.setStatus(tl('Downloading {0} from {1}...', assetName, source.via));
    var json = await fetchForumBoard(source);
    if (!json || json.key !== 'auction' || !Array.isArray(json.threads) || !Array.isArray(json.records)) {
      throw new Error(tl('Invalid payload in {0}', assetName));
    }
    if (json.version && String(json.version) === localVersion) {
      auctionDbCache = null;
      if (aucUiControls) aucUiControls.refresh(tl('Already up to date ({0})', source.via));
      return;
    }
    var remoteVersion = String(source.version || json.version || formatTimestampVersion(new Date()));
    await new Promise(function(resolve, reject) {
      auctionDbGet(function(existing) {
        var localCount = existing && Array.isArray(existing.records) ? existing.records.length : 0;
        if (json.records.length === 0 && localCount > 0) {
          reject(new Error(tl('Refusing empty Auction History snapshot ({0} has 0 records; keeping {1} local records)', assetName, localCount)));
          return;
        }
        auctionDbSet({ version: remoteVersion, threads: json.threads, records: json.records }, resolve, reject);
      }, reject);
    });

    var latestSettings = loadSettings();
    if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
    latestSettings.forumVersions.AUC = remoteVersion;
    saveSettings(latestSettings);
    settings = latestSettings;
    auctionDbCache = null;

    if (aucUiControls) {
      aucUiControls.refresh(tl('Update complete ✓ ({0} records, {1})', json.records.length, source.via));
      aucUiControls.updateBtn.style.backgroundColor = '#33cccc';
      aucUiControls.updateBtn.style.color = 'black';
      isUpdatingDb = false; // the download is done: onUpdated() searches again and refuses while this is set
      aucUiControls.onUpdated();
    }
  } catch (err) {
    console.error('[SmartSearch Auction DB Update Error]', err);
    if (aucUiControls) {
      aucUiControls.updateBtn.style.backgroundColor = '';
      aucUiControls.updateBtn.style.color = '';
      aucUiControls.refresh(err && err.message ? err.message : tl('Update failed'));
    }
  } finally {
    isUpdatingDb = false;
    if (aucUiControls) aucUiControls.updateBtn.disabled = false;
  }
}

function formatTimestampVersion(d) {
  return new Date(d.getTime() + 8 * 3600 * 1000).toISOString().replace(/\D/g, '').slice(0, 14); // UTC+8, like the backend's
}

// Manage Database (Backup / Restore / Delete for the current forum board's independent DB) (SMS-USR-020)
var manage = searchDiv.appendChild(document.createElement('button'));
manage.textContent = tl('Manage Database');
manage.style.marginLeft = '20px';
manage.addEventListener('click', function() {
  manage.disabled = true;

  var backup = searchDiv.appendChild(document.createElement('button'));
  backup.textContent = tl('Backup');
  backup.style.marginLeft = '10px';
  var link = searchDiv.appendChild(document.createElement('a'));
  link.style.display = 'none';
  backup.addEventListener('click', function() {
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    var date = new Date();
    link.download = 'SmartSearch_' + forumLabel + '_' + (date.getFullYear() + ('0' + (date.getMonth() + 1)).slice(-2) + ('0' + date.getDate()).slice(-2)) + '.json';
    dbGet(function(obj) {
      if (link.href) window.URL.revokeObjectURL(link.href);
      var backupPayload = {
        key: forum,
        version: (settings.forumVersions && settings.forumVersions[forum]) || '',
        value: Object.prototype.hasOwnProperty.call(obj, forum) ? obj[forum] : {},
        savedEquips: obj.savedEquips || {}
      };
      link.href = window.URL.createObjectURL(new Blob([JSON.stringify(backupPayload)], { type: 'application/json' }));
      link.click();
    }, function(err) {
      alert(tl('Backup failed: {0}', err && err.message ? err.message : tl('Database error')));
    });
  });

  var restore = searchDiv.appendChild(document.createElement('button'));
  restore.textContent = tl('Restore');
  restore.style.marginLeft = '10px';
  var restoreFile = document.createElement('input');
  restoreFile.type = 'file';
  restoreFile.style.cssText = 'margin:0;border:0;padding:0;vertical-align:baseline;background:none';
  searchDiv.appendChild(restoreFile);
  restore.addEventListener('click', function() {
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    var file = restoreFile.files[0];
    if (!file) {
      alert(tl('Select a file first'));
      return;
    }
    var reader = new FileReader();
    reader.onload = function(e) {
      var json;
      try {
        json = JSON.parse(e.target.result);
        if (!json || !json.key || !json.value || typeof json.value !== 'object' || Array.isArray(json.value)) {
          alert(tl('Invalid JSON'));
          return;
        }
      } catch (err) {
        alert(tl('Failed to parse the file\n\nSelect a valid SmartSearch_*.json file'));
        return;
      }
      if (String(json.key) !== String(forum)) {
        alert(tl('This file is for forum {0}, but you are currently in {1}.\nPlease navigate to the matching forum board to restore it.', FORUM_LABELS[json.key] || json.key, forumLabel));
        return;
      }
      if (inProgress !== false || isUpdatingDb) {
        alert(tl('Another transaction is in progress, please wait.'));
        return;
      }
      dbGet(function(obj) {
        var replaceMode = !obj[json.key];
        if (!replaceMode && !confirm(tl('[OK] Just merge the file with the {0} database\n[Cancel] Other choices', forumLabel))) {
          // Cancel alone never clears anything (SMS-USR-107)
          if (!confirm(tl('[OK] Clear the {0} database and replace with the file\n[Cancel] Do nothing', forumLabel))) return;
          replaceMode = true;
        }
        if (replaceMode) {
          obj[json.key] = {};
          obj.savedEquips = {};
        }
        Object.assign(obj[json.key], json.value);
        if (json.savedEquips && typeof json.savedEquips === 'object' && !Array.isArray(json.savedEquips)) {
          if (!obj.savedEquips) obj.savedEquips = {};
          Object.assign(obj.savedEquips, json.savedEquips);
        }
        dbSet(obj, function() {
          if (json.version) {
            var latestSettings = loadSettings();
            if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
            latestSettings.forumVersions[forum] = String(json.version);
            saveSettings(latestSettings);
            settings = latestSettings;
          }
          refreshDbButtonLabel();
          updateStatusSpan(tl('Restored {0} threads', Object.keys(json.value).length));
          if (onForSaleDbChanged) onForSaleDbChanged();
          alert(tl('Restored {0} SmartSearch Database successfully', forumLabel));
        }, function(err) {
          alert(tl('Failed to save restored database: {0}', err && err.message ? err.message : tl('Database error')));
        });
      }, function(err) {
        alert(tl('Failed to open database for restore: {0}', err && err.message ? err.message : tl('Database error')));
      });
    };
    reader.onerror = function() {
      alert(tl('Failed to read the file'));
    };
    reader.readAsText(file);
  });

  var del = searchDiv.appendChild(document.createElement('button'));
  del.textContent = tl('Delete');
  del.style.marginLeft = '10px';
  del.addEventListener('click', function() {
    if (inProgress !== false || isUpdatingDb) {
      alert(tl('Another transaction is in progress, please wait.'));
      return;
    }
    if (!confirm(tl('This will delete the {0} ({1}) Database in the browser.\nOther forum boards will NOT be affected.\nAre you sure?', forumLabel, DB_NAME))) {
      return;
    }
    dbDelete(function() {
      var latestSettings = loadSettings();
      if (!latestSettings.forumVersions) latestSettings.forumVersions = {};
      latestSettings.forumVersions[forum] = '';
      saveSettings(latestSettings);
      settings = latestSettings;
      refreshDbButtonLabel();
      updateStatusSpan(tl('Database deleted'));
      if (onForSaleDbChanged) onForSaleDbChanged();
      alert(tl('Deleted {0} database.', forumLabel));
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Dark Modal Settings Overlay (SMS-USR-030 ~ 050)
// ─────────────────────────────────────────────────────────────────────────────

var settingsModalEl = null;

function openSettingsModal() {
  if (settingsModalEl) {
    document.body.removeChild(settingsModalEl);
    settingsModalEl = null;
  }
  settings = loadSettings();

  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(20,22,25,0.92);z-index:999999;display:flex;align-items:center;justify-content:center;color:#e8eaed;font-family:Consolas,monospace,Arial;font-size:13px;';
  settingsModalEl = overlay;

  var panel = document.createElement('div');
  panel.style.cssText = 'background:#232629;border:1px solid #aaa;padding:22px 28px;max-width:680px;width:92%;max-height:88vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,0.7);text-align:left;';
  overlay.appendChild(panel);

  var wtsVer = escapeHtml(formatVersionLabel(settings.forumVersions && settings.forumVersions['77']));
  var iskVer = escapeHtml(formatVersionLabel(settings.forumVersions && settings.forumVersions['90']));
  var aucVer = escapeHtml(formatVersionLabel(settings.forumVersions && settings.forumVersions.AUC));
  var modalBoardLabel = isAuctionHistoryPage ? tl('Auction History') : forumLabel;
  var daysLimitVal = clampDaysLimit(settings.daysAgoLimit);
  var lang = uiLanguage(settings);
  var languageOptions = UI_LANGUAGES.map(function(l) {
    return '<option value="' + l[0] + '"' + (l[0] === lang ? ' selected' : '') + '>' + escapeHtml(l[1]) + '</option>';
  }).join('');

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #555;padding-bottom:10px;margin-bottom:16px;">
      <strong style="font-size:16px;color:#fff;">${tl('⚙️ SmartSearch-Cloud Settings (v{0} — Current Board: {1})', version, modalBoardLabel)}</strong>
      <button id="ss-set-close-top" style="background:none;border:none;color:#aaa;font-size:20px;cursor:pointer;">×</button>
    </div>

    <div style="margin-bottom:16px;">
      <span style="font-weight:bold;color:#fff;">${tl('Language: ')}</span>
      <select id="ss-language" style="background:#333;color:#fff;border:1px solid #777;padding:2px 4px;">${languageOptions}</select>
    </div>

    <div style="margin-bottom:16px;">
      <div style="font-weight:bold;color:#fff;margin-bottom:6px;">${tl('Database Update Mode')}</div>
      <label style="display:block;margin-bottom:4px;cursor:pointer;">
        <input type="radio" name="ss-sync-mode" value="full" ${settings.syncMode === 'full' ? 'checked' : ''} />
        <strong>${tl('Full Rebuild')}</strong>
        <div style="color:#aaa;font-size:12px;margin-left:22px;">${tl("Clear old threads in the current board's DB ({0}) and replace with latest Cloud DB. Your personal Ignored threads/posts &amp; Search History are preserved.", DB_NAME)}</div>
      </label>
      <label style="display:block;cursor:pointer;">
        <input type="radio" name="ss-sync-mode" value="incremental" ${settings.syncMode === 'incremental' ? 'checked' : ''} />
        <strong>${tl('Incremental Merge')}</strong>
        <div style="color:#aaa;font-size:12px;margin-left:22px;">${tl("Keep older threads already in the current board's DB ({0}) and merge/overwrite updated threads from Cloud DB.", DB_NAME)}</div>
      </label>
    </div>

    <div style="margin-bottom:16px;">
      <div style="font-weight:bold;color:#fff;margin-bottom:6px;">${tl('Independent Forum Databases &amp; Cloud Source')}</div>
      <div style="color:#bbb;font-size:12px;margin-bottom:8px;">
        ${tl('Each forum board maintains its own isolated IndexedDB database and is only downloaded when you click <strong>Update Database</strong> inside that board:')}<br/>
        • <strong>WTS (77)</strong> [SmartSearchCloudDb_77]: ${wtsVer}<br/>
        • <strong>ISK (90)</strong> [SmartSearchCloudDb_90]: ${iskVer}<br/>
        • <strong>${escapeHtml(tl('Auction History'))} (AUC)</strong> [SmartSearchCloudDb_AUC]: ${aucVer}
      </div>
      <div style="margin-top:6px;">
        <span>${tl('GitHub Repo (owner/name): ')}</span>
        <input type="text" id="ss-github-repo" value="${escapeHtml(settings.githubRepo || '')}" placeholder="owner/repo" style="width:260px;background:#333;color:#fff;border:1px solid #777;padding:3px 6px;" />
      </div>
    </div>

    <div style="margin-bottom:16px;">
      <div style="font-weight:bold;color:#fff;margin-bottom:6px;">${tl('Search Display &amp; Thread Filtering')}</div>
      <label style="display:block;margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="ss-exclude-pinned" ${settings.excludePinned ? 'checked' : ''} />
        <strong>${tl('Exclude Pinned Threads')}</strong>
        <div style="color:#aaa;font-size:12px;margin-left:22px;">${tl('Hide forum announcement and pinned threads from search results. Auctions still running are always listed.')}</div>
      </label>
      <label style="display:block;margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="ss-hide-locked" ${settings.hideLocked ? 'checked' : ''} />
        <strong>${tl('Hide Locked Threads')}</strong>
      </label>
      <label style="display:block;margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="ss-show-strikeouts" ${settings.showStrikeouts ? 'checked' : ''} />
        <strong>${tl('Show Strikeouts')}</strong>
      </label>
      <label style="display:block;margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="ss-wild-guess" ${settings.wildGuess ? 'checked' : ''} />
        <strong>${tl('Wild Guess Price')}</strong>
      </label>
      <div style="margin-top:6px;">
        <span>${tl('Highlight posts older than (days): ')}</span>
        <input type="number" id="ss-days-limit" value="${daysLimitVal}" min="1" max="3650" style="width:60px;background:#333;color:#fff;border:1px solid #777;padding:2px 4px;" />
      </div>
    </div>

    <div style="border:1px solid #bbb;background:#2b2e32;padding:12px;margin-bottom:16px;">
      <div style="font-weight:bold;color:#fff;margin-bottom:4px;text-align:center;">${tl('Priority Shops')}</div>
      <div style="color:#aaa;font-size:12px;text-align:center;">${tl('Their lines are listed first in the search results, in this order. Drag ☰ to reorder.')}</div>
      <table style="width:100%;border-collapse:collapse;margin-top:4px;">
        <thead>
          <tr style="border:none;color:#ddd;font-size:12px;">
            <th style="padding:4px;width:30px;"></th>
            <th style="text-align:center;padding:4px;">${tl('Shop Owner Name')}</th>
            <th style="text-align:center;padding:4px;">UID</th>
            <th style="text-align:center;padding:4px;width:40px;"></th>
          </tr>
        </thead>
        <tbody id="ss-priority-tbody"></tbody>
      </table>
      <div style="text-align:center;margin-top:10px;">
        <button id="ss-add-priority" style="background:#3a3d42;color:#fff;border:1px solid #999;border-radius:4px;padding:4px 16px;cursor:pointer;">${tl('Add Shop')}</button>
      </div>
    </div>

    <div style="border:1px solid #bbb;background:#2b2e32;padding:12px;margin-bottom:16px;">
      <div style="font-weight:bold;color:#fff;margin-bottom:8px;text-align:center;">${tl('Excluded Poster UIDs / Names')}</div>
      <table style="width:100%;border-collapse:collapse;margin-top:4px;" id="ss-excluded-table">
        <thead>
          <tr style="border:none;color:#ddd;font-size:12px;">
            <th style="text-align:center;padding:4px;">${tl('Display Name')}</th>
            <th style="text-align:center;padding:4px;">UID</th>
            <th style="text-align:center;padding:4px;width:70px;">${tl('Active?')}</th>
            <th style="text-align:center;padding:4px;width:40px;"></th>
          </tr>
        </thead>
        <tbody id="ss-excluded-tbody"></tbody>
      </table>
      <div style="text-align:center;margin-top:10px;">
        <button id="ss-add-excluded" style="background:#3a3d42;color:#fff;border:1px solid #999;border-radius:4px;padding:4px 16px;cursor:pointer;">${tl('Add User')}</button>
      </div>
    </div>

    <div style="font-size:12px;color:#b8c7cc;text-align:center;margin-bottom:12px;line-height:1.5;">
      ${tl('Credits: Based on HV SmartSearch by Superlatanium & nekolor. Special thanks to {0} for providing the online API and source code for Auction History.', '<a href="https://forums.e-hentai.org/index.php?showuser=3950842" target="_blank" rel="noopener" style="color:#6ad4ff;">프레이</a>')}
    </div>

    <div style="display:flex;justify-content:flex-end;gap:10px;border-top:1px solid #555;padding-top:12px;">
      <button id="ss-set-sync-now" style="background:#2d6a7a;color:#fff;border:1px solid #5bc0de;padding:6px 14px;cursor:pointer;">${tl('Save &amp; Update {0} DB Now', modalBoardLabel)}</button>
      <button id="ss-set-save" style="background:#3a5a40;color:#fff;border:1px solid #70a288;padding:6px 16px;cursor:pointer;">${tl('Save Settings')}</button>
      <button id="ss-set-cancel" style="background:#444;color:#ddd;border:1px solid #777;padding:6px 14px;cursor:pointer;">${tl('Close')}</button>
    </div>
  `;

  var tbody = panel.querySelector('#ss-excluded-tbody');

  function addExcludedRow(userObj) {
    var tr = document.createElement('tr');
    tr.style.border = 'none';
    tr.innerHTML = `
      <td style="padding:4px;text-align:center;">
        <input type="text" class="ss-ex-name" value="${escapeHtml(userObj.displayName || '')}" placeholder="${escapeHtml(tl('Seller Name'))}" style="width:90%;background:#fff;color:#000;border:1px solid #888;padding:3px 6px;" />
      </td>
      <td style="padding:4px;text-align:center;">
        <input type="text" class="ss-ex-uid" value="${escapeHtml(userObj.uid || '')}" placeholder="UID" style="width:85%;background:#999;color:#222;border:1px solid #888;padding:3px 6px;" />
      </td>
      <td style="padding:4px;text-align:center;">
        <input type="checkbox" class="ss-ex-active" ${userObj.active !== false ? 'checked' : ''} style="cursor:pointer;" />
      </td>
      <td style="padding:4px;text-align:center;">
        <button type="button" class="ss-ex-remove" style="background:none;border:none;color:#aaa;font-size:18px;cursor:pointer;" title="${escapeHtml(tl('Remove'))}">×</button>
      </td>
    `;
    tr.querySelector('.ss-ex-remove').addEventListener('click', function() {
      tbody.removeChild(tr);
    });
    tbody.appendChild(tr);
  }

  settings.excludedUsers.forEach(addExcludedRow);

  panel.querySelector('#ss-add-excluded').addEventListener('click', function() {
    addExcludedRow({ displayName: '', uid: '', active: true });
  });

  // Priority Shops (SMS-USR-088): rows are reordered by dragging the ☰ handle; the list is saved in this order
  var priorityBody = panel.querySelector('#ss-priority-tbody');
  var draggingRow = null;
  function addPriorityRow(shop) {
    var tr = document.createElement('tr');
    tr.style.border = 'none';
    tr.innerHTML = `
      <td style="padding:4px;text-align:center;">
        <span class="ss-pr-handle" draggable="true" title="${escapeHtml(tl('Drag to reorder'))}" style="cursor:grab;font-size:16px;color:#ccc;user-select:none;">☰</span>
      </td>
      <td style="padding:4px;text-align:center;">
        <input type="text" class="ss-pr-name" value="${escapeHtml(shop.displayName || '')}" placeholder="${escapeHtml(tl('Shop Owner Name'))}" style="width:90%;background:#fff;color:#000;border:1px solid #888;padding:3px 6px;" />
      </td>
      <td style="padding:4px;text-align:center;">
        <input type="text" class="ss-pr-uid" value="${escapeHtml(shop.uid || '')}" placeholder="UID" style="width:85%;background:#999;color:#222;border:1px solid #888;padding:3px 6px;" />
      </td>
      <td style="padding:4px;text-align:center;">
        <button type="button" class="ss-pr-remove" style="background:none;border:none;color:#aaa;font-size:18px;cursor:pointer;" title="${escapeHtml(tl('Remove'))}">×</button>
      </td>
    `;
    var handle = tr.querySelector('.ss-pr-handle');
    handle.addEventListener('dragstart', function(e) {
      draggingRow = tr;
      tr.style.opacity = '0.4';
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', ''); // Firefox starts a drag only with data
      if (e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(tr, 10, 10);
    });
    handle.addEventListener('dragend', function() {
      tr.style.opacity = '';
      draggingRow = null;
    });
    tr.addEventListener('dragover', function(e) {
      if (!draggingRow || draggingRow === tr) return;
      e.preventDefault();
      var box = tr.getBoundingClientRect();
      priorityBody.insertBefore(draggingRow, e.clientY < box.top + box.height / 2 ? tr : tr.nextSibling);
    });
    tr.addEventListener('drop', function(e) {
      e.preventDefault();
    });
    tr.querySelector('.ss-pr-remove').addEventListener('click', function() {
      priorityBody.removeChild(tr);
    });
    priorityBody.appendChild(tr);
  }

  settings.priorityShops.forEach(addPriorityRow);

  panel.querySelector('#ss-add-priority').addEventListener('click', function() {
    addPriorityRow({ displayName: '', uid: '' });
  });

  function collectAndSave() {
    var rawRepo = panel.querySelector('#ss-github-repo').value.trim();
    var repoVal = rawRepo ? normalizeGithubRepo(rawRepo) : DEFAULT_SETTINGS.githubRepo;
    if (!repoVal) {
      alert(tl('Invalid GitHub Repo format. Expected "owner/repo" (or full GitHub repo URL).'));
      return false;
    }
    var modeRadio = panel.querySelector('input[name="ss-sync-mode"]:checked');
    settings.syncMode = modeRadio ? modeRadio.value : 'full';
    settings.githubRepo = repoVal;
    settings.excludePinned = !!panel.querySelector('#ss-exclude-pinned').checked;
    settings.hideLocked = !!panel.querySelector('#ss-hide-locked').checked;
    settings.showStrikeouts = !!panel.querySelector('#ss-show-strikeouts').checked;
    settings.wildGuess = !!panel.querySelector('#ss-wild-guess').checked;
    settings.daysAgoLimit = clampDaysLimit(panel.querySelector('#ss-days-limit').value);
    settings.language = uiLanguage({ language: panel.querySelector('#ss-language').value });

    var exList = [];
    [].forEach.call(tbody.querySelectorAll('tr'), function(tr) {
      var nameVal = tr.querySelector('.ss-ex-name').value.trim();
      var uidVal = tr.querySelector('.ss-ex-uid').value.trim();
      var actVal = !!tr.querySelector('.ss-ex-active').checked;
      if (nameVal || uidVal) {
        exList.push({ displayName: nameVal, uid: uidVal, active: actVal });
      }
    });
    settings.excludedUsers = exList;
    var shops = [];
    [].forEach.call(priorityBody.querySelectorAll('tr'), function(tr) {
      var shopName = tr.querySelector('.ss-pr-name').value.trim();
      var shopUid = tr.querySelector('.ss-pr-uid').value.trim();
      if (shopName || shopUid) shops.push({ displayName: shopName, uid: shopUid });
    });
    settings.priorityShops = shops;
    var latestSaved = loadSettings();
    settings.forumVersions = Object.assign({}, DEFAULT_SETTINGS.forumVersions, latestSaved.forumVersions || {});
    saveSettings(settings);
    applyRuntimeSettings();
    updateStatusSpan();
    return true;
  }

  function closeModal() {
    if (settingsModalEl) {
      document.body.removeChild(settingsModalEl);
      settingsModalEl = null;
    }
  }

  // Switching the language saves the panel and reloads the forum page, so every label uses it (SMS-USR-087)
  panel.querySelector('#ss-language').addEventListener('change', function() {
    if (!collectAndSave()) return;
    window.location.reload();
  });
  panel.querySelector('#ss-set-close-top').addEventListener('click', closeModal);
  panel.querySelector('#ss-set-cancel').addEventListener('click', closeModal);
  panel.querySelector('#ss-set-save').addEventListener('click', function() {
    if (!collectAndSave()) return;
    closeModal();
    // Exclusions, priority shops and display options apply to the results on this page at once (SMS-USR-109)
    if (onForSaleDbChanged && inProgress === false && !isUpdatingDb) onForSaleDbChanged();
  });
  panel.querySelector('#ss-set-sync-now').addEventListener('click', function() {
    if (!collectAndSave()) return;
    closeModal();
    if (isAuctionHistoryPage) updateAuctionHistoryDatabase();
    else updateCurrentForumDatabase();
  });

  // Only a click that also started on the backdrop closes the panel: selecting text in a box and letting go outside
  // it is a click on the backdrop too, and threw away everything just typed (SMS-USR-109)
  var pressedBackdrop = false;
  overlay.addEventListener('mousedown', function(e) { pressedBackdrop = e.target === overlay; });
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay && pressedBackdrop) closeModal();
  });

  document.body.appendChild(overlay);
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-Forum Isolated IndexedDB Storage Layer (SmartSearchCloudDb_77 / _90)
// ─────────────────────────────────────────────────────────────────────────────

var isUpdatingDb = false;
var onForSaleDbChanged = null; // set by the For Sale search page: searches again after its database changed (SMS-USR-106)
var inProgress = false;

function error(str) {
  console.log(str);
  var errorDiv = searchDiv.appendChild(document.createElement('h2'));
  errorDiv.textContent = str;
  errorDiv.style.color = 'red';
}

function dbDelete(callback, onError) {
  inProgress = true;
  var settled = false;
  var DBDeleteRequest = window.indexedDB.deleteDatabase(DB_NAME);
  DBDeleteRequest.onerror = function(event) {
    if (settled) return;
    settled = true;
    inProgress = false;
    var err = new Error(tl('Error deleting db {0}', event && event.target && event.target.errorCode));
    error(err.message);
    if (typeof onError === 'function') onError(err);
  };
  DBDeleteRequest.onblocked = function() {
    if (settled) return;
    settled = true;
    inProgress = false;
    var err = new Error(tl('Blocked deleting db {0}', DB_NAME));
    error(err.message);
    if (typeof onError === 'function') onError(err);
  };
  DBDeleteRequest.onsuccess = function() {
    if (settled) return;
    settled = true;
    console.log(DB_NAME + ' deleted');
    inProgress = false;
    callback();
  };
}

function dbSet(obj, callback, onError) {
  inProgress = true;
  var settled = false;
  function fail(msg) {
    if (settled) return;
    settled = true;
    inProgress = false;
    error(msg);
    if (typeof onError === 'function') onError(new Error(msg));
  }
  var serialized;
  try {
    serialized = JSON.stringify(obj);
  } catch (e) {
    fail(tl('{0}: JSON stringify failed {1}', 'dbSet', e && e.message ? e.message : String(e)));
    return;
  }
  var dbRequest = window.indexedDB.open(DB_NAME, 2);
  dbRequest.onupgradeneeded = function(event) {
    var db = event.target.result;
    if (!db.objectStoreNames.contains('SmartSearchObjectStore')) {
      db.createObjectStore('SmartSearchObjectStore', { keyPath: 'SmartSearchObjectStoreKey', autoIncrement: true });
    }
  };
  dbRequest.onblocked = function() {
    fail(tl('{0}: Database blocked', 'dbSet'));
  };
  dbRequest.onsuccess = function() {
    var db = dbRequest.result;
    var transaction = db.transaction(['SmartSearchObjectStore'], 'readwrite');
    var objectStore = transaction.objectStore('SmartSearchObjectStore');
    var putReq = objectStore.put({
      SmartSearchObjectStoreKey: '1',
      obj: serialized
    });
    transaction.oncomplete = function() {
      if (settled) return;
      settled = true;
      try { db.close(); } catch (e) {}
      inProgress = false;
      callback();
    };
    putReq.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on putReq {1}', 'dbSet', event && event.target && event.target.errorCode));
    };
    transaction.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on transaction {1}', 'dbSet', event && event.target && event.target.errorCode));
    };
    transaction.onabort = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Transaction aborted {1}', 'dbSet', event && event.target && event.target.errorCode));
    };
  };
  dbRequest.onerror = function(event) {
    fail(tl('{0}: Error opening db {1}', 'dbSet', event && event.target && event.target.errorCode));
  };
}

function dbGet(callback, onError) {
  inProgress = true;
  var settled = false;
  function fail(msg) {
    if (settled) return;
    settled = true;
    inProgress = false;
    error(msg);
    if (typeof onError === 'function') onError(new Error(msg));
  }
  var dbRequest = window.indexedDB.open(DB_NAME, 2);
  dbRequest.onupgradeneeded = function(event) {
    var db = event.target.result;
    if (!db.objectStoreNames.contains('SmartSearchObjectStore')) {
      db.createObjectStore('SmartSearchObjectStore', { keyPath: 'SmartSearchObjectStoreKey', autoIncrement: true });
    }
  };
  dbRequest.onblocked = function() {
    fail(tl('{0}: Database blocked', 'dbGet'));
  };
  dbRequest.onsuccess = function() {
    var db = dbRequest.result;
    var transaction = db.transaction(['SmartSearchObjectStore'], 'readwrite');
    var getRequest = transaction.objectStore('SmartSearchObjectStore').get('1');
    getRequest.onsuccess = function() {
      if (settled) return;
      db.close();
      inProgress = false;
      if (!getRequest.result || !getRequest.result.obj) {
        var defaultObj = { ignored: { threads: {}, posts: {} }, savedEquips: {} };
        defaultObj[forum] = {};
        settled = true;
        dbSet(defaultObj, function() {
          callback(defaultObj);
        }, onError);
        return;
      }
      var obj;
      try {
        obj = JSON.parse(getRequest.result.obj);
      } catch (e) {
        fail(tl('{0}: Failed to parse stored JSON', 'dbGet'));
        return;
      }
      if (/showforum/.test(Object.keys(obj)[0])) {
        obj = { ignored: { threads: {}, posts: {} }, savedEquips: {} };
      }
      if (!obj.ignored) obj.ignored = { threads: {}, posts: {} };
      if (!obj.savedEquips) obj.savedEquips = {};
      if (!obj[forum]) obj[forum] = {};
      settled = true;
      callback(obj);
    };
    getRequest.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on getRequest {1}', 'dbGet', event && event.target && event.target.errorCode));
    };
    transaction.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on transaction {1}', 'dbGet', event && event.target && event.target.errorCode));
    };
    transaction.onabort = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Transaction aborted {1}', 'dbGet', event && event.target && event.target.errorCode));
    };
  };
  dbRequest.onerror = function(event) {
    fail(tl('{0}: Error opening db {1}', 'dbGet', event && event.target && event.target.errorCode));
  };
}

// Isolated IndexedDB helpers for Auction History (SmartSearchCloudDb_AUC, SMS-USR-101)
function auctionDbDelete(callback, onError) {
  inProgress = true;
  var settled = false;
  var req = window.indexedDB.deleteDatabase(AUCTION_DB_NAME);
  req.onerror = function(event) {
    if (settled) return;
    settled = true;
    inProgress = false;
    var err = new Error(tl('Error deleting db {0}', event && event.target && event.target.errorCode));
    error(err.message);
    if (typeof onError === 'function') onError(err);
  };
  req.onblocked = function() {
    if (settled) return;
    settled = true;
    inProgress = false;
    var err = new Error(tl('Blocked deleting db {0}', AUCTION_DB_NAME));
    error(err.message);
    if (typeof onError === 'function') onError(err);
  };
  req.onsuccess = function() {
    if (settled) return;
    settled = true;
    inProgress = false;
    callback();
  };
}

function auctionDbSet(obj, callback, onError) {
  inProgress = true;
  var settled = false;
  function fail(msg) {
    if (settled) return;
    settled = true;
    inProgress = false;
    error(msg);
    if (typeof onError === 'function') onError(new Error(msg));
  }
  var serialized;
  try {
    serialized = JSON.stringify(obj);
  } catch (e) {
    fail(tl('{0}: JSON stringify failed {1}', 'auctionDbSet', e && e.message ? e.message : String(e)));
    return;
  }
  var dbRequest = window.indexedDB.open(AUCTION_DB_NAME, 2);
  dbRequest.onupgradeneeded = function(event) {
    var db = event.target.result;
    if (!db.objectStoreNames.contains('SmartSearchObjectStore')) {
      db.createObjectStore('SmartSearchObjectStore', { keyPath: 'SmartSearchObjectStoreKey', autoIncrement: true });
    }
  };
  dbRequest.onblocked = function() {
    fail(tl('{0}: Database blocked', 'auctionDbSet'));
  };
  dbRequest.onsuccess = function() {
    var db = dbRequest.result;
    var transaction = db.transaction(['SmartSearchObjectStore'], 'readwrite');
    var objectStore = transaction.objectStore('SmartSearchObjectStore');
    var putReq = objectStore.put({ SmartSearchObjectStoreKey: '1', obj: serialized });
    transaction.oncomplete = function() {
      if (settled) return;
      settled = true;
      try { db.close(); } catch (e) {}
      inProgress = false;
      callback();
    };
    putReq.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on putReq {1}', 'auctionDbSet', event && event.target && event.target.errorCode));
    };
    transaction.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on transaction {1}', 'auctionDbSet', event && event.target && event.target.errorCode));
    };
    transaction.onabort = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Transaction aborted {1}', 'auctionDbSet', event && event.target && event.target.errorCode));
    };
  };
  dbRequest.onerror = function(event) {
    fail(tl('{0}: Error opening db {1}', 'auctionDbSet', event && event.target && event.target.errorCode));
  };
}

function auctionDbGet(callback, onError) {
  inProgress = true;
  var settled = false;
  function fail(msg) {
    if (settled) return;
    settled = true;
    inProgress = false;
    error(msg);
    if (typeof onError === 'function') onError(new Error(msg));
  }
  var dbRequest = window.indexedDB.open(AUCTION_DB_NAME, 2);
  dbRequest.onupgradeneeded = function(event) {
    var db = event.target.result;
    if (!db.objectStoreNames.contains('SmartSearchObjectStore')) {
      db.createObjectStore('SmartSearchObjectStore', { keyPath: 'SmartSearchObjectStoreKey', autoIncrement: true });
    }
  };
  dbRequest.onblocked = function() {
    fail(tl('{0}: Database blocked', 'auctionDbGet'));
  };
  dbRequest.onsuccess = function() {
    var db = dbRequest.result;
    var transaction = db.transaction(['SmartSearchObjectStore'], 'readonly');
    var getRequest = transaction.objectStore('SmartSearchObjectStore').get('1');
    getRequest.onsuccess = function() {
      if (settled) return;
      try { db.close(); } catch (e) {}
      inProgress = false;
      if (!getRequest.result || !getRequest.result.obj) {
        settled = true;
        callback({ version: '', threads: [], records: [] });
        return;
      }
      var obj;
      try {
        obj = JSON.parse(getRequest.result.obj);
      } catch (e) {
        fail(tl('{0}: Failed to parse stored JSON', 'auctionDbGet'));
        return;
      }
      if (!obj || typeof obj !== 'object') obj = { version: '', threads: [], records: [] };
      if (!Array.isArray(obj.threads)) obj.threads = [];
      if (!Array.isArray(obj.records)) obj.records = [];
      settled = true;
      callback(obj);
    };
    getRequest.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on getRequest {1}', 'auctionDbGet', event && event.target && event.target.errorCode));
    };
    transaction.onerror = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Error on transaction {1}', 'auctionDbGet', event && event.target && event.target.errorCode));
    };
    transaction.onabort = function(event) {
      try { db.close(); } catch (e) {}
      fail(tl('{0}: Transaction aborted {1}', 'auctionDbGet', event && event.target && event.target.errorCode));
    };
  };
  dbRequest.onerror = function(event) {
    fail(tl('{0}: Error opening db {1}', 'auctionDbGet', event && event.target && event.target.errorCode));
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// One-time cleanup of data left by the 2.x script (SMS-USR-078)
// SmartSearch-Cloud never imports the original HV SmartSearch's data. It deletes only what 2.x created on this
// site — its settings ('SmartSearchSettings') and per-forum databases ('SmartSearchDb_77/78/90') — and never
// touches the original script's own localStorage key or its single (un-suffixed) database.
// ─────────────────────────────────────────────────────────────────────────────
var V2_CLEANUP_FLAG = 'SmartSearchCloud.v2DataCleared';

function clearOldV2Data() {
  try {
    if (localStorage.getItem(V2_CLEANUP_FLAG) === '1') return;
    localStorage.removeItem('SmartSearchSettings');
    if (window.indexedDB && typeof window.indexedDB.deleteDatabase === 'function') {
      ['77', '78', '90'].forEach(function(f) {
        try { window.indexedDB.deleteDatabase('SmartSearchDb_' + f); } catch (e) {}
      });
    }
    localStorage.setItem(V2_CLEANUP_FLAG, '1');
  } catch (e) {
    console.warn('[SmartSearch-Cloud] Clearing 2.x data failed, will retry on the next page load', e);
  }
}

// Opens the search page: the keyword comes from the hash set by the board's Filter Search (SMS-USR-092)
function startSearchPage() {
  var hash = window.location.hash.replace(/^#/, '');
  var params = {};
  hash.split('&').forEach(function(part) {
    var eq = part.indexOf('=');
    if (eq > 0) {
      try {
        params[part.slice(0, eq)] = decodeURIComponent(part.slice(eq + 1));
      } catch (e) {}
    }
  });
  if (hash) history.replaceState(null, document.title, window.location.pathname + window.location.search);
  settings = loadSettings();
  applyRuntimeSettings();
  if (isAuctionHistoryPage) {
    buildAuctionHistoryPage(window, params);
    return;
  }
  var keyword = params.q || '';
  buildSearchPage(window, keyword, params.re === '1', params.run === '1' && !(keyword.length > 0 && keyword.length < 3));
}

// Runs after every declaration above has executed (SMS-USR-078)
clearOldV2Data();
if (isSearchPage) startSearchPage();
