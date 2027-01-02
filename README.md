# Alchemist's Codex

> *Illuminated Engineering Grimoire & Mastery Guild* (formerly Concept Atelier)

A local, filesystem-backed e-learning studio built around the **Concept Learner** pedagogy, **Modern Web Guidance** HTML/CSS standards, and the **Impeccable** (`pbakaus/impeccable`) design system.

## Typography System (Established Rule — HD-2D Grimoire)

Alchemist's Codex uses a unified four-role typography system across all desktop, mobile, and dashboard views (`public/styles/tokens.css`):

| Role | CSS Token | Font Family | Usage |
|---|---|---|---|
| **Display & Headings** | `--font-display` | **Fraunces** (optical serif) | Brand title, hero titles, course & scroll headings |
| **Long-Form Reading** | `--font-body` | **Newsreader** (editorial serif) | Scroll prose, syllabus descriptions, recall cards |
| **UI Chrome & Labels** | `--font-ui` | **IBM Plex Mono** (uppercase ledger) | Buttons, badges, tabs, quest progress, dock labels |
| **Code & Technical** | `--font-mono` | **JetBrains Mono** | Code snippets, hex outputs, and the values in the labs |

## UI Content Rule — No Exposed Folder or File Paths

Never display local filesystem folder paths or internal filenames (such as `topics/...`, `capstone/cheatsheet.md`, `notes.json`, `syllabus.md`, `references/`, or `.env`) inside the user-facing web app UI. This rule is enforced automatically by `npm run check:impeccable`.

## Guild Hall Dashboard (`#/`)

Opening the app lands in the **Guild Hall Dashboard**, which brings together:
- **Continue Where You Left Off**: Resumes your last-opened or next unsealed scroll alongside your Guild Rank (`Apprentice` → `Grand Alchemist`), XP tally, and study streak.
- **Due Today**: Scrolls that are ready for review. A scroll that ends in a quiz brings back the questions you missed, or three others, and your score decides when it returns. For the rest, answer from memory, reveal the model answer, and rate yourself: *Missed it* brings the scroll back tomorrow, *Shaky* repeats the current gap, and *Got it* moves it along 1 → 3 → 7 → 21 → 60 days. Sealing a scroll books its first review for the next day, and missing a quiz question about a studied scroll brings it back tomorrow.
- **Study Telemetry & Mastery Analytics**: Custom SVG radial mastery ring, difficulty tier breakdown (`Foundational` / `Intermediate` / `Advanced`), and an interactive 14-day study cadence heatmap.
- **Major Topics (Realms) & Courses**: Filter active courses synced from `topics/` or spin up curated starter blueprints across Security, System Design, Databases, Concurrency & OS, Algorithms, and Frontend Architecture.
- **Interactive Quiz & Spaced Recall Arena**: Playable multiple-choice Knowledge Blitz with instant explanations + a deck of every scroll's recall question, model answer, and your own note. Ratings here count toward the same review schedule.
- **Upcoming Scrolls & Recent Recall Notes**: Live unsealed queue paired with your recent inscribed Active Recall answers.
- **Future Work & Codex Mission Roadmap**: Filterable upcoming milestones with persistent priority pinning.

## Quick Start

```bash
cd concept-atelier
npm start
```

Open **http://127.0.0.1:3232** in your browser.

To run the automated test suite and Impeccable/Modern Web Guidance audit:

```bash
npm test
npm run check:impeccable
```

## Phone Version

Phones, and windows up to 768 pixels wide, get their own screens: four tabs (**Today**, **Courses**, **Review**, **You**), lessons with nothing around the text, and labs that open full screen and show one goal at a time.

- A script in the head of `public/index.html` chooses the version by setting `data-ui` on the page, before anything is drawn. Resizing or turning the screen swaps versions and keeps what was typed.
- `public/js/phone.mjs` runs the screens. `phone-screens.mjs` and `phone-lesson.mjs` draw them, `phone-lab.mjs` wraps the labs, and `public/styles/phone.css` styles all of it.
- Progress, notes, reviews, quizzes, and the labs themselves are the same code and the same saved data as on desktop.
- Dialogs are shared too. `data-phone-text` and `data-phone-placeholder` in `index.html` hold their plainer phone wording.

## Offline Access (Published Site)

The published site keeps a full copy of itself on the device, so it opens with no connection after one visit.

- `npm run build:pages` writes `sw.js` from `scripts/service-worker.js`, with a hash of every file in the bundle. The browser saves each file under its hash, so an update downloads only what changed.
- `public/js/offline.mjs` registers it and reports the real state. **Offline ready** appears only once every file is saved. On phones, the state is on the **You** tab.
- An update never replaces the open page. A notice offers **Refresh**, which saves any note being typed first.
- Fonts are served from `public/fonts/` (SIL Open Font License), so nothing on the page comes from another site.
- `npm start` doesn't use any of this. The local app already works with no connection, apart from Gemini generation.

## Organized Folder Structure for AI Outputs

Every topic lives in its own organized folder under `concept-atelier/topics/<category-slug>/<topic-slug>/`:

```text
topics/
  <category-slug>/                # e.g. system-design, cs-fundamentals, frontend-architecture
    <topic-slug>/                 # e.g. consistent-hashing, idempotency
      meta.json                   # { title, category, familiarity, scopeNote, updatedAt }
      syllabus.md                 # Living Concept Learner table (# | Title | Covers | Level | Status)
      lessons/
        01-lesson-slug.md         # Single-sitting lesson (📍 Lesson N of M)
      capstone/
        cheatsheet.md             # Step 7 5-minute cheat-sheet
        self-test.md              # Step 7 synthesis questions
      references/                 # Step 8 durable reference files
      notes.json                  # Saved Active Recall & self-test answers, review schedule
```

## Filing AI Outputs into Folders

1. **Direct Chat Output**: Ask your AI assistant to teach a concept with the Concept Learner skill and save outputs into `concept-atelier/topics/<category>/<topic>/`. The live `fs.watch` + SSE stream updates the UI automatically.
2. **Paste & Auto-File in UI**: Click **Paste AI Output** in the top bar—Concept Atelier detects whether you pasted a Syllabus table, `📍 Lesson N of M`, `🎓 Curriculum Complete` Capstone, or Reference note and files it into the matching folder.
3. **Optional Gemini Generation**: Copy `.env.example` to `.env` (or enter `GEMINI_API_KEY` in Settings) to generate calibrated syllabi, lessons, and capstones directly into folders.

## Visual Policy (Hybrid Tier 2 + Tier 1 — $0 Forever)

- **The labs do the showing where they can.** In a course with rooms, a diagram is only there if it says something the lab doesn't.
- **Tier 2 First (Wikimedia Commons):** Prefer peer-reviewed, Public-Domain / CC Wikimedia Commons diagrams stored locally in `topics/<category>/<topic>/assets/wikimedia/`. A caption says what to notice, and only where the picture needs one. No course repeats a fixed "How to read this" under every image.
- **Tier 1 Fallback & Flows:** Use inline declarative blocks (`diagram-flow`, `diagram-sequence`, `diagram-compare`) or custom local `.svg` diagrams in `assets/` for simpler mental models, protocol handshakes, or whenever a strong Tier 2 visual isn't available.

## A Form for Every Course

No two courses should feel alike, and no two lessons in a row should be built the same way. A course can have a form of its own, in `form` in its `meta.json`, but it always keeps its plain name, such as Encryption or Modern AI, and so do its pages, such as Cheat Sheet, Self-Test, and Final Challenge. In Encryption, the course page is a wall of locks, one for each lesson, and finishing a lesson opens its lock (`public/js/locks.mjs`). In How Databases Work, it's a filing cabinet, and finishing a lesson opens its drawer (`public/js/cabinet.mjs`). In Modern AI, it's a clockwork, and finishing a lesson sets its wheel in motion (`public/js/clockwork.mjs`). In Shipping Code Safely, it's a sea chart, and finishing a lesson brings your ship to its island (`public/js/chart.mjs`). `course-form.mjs` picks the right one.

Short courses are the exception: they all share one form, a slate. See [Short Courses](#short-courses).

The form is for the look, never for the text. Lessons explain their subject directly: what it is, how it works, its terms, how it compares, how it looks in code, and what goes wrong. They aren't wrapped in a story, a case, or the history of the field.

Lessons are written with a few set pieces, each a fenced block:

| Block | What it becomes |
|---|---|
| `quiz` | Sage's Scroll: 3 to 5 questions that end the lesson. The format is described at the top of `public/js/quiz-text.mjs`. |
| `bet` | A quick check: one question in the middle of the text, answered on the spot. |
| `timeline` | Moments in order, one per line: `when \| title \| text`. |
| `chalk` | In a short course: one of the chalk drawings in `public/js/chalk.mjs`, by its name. |
| `diagram-flow` | Steps with arrows: `one -> two -> three`. They wrap on a wide screen and stand below each other on a phone. |
| `diagram-sequence` | Who tells whom what, one message per line: `App -> Model: a question`. |

`tests/scrolls.test.mjs` holds courses with a form to the rules: whole quizzes, a reason for every wrong answer, right answers that aren't given away by their length, no heading used twice, and no two neighbors with the same outline.

## Short Courses

Everything in the `short-courses` category is a short course: one to three lessons of up to 800 words, quiz included, and one lab at most in the whole course. What it explains is tied to tools, software, and ideas people use today, all the way through and never in a section of their own. So far there are eight: Chromium, Containers and Docker, MCP, What a CDN Does, What Git Stores, How AI Generates Pictures and Videos, How AI Listens and Speaks, and How AI Generates Code.

A regular course is written on parchment, and a short one in chalk, on a slate in a wooden frame. `public/js/slate.mjs` and `public/styles/slate.css` give every course in the category that look, including the ones learners add. `form.lessons` in `meta.json` says for each lesson what it teaches, how many minutes it takes, and whether it has the lab.

`tests/short-courses.test.mjs` holds these courses to their size.

## Interactive Labs

Any page of any course can have a lab. It's named in a fenced `sandbox` block, and `public/js/sandboxes.mjs` puts the lab there:

````markdown
```sandbox
type: crypto-ecb-vs-gcm
```
````

A scroll has a lab when working with something by hand explains it better than text. Each lab has a [room of its own](#labs-with-a-room). The written courses have:

- **Encryption (11 labs):** `crypto-three-pillars` through `crypto-envelope-kms`, plus `crypto-ten-thieves`, the ten attacks of the Final Challenge.
- **Modern AI (13 labs):** `ai-next-token` through `ai-routing` in twelve of the lessons, plus `ai-feature-pipeline`, the Final Challenge. Lessons 5, 9, and 15 have none. The models and simulations are in `public/js/ai-engine.mjs`, with no page code, and `tests/ai-engine.test.mjs` checks the numbers in the lessons against them. `public/js/ai-numbers.mjs` holds what was worked out in advance: a small trained network, and how close words and sentences are to each other.
- **How Databases Work (11 labs):** `db-normalize` through `db-replicas-shards` in lessons 3 to 12, plus `db-whole-picture`, the Final Challenge. Lessons 1, 2, and 13 have none. The simulations are in `public/js/database-engine.mjs`, with no page code, so the tests can check each one against what its lesson teaches.
- **Shipping Code Safely (12 labs):** `ship-bug-path` through `ship-safety-net` in eleven of the lessons, plus `ship-alarm`, the Final Challenge. Lesson 10 has none. The models are in `public/js/shipping-engine.mjs`, with no page code.
- **Chromium (1 lab):** `chromium-page` in lesson 2. One page is pulled from text to screen, turned, and kept moving while it’s busy. Its small browser engine is `public/js/chromium-engine.mjs`, with no page code.
- **Containers and Docker (1 lab):** `containers-layers` in lesson 2. An image is built with a cache, tilted to see between its layers, packed in two stages, and run as three containers. The model behind it is `public/js/container-engine.mjs`, with no page code.
- **MCP: How AI Uses Tools (1 lab):** `mcp-messenger` in lesson 3. The learner is the app: they carry every message between a guest, a model, and two servers, read hidden orders in tool descriptions through a lens, and close one of three taps for each job, so that nothing can be stolen. The model behind it is `public/js/mcp-engine.mjs`, with no page code.
- **What a CDN Does (1 lab):** `cdn-keeper` in lesson 2. The learner puts servers on a map of the world while every reader's waiting time changes under their finger, pulls on a copy to say how long it stays, and tears parts off a cache key until the right readers share one. The rules behind it are in `public/js/cdn-engine.mjs`, with no page code.
- **What Git Stores (1 lab):** `git-lanterns` in lesson 3. The learner turns the words of a file until it has the right name, carries a new name from a file up to its commit, and hangs lanterns on commits: a branch lights everything it leads to, and what stays dark can be swept up. `public/js/git-engine.mjs` makes the same objects as Git, with the same hashes, and has no page code.
- **How AI Generates Pictures and Videos (1 lab):** `pictures-noise` in lesson 3. The learner turns a crank until a picture comes out of the noise, moves its moon with a lamp, pulls four pictures toward the same words, repaints one part, and ties eight frames into a clip. `public/js/picture-engine.mjs` is a diffusion model that really runs: it knows few enough drawings of 32 by 32 pixels to calculate the best guess at each step, and it has no page code.
- **How AI Listens and Speaks (1 lab):** `voice-mask` in lesson 3. The learner moves the mouth of a carved mask until its ear hears three vowels, copies a guest's voice, turns “say” into “stay” with nothing but a gap, lets noise and a sentence fool the ear, draws the tune of a question, and talks with the mask without being cut off. `public/js/voice-engine.mjs` makes the sound, turns it into a picture of pitches, and compares that with sounds it knows; it has no page code. `public/js/voice-player.mjs` plays it, and the lab also works where there's no sound.
- **How AI Generates Code (1 lab):** `code-barkeeper` in lesson 3. The learner moves two candles so that a small model sees the right lines and fills a gap, lights up the real name of a package that the model would make up, clamps the lines of an edit until it fits in one place, finds an order that a program with green tests gets wrong, and adds tests until only one of 420 programs is left, and then again with three tests. `public/js/code-engine.mjs` holds the small model and what it has read, the search for an edit's place, and all the programs; it has no page code.

### Labs With a Room

In a lesson, such a lab is a door. Going through it fills the screen with a picture to work on by hand, and leaving puts the reader back at the door, on the same line.

A lab shows what its lesson teaches, in the lesson's own terms, and works without having read the lesson first. A small scenario is fine if a task needs one, as long as it stays inside the lab.

- `public/js/lab-room.mjs` hangs the door and runs the room: one task at a time, a line that says what the picture shows, and the way out. `lab-scene.mjs` holds what the pictures are drawn and dragged with, and `public/styles/rooms.css` styles all of it.
- Each lab is one file, `public/js/lab-*.mjs`, listed in `encryption-labs.mjs`, `database-labs.mjs`, `ai-labs.mjs`, `shipping-labs.mjs`, or `short-labs.mjs`. The ciphers are in `cipher-core.mjs`, with no page code, so the tests can check them against Node's own. The database labs share their tables, tokens, and threads from `lab-pieces.mjs`.
- `tests/rooms.test.mjs`, `tests/database-rooms.test.mjs`, `tests/ai-rooms.test.mjs`, `tests/shipping-rooms.test.mjs`, and `tests/short-rooms.test.mjs` go through every door on a phone and do every task by touch.

Finishing a lab awards `+15 XP` and updates the Guild Hall Dashboard's `Labs Verified` counter and 14-day heatmap.
