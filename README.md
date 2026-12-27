# حَلَقة — Cloudflare Worker + D1

The daily register for the halaqat of Jami' al-Ajlan: attendance, new memorisation, revision, official tests, plans and reports. Arabic, right to left, works on the phone and without a connection.

## Deploy

The full step-by-step guide (English) is in the Claude Doc "Halaqa Tracker — Deploying to Cloudflare".

Quick version:
1. Cloudflare → Storage & databases → D1 → Create database `halaqa-db` → Console → paste `schema.sql` → Execute. Copy its **Database ID**.
2. Paste the ID into `wrangler.jsonc` (`database_id`).
3. Push this folder to a private GitHub repo.
4. Cloudflare → Workers & Pages → Create application → Import a repository → pick the repo → Deploy.
5. Worker → Settings → Variables and Secrets → add secrets `ADMIN_CODE` and `JOIN_CODE`.
6. Open `https://halaqa.<your-subdomain>.workers.dev` and register with ADMIN_CODE first.

There is no build step and no `package.json`, on purpose: Cloudflare serves `public/` as it is.

Merging to `main` deploys to the teachers. Every pull request gets its own preview address from Cloudflare instead. A preview has no database and no codes, because `previews` in `wrangler.jsonc` is empty on purpose, so it can never reach the teachers' data. Open it and choose the demo.

## Try it without an account

Open the app and choose «جرّب التطبيق ببيانات تجريبية», or add `#demo` to the address. The names are invented and nothing is saved.

## Where things are

| Path | What it does |
|---|---|
| `src/index.js`, `src/api.js` | The Worker and its API. Every write is checked here: who may edit which halaqa, and which copy of a record is newer |
| `public/js/main.js` | Start-up and navigation between the five sections |
| `public/js/circle.js`, `rosette.js` | The home screen: a row for each student, the rosette with a petal for each of them, whose turn it is, quick absence. One page on phones; from 1000px wide an open book, with the names on the right page and the day and the turn on the left |
| `public/js/session.js`, `mushaf.js` | Recording a student, and the mushaf with word marking. On computers they are the left and the right page of the book |
| `public/js/students.js`, `reports.js`, `plan.js`, `manage.js` | Directory and student page, reports, plans, management |
| `public/js/share.js` | The message to a parent: a card, pictures of the marked mushaf pages, and the text. For one session, or for the week, the month or the term from the reports page. It is always sent by hand, one parent at a time |
| `public/js/store.js` | Data: the server, the copy on the device, and the outbox that keeps recordings until the connection is back |
| `public/js/records.js`, `planner.js`, `quran.js`, `dates.js` | All the calculations, with no screen code. The Worker uses `records.js` too |
| `public/sw.js` | Opens the app without a connection. Add every new file under `public/js`, `css`, `fonts` or `data` to its list (a test checks this) |

`docs` in D1 holds JSON documents (`students/…`, `recs/<student>_<date>`, `teachers/…`, `meta/…`). Fields worth knowing:
- `recs.mk`: words marked in the mushaf, `[[surah, ayah, word number in the ayah, type]]`, where type 1 is a fath (the teacher had to give the word) and 2 is a tanbih (the student corrected himself once alerted). `suggestGrade` in `records.js` turns them into a suggested grade.
- Pages of new memorisation are added up by `newWork` in `records.js`. A passage graded «يعاد» and recited again counts once, on the later day.
- `students.base`: a position set by hand, `{ surah, to, date }`. It counts until a recitation from that date on is recorded. The date is the last halaqa day, or today if the student already has a recitation on that day.
- `students.last`: the current position. It is always worked out from the records, so correcting an old day cannot move it by mistake. `last.redo` is the passage to repeat, when the newest recitation was graded «يعاد».

## Test

Needs Node 22 or later, nothing to install:

```
node --test tests/*.test.mjs
```

- `parity.test.mjs` compares the calculations with the code from before the redesign, on random students.
- `logic.test.mjs` covers the newer calculations, the Quran text's fingerprint and the offline file list.
- `api.test.mjs` runs the real API on an in-memory database.

To run the whole app locally: `npx wrangler d1 execute halaqa-db --local --file schema.sql`, put `ADMIN_CODE` and `JOIN_CODE` in `.dev.vars`, then `npx wrangler dev`.

## Quran text

`public/data/mushaf.txt` is the Hafs text of the King Fahd Complex, page for page and line for line as in the Madinah mushaf, built by `tools/build-mushaf.mjs` from [quran-text](https://quran.ws) (CC BY 4.0) with no change to its words. Do not edit it by hand: a test checks its fingerprint, and saved word marks point to its word order.

## Licences of bundled files

IBM Plex Sans Arabic and Reem Kufi: SIL OFL 1.1 (`public/fonts/OFL.txt`). KFGQPC Uthmanic Hafs: free to use and distribute unmodified (`public/fonts/LICENSE-KFGQPC.txt`). SheetJS: Apache 2.0 (`public/vendor/LICENSE.xlsx.txt`).
