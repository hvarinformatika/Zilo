# Zilo v46 — complete bundled/catalog address audit (20 December 2026)

Scope: all 225 distinct canonical feed addresses in the v45 discovery catalog and bundled OPML, not private or individually imported user subscriptions. Each address was requested with the app's existing request identity. Up to the first two current entries per readable feed were selected; duplicate article URLs were requested once. HTTP outcomes reflect the audit environment at the time, not a guarantee of future access from Render. Public responses were replayed against v45 and v46 in Chromium. No article HTML, headlines, full text or private data is included in this report.

## Coverage

- 225 unique feed addresses: 201 provided entries, 21 returned HTTP 403, 2 returned HTTP 503, and one returned valid but empty RSS.
- 385 distinct linked article requests: 348 HTML responses, 30 HTTP 403, 3 HTTP 429, 2 HTTP 402, 1 HTTP 503 and 1 timeout.
- All 348 fetched HTML responses replayed without extraction exceptions. The v46 diagnostic signature (body length, media count, lead availability, preview/restricted classification and RSS length) stayed unchanged on 316/348; 32 changed. Body/media selection is not proof that every paragraph of every article is present. The 47 restricted/challenge classifications are preserved.
- Seven sampled direct YouTube video links are handled by the existing direct-media reader route rather than the HTML article extractor. Opaque aggregation links and dynamically generated or publisher-restricted pages can still require the original website.
- See [the per-feed audit CSV](source-audit-v46.csv). The CSV also includes the two added HuffPost section feeds from the follow-up. Duplicate linked entries may appear under several feeds, but were only fetched once in the main audit. Failed entries were not treated as permanently dead and no user subscription was removed.

## Confirmed improvements

| Publisher or format | Observed issue | Repair |
|---|---|---|
| Index sport / live coverage | Two current live articles omitted 20 and 27 substantial paragraphs respectively | Combine verified lead, live details and update sections in document order; both samples now retain 53/53 substantial paragraphs combined |
| Večernji list | Article ID selector was wrong; main article included unrelated cards | Scope to the actual article ID and lead; all nine substantial body paragraphs from the two sampled pages retained, with unrelated cards excluded |
| Crash.net | Overview was selected instead of the full article in one sample | Keep the separately marked summary and actual body; sample increased from 114 to 1,838 characters |
| The Next Web | Author/share/newsletter controls entered the text and some media | Select the actual article-text container, retain publisher-selected cover |
| 9to5Google and The Next Web | Actual dated editorial photos featuring a company logo were falsely rejected | Narrow host/path exceptions; generic site branding and Google preference artwork remain filtered |
| Tom's Hardware | Public feed had much more article prose than the selected web stub (1,388 vs 3,261 chars) | Prefer the longer credible RSS edition when substantial matching text confirms the same story; explicitly label it RSS |
| DC Rainmaker / long RSS | 165 KB encoded feed entry cut at 60 KB markup, preserving only 24,192 chars of text | Compact oversized publisher HTML before bounded retention; 53,827 chars available from RSS, close to the web edition's 53,839 |
| Al Jazeera, Euronews, NBC News | Video-only pages returned wrapper/playlist text or missed the player | Verified video story metadata and supported publisher player/media URLs; select the story's description and player only. Actual third-party playback still depends on publisher/browser permissions |
| Sky Sports, Al Jazeera live pages; BBC iPlayer | Dynamic pages can return only error, wrapper or playlist | Label public preview and preserve original publisher link instead of presenting unrelated text as a full article |
| YouTube RSS | Descriptions in media:description were lost | Retain the supplied description; direct video embedding remains unchanged |
| HuffPost | Legacy front-page RSS is empty; older FeedBurner address returned 503 | Keep existing subscription identity and use active official US/world/politics feeds when the front page is empty or temporarily unavailable. The new US News and Politics endpoints each returned 50 items, and World News returned 6 in the follow-up. Two additional stories from each new feed were successfully fetched and extracted. Do not retry alternate sections on an authorization denial or rate limit |
| Redirected feeds | Relative item links could resolve against the old feed address | Use the actual final feed URL for link resolution |
| HTTP 402 | Subscription request was indistinguishable from general connectivity failure | Distinct subscription status and public RSS fallback |

Existing user settings, bookmarks, read history, subscriptions and wallpaper shortcut retain their storage namespace. The canonical migration only moves the old HuffPost alias and preserves source order, cache and per-source read cutoff as with prior migrations. No access-control evasion, hidden subscription extraction or third-party access token sharing is attempted. The Athletic RSS still responded HTTP 403.

## Verification

19 Node regression suites and three Chromium suites passed, including new targeted publisher, redirect, access boundary, long RSS and public video tests. The audit is a point-in-time sampled check of the built-in sources; publishers can change their HTML and availability. Actual mobile playback and live pages should be tested on-device.
