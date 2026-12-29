# FPS2.2 app summary for an AI/LLM

You are helping maintain FPS2, a small private app for a hobby business that grows and sells frangipanis online. Work with the existing code and the owner’s actual nursery workflow. Prefer small, reviewable improvements. Do not redesign business rules based on assumptions.

## Business and people

- The owner grows frangipanis and sells them online and to walk-in customers. Trees generally enter the database once they are worth about $50 and receive a number tag; a colour tag may also be recorded.
- The owner and his wife use the app. His wife mainly uses a laptop for inside/admin/store tasks. The owner works outside and prefers to record observations on paper or phone notes, then enter them into the app later. Do not assume all nursery work should be entered live on a phone or tablet.
- The owner keeps a reusable notebook for physical tree positions and another notebook for tree statistics and bookkeeping. The sales notebook remains useful for reconciliation and is not being replaced.

## Main jobs the app supports

1. Find a tree by its tag, inspect its details, update its data, or add a record when a tag is not found.
2. Check and fill physical nursery positions.
3. Review inside and outside task queues.
4. Decide which trees are ready for WooCommerce and check current listings.
5. Review tree and tag history; perform occasional Admin cleanup.
6. Record a sale and preserve the tag’s history.

## Tree identity, tags, and history

- The app uses a number tag as its main tree reference. A tag may be reused for a new physical tree.
- History is tag-oriented, not a permanent identity record for each individual plant. When a tag is reused, the owner resets the existing record and may later delete old history entries that are no longer useful.
- **Reset Tag Number** is an occasional, destructive Admin action. It keeps the tag, clears current tree data, sets Date Added to today, records one Tag reset event, preserves earlier history, and opens the standard edit form for the new tree.
- The reset preview intentionally shows only tag, colour, bag size, and WooCommerce status, matching Delete Tree.
- History records the date/time, user, event type, and field-level before/after values. Created, updated, reset, and sold events are supported. History details currently display expanded by default; preserve this unless the owner asks otherwise.

## Feature ratings and sell score

- Tree features are rated from 1 to 9. A low number means a serious issue; 9 means no issue / sell this tree.
- The owner manually enters the score of the weakest point or most important reason not to sell yet. This is the current sell score.
- If two issues are recorded, the higher score is entered first; the last-entered score becomes the ongoing sell score.
- The app does not calculate sell score as the minimum of all feature fields. This is intentional. Do not change it to automatic scoring.
- A sell score of 7, 8, or 9 means the tree is considered sale-ready, subject to the WooCommerce status.

## Nursery positions

- The reusable position notebook is the practical source for the physical layout. If a tree is still in the same place, the owner checks it off. If it moved, the old tag is crossed out and the new tag/colour is written beside the position.
- **Check Positions** lists a range of positions and lets the user mark moved trees out of their current positions. **Fill Positions** assigns existing database tags to vacant destination positions after the physical section is updated.
- Trees moved to a lower-numbered position can be assigned directly. Trees moved down may temporarily use a special 7000-series/out-of-place location until their new section is updated. Long-term unrecorded/offsite trees can also use a special position.
- Important numeric detail: the current Position Check code adds 70,000 to the selected position (for example, 211 → 70211), even though the owner sometimes describes this as the 7000 series. Preserve current behavior and ask before changing the numeric convention.
- Sold positions use a different reversible offset: add **90,000** to the current position. Example: 211 → 90211. This keeps the original location recoverable by subtracting 90,000.
- The normal four-digit position encodes group and row: the rightmost two digits are the tree’s position in the row, and the third/fourth digits from the right are the group number. Example: 1122 means group 11, tree 22. The fifth digit from the right is a special-position marker: 7 means moved/missing, 8 means dead, and 9 means sold. Examples include 70211 for position 211 marked moved/missing, 80211 for dead, and 90211 for sold.

## Tasks

- A tree can have one current inside task and one current outside task. These are requests to the other person or to future-self.
- **Inside Tasks** are mostly for the owner’s wife on a laptop. **Outside Tasks** are mostly for the owner while working in the nursery.
- Selecting **Up to date** clears the active task from its queue; the before/after change remains in history.
- The Data Gathering list contains quick outside checks that can take under about 10 seconds. It is sorted by position so the owner can walk through nearby trees rather than walking back and forth.
- Tree tags in task lists are ordinary links to tree details. Users can open them normally or right-click/open in a new tab.
- The automatically generated **Ready to sell** and **Shouldn’t be on** lists sit at the top of Inside Tasks. They coexist with the manually assigned inside task **Turn on**, which the wife uses as an extra check: verify the tree is already on WooCommerce, then mark the task Up to date.

## WooCommerce and selling rules

- **Ready to sell** is generated from trees with `sellScore >= 7` and WooCommerce status `off`, `0`, or `Never added to WC`.
- **Shouldn’t be on** is generated from trees whose status is `on` and sell score is below 7.
- Keep the manual inside task **Turn on** as a separate reminder/check; it may overlap with Ready to sell by design.
- **WooCommerce Check** is a less-frequently-used final comparison of trees marked on in the app against store listing data.
- Walk-in and WooCommerce sales are both entered manually in FPS2. The sales notebook remains the bookkeeping reference.
- The Sold action requires sale date, customer first name, and one status: Sold - on, Sold - off, or Sold - never published. It appends a note like `26L sold John` (A = January, …, L = December), stores a separate sale date, saves the selected sold status, adds 90,000 to position, and records one Sold history event.
- The Sold action does not capture sale amount or sales channel. Do not add mandatory sale fields unless the owner asks.

## Navigation and access

- The main navigation is organized around Home, Find Tree, Check Positions, Fill Positions, Inside Tasks, Outside Tasks, Sales & Online, and Admin. Keep contextual shortcuts where they support a specific workflow.
- The active navigation item remains clickable so users can return to its landing page.
- Tree History has a direct Back to Tree link that preserves the selected tag; do not replace it with a browser-history-only control.
- The visual style is green. Buttons have larger, clearer targets and visible keyboard focus.
- Read-only pages/lists can be available while logged out. Mutations and Admin actions require login. Missing/expired/invalid tokens should lead to a clear login prompt and return the user to the page they were trying to use.
- Tree history can be viewed without Admin editing controls; editing history requires a stored login token and is labeled as an Admin action.

## Current technical shape

- Frontend: static HTML pages, CSS, and browser JavaScript under `public/`.
- Backend: Node.js and Express in `server.js`, with Mongoose models under `backend/models/`.
- MongoDB collections include `fp2plants` for tree records and `fp2events` for history events. The app is configured through the existing environment settings and remains connected to the same MongoDB deployment.
- Authentication uses JWTs stored by the frontend in local storage. The shared frontend script handles expired-token redirects.
- Restart the local Node server after backend route/schema changes. Static pages and scripts may update without restarting, but newly added server routes need a restart.
- Test tag 991 was created and reset during the stage 2 test. It remains a blank test record with its test creation/reset history. The stage 3 Sold test temporarily changed it, then restored its exact prior record and history.
- The owner downloaded database collections to a local backup folder. Do not alter those backup files.

## Guidance for future improvements

- Keep the app aligned with the two-step notebook/phone-notes workflow.
- Prefer a clear, short task flow over adding more required data entry.
- Preserve the owner’s manual scoring, task handoff, reversible position offsets, tag reuse, and tag-level history semantics.
- Before changing database or position conventions, explain the effect on existing records and confirm the intended rule.
- The separate `saleDate` field now makes a future recent-sales reconciliation report possible; the owner has mentioned comparing recent sales against the sales notebook.
