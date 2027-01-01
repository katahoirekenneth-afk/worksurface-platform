# Worksurface economic bulletin, cost tracker and price marketplace: software design document

01/01/2027 · Kenneth Musinguzi Katahoire (owner) · Status: Issue 1 on `main` (01/01/2027), with the Economy view in the working app.

## Purpose
Turn official statistics into a monthly bulletin that tells each line of work what changed, what it costs them and what to check next. It runs as a page and as a news feed on the worksurface.

## Parts
| Part | File | Job |
|---|---|---|
| Content | `economy/feed.json` | Every figure, story, reader briefing, source and gap for one issue |
| Calculations | `economy/economy-core.js` | Price-and-cost check, national gauges, feed validation |
| Statements | `calc-core.js` (unchanged) | `operatorStatement('co_upsilon_return', output, cost)` |
| Page | `economy/index.html` (page 21) | Shows the feed; holds no figures of its own |
| Tests | `tests/economy.test.cjs` | Recomputes derived figures; rejects entries without a source |

## Feed contract (`rei-economy-feed/1`)
- `sources`: key → [title, https link, origin]. Press coverage of an official report must say "via press".
- `items`: id, scale (Macro, Micro, Operations or Finance), title, body, gain (α), pay (β), `for` (reader ids), optional `calc`, `src`.
- `readers`: id, name, lead, three `facts`, three `do` actions, `src`.
- `gauges`: measured, allowed, unit, side (`max` or `min`), and the two statements.
- `calculator`: yearly price rises and example cost shares. The examples are made up and labelled so.
- `gaps`: what the issue could not confirm. Never leave this out.

## Where the framework applies
| Use | Rule | Status |
|---|---|---|
| Business prices against costs | coϒ = output ÷ cost = 1 + α/β | In use |
| National figures against official targets | measured ÷ allowed, same unit | In use, with plain labels |
| Consistency of a price series | coσ | Hold until there are 50 measurements from a stable process |
| Public debt and interest | coρ | Do not use. The 40° limit was set for staff workload and gives a false "Healthy" |
| Forecasting with zeta or co-series constants | None | Research only. Test first, as below |

**Test before any forecast is published.** Write down the formula and its forecast before each UBOS release. Compare its error over at least 12 months with two simple rivals: "same as last month" and the Bank of Uganda forecast. Publish it only if it beats both.

## Monthly routine
1. On UBOS release day (month end), copy `feed.json` and raise `issue`, `date` and `data_to`.
2. Update from UBOS (CPI, PPI, labour), Bank of Uganda, Finance Ministry, FEWS NET, FAO/WFP, World Bank and IMF.
3. Record a gap when a source cannot be opened. Do not carry an old figure forward without its date.
4. Update the derived figures in the test, then run `node --test tests/*.test.cjs`.
5. A named editor reads every story against its source and approves the issue.

## In the worksurface (done 01/01/2027)
1. The page is registered as page 21, route `economy/index.html` (the register only takes `…/index.html` routes).
2. The app's **Economy** view (Value workspace) loads `economy/feed.json` and `economy/rates.json`. It shows the briefing for the organization's line of work, picked from its ISIC section (I → `hotel`, F and M → `build`, H → `move`, A → `farm`, G and C → `trade`, K → `finance`, O and Q → `public`, P → `jobs`), and the person can choose another.
3. "Create task" on each action asks for confirmation, then adds a task and records the action and its sources in the task's log.
4. **Operations headlines**: a live list recalculated every minute on the one Kampala clock, from the task list (coϒ of value against cost), the two calculators and the bulletin's gauges and stories. Each line names its source.
5. **Construction cost calculator** (`constructionEstimate` and `plannedSpend` in `calc-core.js`): bill of quantities (UGX or USD at the Bank of Uganda rate), crew pay plus 10% NSSF, plant diesel, site power (plus VAT when not registered), other costs, overhead, contingency, price rise on materials to the middle of the job, the cost of carrying the money until paid at the average loan rate, and the margin. It shows the price to quote, cost per working day, coϒ of price against cost, an agreed fixed price tested against today's cost, and planned spending by now from the work calendar. "Create task with this cost and price" adds the job as a task.
6. **Guest cost calculator** (`guestNightCost` in `calc-core.js`): monthly staff with NSSF, power, water, generator diesel, rent and other costs spread over occupied room-nights, plus food per guest and amenities per room-night. It shows the cost per room-night and per guest, the break-even rate and occupancy, the monthly gain or loss, coϒ of the rate against cost, and the effect of a food price rise (default: the latest food inflation in the feed). Above UGX 300m a year the rate is counted without VAT.
7. Examples are labelled as made-up until the person changes a figure. Inputs are kept with the rest of the app's state.
8. Tests: `tests/economy-calculators.test.cjs` (hand-worked), `tests/browser-economy.cjs` (1280 and 400 px).

For Base44, store `feed.json` as one `EconomyIssue` record per month and use the same field names.

## Limits
- General information, not personal investment, tax or legal advice. Get advice on Capital Markets Authority licensing before selling tailored investment recommendations.
- Link to sources and rewrite in our own words. Check each agency's reuse terms before charging for the bulletin.
- Show no agency logo, and do not imply endorsement.

## Cost tracker and price marketplace

### Purpose
Cost an organization, project or task before it starts, log what it really costs each day, and test whether it is worth doing. Official rates are filled in. Quantities are the user's.

### Parts
| Part | File | Job |
|---|---|---|
| Rates | `economy/rates.json` | Tariffs, fuel, taxes, fees, pay by region, industry profiles, cost outlook; each with a source |
| Marketplaces | `economy/markets.json` | Marketplaces, price guides, import charges and ad slots |
| Calculations | `economy/costs-core.js` | All tracker formulas |
| Screen | `economy/costs-ui.js`, `economy/costs.css` | Forms, log, results, saving |
| Tests | `tests/costs.test.cjs` | 20 checks, including hand-worked examples |

### Rules
| Result | Rule |
|---|---|
| One-time cost | Registration + first trading licence + the user's items. Dollar items use the Bank of Uganda rate |
| Running cost | Quantity × official rate, plus pay × 1.10 for NSSF. VAT is added to electricity and water until sales pass UGX 300m a year |
| Sales needed per day | (running cost − materials) ÷ (1 − materials ÷ sales) ÷ working days |
| Worth it | coϒ = value ÷ cost, both in today's money. Loan interest is left out here because the discount rate covers it |
| Cost growth | 8% in year 2, then 5% a year (Bank of Uganda forecast and target) |
| Plan against actual | Month's plan × day ÷ days in month − spending logged. One-time costs are kept apart |
| Region | Payroll × (1 − median pay there ÷ median pay here). Rent, transport and lost sales are typed in by the user |
| Import cost | Goods + freight, then duty, VAT on both, 6% withholding tax and 2.5% in levies |
| Price check | At least two quotes from the last 30 days. Within 15% of the middle quote is in line |

### Data to confirm or improve
- **Water:** the 2026 business rate was not found. The figure is the 2024 rate raised like the home rate. Replace it from an NWSC notice.
- **Pay by region:** from 2021, and it mixes different jobs. Replace it when UBOS publishes a newer survey.
- **Industry cost shares:** from 2019/20.
- **Trading licences:** Kampala only. Add other cities and councils.
- **Electricity:** rates ran to 31 December 2026. Update when the regulator announces January's.
- **Government price guide (PPDA, August 2026):** could not be opened by our tools. If its regional columns are confirmed, add them to the region comparison.

### Saving and privacy
On claude.ai, each person's plans and log go in their own private area (`data/users/<id>`), and sync between phone and computer. On GitHub Pages they stay in the browser. In the full worksurface, move them to the organization's database with its existing access rules.

### Marketplace and ads
- Links open a search on the other site. The page cannot read prices there, so users type in the quotes they find.
- To show live prices, get a partner feed or written permission from each marketplace.
- Mark every paid ad "Paid ad". Ads never change the order of marketplaces or a price check.
- Before selling space, set ad rules: no misleading claims, seller identity checked, a contact for complaints.

## Tenders and bid offers

### Purpose
Show published tenders that fit the organization's sector and specialisms, how far each one is confirmed, and whether there is still time to prepare a bid, so that engineering, consulting and other professional firms find work they can bid for.

### Parts
| Part | File | Job |
|---|---|---|
| List | `economy/tenders.json` (`rei-tenders/1`) | Each tender with buyer, category, specialisms, ISIC sections, place, funder, deadline and time, confirmation level, note and links; official and press directories; "Before you bid" checklist |
| Check | `economy/economy-core.js` `validateTenders` | Known level, category and specialisms, a real deadline date, https links, no duplicates |
| Match | `calc-core.js` `tenderMatch` | Specialisms count twice, the ISIC section once, a wanted category once; working days left to the deadline on the work calendar; Open, Too little time to prepare, Closed |
| Screen | Economy view, "Tenders and bid offers" | Profile (specialisms, kinds of tender, days needed to prepare), list with best match first, "Create bid task" after confirmation, one headline in Operations headlines |

### Confirmation levels
- **Official:** seen on the procuring entity's own site or the e-GP system (`egpuganda.go.ug`).
- **Press report:** a newspaper report of an official notice.
- **Lead:** seen only on an aggregator. Shown, but never as confirmed; the note says what to check.

A bid task carries the tender's sources in its log and four open items: the official notice and bidding document, eligibility documents, key staff CVs and registration, and bid security.

### Refreshing the list
1. Each week, open the official directories in the list: e-GP bid notices (works, consultancy), New Vision and Daily Monitor tenders, UNGM, UEGCL and the other buyers you follow.
2. Add a tender with its official link, or mark it `lead` with the aggregator link and a note. Give the deadline as printed; add the time when the notice has one.
3. Remove tenders more than a month past their deadline, raise `checked`, run `node --test tests/*.test.cjs`, then update the artifact.

### Limits found on 01/01/2027
- The e-GP notice pages, New Vision's tender list, the World Bank notice page and UNGM's search fill in their content with JavaScript, and the Daily Monitor tenders page refused our reader. The list could not be read automatically, so tenders are added by a person from the official pages.
- Reading or copying these sites automatically needs their permission or an official feed. Ask PPDA about a data feed for the e-GP system before automating.
- The list gives no legal or procurement advice. The official notice and the PPDA rules decide.
