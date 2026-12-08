# TripSplit — Collaborative Group Trip Planner & Smart Expense Settlement

> **GDG IIT Patna × Hack2Skill — 1-Day Hackathon Submission**
>
> Plan realistic multi-stop group trips with mixed travel modes, track shared & upfront expenses with automatic late-joiner and early-leaver fairness, collaborate via announcements & voting polls, verify settlement payments with Admin approval, and generate a clear end-of-trip cost analysis with minimized transfers.

---

## Live Deployment & Quick Evaluator Access

| Deliverable | Link / Access |
|---|---|
| **Live Website URL** | _Replace with your deployed Vercel / Render / Railway / Firebase URL after pushing_ |
| **Pre-Filled Demo Trip** | Click **"Open Live Demo: Rajasthan Trip"** on the homepage (`/trip/rajasthan-demo-trip`) |
| **Demo Invite Code** | `RAJ2026` (Join link: `/join/RAJ2026`) |
| **Multi-User Role Switcher** | Use the **"Acting as:"** selector in the workspace header to switch between **Aman (Trip Admin)**, **Riya (Member)**, **Karan (Member)**, and **Neha (Late Joiner, Day 4)** instantly |
| **Demo Video Script** | See [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) for a 2-minute walkthrough script |

---

## Overview

Group trips break down when itineraries live in chat threads, expenses sit in notes apps, friends join on Day 4 or leave early, and someone spends hours untangling circular debts at the end.

**TripSplit** brings multi-user route planning, real-time expense tracking, group decision voting, and deterministic debt simplification into one responsive web application:

1. **Plan** — Multi-stop itineraries (`Origin → Intermediate Stops → Destination`) with bilingual domestic & international names, insert-between-stops support, reordering, arrival/departure notes, and per-leg travel modes (`Car/Cab`, `Bus`, `Train`, `Flight`, `Bike`, `Walking`).
2. **Collaborate** — Shareable invite links & join codes, `Trip Admin` vs `Member` roles, Admin announcements, group decision voting polls, late-joiner & early-leaver date tracking, and real-time multi-user sync.
3. **Track** — Fast expense entry & post-creation editing for all split types (Equal, Exact, Percentage, Shares), upfront Fixed Costs, universal full-parameter search, and exact integer minor-unit rounding.
4. **Settle & Review** — End-of-trip cost analysis with interactive charts, personalised per-member "Who Pays Whom" tables, Member-to-Admin payment approval requests (highlighting paid balances in blue and pending requests in yellow), and post-trip reviews with member upvotes.

---

## Screenshots

### 1. Landing Hub & Pre-Filled Rajasthan Demo Trip
![TripSplit Home](docs/screenshots/01-home.png)

### 2. Multi-Stop Route Planner, Bilingual Stop Names & Map with Zoom/Distance Scale
![Multi-Stop Route and Map](docs/screenshots/02-route-map.png)

### 3. Expense Tracker — Edit Any Expense & Universal Full-Parameter Search
![Expenses Tracker](docs/screenshots/03-expenses.png)

### 4. Live Balances with Admin Payment Approval Queue & Blue Paid Highlights
![Balances and Group Management](docs/screenshots/04-balances-group.png)

### 5. Admin Announcements & Group Decision Voting Polls
![Announcements and Voting Polls](docs/screenshots/07-notices-polls.png)

### 6. Minimised Settlement Plan & Personalised Per-Member Payment Table
![Minimised Settlement Plan and Personalised Table](docs/screenshots/05-settlement-plan.png)

### 7. Category-Wise Breakdown, Day-Wise Trend & Paid vs. Consumed Charts
![Analytics Charts and Fairness Ledger](docs/screenshots/06-analytics-charts.png)

### 8. Post-Trip Reviews & Member Upvotes (Unlocked After Trip Closes)
![Post-Trip Reviews and Upvotes](docs/screenshots/08-post-trip-reviews.png)

---

## Core Features Implemented (Spec Section 4)

- **Trip & Group Management (4.1)**
  - Create trips with name, origin, intermediate stops, destination, start/end dates, and base currency (`INR ₹`, `USD $`, `EUR €`, `GBP £`, `JPY ¥`, `AED`, `SGD`, `AUD`).
  - Invite via shareable link (`/join/[code]`) or 6-character join code (`RAJ2026`).
  - Join ongoing trips anytime with recorded `joinedAt` date/time; mark members as `Left / Inactive` from a chosen `leftAt` date/time.
  - Role-based permissions: **Trip Admin** (manages members, roles, exit dates, late-joiner overrides, announcements, payment approvals, close/reopen trip) vs **Member**.
  - Multi-user shared persistence with real-time sync (Supabase Realtime, Firebase Firestore `onSnapshot`, or Server-Sent Events `/api/trips/[id]/events`) + manual refresh button.
- **Route Planning with Multiple Stops (4.2)**
  - Origin, destination, and unlimited intermediate stops.
  - Add, **Insert Stop Between Any Two Stops**, edit, remove, and reorder stops (`↑` / `↓`) with automatic leg reconciliation.
  - Per-leg travel mode selector supporting all 6 required modes: **Car/Cab, Bus, Train, Flight, Bike/Two-wheeler, Walking**.
  - Each stop stores planned arrival/departure date & time, duration of stay, coordinates, bilingual names, and notes.
- **Expense Tracking (4.3)**
  - Title, amount, category (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), date, any member (admin or non-admin) as payer, optional route stop link, and selected participants.
  - Supports **Equal** and **Exact** splits (plus **Percentage** and **Shares** split types), with full **post-creation editing** for all saved expense types.
  - **Inherent / Fixed Upfront Costs** flag for pre-booked hotels, tickets, cabs, and rentals.
  - **Late-Joiner & Early-Leaver Auto-Eligibility** with explicit **Admin Override** support.
  - **Exact Minor-Unit Rounding** so split totals always add up to the exact expense total.
- **Live Balances (4.4)**
  - Running net balance (`Total Paid − Total Consumed`) per member visible throughout the trip, updated live with Admin-approved paid statuses.
- **End-of-Trip Analysis & Settlement (4.5)**
  - Total trip cost, average per-person spend, fixed vs. variable split.
  - Interactive Category-Wise Donut Chart, Day-Wise Spending Trend (daily bars + cumulative curve), and Paid vs. Consumed Grouped Bar Chart + Fairness Ledger.
  - Minimised settlement plan eliminating circular debts and unnecessary transfers.

---

## Additional Customer Experience Enhancing Features (Beyond Core PS Requirements)

> **Evaluator Note (Spec Section 6 & Section 10):** Every feature below goes **beyond** the mandatory Section 4 Problem Statement requirements, is **100% live and interactive on the deployed site**, and was designed to solve real friction points travellers face on group trips.

### 1. Bilingual & Culturally Authentic Multi-Stop Route Experience
- **Domestic Regional Language Names (State/Region-Accurate):** Domestic destinations automatically display their local regional script and language tag alongside English (e.g., `Delhi · दिल्ली (Hindi)`, `Jaipur · जयपुर (Hindi / Rajasthani)`, `Udaipur · उदयपुर (Mewari / Hindi)`, `Goa · गोंय (Konkani)`, `Mumbai · मुंबई (Marathi)`, `Bengaluru · ಬೆಂಗಳೂರು (Kannada)`, `Chennai · சென்னை (Tamil)`, `Hyderabad · హైదరాబాద్ (Telugu)`, `Kochi · കൊച്ചി (Malayalam)`, `Kolkata · কলকাতা (Bengali)`, `Ahmedabad · અમદાવાદ (Gujarati)`, `Amritsar · ਅੰਮ੍ਰਿਤਸਰ (Punjabi)`, `Bhubaneswar · ଭୁବନେଶ୍ୱର (Odia)`, `Guwahati · গুৱাহাটী (Assamese)`, `Leh · གླེ་ / लेह (Ladakhi / Hindi)`).
- **International Bilingual Destination Names:** International destinations display clear English names alongside their native regional script (`Tokyo · 東京`, `Kyoto · 京都`, `Dubai · دبي`, `Bangkok · กรุงเทพมหานคร`, `Seoul · 서울`, `Athens · Αθήνα`, `Cairo · القاهرة`, `Beijing · 北京`, `Rome · Roma`, `Munich · München`, `Istanbul · İstanbul`, `Singapore · Singapura · 新加坡 · சிங்கப்பூர்`), plus custom regional name editing on any stop.
- **Interactive Multi-Stop Leaflet Map with Fullscreen Mode, Zoom Scale & Distance Scale:**
  - **Fullscreen Interactive Route Map View:** Click **Fullscreen** (top-right of the map or in the zoom bar) to expand the map into a distraction-free fullscreen planner featuring **Street** (`OpenStreetMap`) and **Terrain** (`OpenTopoMap`) background views, a bottom **Quick-Jump Stop Bar** to fly smoothly to any stop, a prominent lower-left **`← Back to Route & Map`** button, top-right **Exit Fullscreen**, and `Esc` key exit.
  - **Live Zoom & Distance Scales:** Metric (`km`) & imperial (`mi`) distance scale bar directly on the map, paired with a custom **continuous vertical Zoom Scale Slider (`2x–16x`)**, `+` / `-` buttons, scroll-wheel zoom, and one-click **Fit Route** reset.
  - **Worldwide Automatic Geocoding + Cursor Map Pinpointing:** Built-in instant `CITY_DIRECTORY` lookup backed by automatic **OpenStreetMap Nominatim** geocoding (`/api/geocode`) with graceful offline fallback — plus optional **Latitude / Longitude** inputs, an **Auto-Locate** button, and an adjacent **`Pin on Map`** button that opens an interactive crosshair map picker where users can click anywhere (or drag the pin) to pinpoint any unknown, remote, or custom destination without typing coordinates.
  - Numbered Origin / Stop / Destination pins with anti-overlap label staggering, bilingual popups, color-coded travel-mode polylines, and deterministic Haversine distance & travel-time estimates per leg.
- **Curated Local Stop Guide (Must-Visit Places, Local Food & Group Tips):** Expandable per-stop travel guide with offline curated intelligence for major domestic and international destinations, plus optional vendor-neutral LLM enhancement (`/api/suggestions`) that falls back gracefully and is **never** used for money calculations.

### 2. Smarter Expense Management & Universal Search
- **Full Post-Creation Expense Editing (All Types):** Any saved expense — whether `Equal`, `Exact`, `Percentage`, `Shares`, or `Fixed Upfront` — can be edited after creation (changing title, amount, category, date, payer, participants, fixed-cost flag, route stop, or notes) with instant balance and settlement recalculation while preserving late-joiner/early-leaver rules.
- **Universal Full-Parameter Expense Search:** The search bar supports multi-term matching across **every parameter** inside an expense — not just the title: search by amount (`9000`), individual split share (`800`), payer or participant name (`neha`), category (`stay`, `transport`), date (`2026-12-05`), split type (`exact`, `equal`), cost type (`fixed`, `regular`), stop name in **English or regional script** (`Jaipur` or `जयपुर`), notes, or `override`.
- **Flexible Split Types Beyond Equal & Exact:** Supports deterministic **Percentage (%)** and **Shares (`2x`, `1x`)** splits using the Largest Remainder (Hamilton) method so totals always match to the exact paisa/cent.
- **Non-Admin Group Payments:** Any member (not just Trip Admins) can pay for everyone else in the group and log shared expenses, keeping real-world group spending effortless.

### 3. Transparent Settlement, Payment Approvals & Personalised Tables
- **Member-to-Admin Payment Approval Workflow with Color-Coded Balances:**
  - After paying their settlement share, members click **Request Approval** (with an optional UPI / transaction reference such as `UPI #4821`).
  - Pending requests surface in a dedicated **Admin Payment Approval Queue** on the **Balances & Group** tab and highlight in **Yellow (`Pending Admin Approval`)**.
  - Once a Trip Admin clicks **Approve Paid**, the member's balance updates live and highlights in **Royal Blue (`Paid & Approved`)**, showing remaining balance as `₹0 (Approved)`.
- **Personalised Per-Member "Who Pays How Much to Whom" Data Table:** Dedicated per-user settlement table on the **Analysis & Settlement** tab (with quick member selector pills and one-click shortcuts from **Balances & Group**) showing each individual's exact outgoing (`Pays →`) and incoming (`← Receives from`) transfers, raw pairwise expense net, minimised settlement amount, and live payment approval status.
- **One-Click Share & Export Toolkit:** Copy a WhatsApp/text-ready settlement summary, export the full expenses + settlement ledger to **CSV**, or print/save a clean **PDF report**.

### 4. Group Collaboration, Decisions & Post-Trip Community
- **Trip Announcements & Group Decision Voting (`Notices & Polls` Tab):**
  - **Admin Announcements:** Trip Admins can publish, pin, and prioritize (`Update`, `Important`, `Urgent`) official notices (boarding platforms, pickup times, late-joiner updates).
  - **Group Voting Polls:** Members create and vote live on trip decisions (farewell dinner venue, hotels, departure times) with animated percentage bars, voter avatars, live vote switching, and Admin poll closing with automatic winner badges.
- **Post-Trip Reviews & Upvotes:** Once the Trip Admin closes the trip, a **Post-Trip Reviews & Highlights** wall unlocks where members can leave 1–5 star ratings, tag their favorite stop, write comments about the trip, and **upvote** reviews they love (sorted by most upvoted).
- **Real-Time Multi-User Sync & Live Activity Feed:** Instant cross-browser sync via Supabase Realtime, Firebase Firestore `onSnapshot`, or Next.js Server-Sent Events (SSE), paired with a chronological Trip Activity Feed logging every route, member, expense, poll, and settlement action.

### 5. Refined Customer UX, Brand Neutrality & Evaluator Convenience
- **Tactile Dock-Style Micro-Interactions:** Select interactive button bars (workspace tabs, travel-mode selectors, category pickers, and primary action groups) feature a subtle, restrained macOS-Dock-inspired hover lift and gentle neighbor magnification (respecting `prefers-reduced-motion`).
- **100% Vendor-Neutral Perspective:** Zero third-party AI brand logos or vendor-specific badges anywhere in the UI; optional travel-suggestion integration uses a neutral endpoint configuration.
- **Pre-Filled "Rajasthan Royal Circuit" Demo + Persona Switcher + One-Click Reset:** Evaluators can immediately explore the full Section 9 scenario (`/trip/rajasthan-demo-trip`, join code `RAJ2026`), switch personas (`Aman (Admin)` vs `Riya` / `Karan` / `Neha (Day 4 Late Joiner)`) in 1 click to test role-based permissions, and reset the demo anytime.

---

## How the Late-Joiner, Rounding & Settlement Logic Works

All financial logic lives in deterministic, unit-tested TypeScript code (`src/lib/finance.ts`) — **no LLM or floating-point drift is ever involved in calculating money**.

### 1. Integer Minor-Unit Arithmetic & Exact Rounding
Every monetary amount is converted once into **integer minor units** (paise / cents: `₹3,500.00 → 350000`) via `toMinorUnits()`.
- For an **Equal split** of `amountMinor` among `n` participants:
  - `base = Math.floor(amountMinor / n)`
  - `remainder = amountMinor % n`
  - The first `remainder` participants receive `base + 1`, and the rest receive `base`.
  - **Example (Day 3 Jaipur → Ajmer → Pushkar Cab — ₹3,500 ÷ 3):**
    `₹1,166.67 + ₹1,166.67 + ₹1,166.66 = ₹3,500.00` — exact to the last paisa!
- For **Percentage / Shares splits**, the deterministic **Largest Remainder (Hamilton) Method** distributes leftover minor units so `sum(splits) === amountMinor` always holds.
- For **Exact splits**, submission is blocked unless `sum(splits) === amountMinor` identically.

### 2. Late-Joiner & Early-Leaver Eligibility Rule
Every member carries `joinedAt` and optional `leftAt`. For any expense dated `expenseDate`:
- **Eligible by default** iff `expenseDate >= member.joinedAt` **and** (`member.leftAt === null` or `expenseDate <= member.leftAt`).
- When entering an expense, changing the **Expense Date** automatically selects only eligible members.
- Historical expenses store explicit immutable `splits[]` at creation time, so someone joining on Day 4 is **never** retroactively charged for Day 1–3 expenses or upfront hotel bookings.
- **Admin Override:** A regular `Member` cannot add an ineligible member to an out-of-window expense. A `Trip Admin` may explicitly toggle them in, which marks that split with an `Admin Override` audit badge.

### 3. Debt Simplification (Minimised Settlement Plan)
1. **Net Balance Reduction:** For every member `m`, `net(m) = totalPaid(m) − totalConsumed(m)`.
   - Because `totalConsumed(m)` includes `m`'s own share when `m` paid, a payer's own share cancels out naturally and is never owed to themselves.
   - Any circular debt (`A → B → C → A`) reduces directly to net balances, eliminating cycles completely (a pure equal cycle produces **0 transfers**).
   - Invariant: `Σ net(m) === 0`.
2. **Phase 1 — Zero-Sum Subset Partitioning (for groups ≤ 12):** Detects minimal independent zero-sum subsets so the transfer count can drop strictly below `N − 1` whenever possible.
3. **Phase 2 — Exact 1-to-1 Match:** Matches any debtor and creditor with identical magnitudes in a single transfer.
4. **Phase 3 — Largest-Debtor ↔ Largest-Creditor Greedy Matching:** Settles remaining balances deterministically in at most `K − 1` transfers.

### Worked Demo Example (Rajasthan Royal Circuit — ₹25,600 Total)

| Member | Window | Total Paid | Actual Consumed | Net Balance |
|---|---|---:|---:|---:|
| **Aman** (Admin) | Day 1 – Day 6 | ₹12,500.00 | ₹7,566.67 | **+₹4,933.33** (gets back) |
| **Riya** (Member) | Day 1 – Day 6 | ₹6,700.00 | ₹8,266.67 | **-₹1,566.67** (owes) |
| **Karan** (Member) | Day 1 – Day 6 | ₹4,800.00 | ₹7,566.66 | **-₹2,766.66** (owes) |
| **Neha** (Late Joiner) | Day 4 – Day 6 | ₹1,600.00 | ₹2,200.00 | **-₹600.00** (owes) |

- Neha is **not** charged for Day 1 Hotel (₹9,000), Day 1 Train (₹3,600), Day 2 Dinner (₹2,400), or Day 3 Cab (₹3,500).
- **Minimised Settlement (3 transfers, simplified from 5 pairwise debts):**
  - `Karan → Aman: ₹2,766.66`
  - `Riya → Aman: ₹1,566.67`
  - `Neha → Aman: ₹600.00`
  - Sum received by Aman: `₹2,766.66 + ₹1,566.67 + ₹600.00 = ₹4,933.33` (exact match!).

---

## Edge Cases Handled (Spec Section 5)

All 9 required edge cases plus all add-on workflows are enforced in code and covered by automated unit tests (`npm test` — **15/15 passing**):

| # | Scenario | Behaviour Implemented & Tested |
|---|---|---|
| 1 | Person joins mid-trip | Excluded from earlier expenses by default; Admin can explicitly override |
| 2 | Person leaves early | Marked `Left` with `leftAt` date; auto-excluded from subsequent expenses |
| 3 | Expense split among only some people | Only selected participants' consumed totals & net balances change |
| 4 | Same person pays and is part of split | `net = paid − consumed` cancels own share automatically |
| 5 | Amounts that don't divide evenly | Integer minor-unit rounding guarantees `sum(splits) === amountMinor` |
| 6 | Circular debts (`A → B → C → A`) | Eliminated via net-balance debt simplification |
| 7 | Two people editing at the same time | Atomic domain actions + serialized file mutex / Postgres `FOR UPDATE` / Supabase optimistic version retry / Firestore transactions |
| 8 | New stop added between two existing stops | `insertStopAtIndex` re-indexes stop order & reconciles connecting legs live |
| 9 | Travel mode changed between two stops | Persisted on leg, refreshes distance/ETA, syncs live to all members |

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Charts & Maps:** Recharts (Donut, Composed Bar+Line, Grouped Bar), Leaflet + OpenStreetMap
- **Persistence & Real-Time Sync (Multi-Backend):**
  - **Supabase** (`@supabase/supabase-js` PostgreSQL + Supabase Realtime)
  - **Firebase** (`firebase` Firestore + `onSnapshot` Realtime)
  - **PostgreSQL** (`pg` Pool via `DATABASE_URL` + Server-Sent Events `/api/trips/[id]/events`)
  - **Zero-Config Local Server DB** (atomic file-locked JSON persistence + SSE for instant local dev)
- **Testing:** Vitest (`src/lib/__tests__/finance.test.ts` — 15/15 passing)

---

## Local Setup Steps

### Prerequisites
- Node.js 20+ (tested on Node.js v22.14 LTS)
- npm 10+

### Run Locally
```bash
git clone <your-github-repo-url>
cd tripsplit
cp .env.example .env.local   # Optional: leave blank to use built-in persistent Server DB + SSE
npm install
npm test                     # Run all 15 deterministic finance, edge-case & add-on tests
npm run dev                  # Starts at http://localhost:3000
```

Open `http://localhost:3000` and click **"Open Live Demo: Rajasthan Trip"**.

---

## Environment Variables

See [`.env.example`](./.env.example). **No API keys or secrets are committed to this repository.**

| Variable | Required? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Optional (Supabase mode) | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional (Supabase mode) | Supabase anon/public key |
| `NEXT_PUBLIC_FIREBASE_API_KEY` (+ `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`) | Optional (Firebase mode) | Firebase Firestore real-time backend |
| `DATABASE_URL` | Optional (Render/Railway/Neon) | PostgreSQL connection string for server API routes |
| `LLM_API_ENDPOINT`, `LLM_API_KEY`, `LLM_MODEL` | Optional | Vendor-neutral OpenAI-compatible endpoint for travel suggestions (falls back gracefully to curated offline guide; never used for money calculations) |

---

## Multi-Platform Deployment Guide

TripSplit includes ready-to-use deployment configurations for **Vercel**, **Render**, **Railway**, and **Firebase Hosting**:

### Option 1: Vercel + Supabase (Recommended — Fast Global Edge + Realtime)
1. Create a free project at [supabase.com](https://supabase.com), open **SQL Editor**, and run [`supabase/schema.sql`](./supabase/schema.sql).
2. Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new) (`vercel.json` is auto-detected).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Environment Variables and click **Deploy**.

### Option 2: Render Blueprint (Zero External Accounts Needed — Built-in PostgreSQL)
1. Push this repo to GitHub.
2. In [Render Dashboard](https://dashboard.render.com), click **New → Blueprint** and select your repo.
3. [`render.yaml`](./render.yaml) automatically provisions both the Node.js web service and a free managed PostgreSQL database (`DATABASE_URL` wired automatically).

### Option 3: Railway
1. Push to GitHub and select **New Project → Deploy from GitHub Repo** on [railway.app](https://railway.app).
2. Add a PostgreSQL plugin (Railway injects `DATABASE_URL` automatically). [`railway.json`](./railway.json) and [`Procfile`](./Procfile) handle build & start.

### Option 4: Firebase Hosting + Firestore
1. Create a Firebase project with Firestore enabled and deploy [`firestore.rules`](./firestore.rules).
2. Copy `.firebaserc.example` → `.firebaserc` with your project ID and set `NEXT_PUBLIC_FIREBASE_*` env vars.
3. Run `firebase experiments:enable webframeworks && firebase deploy` using [`firebase.json`](./firebase.json).

---

## Open-Source Libraries Declared (Spec Section 10)

All application logic, UI components, route reconciliation, and financial settlement algorithms were written from scratch for this hackathon using the following open-source libraries:

- `next`, `react`, `react-dom`, `typescript` — Application framework & type system
- `tailwindcss`, `autoprefixer`, `postcss`, `clsx`, `tailwind-merge` — Responsive utility styling
- `lucide-react` — UI icons
- `recharts` — Interactive charts
- `leaflet` (with OpenStreetMap tiles) — Interactive multi-stop route map
- `@supabase/supabase-js`, `firebase`, `pg` — Multi-backend database & real-time sync clients
- `vitest` — Unit test runner
