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

## 2026-11-28 (evening re-run)
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: no failures. Sitemap 0 errors / 0 warnings. URL Inspection of all 12 sitemap URLs: PASS, indexed, robots allowed, canonical matches. The permission problem from earlier today is resolved. Query report works but has no data in the last 28 days, so it covers 2025-08-02 to 2026-11-25 (stale): 389 clicks, 9053 impressions, 33 pages. Query-driven changes are not wanted, so none were made.
- PageSpeed Insights (mobile): / perf 96, a11y 91, SEO 100; /timetable.html perf 81, a11y 94, SEO 100; /studio/membership/ perf 83, a11y 93, SEO 100. The quota problem is resolved.
- AI visibility (2 themes: Seattle/Bellevue/Redmond Bhangra, kids Bhangra): rhythmsofindia.com cited 0/2 by URL. Third-party listings (MapQuest, localgymsandfitness, Seattle Mag) cite Rhythms of India and say it is Seattle-area specialist for Bhangra/Giddha, with kids 7-12 and 13+ classes. Competitors: Rangeela Dance Company, ABC Dance Center (Renton), Live2Dance.
- Needs a human: third-party listings disagree on whether the studio is in Bellevue or Redmond. Owner should check the listings (MapQuest, localgymsandfitness, Google Business Profile) match the address on the site.
- Outbound links: not re-checked (no edits to those files).
- Changes: none.
- Ideas: add a short "kids classes by age" answer block on the timetable page if the age groups (7-12, 13+) are confirmed on-site; fix the stale listing locations; revisit the low-CTR /events.html and /studio/membership/ titles only if the owner wants CTR work.

## 2026-12-01
- Health: all 22 checks passed (12 sitemap pages, redirects, TLS, crawler files).
- Search Console: no failures. Sitemap OK; URL Inspection of all 12 sitemap URLs PASS (indexed, robots allowed, canonical matches). Query report 2026-11-01 to 2026-11-28: 1 click, 30 impressions across 7 pages (home page 19 impressions, avg position 6.0). Query-driven changes not wanted, none made.
- PageSpeed Insights (mobile): / perf 97, a11y 91, SEO 100; /timetable.html perf 79, a11y 94, SEO 100; /studio/membership/ perf 80, a11y 93, SEO 100.
- AI visibility (2 themes: kids Bhangra near Seattle/Bellevue/Redmond, Bollywood classes Seattle): rhythmsofindia.com cited 2/2 (home, timetable and instructors pages for kids Bhangra; home page for Bollywood). Competitors: Rangeela Dance Company, BollyWorks, Mohini School of Dance, Chhamma Chhamma. The answer noted the timetable shows no upcoming classes (latest listed session June 2026).
- Outbound links: not re-checked (no edits to those files).
- Changes: none.
- Needs a human: the timetable page shows no upcoming classes, and AI answers repeat that. If classes are running, update the timetable data (generated from data/*.json, outside the agent's paths).
- Ideas: re-check timetable data next week; search the remaining themes (weddings/events, adult beginner).

## 2026-12-08
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: no failures. URL Inspection of all 12 sitemap URLs PASS (indexed, robots allowed, canonical matches). Query report 2026-11-08 to 2026-12-05: 7 clicks, 361 impressions across 12 pages (home 189 impressions, avg position 9.7). Query-driven changes not wanted, none made.
- PageSpeed Insights (mobile): / perf 94, a11y 91, SEO 100; /timetable.html perf 88, a11y 94, SEO 100; /studio/membership/ perf 90, a11y 93, SEO 100.
- AI visibility (2 themes: adult beginner Bhangra, Bhangra near Seattle/Bellevue/Redmond): rhythmsofindia.com cited 0/2 by URL. Third-party listings (MapQuest, localgymsandfitness, Seattle Mag) cite the studio as the Seattle-area Bhangra/Giddha specialist with kids 7-12 and 13+ tracks; the adult class details are missing from those listings. Competitors: Rangeela Dance Company, Live2Dance Seattle (Bhangra-Hop, adults), Rang Rasiya (Garba, Redmond).
- Outbound links: not re-checked (no edits to those files).
- Changes: none.
- Needs a human: listings still disagree on Bellevue vs Redmond for the studio address; confirm adult beginner classes exist before the site says so.
- Ideas: if adult beginner classes run, add a short confirmed-facts line to timetable/registration; revisit weddings/events theme only if the owner confirms the studio performs.

## 2026-12-15
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: no failures. Sitemap 0 errors / 0 warnings. URL Inspection of all 12 sitemap URLs PASS (indexed, robots allowed, canonical matches). Query report 2026-11-15 to 2026-12-12: 20 clicks, 660 impressions across 12 pages (home 374 impressions, 5.3% CTR, avg position 8.8). Query-driven changes not wanted, none made.
- PageSpeed Insights (mobile): / perf 97, a11y 91, SEO 100; /timetable.html perf 89, a11y 94, SEO 100; /studio/membership/ perf 90, a11y 93, SEO 100.
- AI visibility (2 themes: Bollywood classes Seattle/Bellevue, Bhangra for weddings/events): rhythmsofindia.com cited 0/2. Competitors: Rangeela Dance Company, BollyWorks, Dance Tantra, Nalini Dance (Bellevue), UW Kahaani and UW Bollywood Dance Team (event hire). Wedding/event results are Zola/GigSalad vendor listings.
- Outbound links: the sandbox proxy blocks youtube, instagram, facebook, google, forms.office.com and i.ytimg.com (connection refused, not real breakage); no 404/410 among reachable hosts (bare font preconnect hosts return 404, expected). Not re-checked via other means.
- Changes: none.
- Needs a human: confirm whether the studio performs at weddings/events or offers Bollywood classes before the site says so; listings still disagree on Bellevue vs Redmond.
- Ideas: add a confirmed-facts Bollywood/events line only after owner confirmation; remaining theme to search next: adult beginner and kids; consider allowing the proxy to reach YouTube/Instagram for link checks.

## 2026-12-22
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: no failures, no warnings. URL Inspection of all sitemap URLs PASS; legacy WordPress URLs: 14 of 33 report "Page with redirect" (expected), the rest unknown to Google (fine). CrUX unavailable (not enough traffic). Query report 2026-11-22 to 2026-12-19: 31 clicks, 915 impressions across 12 pages (home 542 impressions, 5.5% CTR, avg position 8.6). Query-driven changes not wanted, none made.
- PageSpeed Insights (mobile): / perf 95, a11y 91, SEO 100; /timetable.html perf 87, a11y 94, SEO 100; /studio/membership/ perf 90, a11y 93, SEO 100.
- AI visibility (2 themes: kids Bhangra near Seattle/Bellevue/Redmond, adult beginner Bhangra Seattle): rhythmsofindia.com cited 0/2 by URL. Third-party listings (MapQuest, localgymsandfitness) cite the studio for kids 7-12 / 13+ and adults. Competitors: Rangeela Dance Company, Live2Dance Seattle, CoffeeDance (K-pop, not a match).
- Outbound links: not re-checked (no edits to those files).
- Changes: none.
- Needs a human: open Search Console > Pages and paste the reasons and counts (e.g. Page with redirect, Not found 404, Crawled - currently not indexed); also check Manual actions and Security issues in the UI (not in the API). Listings still disagree on Bellevue vs Redmond.
- Ideas: add a confirmed-facts adult-beginner line to timetable/registration if the owner confirms; revisit when the Page indexing reasons are provided.

## 2026-12-29
- Health: all 22 checks passed (13/13 pages, 12 sitemap pages, 3/3 redirects, TLS, crawler files).
- Search Console: no failures, no warnings. Sitemap URLs all PASS; legacy WordPress URLs: 14 of 33 report "Page with redirect" (expected), the rest unknown to Google (fine). CrUX unavailable (not enough traffic). Query report 2026-11-29 to 2026-12-26: 35 clicks, 1118 impressions across 13 pages (home 671 impressions, 4.9% CTR, avg position 8.7). Query-driven changes not wanted, none made.
- PageSpeed Insights (mobile): / perf 98, a11y 91, SEO 100; /timetable.html perf 87, a11y 94, SEO 100; /studio/membership/ perf 90, a11y 93, SEO 100.
- AI visibility (2 themes: Bhangra near Seattle/Bellevue/Redmond, Bhangra for weddings/events): rhythmsofindia.com cited 0/2 by URL. Third-party listings (MapQuest, localgymsandfitness) are cited for the studio as the Seattle-area Bhangra/Giddha specialist, with a Redmond address in one listing and Bellevue in another. Competitors: Rangeela Dance Company, Rang Rasiya, UW Kahaani (GigSalad), Zola/DJ vendor listings for events.
- Outbound links: not re-checked (no edits to those files).
- Changes: none.
- Needs a human: open Search Console > Pages and paste the reasons and counts; check Manual actions and Security issues in the UI (not in the API). Listings still disagree on Bellevue vs Redmond. Confirm whether the studio performs at weddings/events before the site says so.
- Ideas: add a confirmed-facts adult-beginner or events line only after owner confirmation; revisit when Page indexing reasons are provided.

## 2026-12-31 (follow-up: Search Console Not found (404))
- Owner reported Search Console > Page indexing > Not found (404): validation failed on 2026-12-25 for 1 URL, `https://www.rhythmsofindia.com/home/` (started 2026-12-08).
- Diagnosis: www 301s to `https://rhythmsofindia.com/home/`, which returns 404. `/home/` is an old WordPress home path and is not in the legacy redirect rules or `LEGACY_REDIRECT_URLS` in `server.js`, so `gsc-status.mjs` never inspected it.
- Needs a human (`server.js` is outside the agent's paths): in the legacy redirect middleware add
  `if (p === '/home/' || p === '/home') { return res.redirect(301, '/'); }`
  and add `'/home/'` to `LEGACY_REDIRECT_URLS` so IndexNow resubmits it. After deploy, click "Start new validation" on the Not found (404) report; Google recrawl needed to confirm.
- Carry forward until the 404 group clears. Ask the owner for example URLs from any other failing Page indexing groups.
- Ideas: add `/home/` to the URLs `gsc-status.mjs` checks (outside agent paths, `.github/`).
