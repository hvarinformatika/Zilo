# Reader follow-up — v45

## Scope and method

Six current entries from each of the public Telegram and Net.hr RSS feeds were fetched using the app proxy's existing request identity. Public HTML and RSS from the same requests were replayed in Chromium with both parsers, rather than relying on reported article length alone. The comparison checks whether each substantial (50+ characters) paragraph in the visible publisher-marked body survived extraction, excluding related cards, video fallback copy, hidden blocks and publisher-designated paid sections. Minor editorial wrappers and captions are not counted as body paragraphs.

## Results

| Publisher | Access | Sampled pages | v44 missing substantial public paragraphs | v45 missing |
|---|---|---:|---:|---:|
| Net.hr | Public | 6 | 0 of 45 | 0 of 45 |
| Telegram.hr | Public | 3 | 0 of 20 | 0 of 20 |
| Telegram.hr | Explicit partial paywall, visible introduction only | 3 | 9 of 9 | 0 of 9 |

The old parser returned credible bodies for the nine successfully fetched public pages. This means the user's intermittent failure may be transport or parser availability rather than a missing body selector. Prior testing had timed out on a Net.hr article; the follow-up fetched each sampled public page successfully. The new Net.hr selector enforces the verified body scope and strips explicitly marked related cards. The three Telegram restricted pages still remain restricted, but now show their publisher-visible introductory paragraphs (approximately 708, 1,048 and 2,177 characters in this sample), rather than the short RSS fallback. None of the locked sections was rendered.

The Athletic's public news RSS request returned HTTP 403. No successful article response was available in this audit, so no claim of full-text support is made for that publisher. A future test can use an exact freely available article URL supplied by the user. Do not fetch hidden subscription bodies, execute publisher state or evade publisher access controls.

## Regression tests

Synthetic browser fixtures cover the public Net.hr classic body, legitimate media, unrelated card removal, exact Telegram partial-paywall boundary, other-host rejection, a missing access declaration, transient network retry and no automatic retry after upstream denial. Server tests confirm that upstream status categories are separate from the app's own access-key authentication and that the local parser/sanitizer assets are served.

Both parser assets are redistributed from the listed npm packages with their notices/license files in `vendor/`. No new runtime package install is required. The app's storage schema and existing subscriptions, saved articles, preferences and Shortcut integration remain unchanged.
