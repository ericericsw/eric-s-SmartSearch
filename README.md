# SmartSearch-Cloud

[中文版](https://github.com/ericericsw/eric-s-SmartSearch/blob/main/README.zh-TW.md)

A script tool for searching equipment for sale in the E-Hentai forums' WTS and Isekai Trade boards.
It downloads a ready-made database from this repo's Releases instead of crawling the forums in your browser.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/) for your browser and finish the setup it asks for
   (some browsers require you to allow userscripts / extensions developer mode).
2. Open [Install SmartSearch-Cloud](https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js).
3. Click **Install** in Tampermonkey.
4. Open the WTS or Isekai Trade board and click **Update Database** once to download that board's database.

If the link only shows the source code, Tampermonkey is not enabled or not allowed to run userscripts yet.
Check its settings, then open the link again.

## Updates

- The install link never changes. The script declares it as its `@updateURL` / `@downloadURL`,
  so Tampermonkey checks it for new versions on its own and updates the script.
- To check right away: open the Tampermonkey menu and choose **Check for userscript updates**.
- The database is separate from the script. Click **Update Database** on a board to get its newest data;
  the button shows the version you are using and skips the download when you are already up to date.

For maintainers: every script release must raise `@version` and replace `SmartSearch-Cloud.user.js` on `main`;
Tampermonkey only updates when `@version` goes up. Keep the file name: it is the update URL players already have.
The database Releases are published by the server; do not edit or delete them by hand.

## Database

- A server reads the thread starter's posts (up to post #20) of every visible thread in WTS and Isekai Trade
  about every 6 hours, looks up each linked equipment on HentaiVerse, and publishes one Release named
  `SmartSearch DB <version>`. Each Release holds `SmartSearch_77.json` (WTS), `SmartSearch_90.json` (Isekai Trade),
  a compressed `.json.gz` copy of each, and `manifest.json`.
- The script downloads only the board you are viewing, preferring the compressed copy (about 0.7 MB for WTS).
- It first reads the latest Release's small `manifest.json` to check the version, and does not use GitHub's API,
  so players sharing one IP address do not run into the API's hourly limit.
- Equipment is re-checked on HentaiVerse every 5-9 days, so a sold item can stay listed for a few days.

## Features

- **Keyword**: type the start of each word, in any order and any case: `pha elem` finds *Phase ... of the Elementalist*,
  `leg fiery oak` finds *Legendary Fiery Oak Staff ...*; `*` stands for any letters inside a word (`*sword`).
  Only the text you see is searched, not link addresses. Tick **RegEx** to type a regular expression instead.
  Press the **?** button next to the keyword box for examples.
- **Filter Search** searches your keyword right away; **Open Search Window** opens an empty search tab so you can set the conditions first.
- Results open on the search page `https://forums.e-hentai.org/smartsearch-cloud` (`?f=ISK` for Isekai Trade). You can also type that address,
  bookmark it or reload it; it switches between WTS and ISK and has Update Database and Settings too. The filter bar stays at the top,
  and conditions are applied when you press **Search**.
- **Equipment filter**: Category, Type, Prefix, Suffix, Slot and Primary attributes. Choices that cannot occur with what you picked are greyed out.
- Quality, Level, Price and Roll% (base percentage) ranges, and sorting by post time, price, level or Roll%.
- **MM** and **Forum** buttons on each result: pre-fill a MoogleMail or forum reply for the equipment (nothing is sent until you press Send yourself):
  - Regular sellers: **MM** opens MoogleMail with a ready-made `WTB <EID>` message to the seller; **Forum** opens a reply in the thread with the same text.
  - Rental shop (**HVEquipRental**): **Forum** reply only (`[<EID>] 7days`).
  - Exchange shop (**HVEquipExchange**): **Forum** reply only (`Claim <EID>`).
  - eric's auction (**HVEquipAuction**): **MM** bid only (subject `Auction Bid`, body `<item ID> start`; disabled until an item ID is assigned).
  - Other auctions (thread title contains `Auction`): **Forum** reply only with the line's item code (or EID), leaving the bid amount for you to add.
- **Show Stats** adds Quality, PAB, Roll% and Base avg columns.
- **Export / Import** (top right of the results tab) saves the search conditions as one line of text, to keep or to share;
  pasting it with Import restores the same conditions and searches.
- Lowest EID and thread title filters, Ignore for threads and posts, and Backup / Restore / Delete for each board's database.
- **Priority Shops** (in Settings): shop owners by name or UID; their lines are listed first in the results, in the order you drag them into, whatever sort you pick.
- **Consecutive shop-owner folding**: when the same poster appears in consecutive rows, a `-` / `+` button on the left collapses or expands that group (showing `(+N)` hidden rows when collapsed), alongside **Collapse All** and **Expand All** buttons. Re-sorting expands everything first and regroups in the new order.
- Settings: language (English by default; Chinese shows the whole script in Chinese), Full Rebuild or Incremental update, exclude pinned threads, hide locked threads, show struck-out lines,
  wild guess prices without units, highlight old posts, and a list of posters (UID or name) to exclude.

It only activates on the WTS (77) and Isekai Trade (90) boards. WTB is not supported for now.

Your settings and databases stay in your browser. The script does not read or change the original SmartSearch's data.

## Current Filtering Rules

- **Database collection (server-side)**:
  - Boards crawled: **WTS** and **Isekai Trade** only (WTB is not supported). Only threads visible in each board's default forum view are crawled; `Moved:` redirects and deleted/unavailable threads are skipped.
  - Posts crawled: up to **post #20** (page 1) per thread, **thread starter (OP) posts only**. Quotes, edit notices, and non-HentaiVerse links are stripped. Certain non-listing utility/log posts from automated shops (exchange shop system info #20, rental shop warning log #8, and auction shop blacklist announcements) are also skipped.
  - Equipment lookups: struck-out items and main-world items with EID below **67180000** (pre-0.82) are not queried on HentaiVerse (Isekai equipment has no minimum EID). Valid items are re-checked every 5-9 days (or when linked by a new poster); destroyed or invalid-key items (**No such item**) are not re-checked unless the link key changes.
  - Pinned threads, locked threads, and all posters are kept in the database so you can control exclusions locally in Settings.
- **Automatic equipment-for-sale rules** (applies to both **WTS** and **Isekai Trade**):
  - Must include a valid HentaiVerse equipment link: plain-text lines without an equipment link are hidden.
  - Must be **Tradeable**: only equipment in the database with a numeric level or **Unassigned** (and a matching link key) is shown. **Soulbound**, **Untradeable**, **No such item**, uncached equipment, and mismatched keys are hidden.
  - Must be **held by the thread starter**: once the server checks the equipment's current owner, items no longer held by the poster (e.g. already sold or transferred) are hidden (reflected after the next 5-9 day re-check; items not yet ownership-checked remain visible until checked).
- **Default client-side filters** (active by default, configurable):
  - **Exclude Pinned Threads**: enabled by default in Settings.
  - **Struck-out lines**: hidden by default (enable **Show Strikeouts** in Settings to display them).
  - **Lowest EID**: defaults to **67180000** on WTS, hiding equipment with a lower EID (not applied on Isekai Trade).
  - **Empty keyword**: leaving the keyword box empty lists only lines containing an equipment link; non-empty keywords require at least 3 characters.
- **Optional filters** (in Settings and the search page):
  - Settings: **Hide Locked Threads** (off by default) and **Excluded Poster UIDs / Names** (empty by default).
  - Search page: per-thread / per-post **Ignore** (kept across Full Rebuild updates), **Thread title** filter (`Includes` / `Excludes`), **Price** range (hides lines without a parseable price), and **Equipment filters** (Quality, numeric Level range excluding `Unassigned`, Roll% range, plus Category, Type, Prefix, Suffix, Slot, and Primary attributes). Multiple picks within one section match any of them (`OR`), except **Primary attributes** which requires all picked stats (`AND`); different sections must all match (`AND`). When any equipment-attribute filter is active, lines without cached equipment data are hidden.

## Credits

Based on [SmartSearch](https://forums.e-hentai.org/index.php?showtopic=211111) by Superlatanium (original author),
with the modified version by nekolor. The search page, regular-expression search, Lowest EID,
thread title filters and Ignore all come from the original script. Thank you both.

## License

[Apache License 2.0](LICENSE)
