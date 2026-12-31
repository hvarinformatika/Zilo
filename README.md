# Zilo (self-hosted)

Formerly Zulse. **v27** changes the app’s display name, install title, package label and exported OPML filename to Zilo. Existing installations intentionally continue using the same origin, storage keys, cookies, publisher request identity and palette-sync header (`X-Zulse-Palette-Key`), so subscriptions, saved articles, preferences, and the wallpaper Shortcut remain compatible.

A mobile-friendly news reader with a publisher-led editorial reading view. Zilo loads RSS feeds, presents a personalized feed and horizontally scrollable source rows, and opens an article in a reading view with supported images, captions, hyperlinks, video, audio and social embeds. Supported third-party media loads near the viewport by default; switch to tap-to-load in Settings. The original publisher link is always available; sites that block extraction, require a subscription or rely on JavaScript may only show the RSS preview.

### Floating reader controls (v53)

- The article scrolls behind the bottom action bar in Magazine and text Page views, with fixed end padding and no layout change when controls hide. The toolbar and optional Back button use the feed's existing speed, direction and idle thresholds; they return when scrolling slows, reverses or stops.
- Translucent themed controls use blur on all three web editions, with reduced-transparency and reduced-motion fallbacks. Embedded publisher pages retain visible controls and their reserved space because cross-origin scrolling cannot be observed by Zilo.
- The PWA shell cache is bumped to v53.

### Stable reader opening and faster live refresh (v52)

- Open the reader shell and headline immediately, then reveal a single normalized article or explicitly labelled feed fallback. Reader typeface is selected once at open; cover geometry is determined before reveal and is not changed by a late image load. Empty social-share menus are removed without affecting ordinary editorial lists.
- RSS refresh uses up to ten concurrent workers, prioritizes the selected topic, publishes completed feeds in short batches instead of waiting for the slowest publisher, keeps previous stories on failure, and avoids redrawing an unchanged list. Cached feed state opens immediately after initialization; the app checks on launch, on returning to the foreground, on reconnection, and every two minutes while active.
- The server keeps a separate size-limited RSS cache; conditionally validates documents using publisher ETag/Last-Modified headers, coalesces duplicate upstream requests, and warms recently requested public catalog/starter feeds for up to 24 hours while the process remains awake. Custom/private feeds are fetched on demand only. iOS PWA suspension and sleeping/restarting Render services prevent a guarantee of always-current background data; no additional service or credentials are required.
- Existing manual and source-specific refresh, read cutoffs, saved stories, Page/Magazine modes, themes, wallpaper Shortcut, and all three web routes are retained. The PWA shell cache is bumped to v52.
- Regression: `node --test tests/*.test.cjs`; the new `tests/reader-refresh.browser.cjs` uses delayed fixture responses to check progressive feeds, stable headline and cover geometry, and the absence of a preview flash.

### Cleaner topic/source management and Sports Illustrated artwork (v50)

- The exact Minute Media Google Discover CTA asset (`assets.minutemediacdn.com/platform/google_discover_icon.svg`) and narrowly scoped icon/badge filename variants are rejected from reader text, RSS, metadata, thumbnails and cached story images. Standalone preferred-source prompts are removed without discarding adjacent article text or real photography. The exact asset was identified on a public Sports Illustrated article; the regression uses synthetic article prose and that URL rather than depending on a live publisher request.
- Settings → Sources & topics, Modern Sources, Magazine Sections and Mosaic My sources all use the same library organizer. Counts, search, clearly labelled edit and add actions, visible reorder mode with up/down buttons, drag handles and existing swipe/hold editing are available. Mosaic also has a direct Manage button for every topic. Feed health and OPML export remain available under Subscription tools.
- Discover offers category and destination topic selectors, source search and website/RSS lookup; import/export/starter collection controls are grouped together. Existing subscriptions, topic/feed order, saved stories, read history and platform-specific settings remain in the shared storage namespace.
- The PWA shell cache version has been advanced to v50. Tests: `node --test tests/*.test.cjs` plus `tests/library-organizer.browser.cjs` and the existing browser suites.

### Separate web editions (v49)

The existing Render service now serves three entry points from one shared core:

- `/` — original universal Zilo web app; existing platform detection, appearance and storage keys remain.
- `/ios` — iPhone/iPad web edition with a translucent, rounded interface, its own install name and wallpaper Shortcut integration. Open in Safari and use Share → Add to Home Screen.
- `/android` — Android web edition with more solid, tonal surfaces and Material-inspired rounded controls, its own install name and wallpaper-derived colors. Open in Chrome and use Install app / Add to Home screen when offered. In Settings → Design & appearance → Match wallpaper select a wallpaper or screenshot; color extraction runs locally. Browsers cannot directly read the current Android wallpaper or the OS Monet palette; the native bridge remains unchanged.

Both edition routes have distinct manifest IDs, start URLs and scopes, original Zilo icon assets in installable sizes, and a network-first service worker scoped to their edition. The cached app shell and previously stored feed state can open offline; new feed/article requests, OAuth, and Shortcut sync require the network and are never cached by the worker. Future releases should bump the cache version when necessary. OAuth returns to the edition that initiated the import, with the established callback URIs unchanged.

The same scheme, host, port and browser storage profile share subscriptions, read state, saved articles, preferences and Shortcut credentials across paths. No new storage namespace or data migration is needed. This is not cloud sync: different devices, browsers, private windows and installed web apps using isolated storage may require the existing encrypted backup / restore. Avoid editing settings in multiple simultaneously open editions; reload before switching after a change. Switch editions in Settings → About Zilo. No additional Render service or environment variables are necessary.

Regression: `node --test tests/*.test.cjs`; run `tests/pwa-editions.browser.cjs` with Playwright/Chromium installed. The fixture starts the actual HTTP service and tests all three routes, manifests and icons, OAuth return validation, same-origin storage, wallpaper upload, offline shell and API cache exclusion.

### Publisher-first reader and native editions (v48)

- Google News entries retain their original article IDs and subscription URLs. When the feed or public intermediary page explicitly provides an article link on the expected publisher domain, the reader and share/original actions use it. Standard HTTP redirects still work. Ambiguous links, unrelated domains and Google wrapper artwork are not treated as an article. Opaque wrappers and access restrictions can still produce a labelled feed preview.
- Discover offers AP politics and world search feeds (via Google News), BBC World, BBC Business, PBS NewsHour, and three NASA science feeds. They are optional subscriptions, not silently added to existing libraries. The new endpoints are marked not verified in the live audit.
- Separate Android and iOS Capacitor development projects share the website core. Monet is Android-only; the iOS wallpaper Shortcut remains available. The [native instructions](native/README.md) describe SDK and signing requirements. Neither signed binaries nor production bundling are included.

### Platform-specific settings and article reading (v47)

- Eight dedicated settings categories replace the long settings sheet. Appearance includes theme, wallpaper palette, and color personality. Layout, article reader, feed behavior, subscriptions, account imports, and data management are separate.
- iPhone/iPad and desktop web preserve Wallpaper Shortcut sync. Android browser installations get custom palettes; native Android 12+ uses actual Material You system tones with an optional custom override. The saved custom palette and existing Shortcut credentials are not overwritten by native colors.
- Existing storage keys and backup schema remain compatible. Older backups default to the new system-color preference; existing read mode, sources, saved articles, and per-layout sorting are preserved.
- The article text reader (not the Magazine feed layout) uses calmer publisher attribution, stronger headline hierarchy, improved text spacing and image captions. Google News wrapper navigation and known branding URLs are rejected as editorial content; when no genuine photo is available, the story stays text-only rather than substituting a logo. Actual publisher access restrictions are unchanged.
- See [Android preview build and limitations](native/README.md). Run `node --test tests/*.test.cjs` and the Playwright `tests/platform-settings.browser.cjs` regression with Chromium installed.

### All built-in sources: address and reader audit (v46)

- Checked all 225 distinct feed addresses in the v45 catalog and bundled OPML, and 385 distinct linked article requests. Replayed 348 HTML responses in Chromium. See [the detailed report](docs/reader-audit-v46.md) and [per-feed results](docs/source-audit-v46.csv).
- Restores complete public Index live-update sections, fixes Večernji and Crash.net article body selection, and removes The Next Web's unrelated controls. Prefers substantially more complete matching RSS content when a web body is incomplete; compacts very large feed editions instead of cutting them prematurely.
- Uses verified public story video metadata for Al Jazeera, Euronews and NBC News, with a publisher-link fallback. Labels dynamic Sky Sports/Al Jazeera live coverage and BBC programmes honestly. Keeps public YouTube RSS descriptions and improves two verified editorial cover-image patterns.
- Empty legacy HuffPost feed falls back to active official sections, without silently dropping the user's subscription; adds US News and Politics to the discovery catalog. Resolves relative article URLs against the redirected feed address. Existing restricted/blocked feeds are retained without circumventing publisher policy.

### More reliable public article retrieval (v45)

- Net.hr now has a dedicated body selector for its classic articles and gallery stories. Related-story cards, advertisement shells and video-player boilerplate are removed while actual article text, photos, links, video and social embeds remain.
- Telegram's public articles continue to use their declared body. If the publisher explicitly marks a partial paywall with the `.piano-content` selector, the reader may retain the visible introductory paragraphs before that boundary, never the paid section or text after it. Restricted previews remain labelled. A fully public RSS edition is also a valid fallback.
- The proxy identifies upstream denials, rate limiting, timeouts, missing articles and oversized pages without confusing them with the app access key. An active reader automatically retries a transient network/timeout/upstream error once. It does not automatically retry access denials or rate limits. The reader indicates why only the feed preview was available.
- Readability 0.5.0 and DOMPurify 3.5.2 are served locally with their upstream notices/licenses; the reader no longer relies on third-party CDN availability. Existing publisher permissions and sandbox rules are unchanged.
- Replay audit: six public Net.hr pages and three public Telegram pages retained all sampled substantial article paragraphs; three explicitly restricted Telegram stories now retain their three visible introductory paragraphs only. The existing parser already retained all sampled public paragraphs on the successfully fetched HTML, so the changes target reliable selection, transport failures and better previews. The Athletic's public RSS endpoint returned HTTP 403 in the audit environment, so full retrieval could not be verified and no alternate access path was attempted. See [the audit notes](docs/reader-followup-v45.md).

### Icon-only reactions and direct Saved gestures (v44)

- Magazine likes/dislikes now fill only the thumb icon with the current theme accent, leaving the full tap target unadorned. Both selection and removal of a reaction have short, interruptible icon animations; recommendation state still updates in place. Reduced Motion disables the bounce.
- In Saved (all layouts), swipe left or right to remove immediately on release. The card tracks the finger, slides out in the swipe direction, and collapses its space so the remaining articles move up. Small, vertical and canceled swipes do not remove an article. Undo restores the original saved article and timestamp; the existing long-press and ellipsis menu remain available for accessible removal. Reduced Motion removes the exit animation.
- Existing storage keys, saved articles, preferences, sources, reader extraction and wallpaper shortcuts remain unchanged.

### Cross-publisher reader quality audit (v43)

- Audited one current entry from 179 publisher/feed families across the catalog and bundled OPML; 158 parseable feeds and 144 linked HTML responses. Replayed the same public HTML through the old and new parser. See [the audit report](docs/reader-audit-v43.md) for the scope, outcomes and limitations.
- Article selection now prioritizes coherent, explicitly marked bodies over broad page wrappers, joins neighbouring article-text fragments safely, penalizes link-heavy page chrome and removes more precise related-story/ad blocks. Real inline links, fact boxes, photos and supported media are retained.
- Verified narrow article roots for Croatian and international publishers including HRT, Telegram, N1, Index, Večernji, Slobodna, Jutarnji, HCL, Nature, Crash.net, MacRumors, RaceFans and CBS Sports. HRT’s separated text fragments stay together; HCL’s public video is retained.
- Telegram’s hidden generic subscription dialog is ignored only if its publisher state explicitly marks the exact article slug as never paywalled; genuine/visible access gates remain intact. Access metadata is case-insensitive, including declared restricted article sections. Browser challenges, client-only pages and inaccessible publishers still use honest previews.
- Atom rich content now precedes summaries and preserves XHTML. Rich public RSS editions remain available if the website provides only a stub or cannot be fetched, and are labelled accurately. Extra lazy-image variants are recognized and known ad-frame links discarded.
- No feeds or subscriptions were removed based on one transient response. Existing Page/Magazine switching, reactions, topic gestures, local data and backup remain in place.

### Animated reactions, reader mode switch, and Croatian publisher extraction (v42)

- More/less feedback now uses a solid theme-accent fill, a quick selection bounce, and a restrained pressed state in both the feed and reader. Reduced Motion removes the bounce; ratings still update in place.
- Magazine and Page are mutually exclusive actions in the existing reader toolbar. Tapping the current mode switches to the other without closing the article, losing the Magazine scroll position, or re-running extraction. Retry remains an independent action. The Page toolbar gives access to the original website in a sandboxed in-app frame when the publisher permits framing. If the response declares X-Frame-Options or a restrictive CSP frame-ancestors policy, the retained, clearly labelled read-only Page preview is shown instead. The explicit Open original link remains available; this web app cannot provide a native iOS browser controller or override third-party embedding restrictions.
- 24sata public article body/deck and tportal public article-text components now take precedence over generic page scoring. Related-story cards and ad wrappers no longer dominate those articles. Explicitly public 24sata photo galleries use their published ImageGallery metadata as a lazy, horizontally scrollable photo strip. No hidden article bodies, paywalls or sign-in gates are bypassed.
- Reader masthead, typography, hero photo treatment and byline spacing are refined. Legitimate lead images can adopt a suitable natural aspect ratio while still near the top; all layouts share the same reading design.
- Verified on six current public HTML responses from the two publishers and synthetic browser fixtures; all Node tests and mobile Chromium tests cover exclusive selection, sandboxed page mode, denied-frame preview, rating state, source-specific parsing, previous gestures, and data preferences.

### Organized Saved library and editorial reading (v41)

- **Recommended** is the default for new profiles in every layout: Modern uses a fresh, lightly personalized feed, Magazine adds stronger interest ranking and topic diversity, and Mosaic Today uses chronology. Each layout retains its own explicitly saved choice; Latest remains strict chronological sorting, including in Mosaic. Upgrading does not overwrite existing preferences. Read visibility is still shared.
- Saved is shared across layouts and can be searched by title, source, topic or summary, filtered by topic and publisher, and sorted by date saved or published, newest or oldest first. New saves record the time; legacy saves preserve their relative order without inventing timestamps. Saved sort preferences and dates are included in local backups.
- Swipe left to reveal Delete, swipe farther to remove, or long-press / tap the options button. Removal offers Undo. The Saved list retains its filters while reading.
- All layouts use a shared, restrained editorial article template: stable lead photography, consistent typography, clean semantic paragraphs, headings, lists, quotations, captions, tables and supported media. Publisher grids, positional styles, promotional blocks and duplicated leading images are removed; links and supported video/social content are kept. Imageless stories are supported, and fallback/restricted previews identify their limitations.
- Tests: Node regression suites, the mobile-browser Magazine paging test, and `tests/saved-editorial.browser.cjs` (Playwright, with optional local `DOMPURIFY_JS` and `READABILITY_JS` script paths).

### Independent layout ranking and sort choices (v40)

- Modern defaults to **Recommended**: recency with a light, bounded boost for manually preferred topics, at most two stories per publisher. Magazine defaults to **Recommended**: reading interests, ratings, explicit preferences, recency and cross-topic diversity, with its existing 36-story/three-per-publisher limit. Mosaic keeps its user-ordered source shelves and defaults to **Latest** in the combined Today view.
- Settings → Story sorting (Today sorting in Mosaic) offers Recommended, Latest (strict date order among eligible stories), or Balanced (freshness and alternating topics; within a single topic, alternating publishers). Mosaic Today retains all available stories and pagination, whichever mode is selected. Source shelves in Mosaic and Modern Sources remain newest first, independent of the selected combined-feed algorithm.
- Personalized score boosts are capped at 18 hours for Modern and 36 hours for Magazine. In Recommended and Balanced, dated stories up to 72 hours old precede older dated stories, and undated articles come last. Older stories are not deleted. The existing read visibility, refresh cutoffs, source caps, gestures and animations stay in place.
- Each layout remembers its own sort choice. The existing encrypted local backup includes it; older backups without the field restore to the layout-specific defaults.
- Regression checks: `tests/sorting.test.cjs`, `tests/top-stories.test.cjs`, `tests/backup.test.cjs`, and the mobile-browser paging/preferences test.

### Balanced cross-topic Top Stories (v39)

- Magazine Top Stories ranks available stories by freshness and existing reading interests, ratings, and publisher/topic preferences. It then selects them in cross-topic rounds, giving each eligible topic a chance before adding another story from the same topic. The most relevant story still leads.
- The 36-story page and three-per-publisher cap remain; the publisher cap now applies to stories actually selected on the combined page. One busy or highly preferred topic no longer fills the entire page. Empty topics are skipped, read/hide and duplicate filtering remain intact, and individual topic and publisher views retain their original ranking.
- Modern and Mosaic Today remain unchanged, as do the v38 gestures and animations, local data, and wallpaper/backup settings.
- Regression checks: `node tests/top-stories.test.cjs` plus the mobile-browser paging test with a strongly preferred first topic, validating multiple topics before and after navigation.

### Single-layer Magazine transitions (v38)

- Topic taps and swipe releases move one continuously mounted horizontal page track using the same 255 ms timing curve. A drag follows the finger before settling along that curve; both pages share one transform, and the incoming page is promoted in place without rebuilding.
- The topic selection indicator, topic-strip scrolling and both headings follow that same progress. Selection backgrounds settle immediately without fading a second time; outgoing and incoming heading text no longer overlap.
- Neighboring article pages are prepared while idle, including early decoding of their first visible images when data-saving is not enabled. Thumbnail requests wait for active horizontal paging to finish. Rapid taps, interrupted swipes, edge resistance, vertical scrolling, and Reduced Motion remain supported.
- Regression checks: all 17 Node test suites plus the mobile-browser touch and tap tests in `tests/magazine-motion.browser.cjs`, which verify shared animation timing, continuous page geometry, no chip transition, preserved DOM identity, and gesture interruption.

### Unified native-style Magazine paging (v37)

- Topic taps and finger-driven left/right paging now land using the same critically damped spring, rather than distinct timed curves. A swipe carries its release momentum into the snap; tapping begins from rest. Both use the same positions, no overshoot, and synchronized menu and titles.
- A single continuous selection pill moves and resizes between topic chips while the horizontal strip, big heading, sticky title and article panels move together. The original styles and color palette remain unchanged.
- Neighboring ranked article markup is prepared during idle time, invalidated on data/thumbnail changes, and promoted without rebuilding. Short and empty sections have room to preview the next page without clipping it.
- Repeated taps retain the latest requested destination without forcibly jumping the current page; a new touch can catch a settling page, resume it or change its direction. Edge resistance, vertical scrolling, pull-to-refresh, and Reduced Motion remain supported.
- Regression checks: `node tests/magazine-motion.test.cjs` covers the common spring, momentum, non-overshoot, reversal, and synchronized indicator geometry; optional `node tests/magazine-motion.browser.cjs` (with Playwright and its Chromium browser installed, or set `CHROMIUM_EXECUTABLE`) covers the real topic buttons, interrupted animations, reader opening/closing and preferences.

### Synchronized Magazine transitions (v36)

- Article panels, the horizontal topic strip (scroll position and selection colors), the large topic heading, and the compact sticky title animate on one shared progress timeline. Swipes are finger-driven and tap navigation uses the same trajectory, including nonadjacent topics.
- The incoming topic panel is built once, then promoted in place after the transition. The topic strip remains mounted, with no second smooth-scroll animation, header swap delay, or article-panel reconstruction. Reduced Motion selects immediately.
- Swiping to the next article inside Magazine now uses overlapping outgoing/incoming reader panels and a coordinated publisher-title transition rather than waiting for the old story to disappear. The outgoing panel is inert and temporary; videos/audio pause, IDs remain unique, and the existing shared Back gesture/button animation stays unchanged.
- Verified with all regression tests and mobile-browser touch tests: matching animation progress for both topic titles, chip selection, strip scrolling and article movement; DOM identity retained at commit; cancellation and boundary gestures; vertical scrolling; simultaneous reader paging and Back; Reduced Motion.

### Animated Magazine topic navigation (v35)

- Magazine topic swipes follow the finger, revealing a preview of the next or previous topic. A committed swipe slides into that topic; a short drag or an attempted swipe beyond the first/last topic springs back. A quick deliberate flick also changes topics.
- The horizontal topic strip selects and smoothly centers the active topic after a swipe or a tap. Tapping a topic uses a short directional transition. Normal background redraws preserve the strip’s scroll position.
- Horizontal intent locks separately from vertical reading and pull-to-refresh; empty topics remain swipeable. Reduced Motion keeps topic navigation without animated panels. Modern and Mosaic behavior, read-mode preference and local settings remain unchanged.
- Regression tests: `node tests/magazine-motion.test.cjs`, `node tests/layouts.test.cjs`; mobile browser touch-event tests cover both directions, canceled gestures, bounds, menu selection, empty topics, reduced motion and vertical scroll.

### Global read-story preference (v34)

- Hide / Dim / Show is a single explicit global setting, stored independently of the rest of the profile at `zulse-read-mode`. The update migrates the existing valid preference, synchronizes it between same-origin open tabs, and rechecks it when switching layouts or returning to the app. Older/stale whole-profile writes cannot override the dedicated preference. The normal profile still contains the selected mode for backwards compatibility and encrypted backups.
- Quick **Hide articles I’ve already read** now just hides already-read items via the existing read cutoff, rather than silently switching the global preference to Hide. Refreshing, selecting articles and switching between Modern, Magazine and Mosaic never change it.
- Critical storage writes recover quota space by removing only regenerable feed and thumbnail caches. If the read preference cannot be stored, the app leaves the previous selection in place and reports the failure instead of silently appearing to save.
- Full backup/restore saves and restores the dedicated mode alongside the existing profile and credentials, with the same rollback protection. The v1 backup schema remains compatible.
- Regression tests: `node tests/read-mode.test.cjs`; mobile-browser repeated layout changes, quick hide, navigation/reload, two tabs and stale-profile write tests. Separate browser/site-data containers (e.g. Safari and an installed web app) are still independent; use the existing installed Zilo or a full backup to transfer settings.

### Responsive Today mosaic (v33)

- Today is always directly before All in Mosaic's horizontal topic strip, and is also accessible from My sources. All remains the initial default and the last regular topic is retained when reopening. Home and Saved remain the only Mosaic bottom tabs.
- Chronological stories now use square image tiles with readable translucent headline panels, publisher badges, topic and publication time. Grid order is strictly newest-first, left to right then top to bottom. Two columns on phone portrait, three on wider phones and tablets (560 px and wider), and four on larger tablets/desktops (1024 px and wider). The wider Today canvas does not change the normal publisher shelves or other layouts.
- Thumbnail retrieval, accessible full headlines, reading status, article animations, paging, refresh, saved stories and wallpaper/backup settings retain their existing behavior. The user can still select a regular topic or jump directly to a publisher.
- The existing 180×180 Zilo Apple touch icon remains unchanged.
- Regression tests: `node tests/today.test.cjs`; mobile browser test at 320, 402, 820, 874, and 1024 px with chronological cards, read/refresh, selection, and no horizontal overflow.

### Optional Today timeline for Mosaic (v32)

- Mosaic keeps its normal topic and horizontal publisher shelves. Open **My sources** (the source-directory icon or chip) and choose **Today** for a compact chronological, cross-topic timeline. Selecting a regular topic or jumping to a publisher returns to the ordinary shelves.
- The timeline shows the publisher, topic and publication time; all available stories from followed feeds are sorted newest-first, without personalization reordering or publisher limits. Repeated article IDs are deduplicated and stories with unknown publication dates are clearly labeled at the end. Older stories remain available with Show more stories (60 at a time).
- The timeline shares the usual read/dim/hide behavior, global pull-to-refresh, saved stories, article reader animations and Mark as read action. It is an optional view, not a subscription topic or a new default; reopening the app returns to the previously selected ordinary Mosaic topic.
- Regression tests: `node tests/today.test.cjs` plus mobile-browser navigation, pagination, reading, and refresh test.

### Encrypted local backup & restore (v31)

- Open Settings → Backup & restore → Local backup & restore. Create a password (at least eight characters), prepare the backup, and save the dated JSON file using the iOS share sheet (Save to Files) or the browser download. All encryption and file handling happen locally, with no backup upload or cloud account requirement.
- The versioned AES-256-GCM file uses a unique random salt and IV with PBKDF2-SHA-256 (310,000 iterations). It contains subscriptions, topic/source ordering, empty topics, saved articles, read history and refresh cutoffs, preferences, personalization, reader and layout options, wallpaper palette and sync revision/code, access key, and available feed/thumbnail caches. The password itself is never stored, and cannot be recovered.
- To restore, select the JSON file from the same Zilo address, unlock it, review the summary, and confirm replacement. The app reloads with the restored profile. The existing independent Wallhaven Shortcut can continue posting to exactly the same endpoint with the same connection code; no new Shortcut setup is required as long as that endpoint and code remain valid. The actual iOS Shortcut, wallpaper image, server configuration, and publisher-hosted media are not part of the backup.
- Invalid, damaged, wrong-password, and other-origin files are rejected before modifying storage. Required profile and key writes have rollback protection; cached feeds and thumbnails are best effort if local storage is full and will reload. Back up the current profile before replacing it. OPML import/export remains a separate portable subscription-only option.
- Regression tests: `node tests/backup.test.cjs`; mobile browser test of export, wrong password, restore/reload, and subsequent palette request using the original code and access key.

### Reliable per-source refresh in Modern and Mosaic (v30)

- Both Mosaic Home and the Modern Sources tab have the same individual refresh icon and rightward pull gesture. Swipe right from within the first card near the left edge (at the beginning of the shelf), or from the left side of the source header even when its cards are scrolled. The operating system's absolute screen-edge navigation remains outside the web app's control.
- Direction locks earlier, the release cue arms at 50 px, and stays armed through small backtracking; deliberately reversing below 24 px or canceling the touch disarms it. A small elastic shelf displacement and stable release feedback show recognition. The protected leading strip region preserves native scrolling elsewhere and supports leftward browsing itself.
- Individual refresh updates only the selected source's cards and reading cutoff and registers newly fetched articles immediately. Other shelves retain their positions. Background refreshes wait for an in-flight scoped source request; automatic redraws wait until the active gesture ends. The protected leading region follows the first remaining card after a read-card removal. Global pull-down refresh stays unchanged.
- Regression tests: tests/shelf-gesture.test.cjs and the mobile browser touch sequence for both layouts.

### Unified settings and more responsive reading action (v29)

- Sources, personalization, read history and wallpaper utilities share the same quiet, outlined settings groups, consistent typography, action icons and row spacing. Match Wallpaper, Custom Color, Discover Wallhaven Palette and Wallpaper Shortcut retain their existing behavior and sync status.
- The floating Mark as read button hides only after meaningful downward movement at scrolling speed, returns as soon as the user reverses direction, and reappears during sustained slow scrolling. Idle fallback reduced from 700 ms to 170 ms. Its more subtle fade/slide transition leaves the tab navigation and reader animations untouched.
- Run tests/settings.test.cjs with Node for directional/velocity threshold and settings action regression coverage.

### Shared reading state, scoped refresh and healthier feeds (v28)

- Hide / Dim / Show is a single persisted preference, applied to all three layouts and every visible instance of a read story. A normal layout or tab switch never clears reading history. Pulling down or reselecting the active For You / Top Stories / Home tab clears previously read stories globally and reloads feeds. Saved items are retained.
- In Mosaic, pull right from the first 48 px of an individual shelf while it is at its leftmost position, then release after 64 px. A compact, accessible refresh button on each shelf offers the same action. Only that publisher is fetched and its prior read stories cleared; other shelves retain scroll offsets and read state. A failed refresh retains cached content. Vertical pull-to-refresh still refreshes the entire feed.
- Organizing topics and sources uses directional gesture locking, long-press cancellation, swipe progress and final-position detection. Swiping left opens a removal confirmation rather than deleting; dragging handles and normal scrolling remain separate. Reader settings use consistent segmented controls.
- Empty or failed feeds with no cached stories no longer occupy shelves. Subscriptions remain in the manager and can be retried. The optional bulk starter excludes feeds which could not be verified; restricted publishers with uncertain availability are still labeled in Discover. Guardian Sport uses a verified official feed mirror with a direct endpoint fallback. Old CNN, Reuters, ATP Tour and MotoGP RSS addresses migrate to clearly labeled, verified Google News alternatives. No saved stories or personalized source list are erased.
- Feed checks: [v28 audit (2026-12-19)](docs/feed-audit-v28-2026-12-19.csv). The 236 initial requests included 204 XML feeds containing entries (one was stale), one valid empty feed, 21 HTTP 403 responses, 6 HTTP 404 responses and 4 HTTP 503 responses. Four of the 236 were Guardian candidate probes; the audit adds the working Guardian mirror and HuffPost World section. The 403/503 results do not prove a publisher ended its feed. Live availability from the deployment server can differ.

### Quiet glass reader toolbar (v26)

- The shared reader toolbar is compact, centered and icon-only. Magazine, Save, Text, Share and Web retain accessible names and tooltips; Magazine no longer has a bright preview outline. Saved articles use a filled bookmark and the theme accent.
- The small Back icon sits higher at the bottom-left, separate from the toolbar, and retains its scroll-idle behavior. Settings → Article reader → Article Back button switches between Show and Gesture only. Escape and browser history also return from an article. The v25 closing animation and all main navigation gestures are unchanged.
- Secondary controls return to simple flat themed surfaces and subtle outlines. Glass is reserved for floating primary controls and navigation, with a much softer highlight in the reader.

### Unified glass controls and article dismissal (v25)

- The original main navigation is unchanged. The reader now uses a matching floating icon-and-label toolbar (Magazine, Save, Text, Share, Web), with theme-aware translucent material, outlines, highlights and clearly selected controls. Common app actions, topic selectors, source-management controls, and preferences share this glass treatment. Only floating chrome uses backdrop blur to avoid taxing long scrolling lists.
- Back is a separate outlined glass button in the lower-left thumb area. It hides while the article scrolls in either direction and returns 700 ms after the final scroll event, without changing article dimensions or hiding the persistent action bar.
- A completed right swipe anywhere in normal article content invokes the same full card-shrink animation as tapping Back, in Modern, Magazine and Mosaic. There is no separate finger-driven scale, shortened fade, or interrupted animation. Canceled and short swipes do not dismiss. Leftward article swipes still advance; home topic and source-row gestures remain unchanged. The extreme iOS browser edge gesture is controlled by Safari/the operating system; Zilo also reserves a narrow in-app swipe strip immediately inside the reader.
- Verified by regression tests and a mobile Chromium touch simulation at 320px and 390px widths. The test compared actual animation keyframes and options for Back versus swipe in all layouts, checked the icon and label fit, saved state, and the scroll-idle Back button. Physical iOS Safari testing is still needed.

### Magazine reader and inline media (v24)

- All three app layouts open the same redesigned editorial article view with a fixed reading toolbar, publisher masthead, headline, standfirst, byline, wide cover photo, captions, and generous reading typography. Recommendations follow the article rather than interrupt its opening.
- Article photography is taken from RSS, public publisher metadata or genuine body images. Google preferred-source promotions, site icons and known advertising elements are excluded from cover selection, including old cached image URLs. The December 19, 2026 24sata Liverpool–Tottenham story was used to verify this correction.
- **Magazine** in the persistent bottom toolbar retries public article extraction even for a short preview. **Web** opens the original publisher. If the site restricts access or provides only limited HTML, the magazine view uses available feed content and clearly labels the preview; it cannot force inaccessible or subscription content. On iOS, enable Settings → Apps → Safari → Reader → All Websites for automatic Safari Reader wherever supported. A web app cannot set that Safari preference itself.
- Inline video/audio controls and allowlisted embeds (YouTube, Vimeo, X, Instagram, Facebook, TikTok, Dailymotion, JWPlayer and Sofascore) preserve available rich media. Providers may restrict embedding; every embed retains an original-media link. Embedded media is lazy-loaded close to view, without requesting autoplay. Settings → Article reader switches to manual loading for privacy/data usage.
- The opening animation now uses uniform scaling, not separate width and height stretching. Closing retains the shared swipe/button trajectory and pauses media. Fixed reader chrome avoids large translucent overlays during scrolling. Reduced-motion preferences are respected.

### Editable library, mobile gestures and feed audit (v23)

- New installations start with no subscriptions. Discover sources, optionally add the starter collection, create your own topics, or import OPML/Feedly/Inoreader. Existing installations are migrated to an explicit editable library, keeping their active subscriptions, order, reading history, saved articles, and settings. Empty topics can be created and kept.
- **Settings → Manage topics & subscriptions** is the shared manager in all three layouts. Use drag handles for sorting, tap a publisher to edit its name, RSS URL and topic, or tap the topic's options button. A right swipe or long press opens editing; a left swipe opens a removal confirmation rather than silently deleting anything. Removing a nonempty topic offers moving its feeds into another topic instead. Check one URL or all subscriptions from this manager. An unavailable feed is not automatically removed.
- Export your current subscriptions and topic hierarchy to a standards-compatible OPML file. On iOS the system share sheet can save or send the file; the browser-download fallback works elsewhere. OPML is a subscription backup, not a backup of saved articles, reading history, or appearance settings.
- Modern now keeps the tab bar visible and handles taps directly on touch release. Rightward in-app article swipes use the same live card-shrink animation and cleanup as the Back button; the system's native browser edge navigation is still controlled by the operating system. Magazine's existing left/right topic navigation is retained with a subtle transition.
- Choose appropriately sized publisher images from RSS media and responsive image sets, and prefer high resolution publisher images in the opened reader. Known image CDN resize parameters are adjusted conservatively. Source images are retained as fallbacks; signed and unknown URLs are not rewritten. If publishers provide only low resolution or inaccessible photos, Zilo cannot invent a genuine higher resolution picture.
- On December 19, 2026 a direct request audit tested 199 original unique URLs (148 returned nonempty current/undated RSS or Atom, 42 HTTP errors, 4 timeouts/transport errors, 4 stale, 1 empty) and 76 additional candidates (65 returned current/undated feeds). Results are in [the audit CSV](docs/feed-audit-2026-12-19.csv). The catalog now has 202 entries; 16 unverified entries are labeled rather than advertised as working. Confirmed redirect and legacy URL aliases migrate active subscriptions; blocked or stale custom sources can be repaired in the manager. This audit was run from a separate network location, not the user's authenticated Render instance, so live availability can vary. Google News alternatives are explicitly labeled and never silently substituted.

### Navigation, shared organization and feed reliability (v22)

- Modern retains **For You**, **Sources**, and **Saved**. Magazine has a single personalized news home with topic and ordered publisher filters; Mosaic uses horizontal publisher shelves as its home. Both keep Saved, but neither repeats the separate Sources tab.
- Open **Settings → Reorder topics & sources** in any layout. Drag the handles up or down (the list scrolls automatically near the edges), then tap a topic to arrange publishers within it. Orders are remembered locally. Keyboard users can move a focused handle with Up/Down.
- Manual pull-to-refresh (or Settings → Refresh feeds) removes already-read stories from the news views regardless of the previous Hide/Dim/Show setting. The setting controls only stories read since the last manual refresh. Saved stories remain accessible, and explicitly clearing reading history resets this behavior. Background polling is not a manual refresh.
- Legacy Bleacher Report league feeds migrate to the current all-sports publisher feed, and known obsolete feed addresses are normalized when starting the app or importing subscriptions. The subscription directory now lists 114 optional feeds including newer sports, cycling, motorsport, technology, gaming, Croatian news and culture sources.
- RSS/Atom image extraction supports Media RSS, image enclosures and lazy-loaded HTML images. Missing thumbnails can be obtained from public article image metadata as cards approach the viewport; these fetches are bounded and cached, and do not replace unavailable images with unrelated pictures. Some publishers (including ESPN) may restrict access or omit images. An optional ESPN via Google News feed is available for headline discovery; links may still lead to Google News.
- Feed failures preserve cached articles and are distinguished from empty feeds. Undated articles retain a first-seen timestamp rather than receiving a new publication date every update.

### Editorial article view (v13+)

All stories use a single-column editorial layout. Publisher headers and layout
tables are normalized; logos and metadata are kept separate from article text.
The reader prefers an identifiable article-body element, falls back to
Readability or other public prose containers, and uses the feed's supplied HTML
when available. Lead images, captions, hyperlinks, data tables, supported
video/audio, and supported social posts remain in the reading flow. A preview
is clearly identified and can be retried if the fetch is incomplete.
Redirected articles use their final URL to resolve relative media and links.

Like any RSS reader, Zilo cannot guarantee full text for every publisher:
paywalls, sign-in requirements, bot challenges, JavaScript-only pages and
publisher restrictions are respected rather than bypassed. The original link
is always present. The reader does not extract hidden structured-data bodies.

### Source rows and reader motion (v14)

Each source row displays up to ten available articles, with independent horizontal scrolling and lazy-loaded images. Article dismissal uses a uniform scale and synchronized fade, continues from the current interactive swipe, and waits for the transition to settle before removing read cards. Reduced-motion preferences are respected.

### App layouts (v15)

Open Settings → App layout. Choose **Modern** (the existing Zilo layout),
**Magazine** (a Zite-inspired editorial grid with locally personalized
recommendations), or **Mosaic** (a Pulse-inspired, source-first browser with
ten-story rows, topic filters and a Source tray while reading). These are
original Zilo designs, not copies of other apps.

Magazine's More/Less feedback and first-time article opens adjust local
source and topic weights. The ranking also considers freshness and limits
repeated sources. Reset recommendations clears these learned weights and
ratings without touching reading history, saved stories or subscriptions.
All three layouts share these data, light/dark settings and reader options.
The selected layout is saved locally; Mosaic starts on Sources.

### Refined browsing and menus (v19)

Every menu now has fixed top controls: drag the handle down to dismiss,
tap the close button, tap the dimmed backdrop, or press Escape. Menu content
scrolls independently underneath the controls; short drags snap back.

**Mosaic** starts on Sources, arranged as compact photo-first horizontal
shelves, with a topic selector. Tile captions retain the publisher's words
and use a short excerpt on a translucent black background; each tile has
the complete headline as its accessible name. The optional Highlights tab
uses topic shelves rather than the Modern feed. In the reader, the same-source
story tray can be shown at the start and disappears while scrolling down.
This draws on source-first news browsing, with original Zilo styling.

**Magazine** starts on Top Stories, an editorial list with occasional larger
features, thumbnail cards, personalized rankings and more/less feedback.
Tap the topic chips or swipe horizontally on the story list to switch topics;
vertical scrolling still reads through the current topic. Modern remains the
existing Today/Sources design. All layouts retain their shared subscriptions,
wallpaper themes, saved stories, and article history.

### Compact Mosaic and source directory (v20)

Mosaic uses tighter image shelves, sized to show about three stories across
a phone screen while preserving each row's independent horizontal scroll and
ten-article limit. Short captions and a lighter, translucent scrim leave
more room for the photography; the full title is retained in the reader.
The fixed source-directory button in the header opens a topic-grouped list
of all followed publishers. Tap a publisher to jump straight to its row
(including empty feeds), or choose Reorder sources to move individual
publishers within their topics. This order is saved locally and only changes
Mosaic; new subscriptions append after the existing ordered publishers.
Add feeds, reorder topics and manage subscriptions from the directory.

### Personalized Magazine (v21)

Magazine is a denser editorial digest: a compact featured story followed by
full-width stories with leading thumbnails, publisher, headline and a
short excerpt. On wider screens it uses two columns. The **Sections** button
opens a modern side drawer for Top Stories and all subscribed topics, with
section ordering, source management and personalization. Dismiss it by
swiping the top handle left, tapping the close button, or tapping outside;
the story-list horizontal topic gesture and ordinary menu gestures remain.

Thumbs-up and thumbs-down on a story teach the local recommendation model
without moving the story while you are interacting with it. Feedback is
available on cards and directly below the article headline. **Tune** lets
you independently choose More, Balanced, or Less for the publisher and
section. These explicit choices affect subsequent ranking; they do not
unsubscribe feeds or hide articles from Sources. Reset individual explicit
preferences from Sections → Personalization, or reset all recommendation
learning without losing subscriptions, history or saved stories. Ranking
still accounts for freshness and publication diversity.

### Dynamic color and gestures (v16)

Open Settings → Color personality for Tonal, Vibrant, Pastel, Expressive,
Neutral or Monochrome. Choose one of 18 preset hues, a custom color, or
**Match wallpaper** to select an image from the device. Image sampling is
performed locally; only up to five derived color seeds and the selected theme
are saved. The app creates coordinated light/dark color roles with contrast
checks and gamut mapping. Fixed light/dark surface presets remain available.
Selecting a wallpaper palette activates dynamic surfaces.

An iPhone web app cannot directly inspect the system wallpaper. Select the
image again when it changes, or use the Shortcut integration below.
The screenshot or photo itself is not uploaded or saved by Zilo.

### Nature palettes and wallpaper Shortcut (v17)

In Settings, select **Discover nature palette** to browse random public,
safe-for-work Wallhaven palettes (Nature, Earth, Forest, Mountains, Ocean,
Desert). Preview the colors and apply them without changing your wallpaper.
Zilo uses the official Wallhaven API's color metadata, not image downloads.

### One-URL setup (v18)

For the Wallhaven Shortcut with a random category list (landscape, cityscape,
nature), API search, dictionary `data`, random item, dictionary `path`,
image download and Set Wallpaper:

1. In Zilo choose Settings → Wallpaper Shortcut → Enable Shortcut sync.
2. Copy the **private wallpaper link** under Quick setup.
3. Edit the existing Shortcut: replace the **entire** URL in the first
   Get Contents of URL action (the Wallhaven API search, including any
   variable chips) with the copied link. Leave the method GET.
4. Keep every other action, including the second image-download request and
   wallpaper-setting action. Run the Shortcut and open Zilo.

The new URL returns a single result in the original `{"data":[{"path":"..."}]}`
format. Zilo selects randomly from the same three categories, preserves
`categories=100`, `purity=100`, and `atleast=1170x2532`, and stores the
color metadata from that exact selection. The app does not download the
wallpaper image. The Shortcut continues downloading it directly from Wallhaven.

The link contains a write-only token derived from the private sync code;
neither the app password nor the original sync code is in the URL. It grants
only public wallpaper selection and a pending palette update for its own
channel, not read access to any palette records or other protected endpoints.
Keep the link private. Generating a new code or disconnecting detaches the old
link from your app. This quick method records the selected palette before the
wallpaper is actually applied, so a failed Set Wallpaper action may briefly
leave colors unmatched. The advanced method below sends the palette after
the wallpaper action instead. Network errors in the new search endpoint
prevent the Shortcut from choosing a new image, so the existing wallpaper
remains unchanged.

### Advanced Shortcut setup (v17)

Choose **Advanced setup** if your iPhone Shortcut already finds and sets a
Wallhaven wallpaper using its own custom search, or if you prefer the
existing POST integration:

1. In Zilo, open Settings → Wallpaper Shortcut → Enable Shortcut sync.
2. Copy the request URL and private sync code from that screen.
3. Edit your Shortcut. After the wallpaper-setting action, add **Get Contents
   of URL**, using the copied URL (https://YOUR-APP.onrender.com/api/palette/sync).
4. Set Method to POST and add the header `X-Zulse-Palette-Key` with the copied
   code. Add `X-Key` with your existing server access key if one is configured.
5. Set Request Body to JSON and add a text field `wallpaper` with the Wallhaven
   wallpaper URL, original image URL or six-character ID variable from that run.
6. Run your Shortcut and open Zilo; or use **Check now** on the sync screen.
   The app checks upon opening, returning to the foreground and about once
   every 15 seconds while active. It also checks on focus, page restoration,
   reconnecting to the network, and closing settings. It defers changes during
   article reading or active scrolling. Check now reapplies the latest palette,
   even if it was previously received. The sync screen reports connection
   status separately from the last applied timestamp. If the Shortcut succeeds
   but the app reports no palette, expand Advanced setup, paste the existing
   Shortcut's X-Zulse-Palette-Key into Reconnect, and reconnect without
   regenerating the code. A mismatched or empty channel does not replace the
   current connection.

A Shortcut that already extracts colors can instead send a JSON body like
`{"colors":["#316556","#c8dce2"]}`, without a provider request. Up to five
colors are retained. The private code permits that device to read or write its
own latest palette; do not share the code or access key. By default the server
holds pending palettes in memory (up to 30 days or until a restart); the
applied palette and sync code remain saved on the device. To retain pending
updates through restarts, optionally mount persistent storage and set
`PALETTE_SYNC_FILE` to an absolute file path on that storage. No wallpaper
images are stored. No Reddit scraping is used; downloaded nature images from
other providers can still be selected via Match wallpaper.

The top-right refresh button is removed. Pull down at the top of the feed
or source rows to request fresh data, or use the Settings → Refresh feeds
accessibility fallback. Horizontal source swipes remain independent.
The back button and edge gesture now use the same uniform dismissal
trajectory toward the source card, with interactive progress and a smooth
continuation when the gesture is released.

## Run locally

Requires Node 18 or later. Run `npm start` and open http://localhost:3000.

## Deploy on Render

1. Keep all app files at the root of your GitHub repository.
2. In Render create a Node Web Service connected to that repository. Set the build command to `npm install` and the start command to `npm start`.
3. Set `ACCESS_KEY` to a password of your choice. Keep this value private.
4. Open your Render URL in Safari and optionally choose Share → Add to Home Screen.
5. Automatic deploys apply new GitHub commits when enabled.

## Import or change sources

Open Settings → Add sources (or Sources → Add sources in Modern). You can search for website feeds, import an **OPML** file from another reader, or connect an eligible Inoreader or Feedly account. For each import, review the detected topics and choose **Merge with my sources** or **Use imported sources only**. The second choice replaces followed feeds but preserves local saved articles and read history. Duplicate feed URLs are imported once (the first detected topic is used). Source imports are snapshots, not ongoing two-way synchronization.

`feeds.opml` is still the bundled starter list. Sources are stored locally in the browser; exporting a new OPML file or reconnecting an account imports the latest list.

### Inoreader OAuth (one-time account import)

Inoreader API access is required. Register an OAuth app in the Inoreader developer portal and use the exact callback `https://YOUR-APP.onrender.com/auth/inoreader/callback`.

In Render, set the following environment variables and redeploy:

- `INOREADER_ID` — registered OAuth client ID
- `INOREADER_SECRET` — registered OAuth client secret
- `PUBLIC_URL` — optional exact deployed origin; Render's `RENDER_EXTERNAL_URL` is used when available

Choose **Connect Inoreader** in Zilo. Sign in on Inoreader's consent page. Zilo imports the subscriptions with read-only scope. The access token stays on the server for the import and is not stored for future syncing.

### Feedly OAuth (one-time account import)

Feedly requires an approved OAuth client and API access. Register the callback `https://YOUR-APP.onrender.com/auth/feedly/callback`. Configure `FEEDLY_ID`, `FEEDLY_SECRET` and, if needed, `PUBLIC_URL` in Render. Choose **Connect Feedly**. For eligible accounts, there is also a one-time Feedly API-token import option. OPML is the fallback without API credentials.

Never commit provider credentials or access tokens to GitHub. On an installed iOS web app, OAuth redirects may open Safari; if the consent flow cannot return to the same web session, use Safari for the import or import OPML directly in the installed app.

## Regression check

Run node tests/refresh.test.cjs for shared read preferences, per-source cutoff, Guardian fallback, topic swipe thresholds, empty shelves and tab reselect refresh.

Run `node tests/editorial.test.cjs`, `node tests/motion.test.cjs`, `node tests/layouts.test.cjs`, `node tests/theme.test.cjs`, `node tests/palette-sync.test.cjs`, `node tests/shortcut-link.test.cjs`, `node tests/sheets.test.cjs`, `node tests/feeds.test.cjs`, and `node tests/library.test.cjs` from the repository root to verify the article markup safeguards, image matching and proxy fallback behavior.
