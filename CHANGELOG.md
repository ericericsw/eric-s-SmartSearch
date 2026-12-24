# Changelog

All notable changes to **SmartSearch-Cloud** (`SmartSearch-Cloud.user.js`) are documented in this file.

> **Latest Install Link (Auto-Updating):**
> <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/main/SmartSearch-Cloud.user.js>

---

## [Unreleased]

### Added
- _None yet_

---

## [4.2.2] - 2026-12-24

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.2.2/SmartSearch-Cloud.user.js>

### Fixed
- **HVEquipAuction** sessions marked `[Pending]` no longer count as running: their bidding is over, but the items were still listed and **MM** still offered to bid on them. **MM** and **Forum** are now greyed out there, and **Exclude Pinned Threads** hides these threads again.

---

## [4.2.1] - 2026-12-24

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.2.1/SmartSearch-Cloud.user.js>

### Changed
- **Save Settings** now applies to the results on the page at once, for example after excluding a poster. Before, nothing changed until the next search.
- The database time on the **Update Database** button and in **Settings** is now shown in UTC. It was UTC+8 without saying so.
- A price, level or Roll% limit that cannot be read as a number, or a min above the max, now shows a message. Before, it was ignored or gave 0 results.
- Deleting a database, or removing something from the ignored list and closing the panel, now updates the results by itself.

### Fixed
- **Auction History**: the **Suffix** filter now finds records typed as `The Shadowdancer`, `Nimble` and similar.
- Selecting text in a **Settings** box and letting go of the mouse outside the window no longer closes it and loses what you typed.
- The match count of the previous search no longer stays on screen when a search is refused.
- **Wild Guess Price** no longer takes the average in `(AVG: 40.3% / 182.1)` as the price.

---

## [4.2.0] - 2026-12-24

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.2.0/SmartSearch-Cloud.user.js>

### Changed
- **Auctions still running now appear in For Sale results.** They were always hidden, because the forum pins them and their items stay with the sellers. To leave them out, set **Thread title** to **Excludes** with the text `auction`.
- **MM** / **Forum** are greyed out for auctions that have ended, and **Forum** is greyed out for locked threads.
- After **Update Database** or **Restore**, the results on the page are searched again by themselves.
- Searching before the database is downloaded now tells you to press **Update Database** first, instead of showing 0 results.
- **Line content** wraps, so equipment names and prices at the end of a line are no longer cut off.

### Fixed
- The amount after `@` is now the price when a line has several amounts: `(upgrade cost 25m) @ 50m` was read as `25m`.
- Prices in other units, such as `@25kpC`, are no longer read as 25 credits, and `@ 1,500,000` is no longer read as `1,500`.
- Seller names that look like prices, such as `(seller: 7k7k...)`, are no longer read as the price.
- Pressing **Ignore** on another row while the Ignore panel is open now switches the panel to that row. Before, it still offered to ignore the previous poster.
- **Cancel** in the **Restore** prompt no longer clears the database by itself; it asks once more.

---

## [4.1.1] - 2026-12-24

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.1.1/SmartSearch-Cloud.user.js>

### Changed
- **For Sale** results no longer have the **Thread saved** column: every row showed the same time (when the database was built). Use **Post edited** to see how recent a post is; the old-post row color now depends on it alone.

### Fixed
- **HVEquipAuction** equipment from closed sessions no longer shows the previous item's `3rd ...` bid line in front of it, and the date in that line is no longer taken as its price. This fix is in the database, so no script update is needed: press **Update Database** once a newer database is out.

---

## [4.1.0] - 2026-12-22

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.1.0/SmartSearch-Cloud.user.js>

### Added
- **Auction History (`HVEquipAuction`) pricing mode & solo-bid floor support**: single-bid `SOLD` items from `FIRST_PRICE` sessions (including Isekai sessions) are now shown with `≥` starting-price floors (excluded from median), and tooltips distinguish 2nd-highest bid floors, solo-bid starting-price floors, `SECOND_PRICE` (Vickrey) exact prices, and `FIRST_PRICE_DISCLOSED` exact prices.

### Changed
- **Faster Isekai Online Query**: when **World** / **Board** is set to **Isekai (`ISK`)**, **Online Query** automatically skips frozen main-world-only historical sources (`Super`, `Kedama`) so live Isekai queries run faster and are no longer blocked by the broad-query guard.

### Fixed
- **MM / Forum buttons clicked in quick succession**: each new tab is now filled with the equipment you clicked for that tab. Before, opening a second one before the first had loaded could fill both tabs with the second seller's message.
- **Update Auction DB** no longer ends with "Another transaction is in progress" in place of the results after a successful download.
- **Auction History**: a slow **Online Query** reply no longer overwrites a newer search, and switching **Board** while the first online search is still running searches again for that board.
- **Auction History**: pressing **Update Auction DB** after another tab already downloaded the new data now makes this tab use it too.
- Clicking the **Price** column header sorts prices written with a decimal comma (`1,5m`) correctly, the same as the sort menu.
- The **Thread title** filter still applies when **Lowest EID** is empty.
- **Update Database** / **Update Auction DB** now always downloads when this browser has no local data, for example after clearing the browser's site data. Before, it could say "Already up to date" while searches found nothing.

---

## [4.0.0] - 2026-12-06

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v4.0.0/SmartSearch-Cloud.user.js>

### Added
- **Mode switcher on `/smartsearch-cloud`** separating **For Sale** (`WTS` / `ISK`) from **Auction History** (`?mode=auction`, keeping a top **Board: All / WTS / ISK** switcher defaulting to **All** and synced with the world filter).
- **Dual-track Auction History price lookup** (`?mode=auction`): searches the compressed local Auction History database (`SmartSearchCloudDb_AUC`, downloaded from GitHub Releases or imported locally via **Import DB**) by default with zero API requests, and offers an opt-in **Online Query** toggle to query AmyBotV2 (`hvdata.gisadan.dev`) and HVEquipAuction OpenData live APIs directly (including automatic sub-query decomposition and deduplication when selecting multiple weapons, categories, affixes, or slots in **Equipment filter**). Displays historical winning bids (date, source, thread link, equipment link, winning price) with custom **Date range** (`From`–`To`) filtering, name-based Equipment filter (with **Primary attributes** shown greyed-out/locked since auction history does not store equipment stats), and price summary statistics (median, P25–P75, min–max, latest).
- **Batched rendering in For Sale mode**: large result sets now render the first **500** rows by default (after full filtering and sorting across all matches) with **Load more (+500)** and **Show all** controls for dramatically faster search rendering.

### Changed
- **Ended / closed threads in For Sale results** now use a subtle muted grey row highlight with dimmed text and a struck-through thread title (replacing the stark white background) plus a compact color legend above the table explaining ended and old-post row highlights.

### Fixed
- The auction bid button now recognises item IDs with a world prefix: `P004Sta01` (main world, new sessions) and `I004Sta01` (Isekai).

### Credits
- Special thanks to [프레이](https://forums.e-hentai.org/index.php?showuser=3950842) for providing the online API and source code that enabled us to build the Auction History lookup feature quickly.

---

## [3.8.3] - 2026-11-30

- **Install / Snapshot URL:** <https://raw.githubusercontent.com/ericericsw/eric-s-SmartSearch/v3.8.3/SmartSearch-Cloud.user.js>

### Fixed
- Prices are no longer read from the middle of a number (for example, `0.25m` was read as `25m`).

---

Versions before 3.8.3 were released without a changelog.
