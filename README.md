# DeadlineVault — Novel Product 5 (Money/Bills/Benefits)
Built Dec 29, 2026 for Dakota McCall. $0 static web app. No Plaid, no bank login, no financial-advice claims.

## The gap
Money people are already owed dies on deadlines scattered across five places: bill due dates, benefit recertifications, settlement claim deadlines, expiring credits/freebies, unclaimed property. Existing tools cover one slice (budgeting apps = bills; state portals = one benefit; settlement lists = claims). Nothing ranks ALL of them by what missing each one costs you, and nothing starts from the letter/text people actually receive. DeadlineVault does both: paste-a-notice extraction + cost-of-missing risk ranking + proof checklists + calendar alarms.

## Evidence people miss money/deadlines
- FTC study of 149 consumer class actions: median claims rate 9% (weighted mean 4%); email notice ~3%. https://www.consumer-action.org/news/articles/the-benefits-of-class-actions-winter-2019-2020
- JAMA Network Open (Massachusetts, 70,799 SNAP participants with young children): 40.9% lost benefits up to 30 days for administrative reasons incl. missed recertification deadlines. https://pmc.ncbi.nlm.nih.gov/articles/PMC9449793/
- LendingTree: 45% paid a bill late in past year; 28% of late payers forgot, 28% mixed up due date. https://www.lendingtree.com/debt-consolidation/affording-bills-survey/
- Federal Reserve: ~16-17% of adults did not pay all bills in full in prior month; parents/renters hit hardest. https://www.fool.com/money/research/late-bills-statistics/
- NAUPA estimate ~$70B unclaimed property held by states (~1 in 7 Americans). https://draintheunclaimed.com/economic-value-added-lost/

## MVP (working, tested)
- `index.html` landing + evidence stats + pricing (Free / Family $4/mo / Founding lifetime $19) + waitlist
- Paste-a-notice parser (type/amount/date extraction, on-device)
- Radar ranked by risk = urgency × log(amount); overdue/critical/soon/watch bands
- At-risk totals (7d/30d), per-type proof checklists, filters, done/delete
- .ics calendar export with 3-day + 1-day alarms, JSON backup, localStorage persistence, demo seed
- Disclaimer: organizational tool only, verify official source, never pay upfront for claims

## Test
`node test.mjs` → ALL TESTS PASS (parser x4, risk ranking, bands, totals, ICS). Served locally: index 200, app.js 200.

## Deploy ($0)
Static files → GitHub Pages (midnightmichigan) or any static host; no build step.

## First-dollar path
1. Deploy free radar; post in benefits/parenting/deals communities with the 9%/40.9% stats (help-first, no spam).
2. Founding lifetime $19 via existing Stripe/PayPal checkout link added to pricing (one saved late fee = payback story).
3. Family $4/mo once text/email nudges + state settlement/unclaimed watch exist (the recurring-value layer).
4. B2B later: food banks, libraries, benefits navigators white-label the radar for clients.
Honest limit: no revenue yet; value proof = waitlist signups + repeat radar use.
