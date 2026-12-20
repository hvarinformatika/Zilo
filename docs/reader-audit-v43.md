# Zilo v43 — publisher reader audit (20 December 2026)

Scope: one current RSS/Atom entry per distinct publisher/feed family found in the default catalog or bundled OPML. The grouping includes separately hosted feed families and some aliases. This is a point-in-time sample, not a guarantee about every article or every endpoint.

- 179 sampled families; 158 returned parseable feeds; 144 linked responses returned HTML within the existing 6 MiB limit.
- 144 live HTML responses were replayed with the v42 and v43 reader parsers in Chromium using the actual RSS/Atom item. No publisher content or access credentials are stored in this report.
- v43 selects a candidate article body for 116 samples, identifies 16 access/challenge cases, and uses a preview for 12. “Article” means the extractor selected a credible body, not that every paragraph was independently confirmed. Direct media links are handled separately by the runtime. Three more access cases were detected, including incorrectly cased access metadata; this is intentional.
- A 403/429/timeout or other transient failure is not evidence that a subscription is permanently dead. No existing subscription was removed. Google News opaque redirects and client-only live pages may only provide a feed preview. Actual browser framing policies still apply.

## Confirmed reader changes

| Source | Finding | v43 behavior |
|---|---|---|
| HRT | One of several public text sections was selected | All named article text sections stay in order |
| Telegram | A hidden generic subscription template was mistaken for a gate | Only ignore that template when the publisher explicitly marks the matching article slug as never paywalled; visible/explicit gates stay restricted |
| N1, Index, Večernji, Slobodna, Jutarnji | Article blocks mixed with related or navigation cards | Prefer narrow verified public article roots |
| HCL | Embedded public YouTube video missed by the generic container finder | Preserve actual article container and video |
| Nature, Crash.net, MacRumors, RaceFans, CBS Sports | Broad container could include ancillary links/other stories | Prefer verified article body |
| Cyclingnews, Live Science | Case-insensitive publisher access metadata missed | Respect explicit restriction; preserve publicly supplied RSS content |
| Atom and full-text RSS | Summary could take precedence over rich content | Prefer encoded/Atom content, retain XHTML markup and label substantial feed fallback accurately |

## Sample results

Reader classification is from the final v43 parser on the same captured HTML. The character count is only a parser diagnostic; shorter output may mean unrelated material was discarded.

| Topic | Source | Feed | Linked page | v42 → v43 reader | v43 chars |
|---|---|---|---|---|---:|
| Apple | 9to5Mac | ok | ok | article → article | 2575 |
| Apple | 9to5Toys | ok | ok | article → article | 2727 |
| Apple | AppleInsider | ok | ok | article → article | 998 |
| Apple | Cult of Mac | ok | ok | article → article | 3910 |
| Apple | Daring Fireball | ok | ok | article → article | 957 |
| Apple | iPhone Hacks \| #1 iPhone, iPad, iOS Blog | HTTP Error 503: Service Unavailable | — | — | — |
| Apple | MacRumors | ok | ok | article → article | 2856 |
| Apple | MacStories | ok | ok | preview → restricted | 169 |
| Apple | Six Colors | ok | ok | article → article | 1017 |
| Apple | TidBITS | ok | ok | article → article | 1113 |
| Business | CNBC | ok | ok | article → article | 15990 |
| Business | Financial Times | ok | HTTP Error 403: Forbidden | — | — |
| Business | MarketWatch | ok | ok | restricted → restricted | 86 |
| CRO VIJESTI | 24sata Sport | ok | ok | article → article | 1144 |
| CRO VIJESTI | Dnevnik.hr | ok | ok | article → article | 1605 |
| CRO VIJESTI | HRT Vijesti | ok | ok | article → article | 11944 |
| CRO VIJESTI | Index Vijesti | ok | ok | article → article | 4861 |
| CRO VIJESTI | Jutarnji list | ok | ok | article → article | 2946 |
| CRO VIJESTI | N1 Hrvatska | ok | ok | article → article | 1196 |
| CRO VIJESTI | Net.hr | ok | <urlopen error timed out> | — | — |
| CRO VIJESTI | Novi list | ok | ok | article → article | 1951 |
| CRO VIJESTI | Poslovni dnevnik | ok | ok | article → article | 1978 |
| CRO VIJESTI | Slobodna Dalmacija | ok | ok | article → article | 1608 |
| CRO VIJESTI | Telegram.hr | ok | ok | restricted → article | 3054 |
| CRO VIJESTI | tportal.hr | ok | ok | article → article | 2695 |
| CRO VIJESTI | Večernji list | ok | ok | article → article | 3143 |
| Cycling | BikeRumor | ok | HTTP Error 403: Forbidden | — | — |
| Cycling | Cycling Weekly | ok | ok | article → article | 3954 |
| Cycling | Cyclingnews | ok | ok | article → restricted | 2496 |
| Cycling | Cyclist | ok | ok | restricted → restricted | 8795 |
| Cycling | DC Rainmaker | ok | ok | article → article | 7127 |
| Cycling | Escape Collective | ok | ok | article → article | 853 |
| Cycling | Pinkbike | ok | HTTP Error 403: Forbidden | — | — |
| Cycling | Road.cc | ok | ok | article → article | 8838 |
| Cycling | Singletracks | ok | ok | article → article | 2438 |
| Entertainment | Collider | ok | ok | article → article | 4319 |
| Entertainment | Deadline | ok | ok | restricted → restricted | 324 |
| Entertainment | Screen Rant | ok | ok | article → article | 5282 |
| Entertainment | The Hollywood Reporter | ok | ok | restricted → restricted | 190 |
| Entertainment | Variety | ok | ok | article → article | 2021 |
| Gaming | Adventure Gamers | ok | ok | article → article | 1389 |
| Gaming | Destructoid | ok | HTTP Error 403: Forbidden | — | — |
| Gaming | Eurogamer | ok | ok | article → article | 1835 |
| Gaming | GameSpot | ok | ok | article → article | 10926 |
| Gaming | GamesRadar | ok | ok | article → article | 2858 |
| Gaming | Gematsu | ok | HTTP Error 403: Forbidden | — | — |
| Gaming | HCL.hr | ok | ok | preview → article | 557 |
| Gaming | IGN | HTTP Error 403: Forbidden | — | — | — |
| Gaming | Kotaku | ok | ok | article → article | 2187 |
| Gaming | Nintendo Life | HTTP Error 403: Forbidden | — | — | — |
| Gaming | PC Gamer | ok | ok | article → article | 3732 |
| Gaming | PlayStation Blog | ok | ok | article → article | 1614 |
| Gaming | Polygon | ok | ok | article → article | 7692 |
| Gaming | Pure Xbox | HTTP Error 403: Forbidden | — | — | — |
| Gaming | Push Square | HTTP Error 403: Forbidden | — | — | — |
| Gaming | Rock Paper Shotgun | ok | ok | article → article | 2061 |
| Gaming | The Gamer | ok | ok | article → article | 4490 |
| Gaming | Xbox Wire | ok | ok | article → article | 1877 |
| Gaming  | destructoid | HTTP Error 404: Not Found | — | — | — |
| Gaming  | Gizmodo | HTTP Error 403: Forbidden | — | — | — |
| Gaming  | IGN Adria | HTTP Error 403: Forbidden | — | — | — |
| Gaming  | Xbox Live's Major Nelson | ok | ok | article → article | 1877 |
| History | Archaeology Magazine | ok | ok | article → article | 3019 |
| Motorsport | Autosport – All | ok | HTTP Error 403: Forbidden | — | — |
| Motorsport | Crash.net F1 | ok | ok | article → article | 2597 |
| Motorsport | F1 Technical | HTTP Error 503: Service Unavailable | — | — | — |
| Motorsport | Formula 1 – Latest | ok | ok | preview → preview | 87 |
| Motorsport | GP1.hr | ok | ok | article → article | 2451 |
| Motorsport | MotoGP (via Google News) | ok | ok | preview → preview | 111 |
| Motorsport | Pitpass | ok | ok | article → article | 3392 |
| Motorsport | RaceFans | ok | ok | article → article | 8768 |
| Motorsport | Racer | ok | HTTP Error 429: Too Many Requests | — | — |
| Motorsport | Speedcafe | ok | ok | article → article | 2413 |
| Motorsport | The Race | ok | ok | article → article | 9860 |
| Music | Bedroom Producers Blog | ok | HTTP Error 403: Forbidden | — | — |
| Music | Billboard | ok | ok | restricted → restricted | 2096 |
| Music | Consequence | ok | ok | article → article | 1311 |
| Music | Consequence of Sound | ok | ok | article → article | 1311 |
| Music | Create Digital Music | ok | ok | article → article | 5396 |
| Music | Guitar World | ok | ok | article → article | 1904 |
| Music | Latest News - Pitchfork | ok | ok | article → article | 1581 |
| Music | Metal Injection | ok | HTTP Error 403: Forbidden | — | — |
| Music | MetalSucks | ok | ok | article → article | 3206 |
| Music | NME | ok | ok | article → article | 4086 |
| Music | Pitchfork | ok | ok | article → article | 751 |
| Music | Rolling Stone | ok | ok | restricted → restricted | 109 |
| Music | SPIN - Music News, Album Reviews, Concert Photos, MP3s, Videos and More | HTTP Error 403: Forbidden | — | — | — |
| Music | Stereogum | ok | ok | article → article | 634 |
| News | ABC News | ok | ok | article → article | 3894 |
| News | Al Jazeera | ok | ok | article → article | 9763 |
| News | Associated Press (via Google News) | ok | ok | preview → preview | 99 |
| News | BBC News | ok | ok | article → article | 3296 |
| News | CNN | ok | response too large | — | — |
| News | CNN (via Google News) | ok | ok | preview → preview | 97 |
| News | DW | ok | ok | article → article | 8327 |
| News | Euronews | ok | ok | article → article | 1880 |
| News | Forbes – Business (via Google News) | ok | ok | preview → preview | 78 |
| News | Fox News | ok | ok | article → article | 9270 |
| News | FOX News | ok | ok | article → article | 13181 |
| News | France 24 | ok | ok | article → article | 6173 |
| News | HuffPost – World News | ok | ok | article → article | 3113 |
| News | NBC News | ok | ok | article → article | 2626 |
| News | NPR | ok | ok | article → article | 7912 |
| News | Politico Europe | ok | ok | article → article | 1673 |
| News | Reuters | HTTP Error 503: Service Unavailable | — | — | — |
| News | Reuters (via Google News) | ok | ok | preview → preview | 74 |
| News | Sky News | ok | ok | article → article | 4544 |
| News | TED | ok | ok | preview → preview | — |
| News | The Conversation | ok | ok | article → article | 6047 |
| News | The Guardian | ok | ok | article → article | 7102 |
| News | The Huffington Post \| Full News Feed | HTTP Error 503: Service Unavailable | — | — | — |
| News | The New York Times | HTTP Error 403: Forbidden | — | — | — |
| News | The Telegraph - Telegraph online, Daily Telegraph, Sunday Telegraph | ok | HTTP Error 402: Payment Required | — | — |
| News | The Washington Post | ok | ok | restricted → restricted | 140 |
| News | Vox | ok | ok | restricted → restricted | 12592 |
| News | World news \| The Guardian | ok | ok | article → article | 7102 |
| News | Yahoo News | ok | ok | restricted → restricted | 11358 |
| Science | Live Science | ok | ok | article → restricted | 576 |
| Science | NASA | ok | ok | article → article | 1525 |
| Science | Nature | ok | ok | article → article | 2063 |
| Science | New Scientist | ok | ok | restricted → restricted | 161 |
| Science | Phys.org | ok | HTTP Error 403: Forbidden | — | — |
| Science | Quanta Magazine | ok | ok | article → article | 10975 |
| Science | ScienceDaily | ok | ok | article → article | 3117 |
| Science | Smithsonian Magazine | ok | ok | article → article | 5373 |
| Science | Space.com | ok | ok | article → article | 2217 |
| Sport | ATP Tour (via Google News) | ok | ok | preview → preview | 60 |
| Sport | BBC Sport - Formula 1 | HTTP Error 503: Service Unavailable | — | — | — |
| Sport | BBC Sport - Tennis | <urlopen error timed out> | — | — | — |
| Sport | Bleacher Report | ok | ok | article → article | 3204 |
| Sport | CBS Sports | ok | ok | article → article | 10513 |
| Sport | Deadspin | ok | ok | article → article | 2880 |
| Sport | ESPN | ok | ok | article → article | 6488 |
| Sport | ESPN | ok | ok | article → article | 6488 |
| Sport | ESPN (via Google News) | ok | ok | preview → preview | 84 |
| Sport | F1 Fanatic - The Formula 1 Blog | ok | ok | article → article | 1113 |
| Sport | Football Italia | ok | ok | article → article | 2182 |
| Sport | FOXSports.com News | ok | ok | article → article | 2013 |
| Sport | Le Monde – Tennis | ok | ok | preview → restricted | 227 |
| Sport | MLB | ok | ok | article → article | 15545 |
| Sport | Motorsport.com F1 | ok | HTTP Error 403: Forbidden | — | — |
| Sport | news RSS on motogp.com - The Official MotoGP Website | HTTP Error 404: Not Found | — | — | — |
| Sport | Sky Sports | ok | ok | article → article | 1601 |
| Sport | SkySports \| News | ok | ok | article → preview | — |
| Sport | Sports Illustrated | ok | ok | article → article | 4262 |
| Sport | Tennis - ATP World Tour | HTTP Error 503: Service Unavailable | — | — | — |
| Sport | Tennis Majors | ok | ok | article → article | 7474 |
| Sport | Tennis365 | ok | ok | article → article | 3225 |
| Sport | The Athletic – Latest | HTTP Error 403: Forbidden | — | — | — |
| Sport | Yahoo Sports | ok | ok | preview → preview | 2751 |
| Tech | 9to5Google | ok | ok | article → article | 2489 |
| Tech | Android Authority | ok | ok | article → article | 9081 |
| Tech | Android Central | ok | ok | article → article | 2742 |
| Tech | Android News, Rumours, and Updates | ok | ok | article → article | 4122 |
| Tech | Android Police | ok | ok | article → article | 3610 |
| Tech | Ars Technica | ok | ok | article → article | 7150 |
| Tech | BleepingComputer | ok | ok | article → article | 5032 |
| Tech | Bug.hr | ok | ok | restricted → restricted | 283 |
| Tech | CNET | HTTP Error 403: Forbidden | — | — | — |
| Tech | Droid Life | ok | ok | article → article | 1445 |
| Tech | Engadget | ok | ok | article → article | 3128 |
| Tech | Google AI | ok | ok | article → article | 19353 |
| Tech | Hacker News – Official | ok | ok | article → article | 12041 |
| Tech | How-To Geek | ok | ok | article → article | 5923 |
| Tech | IEEE Spectrum | ok | ok | article → article | 6170 |
| Tech | Lifehacker | HTTP Error 403: Forbidden | — | — | — |
| Tech | Lobsters | ok | ok | preview → preview | 8 |
| Tech | Mashable | HTTP Error 403: Forbidden | — | — | — |
| Tech | MIT Technology Review | ok | ok | article → article | 4588 |
| Tech | OpenAI News | ok | ok | article → article | 14462 |
| Tech | TechCrunch | ok | ok | article → article | 1258 |
| Tech | TechRadar | ok | ok | article → article | 4209 |
| Tech | The Next Web | ok | ok | article → article | 4808 |
| Tech | The Register | ok | ok | article → article | 6799 |
| Tech | The Verge | ok | ok | article → article | 15302 |
| Tech | Tom's Hardware | ok | ok | article → article | 2326 |
| Tech | Windows Central | ok | ok | article → article | 10143 |
| Tech | WIRED | ok | ok | restricted → restricted | 197 |
| Tech | XDA | ok | ok | article → article | 1870 |
