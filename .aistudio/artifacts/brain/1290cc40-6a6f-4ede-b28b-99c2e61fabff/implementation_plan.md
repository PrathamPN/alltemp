# Tulunadu Devasthana & Daivasthana Directory

A full-stack cultural heritage directory, interactive regional map atlas, and temple festival calendar for discovering verified temples, Daivasthanas, Nagabanas, Jain Basadis, and sacred sites across Mangalore and Dakshina Kannada.

## User Review & Critical Decisions

> [!IMPORTANT]
> Your Phase 1 preferences are locked into this blueprint. Please review the architectural note below regarding database and photo storage before clicking **Proceed**.

- **Confirmed Brand Identity**: **Tulunadu Devasthana & Daivasthana Directory**
- **Confirmed Aesthetic Direction**: **Warm Editorial Heritage** (archival sandalwood-cream canvas, warm limestone surfaces, deep temple maroon accents, and muted bronze/gold typography cues)
- **Confirmed Data Strategy**: **Curated verified Dakshina Kannada landmark seed** (covering all 8 taluks with source citations and last-verified dates) **plus a live OpenStreetMap Overpass API discovery tool** in the Admin Dashboard that imports mapped places of worship as *Unverified* drafts until reviewed
- **Confirmed Homepage Hero**: **Editorial Heritage Hero** featuring a prominent universal search bar alongside a live interactive Mangalore mini-map preview
- **Platform Architecture Choice (Database, Auth & Media)**: Because this environment natively provisions **Cloud SQL for PostgreSQL** (via Drizzle ORM) paired with **Firebase Authentication (Google Sign-In)**, we will use Cloud SQL PostgreSQL + Express backend APIs instead of external Supabase credentials, and store uploaded temple/event photographs directly via validated server-side media endpoints backed by PostgreSQL so image uploads work out of the box without third-party storage keys. When you approve this plan, the first step will prompt you to confirm Cloud SQL setup.

---

## 1. Overview & Core Concept

- **What It Does**: Connects visitors, devotees, researchers, and local historians with an accurate, searchable, map-first directory of sacred sites across Mangaluru, Bantwal, Puttur, Sullia, Belthangady, Moodbidri, Kadaba, and Ullal. Visitors can explore sites on a rich category-coded Leaflet map, open dedicated archival detail pages with history, rituals, timings, and Google Maps directions, browse regional festivals across Month/Week/Agenda/List views with automatic Past/Ongoing/Upcoming status tracking, and submit community suggestions or corrections.
- **Target Audience / Persona**: Residents and travelers exploring coastal Karnataka heritage, festival-goers tracking annual Jathre, Brahmakalashotsava, Nagara Panchami, and Daiva Nema dates, and temple administrators/volunteers maintaining accurate public records.
- **Key Value**: Solves fragmented, unreliable religious directory data by pairing an interactive geographic atlas and real-time festival calendar with strict source attribution, clear Verified vs. Community/OSM-Unverified provenance markers, and an admin approval workflow.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Homepage Discovery Flow**: Visitor lands on the Editorial Heritage Hero, uses the prominent search bar (*"Search temples, Daivasthanas, or locations..."*) or interacts directly with the live Mangalore mini-map preview, then scrolls through Featured Historical Temples, Upcoming Regional Festivals, Explore by Category (8 cultural categories), and Recently Added Sites.
2. **Interactive Map Exploration (Core Feature)**: Visitor opens the full-viewport Map Atlas, filters markers by temple category and taluk, searches by name/town, clicks a color-coded marker to open a styled popup (thumbnail, name, category, verification status), and clicks **View Details** or **Get Directions** (opens Google Maps navigation to exact coordinates).
3. **Temple Accession Detail Page**: Clicking any temple opens its dedicated archival page showing basic metadata (deity/Daiva, category, address, village/town/taluk, tabular coordinates, contact, source & last-verified date), historical & cultural narrative (history, significance, architecture, rituals, annual festivals, timings, special poojas — gracefully rendering *"Information not available"* when unverified), photo gallery with lightbox viewer, embedded Leaflet location map with Google Maps Directions button, and linked past/ongoing/upcoming events.
4. **Temple Events Calendar (Core Feature)**: Visitor switches seamlessly between **Month**, **Week**, **Agenda**, and **List** views, filters by temple, event category (10 coastal Karnataka categories including Annual Jathre, Bhoota Kola, Daiva Nema, Brahmakalashotsava, Nagara Panchami, Deepotsava, Navaratri), taluk/location, and live status (**Past**, **Ongoing**, **Upcoming**), clicks any date to inspect that day's schedule, and clicks any event for a full detail drawer/modal with poster, venue link, timings, and source verification notice.
5. **Explore Directory & Community Contribution**: Visitor browses all Dakshina Kannada sites in Grid or List view, sorts by Name, Location, or Recently Added, filters by Category, Taluk, and Town, and can open a **Suggest a Site or Event** modal/page to propose new temples, missing details, festival dates, corrections, or photos (held in a moderation queue until approved).
6. **Admin Dashboard**: Authenticated administrators sign in with Google (restricted to authorized admin emails) to add/edit/delete temples and events, upload photographs, pick coordinates interactively on a map, manage categories, run the **OpenStreetMap Overpass Discovery** tool for Dakshina Kannada to pull unverified religious sites into the review queue, and approve or reject community contributions.

### Visual Identity & Theme
- **Aesthetic Direction**: Museum-grade **Warm Editorial Heritage** inspired by coastal Karnataka temple stone, laterite warmth, palm-leaf manuscripts, and understated Yakshagana vermilion/gold restraint — clean, contemporary, and deeply respectful without ornate clutter.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - `--background`: `#FAF7F2` (60% warm archival sandalwood-cream canvas)
  - `--surface`: `#F2ECE2` and `#FFFFFF` (30% warm limestone structural surfaces with crisp `1px` `#E2D9CB` hairline dividers)
  - `--foreground`: `#1E1815` (deep charcoal ink) and `#5C514A` (muted warm stone secondary copy)
  - `--primary`: `#7C1D26` (deep temple maroon — primary CTAs, active tabs, focused indicators)
  - `--accent`: `#9A6B2F` (muted temple gold / sandalwood bronze — active highlights, subtle ornamental rules)
  - Semantic event status colors paired with explicit text labels: Ongoing (`#1F6B48` deep forest green), Upcoming (`#8A4B16` warm amber-bronze), Past (`#6B625B` archival slate).
- **Typography & Hierarchy**:
  - **Display / Headings**: `Cormorant Garamond` (SemiBold 600–700) with balanced wrapping (`text-wrap: balance`) for stately heritage headlines and temple names.
  - **Body & UI Controls**: `Plus Jakarta Sans` (Regular 400 / SemiBold 600) for crisp legibility across directories, calendars, forms, and popups.
  - **Coordinates, Dates & Timings**: `JetBrains Mono` with `tabular-nums` for precise alignment of latitude/longitude, dates, and schedules.
- **Component Styling & Layout**:
  - **Strict 3-Zone Top Bar**: Single-line brand wordmark (`Tulunadu Devasthana`) — 5 clean text links (`Home`, `Explore`, `Map`, `Calendar`, `About`) — 1 primary action (`Contribute` / `Admin` access in footer & secondary route).
  - **Zero-Pill Metadata Discipline**: Categories, taluks, verification provenance, and dates appear as clean unboxed typographic metadata separated by `·` (interactive filter buttons use clean segmented controls).
  - **Archival Elevation & Photography**: Single-level card borders, generous whitespace, curated high-resolution coastal Karnataka temple imagery generated specifically for key heritage slots, plus dignified typographic/architectural SVG fallbacks so zero broken images ever occur.
- **Interactive Feedback & Motion**: Subtle compositor-only transitions (`150ms–200ms`), smooth map fly-to animations, skeleton loading states, clear empty states when filters match zero entries, and inline toast confirmations for submissions and admin actions.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Cloud SQL PostgreSQL + Drizzle ORM + Firebase Auth**
  - *Chosen Approach*: Provision a managed PostgreSQL database via Cloud SQL with Drizzle ORM and Express REST endpoints, paired with Firebase Google Sign-In for Admin Dashboard authorization.
  - *Why*: Delivers true relational integrity (temples, categories, events, galleries, community submissions, admin users) with zero external account setup friction and real server-side token verification.
  - *Alternatives Considered*: External Supabase client — requires manual user-supplied URL/keys and cannot be provisioned automatically in this workspace.
- **Decision 2: Strict Data Reliability & Anti-Fabrication Architecture**
  - *Chosen Approach*: Seed the directory with verified real-world landmarks across all 8 Dakshina Kannada taluks (e.g., Kadri Manjunath, Mangaladevi, Kudroli Gokarnanatheshwara, Kateel Durgaparameshwari, Polali Rajarajeshwari, Kankanady Garodi, Kudupu Ananthapadmanabha, Someshwara Ullal, Saavira Kambada Basadi Moodbidri, Dharmasthala Manjunatha, Kukke Subrahmanya, Puttur Mahalingeshwara, Chennakeshava Sullia) complete with explicit `source` and `lastVerifiedAt` fields. Any missing attribute displays *"Information not available"* rather than guessed copy.
  - *Why*: Directly satisfies strict cultural and historical reliability requirements and models transparent stewardship.
  - *Alternatives Considered*: Generating fictional temples or repeating guessed festival dates annually — rejected as unreliable.
- **Decision 3: Live OpenStreetMap Overpass Discovery Queue**
  - *Chosen Approach*: Provide a dedicated backend proxy endpoint that queries the public OpenStreetMap Overpass API for mapped `amenity=place_of_worship` nodes in Dakshina Kannada, saving selected imports into PostgreSQL with `verificationStatus = 'unverified'` and `source = 'OpenStreetMap (Overpass API)'`.
  - *Why*: Enables real discovery of hundreds of neighborhood Daivasthanas, Nagabanas, and temples while strictly keeping unverified OSM nodes separated from admin-verified entries until reviewed.
  - *Alternatives Considered*: Auto-publishing OSM data directly — rejected because unverified coordinates or names could mislead visitors.
- **Decision 4: Real-Time Computed Event Status & Non-Recurring Date Policy**
  - *Chosen Approach*: Store explicit start/end timestamps per event occurrence and compute `Past`, `Ongoing`, or `Upcoming` dynamically against the current clock (with an explicit note on every event noting that coastal Karnataka lunar/solar Panchanga festival dates vary each year and must be verified per season).
  - *Why*: Guarantees event status badges never go stale and prevents misleading recurring-date assumptions.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                     React SPA (Client-Side Router)                         │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌───────────────────┐  │
│  │   Homepage   │ │ Interactive  │ │    Events    │ │  Explore & Temple │  │
│  │ (Hero+Mini   │ │ Leaflet Map  │ │   Calendar   │ │   Details Pages   │  │
│  │  Map+Feeds)  │ │   (Core)     │ │ (M/W/A/List) │ │ (+Gallery/Events) │  │
│  └──────┬───────┘ └──────┬───────┘ └──────┬───────┘ └─────────┬─────────┘  │
│         │                │                │                   │            │
│  ┌──────┴────────────────┴────────────────┴───────────────────┴─────────┐  │
│  │     Community Contribution Flow      │    Protected Admin Portal     │  │
│  │   (Suggest Site / Event / Photo)     │ (CRUD + OSM Import + Review)  │  │
│  └──────────────────┬───────────────────┴──────────────┬────────────────┘  │
└─────────────────────┼──────────────────────────────────┼───────────────────┘
                      │ Public REST (JSON)               │ Bearer Firebase ID Token
                      ▼                                  ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                 Express.js API Server (Node.js + Vite Dev)                 │
│  ┌──────────────────────┐  ┌─────────────────────┐  ┌───────────────────┐  │
│  │ Public Read & Search │  │  Submission Intake  │  │ Admin Auth Guard  │  │
│  │  /api/temples        │  │  /api/submissions   │  │  Firebase Admin   │  │
│  │  /api/events         │  │  (Strict Validation)│  │  + Role Check     │  │
│  │  /api/categories     │  └──────────┬──────────┘  └─────────┬─────────┘  │
│  │  /api/media/:id      │             │                       │            │
│  └──────────┬───────────┘             │             ┌─────────┴─────────┐  │
│             │                         │             │ Overpass OSM Proxy│  │
│             │                         │             │ (Allowlisted Host)│  │
└─────────────┼─────────────────────────┼─────────────┼─────────┬─────────┘  │
              ▼                         ▼             ▼         │            │
┌────────────────────────────────────────────────────────┐      │            │
│       Cloud SQL PostgreSQL (Drizzle ORM + pg Pool)     │      ▼            │
│  categories │ temples │ temple_media │ events          │  OpenStreetMap    │
│  submissions │ users (Firebase UID + role)             │  Overpass API     │
└────────────────────────────────────────────────────────┘
```

### Data Model & State
- **Categories**: Unique slug, display name (8 default cultural categories), marker hex color, icon key, and sort order.
- **Temples**: Name, slug, category reference, main deity/Daiva, full address, village/town, taluk (from the 8 Dakshina Kannada taluks), latitude & longitude, contact info, historical background, cultural significance, architecture notes, rituals, annual festival summary, timings, special poojas, hero image URL, `verificationStatus` (`verified` | `unverified` | `community_verified`), `sourceName`, `sourceUrl`, `lastVerifiedAt`, `isFeatured`, and timestamps.
- **Temple Media**: Linked to temple or event, storing validated image URL or uploaded binary/base64 asset served via `/api/media/:id`, caption, photo type (`temple`, `festival`, `historical`), and attribution.
- **Events**: Event name, optional associated temple reference, event category (10 supported festival/ritual categories), start/end dates & times (ISO timestamps), description, location/taluk, poster image URL, verification status, source attribution, and last-verified date. Status (`past`, `ongoing`, `upcoming`) is calculated dynamically on both server and client.
- **User Submissions**: Submission type (`new_temple`, `temple_edit`, `new_event`, `event_correction`, `photo`), submitter name/contact, structured JSON payload, optional photo attachment, review status (`pending` | `approved` | `rejected`), admin review notes, and timestamps.
- **Users**: Firebase `uid`, email, display name, and role (`admin` | `contributor`) — initialized automatically so the app owner's signed-in Google account has full Admin Dashboard access.

### Interactive Component & State Mapping
- **Map Workspace**: Maintains synchronized filter state (selected categories, taluk, verification filter, search query) and active selected temple ID. Clicking a list result smoothly pans/flies the Leaflet viewport to the marker and opens its popup; clicking **Get Directions** opens `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`.
- **Events Calendar**: Shares filter state (temple, event category, taluk, status, search) across Month Grid, Week Schedule, Agenda Timeline, and Compact List views. Selecting a calendar date updates the side day-inspector panel immediately; clicking an event opens the full Event Detail Drawer with direct links to the host temple and Google Maps directions.
- **Admin Dashboard**: Tabbed management workspace covering Temples (create/edit/delete + interactive coordinate picker + photo uploader), Events (create/edit/delete + date/time pickers), Categories (add/update colors), Submissions Queue (inspect diff/payload, approve directly into live tables or reject with reason), and OSM Discovery (select Dakshina Kannada taluk bounding box, fetch live Overpass nodes, preview results, and batch-import selected sites as Unverified drafts).

### Verified Security Safeguards
- **Authenticated Admin Boundaries**: Every administrative mutation, moderation action, media upload, and Overpass import route verifies a server-side Firebase ID token and checks the caller's admin role in PostgreSQL; visitor submissions are strictly isolated into the pending review queue and never auto-published.
- **Safe Database & Outbound Handling**: All queries use Drizzle ORM parameterized statements (zero raw SQL string interpolation), photo uploads enforce MIME type and size limits, dynamic external URLs (`sourceUrl`, directions links) are validated to `https:`/`http:` only, and the OSM Overpass proxy restricts outbound requests strictly to the official allowlisted Overpass API endpoint.
