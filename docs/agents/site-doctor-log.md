# Site doctor log

## 2026-11-24 (first run)
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, redirects, TLS, crawler files).
- Search Console: skipped (GSC_SERVICE_ACCOUNT_JSON not set).
- PageSpeed Insights: skipped (API daily quota exceeded, 429; no key set).
- AI visibility (3 of 5 themes searched: Seattle-area Bhangra, kids Bhangra, Bollywood Seattle): rhythmsofindia.com itself was cited 0/3; the studio appeared only via third-party listings (MapQuest, localgymsandfitness, Seattle Mag). Competitors: Rangeela Dance Company, ABC Dance Center (Renton).
- Outbound links: 49 external URLs checked, none broken (only bare font preconnect hosts return 404, expected).
- Changes: none (no data justifying edits).
- Ideas: configure GSC secret and PAGESPEED_API_KEY so the run can find real striking-distance queries; consider a short "Who are classes for / kids ages" answer block if facts are on site; search the remaining themes (weddings/events, adult beginner).

## 2026-11-28
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: failed. `GSC_SERVICE_ACCOUNT_JSON` is set, but Search Analytics returned "User does not have sufficient permission for site 'sc-domain:rhythmsofindia.com'". The service account needs to be added as a user on the Search Console property.
- PageSpeed Insights: skipped (API daily quota exceeded, 429, even with PAGESPEED_API_KEY set; the key's project quota may be exhausted or the API not enabled for it).
- AI visibility (2 themes searched: weddings/events, adult beginner Bhangra): rhythmsofindia.com not cited 0/2 by URL. For adult beginner, MapQuest lists Rhythms of India (Bellevue) as offering Bhangra for children and adults; competitors: Rangeela Dance Company, Live2Dance Seattle (Bhangra-Hop, all levels adults). Wedding/event results are dominated by Zola vendor listings, DJs and bands (Mehfil Nights, DJ Prashant); no studio listing offers performance booking.
- Outbound links: not re-checked (no edits to those files; 49 clean last week).
- Changes: none (no query data to justify edits).
- Ideas: fix GSC permission and PSI quota so real striking-distance queries can drive changes; if the studio does perform at weddings/events, the owner should confirm so a short section can be added; consider an "adult beginners welcome" line on the timetable/registration pages if the facts are confirmed.

## 2026-11-28 (Search Console failure check added)
- Added `.github/gsc-status.mjs` and made Search Console failures the weekly priority.
- Status: sitemap.xml has 0 errors, 0 warnings (last downloaded 2026-11-24). URL Inspection on all 12 sitemap URLs: all PASS, submitted and indexed, robots allowed, fetch successful, Google canonical matches. Rich results PASS where reported. No failures.
