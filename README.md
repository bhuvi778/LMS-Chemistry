# ChemPrep LMS — Chemistry Learning Management System

A full-stack, modern LMS dedicated to **Chemistry** preparation for competitive exams:
**JEE, NEET, IAT, NEST, NET, CSIR-NET, GATE, IIT-JAM, TIFR** and more.

## Tech Stack

- **Frontend:** React 18 + Vite + TailwindCSS + React Router + Axios + Framer Motion
- **Backend:** Node.js + Express + MongoDB (Mongoose) + JWT Auth + Bcrypt
- **Theme:** White + Blue/Purple gradient (modern, glassy UI)

## Features

### Student (Public / Learner)
- Beautiful landing page with hero slider, trust banners, highlights, results, reviews.
- Browse courses by **exam category** (JEE, NEET, IAT, NEST, NET, CSIR-NET, GATE, IIT-JAM, TIFR).
- Course details, pricing, syllabus.
- Signup / Login → Purchase (mock checkout) → Auto-enroll → Unique Student ID.
- Student dashboard: enrolled courses, lessons, progress.

### Admin Panel
- Secure admin login.
- Add / edit / delete **Courses** with pricing, category, thumbnail, lessons, highlights.
- Manage **Banners, Highlights, Results (Toppers), Reviews, Videos**.
- View all **Students** and their enrollments.
- Dashboard analytics (counts).

### Progressive Web App (PWA)

- Installable on Android, iOS, Windows, macOS and ChromeOS.
- Versioned app-shell precache with an offline fallback and connection status UI.
- Safe cache policy: API, authentication, live classes, uploads, payments and test requests stay network-only.
- In-app install prompt, iOS Add to Home Screen guidance and controlled update prompt.
- One root service worker shared with Firebase Cloud Messaging to avoid registration conflicts.

Production must use HTTPS (localhost is the only browser exception). The web server must serve
`manifest.webmanifest` as `application/manifest+json`, serve `pwa-sw.js` from the domain root,
and fall back unknown frontend paths to `index.html`. An Apache `.htaccess` is included in the
client build. For Nginx, use `try_files $uri $uri/ /index.html;` and disable caching for
`/pwa-sw.js` and `/manifest.webmanifest`.

## Project Structure

```
LMS Chem/
├── server/          # Node.js + Express + MongoDB API
│   ├── src/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   └── index.js
│   ├── .env.example
│   └── package.json
└── client/          # React + Vite + Tailwind
    ├── src/
    │   ├── pages/
    │   ├── components/
    │   ├── context/
    │   └── api/
    └── package.json
```

## Getting Started

### 1. Backend

```bash
cd server
cp .env.example .env       # then edit MONGO_URI + JWT_SECRET
npm install
npm run seed               # optional: seed demo courses, banners, toppers
npm run dev                # starts on http://localhost:5000
```

### 2. Frontend

```bash
cd client
npm install
npm run dev                # starts on http://localhost:5173
```

### Default Admin (after seeding)
- Email: `admin@chemprep.com`
- Password: `Admin@123`

## API Overview

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/auth/register` | Student signup |
| POST | `/api/auth/login` | Login (student/admin) |
| GET  | `/api/courses` | List courses (filter by `?category=JEE`) |
| GET  | `/api/courses/:id` | Course detail |
| POST | `/api/courses` | **Admin** create |
| PUT  | `/api/courses/:id` | **Admin** update |
| DELETE | `/api/courses/:id` | **Admin** delete |
| POST | `/api/enroll/:courseId` | Purchase + enroll |
| GET  | `/api/enroll/me` | My enrollments |
| GET  | `/api/admin/students` | **Admin** all students w/ enrollments |
| GET/POST/DELETE | `/api/content/:type` | Banners, toppers, reviews, videos, highlights |

### Razorpay VOD subscriptions

Paid VOD batches use Razorpay Subscriptions with Monthly or Quarterly billing. The default paid trial is 3 days for ₹1 and is collected as an upfront add-on while the recurring mandate is authenticated.

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `server/.env`. In the Razorpay Dashboard, create a webhook pointing to:

`https://app.ace2examz.com/api/payment/razorpay/webhook`

Use the same webhook secret and enable these subscription events: `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.paused`, `subscription.cancelled`, `subscription.completed`, and `subscription.expired`.

### LMS practice subscriptions

NCERT Toolbox, DPPs (including exams and results), Chapterwise PYQs, and Infinite Practice require a verified login session and active LMS access. Students can claim one **3-day free trial** per account. Trial access ends automatically after 72 hours and never charges the student.

Configure trial availability and Monthly (30-day) / Yearly (365-day) prices under **Admin → Sales → LMS Plans & Trials** (`/admin/sales/lms-subscriptions`). Paid plans start disabled until an administrator sets a price and enables them. Existing members keep their recorded expiry when plan settings change.

Students can view plans at `/subscription`, activate or renew at `/student/lms-subscription`, and see their LMS status under My Subscription. Paid checkout uses the existing Razorpay Orders credentials, adds the standard 3% handling fee, and grants access only after captured-payment verification. Renewals preserve remaining trial or paid time. These LMS plans renew manually and do not set up automatic debits; VOD billing continues through its existing recurring subscriptions.

For payment recovery when the browser closes after checkout, enable `payment.captured` and `order.paid` on the existing signed `/api/payment/razorpay/webhook` endpoint. LMS purchases appear in Payments, My Orders, and the LMS payment history with downloadable invoices.

The public site's frontend lives in `/www/wwwroot/reaction-lab`. Its four Prep Arena menu links and legacy URLs redirect into these protected LMS tools, including nested NCERT, DPP, PYQ, and Infinite Practice URLs.

Run `npm --prefix server test` and `npm --prefix server run verify:lms`. The latter uses a disposable MongoDB database and a mock Razorpay gateway, and verifies access restrictions, trial races, expiry, payment signatures, duplicate webhooks, and renewals without charging anything. Optional browser checks accept `LMS_PLAYWRIGHT_MODULE`, `LMS_CHROMIUM_PATH`, and `LMS_FRONTEND_URL`.

### Ace2Rewise Mistake Book

Open **Student → Practice Hub → Ace2Rewise Mistake Book** (`/student/mistake-book`). Students add a question photo and choose Voice Only / Photo Only / Photo + Voice to explain their mistake. Manual plan/quota allotment is an administrator action on the subscription screen. Students can categorize, search, edit, delete and revise their private entries, and link them to an active enrolled course.

The recording mode buttons appear inside **Record Mistake**, after the question upload. Exam → subject → chapter options come from Category Management and Syllabus Tracker. Existing categories without an `isActive` field are treated as active, matching the main category API; explicitly inactive categories are excluded from both the selector and save validation. The student's category is selected initially when available.

Students begin with **0 active free saves**. They must explicitly choose **Start Free Trial**, once per account. Configure the offer, allowance (default 30) and validity (0 days = lifetime) under **Admin → Sales → Ace2Rewise Mistake Subscription** (`/admin/sales/mistake-book-subscriptions`). Existing trial quotas and expiry are captured at opt-in and are preserved when settings change. Previously consumed free saves, including deleted entries, remain deducted. Disabling the offer stops new trial activations; it does not revoke existing trials.

Admin manages **Ace Premium** at `/admin/sales/lms-subscriptions` and **Ace2Rewise Mistake Subscription** at `/admin/sales/mistake-book-subscriptions`. Both screens have a category selector and save independent settings under stable category IDs. Student sidebar links to these two standalone plan pages are removed; plan access remains in My Subscription and the relevant tools. Students see their profile category by default, with paid course/test-series enrollment categories available when applicable. Requests for unrelated or inactive categories are rejected, and checkout calculates the selected category's price on the server. Existing purchases and activated trials retain their original quota and expiry; changing category never creates another trial.

NEET retains its legacy Mistake Book catalog. Other categories start with disabled trial/paid packs and no NEET validity options; admin can add/remove up to 20 validity labels, end dates and pack prices per category. Premium starts from the existing global configuration until that category is saved independently. Existing unscoped settings remain available for backward compatibility and do not require a data migration. Run `npm --prefix server run verify:subscription-categories` for isolated category, checkout and enrollment regressions. Optional browser coverage accepts `CATEGORY_QA_URL`, `CATEGORY_PLAYWRIGHT_MODULE` and `CATEGORY_CHROMIUM_PATH`.

The separate student subscription page is `/student/mistake-book-subscription`. Starter Pack includes 250 saves (₹199 until NEET 2027 / ₹399 until NEET 2028); Pro Pack includes 800 (₹499 / ₹749). Defaults can be edited by admin. Paid pack quota and expiry are captured at purchase. Checkout adds the existing 3% handling fee and requires verified, captured Razorpay payment. Unique payment and quota indexes prevent duplicate purchases or concurrent saves from multiplying allowances. Deleting an entry never refunds a save. Paid orders appear in My Orders with invoices; saved entries stay available for revision after expiry.

The same admin screen provides student search and manual Starter / Pro / custom quota allotments, with expiry, received amount, receipt/reference, note and admin audit. Paid offline allotments require a reference. Request IDs make retries idempotent; revoking a manual allotment preserves independent online packs, free trial and included access. Manual allotments do not create online charges or fake payment records. Both student and admin dashboards link to Ace Premium and Ace2Rewise plans.

Optional unlimited inclusion remains under **Ace Premium** and **Course → Additional Settings → Ace2Rewise Mistake Book**. Premium inclusion defaults to off. Included course benefits follow their paid, unpaused enrollment and selected plan tiers. Free-trial and paid-pack controls are managed on the separate Ace2Rewise subscription page.

The first revision is due after 24 hours. Students recall before revealing their saved explanation, then choose Needs Work (10 minutes), Almost There (1 day), Remembered (3/7/14/30 days, then 30), or Mastered (removed from the due queue). These intervals are a transparent product default, not a claim of an optimal learning algorithm. The approach follows the cognitive scientists’ guidance on [retrieval, spacing and corrective feedback](https://www.retrievalpractice.org/faq) and [keeping review scheduling simple](https://www.learningscientists.org/faq).

Media is stored outside public uploads in `server/private/mistake-book` and served only through owner-authenticated `/api/mistake-book/:id/media/:field` endpoints with no-store headers. Include this directory in private backups; an optional absolute `MISTAKE_BOOK_STORAGE_DIR` overrides it. File signatures and sizes are checked, failed uploads are cleaned up, free saves use unique per-student slots, save request IDs prevent duplicates, and revision versions protect against two-tab/double-click races. Microphone recording needs HTTPS and permission ([MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)); the client detects supported audio formats ([MDN MediaRecorder](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static)) and offers audio upload or Photo Only when recording is unavailable. Native camera/gallery behavior depends on the device.

Run `npm --prefix server test`, `npm --prefix server run verify:mistake-book`, `npm --prefix server run verify:mistake-billing`, and `npm --prefix client run build`. Integration verification creates and deletes a disposable MongoDB database and temporary media directory. Optional browser coverage accepts `MISTAKE_BOOK_PLAYWRIGHT_MODULE`, `MISTAKE_BOOK_CHROMIUM_PATH`, and `MISTAKE_BOOK_FRONTEND_URL`, and exercises photo/voice modes with a virtual microphone plus mobile screenshots. Billing, trial opt-in, manual admin allotment and payment checks accept `MISTAKE_PLAYWRIGHT_MODULE`, `MISTAKE_CHROMIUM_PATH` and `MISTAKE_QA_URL`. Restart the API after deploying the code; Mongoose creates the new entry collection/indexes automatically. Existing course and Premium configuration is preserved and needs no data migration.

### Promotional popup types and mobile dashboard

Under **Admin → Sales → Promo Popup** (`/admin/sales/popup`), choose **Normal (Center Popup)**, **Bottom Sheet**, or **Floating Card (MyJio Style)**. Use **Preview Popup** before saving. Existing campaigns default to Normal. One campaign is active at a time and appears after every completed student login, including a return to a requested page outside the dashboard. Guests cannot fetch or see offers. Modal and bottom sheet popups support Escape/backdrop dismissal and restore scrolling after closing; the floating card leaves the page interactive and stays above the mobile navigation. Images retain their full aspect ratio. Dismissal belongs to the account and current login session, survives refresh in that tab, and resets on the next successful password, OTP, 2FA or Google sign-in. Old permanent `popup_seen_*` flags no longer suppress offers. Popup requests and timers are cancelled on logout or account changes; full-screen tests and live classes defer the offer until a regular page is opened.

Bottom Sheet supports tall promotional posters, and its close button stays reachable while scrolling. The floating card and support chat clear the mobile navigation. Homepage and Results share a portrait card that contains the entire student photo and keeps the name, score and description separate from the image. Google sign-in verification and route/session loading use the animated Ace2Examz emblem; reduced-motion preferences are respected.

Performance Summary displays four cards in one row on mobile; My Learning displays three. Verify API behavior with `npm --prefix server run verify:popups`; responsive browser checks are in `client/tests/popups-mobile.browser.mjs` and accept `PLAYWRIGHT_MODULE` and `TEST_BASE_URL` for a running local preview. API verification uses a disposable database.

PWA/browser JavaScript cannot reliably block operating-system screenshots. `Permissions-Policy: display-capture` controls a document's use of `getDisplayMedia()`, rather than the operating system's screenshot tools ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/display-capture)). Native Android can protect supported windows with [`FLAG_SECURE`](https://developer.android.com/security/fraud-prevention/activities). On iOS, screenshot notifications occur after the screenshot; active recording/sharing can be detected separately ([Apple](https://developer.apple.com/documentation/uikit/uiapplication/userdidtakescreenshotnotification)). The website no longer claims that pressing Print Screen was blocked or clears the user's clipboard.

### Ace2Reels channels and video popups

Under **Admin → Marketing → Ace2Reels → Channels**, create/edit channel names, descriptions, logos and categories. **Upload Reel** assigns each video to a channel and one of its categories, with an optional episode title and number. MP4/WebM landscape (16:9) and portrait (9:16) videos retain their full frame. Existing reels and follows are adopted into **Ace2Examz**, with Toppers, Viral Videos and General categories; Toppers and Viral Videos remain on the student dashboard. Student **Menu → Ace2Reels** opens the channel directory, followed by categories and episodes. Following belongs to a channel. Hiding a channel revokes student media access; categories containing episodes cannot be removed.

**Admin → Sales → Pop up** also accepts an uploaded video (MP4/WebM, up to 200 MB and 10 minutes) or a direct video URL. Choose 16:9 or 9:16; uploads detect the ratio automatically. The video replaces the banner, and the banner acts as its poster. All three popup types support playback controls and show the complete video.

Run `npm --prefix server run verify:reels`, `npm --prefix server run verify:popups` and `npm --prefix server run verify:reel-channels`. The last script covers channel migration, category ownership, visibility, follows, both video ratios and optional real-browser admin/student flows when `REEL_PLAYWRIGHT_MODULE`, `REEL_FRONTEND_URL` and optionally `REEL_CHROMIUM_PATH` are supplied. Verification uses disposable databases and media storage.

### Chapter Revision videos and collection images

Under **Admin → Chapter Revision**, create a collection, select its exam categories, and choose **Add video**. Enter the lecture title and YouTube link, with optional duration, description and notes PDF. PDFs can be uploaded from the same form. Set each video's order and visibility, then **Save collection**. The collection card also has an **Add video** shortcut. Empty collections can be saved for later; students see collections with active videos in their selected category.

Revision videos are stored directly on the collection; saving them creates no YT Lectures playlist. Existing linked collections still play, and their video entries load in the revision editor. Saving from this editor switches the collection to direct video storage without changing the original YT Lectures content. Existing video IDs remain stable. Duplicate YouTube videos in the same collection are rejected. The lecture field component is shared with the YT Lectures editor.

Teacher and cover images support device upload (up to 10 MB), URL entry, preview and removal under **Card appearance & images**. Images are optional. Saving and switching collections are disabled during uploads. Failed replacements preserve the previous image.

Run `npm --prefix server run verify:chapter-revision` for disposable-database access, direct videos, legacy compatibility, validation and multipart-upload checks. `client/tests/screenshot-feedback.browser.mjs` covers direct video editing, PDF uploads, images, Quick Access, notebook menu placement, topper layouts and existing feedback regressions. It accepts `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` and `TEST_BASE_URL`; use a local frontend. Integrated revision browser checks accept `REVISION_PLAYWRIGHT_MODULE`, `REVISION_CHROMIUM_PATH` and `REVISION_FRONTEND_URL`. Restart the LMS API after deployment to load the updated schema and routes.

### Course plan add-ons, EMI and manual Premium sales

Each **Starter / Pro / Infinity pricing card** now has optional **Include Ace Mistake Book**, **Include Ace Premium**, and **Offer EMI / installment payments** controls. Power batches use the batch plan; VOD retains its existing Monthly/Quarterly recurring billing and can include the optional benefits. Course-provided Premium follows the same paid, unpaused enrollment window, including EMI locks. Existing full-payment enrollments are not converted to EMI automatically.

For EMI, configure 2–12 installments, the first installment amount (0 means an equal split), months between installments, and an optional fixed second-installment due date. Access locking is independently optional: configure months of access per installment or override the first lock with a specific date/time. Later windows follow that saved schedule. New EMI purchases snapshot the course price, validity and schedule, so later pricing changes do not rewrite existing student agreements. Students pay separately from **My Subscription → Course EMI / Installments**, and see individual receipts in My Orders. The current implementation uses the listed course price for installments; course coupons and Ace Coins remain available for full-payment checkout. Online installments have the existing 3% handling fee; recording an offline installment adds no online charge.

The first captured installment grants access. If locking is enabled, backend course content, subject previews, live access, bundled enrollments and course-provided benefits stop at the next unpaid installment’s access deadline. Further verified payments restore the next scheduled window; the final payment restores the original course validity. A paid installment does not extend the normal course expiry. EMI checkout and signed Razorpay webhooks verify the captured amount, currency and order, and apply the installment once. The same unpaid online order is reused for retries. This is an institute installment schedule, with separate payments; it does not create a new automatic debit mandate or a bank-financed loan. The capture requirement follows [Razorpay’s integration guidance](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/best-practices/).

Under **Admin → Sales → Students → open student**, **Ace Premium · Manual Sales** can allot Monthly, Yearly or custom-duration access, with optional start/expiry dates, received amount, receipt/reference and note. Paid offline sales require a reference. Allotments record the admin and timestamps; revoking one manual allotment preserves independently paid or course-based access. The **Course EMI / Installments** panel can also start a new configured schedule and record installments already received offline. It refuses offline recording while an unpaid online checkout exists for the same installment, to avoid collecting the same installment twice.

Add Mistake locks the student's exam to their Mistake Book package, trial or included course/Premium category. The disabled exam field cannot be changed inside the form; the server independently rejects cross-category saves before consuming quota or writing media. Subjects, chapters and optional course links are restricted to that category. With multiple owned packages, the eligible profile category is preferred and quotas remain separate. Saved mistakes stay readable across categories after expiry.

New online grants, trials and manual allotments capture stable category IDs. Legacy online grants recover the original payment category. Older records without purchase metadata use their earliest retained usage category, or bind an unused allowance once to the existing profile/enrollment category. This backfill preserves limits, usage and expiry. Category renames keep the lock; inactive categories cannot transfer their allowance to another exam. Run `npm --prefix server run verify:mistake-category-lock` for isolated cross-category, quota and legacy-record checks.

Dashboard Status displays only one compact horizontal channel row, combining recent and viewed channels. Swipe left to reveal more channels and load later pages; tapping still opens the existing viewer. The standalone Status and admin publishing screens retain their full controls. `client/tests/status-category-lock.browser.mjs` verifies the compact row, scrolling/pagination, viewer and locked Add Mistake form in light/dark themes. It accepts `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` and `TEST_BASE_URL` for a local frontend.

Run `npm --prefix server test` and `npm --prefix server run verify:course-sales`. The latter uses a disposable database and fake Razorpay gateway. Optional browser checks accept `SALES_PLAYWRIGHT_MODULE`, `SALES_CHROMIUM_PATH`, and `SALES_FRONTEND_URL`. Apply the latest client build and restart the LMS API to load the new models/routes. No existing EMI, Premium or access-lock setting is enabled automatically.

## License
MIT

### My Notebook

Students can open **Learn → My Notebook** or the dashboard shortcut (`/student/my-notebook`). Create subject notebooks with a title, description and cover color, pin favourites, and search the bookshelf. Each notebook starts with a numbered page. Pages contain three independent sections: formatted **Notes** (including chemistry subscripts/superscripts), **Handwriting** with pen/finger/mouse input, and **Questions** with optional photos and solutions. Questions can hide/reveal answers and be marked practised. Pages support bookmarks, title search, ruled/grid/plain writing paper, undo/redo and handwriting image download. Deleting pages preserves the remaining page numbers.

Edits auto-save after 1.2 seconds of inactivity; Save and Ctrl/⌘+S save immediately. Local drafts are scoped to the account, page and browser tab and recover after a failed save or reload. A version conflict preserves the draft and offers a JSON backup before explicitly loading the latest saved page. Question forms have their own Save question action. Notebook and page deletion require confirmation. All API operations enforce the authenticated owner, including against administrator accounts, and return private/no-store responses. Question photos remain inside the private page document; no public upload URL is created. Rich-text notes are sanitized on the server.

**Voice to notes** in the Notes section records microphone audio or opens an audio file (up to 5 minutes / 25 MB). A multilingual Whisper base model runs locally in a Web Worker through Transformers.js, with auto-detection or Hindi/English selection. Students review and correct the transcript, choose paragraphs or bullet points, and use **Add to page** to append it without replacing existing notes. The normal private autosave and draft-recovery flow then saves the page. This transcribes the spoken words; it does not generate an AI summary. Audio remains on the device, can be downloaded, and is not uploaded to the LMS or a transcription service. Microphone recording needs HTTPS (or localhost); audio-file conversion also works without microphone permission. Switching away from Notes stops recording. Conversion can be cancelled and failed model downloads retried without losing the selected audio.

No OpenAI API key, subscription, or per-note transcription charge is required. Initial use downloads the public `onnx-community/whisper-base` model from Hugging Face; the browser caches model files when storage is available. WebAssembly assets are served with the app. Downloads need internet, processing speed/memory depend on the device, and browser caches can be evicted. Normal hosting/data costs still apply. Converted text awaiting insertion is backed up locally by account/notebook/page; unconverted audio remains temporary and should be downloaded before leaving. Browser navigation asks before discarding a pending recording. `client/.npmrc` skips the unused Node CUDA download during dependency installation. Run `node --test client/tests/notebookVoice.test.mjs` for audio validation and safe transcript formatting; notebook browser verification includes mocked-inference UI coverage for actual audio decoding, review, insertion, retry, cancellation, recording cleanup and saved-page recovery.

Handwriting is stored as vector strokes in a fixed 1000×1400 coordinate space so it remains editable across screen sizes. Each page allows 100 questions, 1,500 strokes/100,000 points, 200,000 characters of rich text and 3 MB total content. Continue on another page when full. New MongoDB collections/indexes are created automatically, with no existing-data migration or subscription requirement.

Run `npm --prefix server test`, `npm --prefix server run verify:notebook`, and `npm --prefix client run build`. Verification uses a disposable database with real authentication and checks ownership, validation, concurrent saves/page creation, summaries and deletion. Optional browser verification accepts `NOTEBOOK_PLAYWRIGHT_MODULE`, `NOTEBOOK_CHROMIUM_PATH`, and `NOTEBOOK_FRONTEND_URL` (default `http://127.0.0.1:5199`) and covers notes, photo questions, handwriting, mobile/dark layouts, interrupted-save recovery and version conflicts. Restart the LMS API after deploying the code to load `/api/notebooks`.

### App Feature video walkthroughs

Both public navigation bars include **More → App Feature** (`/app-feature`). The LMS and marketing pages share published videos from `/api/content/app_feature`, including their title, description and display order. A video starts only when selected, and switching to another video replaces the previous player. The responsive player uses YouTube's privacy-enhanced embed domain and provides a Watch on YouTube fallback link. An empty catalog shows a coming-soon message; failed requests can be retried.

Manage the videos under **Admin → Marketing → App Feature** (`/admin/content/app_feature`): add/edit a YouTube link, title, description, display order and Published status, or delete an entry. Drafts are visible only to admin. Lower display order appears first. Existing homepage Videos stay separate. Server validation accepts YouTube watch, share, Shorts, live and embed links, stores a canonical watch URL, and rejects unsafe hosts and invalid metadata. No sample videos are published automatically.

Run `npm --prefix server run verify:app-feature` for disposable-database CRUD, publication, permissions and validation coverage. Optional browser checks accept `APP_FEATURE_PLAYWRIGHT_MODULE`, `APP_FEATURE_CHROMIUM_PATH`, `APP_FEATURE_LMS_URL` and `APP_FEATURE_PUBLIC_URL` and cover admin editing, both More menus, player switching, empty/error states, light/dark modes and mobile/landscape layouts. The marketing frontend can override the LMS API origin with `VITE_LMS_API_URL`.


Student navigation and category targeting: the dashboard shows the selected exam category and saves changes through the profile API. Feed announcements can target multiple active categories, with an empty selection meaning all students; legacy unscoped announcements remain global. Student feeds and exam counters follow the selected profile category, using enrollment categories as a fallback. App Feature videos are available at `/student/app-feature`. Subscription shortcuts share one mobile row, sidebar navigation uses 13px text, and mobile navigation stays attached to the viewport bottom with safe-area spacing.

Public practice routes show a tool overview with locked content and a login action; unsubscribed students see the same locked tool inside their panel with a View plans action. Question/solution APIs still require authentication and Premium access. The public website's Featured Batches section loads `/api/courses/featured` from the LMS, prioritises featured courses and fills remaining places with recent published regular, Power and VOD batches. Public responses exclude paid lesson content and drafts. Admin can mark all three batch types as featured. Run `npm --prefix server run verify:panel-requests`; optional browser checks accept `PANEL_QA_URL`, `PUBLIC_PANEL_QA_URL`, `PANEL_PLAYWRIGHT_MODULE` and `PANEL_CHROMIUM_PATH`.


Push notifications support `ace_premium` and `ace2rewise` programme audiences. Recipients use the same access services as the student panel: active trials, paid plans, manual grants and included course access are supported; expired/revoked access, inactive accounts and exhausted mistake allowances are excluded. A student receives one copy even when several access sources apply. Scheduled campaigns and resends resolve current access when they are delivered. The composer fills the matching subscription link, preserves a custom destination, and offers subscription link shortcuts for other audiences. Run `npm --prefix server run verify:subscription-notifications` against its disposable database; optional UI checks use `NOTIFICATION_QA_URL`, `ADMIN_WEBSITE_QA_URL`, `NOTIFICATION_PLAYWRIGHT_MODULE` and `NOTIFICATION_CHROMIUM_PATH`.

The public website admin at `https://ace2examz.com/admin/dashboard` now uses a standalone full-page workspace with its own header, sidebar and scroll areas. Public navigation, footer, animations and chat widgets stay outside admin routes. The existing sections, login/logout flow and light/dark theme remain available; mobile navigation opens as a drawer.

### Audio books

Students open **Learn → Audio Books** at `/student/audiobooks`, with book links at `/student/audiobooks/:bookId`. The authenticated `/api/audiobooks` catalogue and `/api/audiobooks/:id` detail routes read published books from `https://ace2examz.com/api/audiobooks`, follow source pagination and cache the result for 60 seconds. Media paths resolve against `ace2examz.com`; audio streams from the existing website uploads. Any active LMS login can access the books. Search includes chapter/topic titles, and the player supports chapter selection, previous/next topic, automatic advance, 15-second seeking and playback speed.

The marketing frontend in `/www/wwwroot/reaction-lab` shows a locked overview at `/audiobooks`, `/audiobooks/:bookId` and legacy `/audiobook/:bookId`. Its login action opens the matching protected LMS page, preserving the destination through login. Both Study Material menus display a lock. Books continue to be managed in the existing website admin; the source catalogue and media endpoints retain their existing behavior.

Run `npm --prefix server run verify:audiobooks` for isolated authentication, publication, pagination, source failure and URL checks. Optional browser checks use `AUDIOBOOKS_PLAYWRIGHT_MODULE`, `AUDIOBOOKS_CHROMIUM_PATH`, `AUDIOBOOKS_FRONTEND_URL` (default `http://127.0.0.1:5199`) and `AUDIOBOOKS_PUBLIC_URL` (default `http://127.0.0.1:5200`). Build both frontends and restart the LMS API to deploy. No data migration or new credentials are required.

### Cloudflare Turnstile

The LMS login (password, Google and OTP requests), signup, password-reset OTP requests and both public/student Contact Us forms use Turnstile. Configure the public `VITE_TURNSTILE_SITE_KEY` in `client/.env`; keep `TURNSTILE_SECRET_KEY` only in `server/.env`, alongside `TURNSTILE_ENABLED=true` and a comma-separated `TURNSTILE_ALLOWED_HOSTNAMES` (production: `app.ace2examz.com`). The Cloudflare widget's hostname allowlist must also include the application hostname. Rebuild the client and restart the API after changing keys. Environment files are ignored by Git.

Server middleware verifies every submitted token through Cloudflare Siteverify before authentication, OTP delivery or enquiry creation, checks its returned hostname and form action, and rejects missing/invalid tokens or provider outages. Challenge expiry clears the client token; each attempted submission resets the widget. OTP verification continues using the existing issued-code flow; requesting/resending an OTP requires a fresh challenge. The widget loads explicitly for SPA navigation and switches to the compact size on narrow screens. Local environments without any Turnstile keys or enable flag retain their existing development behavior; an enabled integration with a missing secret fails closed.

Run `npm --prefix server run verify:turnstile`. The browser regression in `client/tests/turnstile.browser.mjs` accepts `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` and `TEST_BASE_URL` (default `http://127.0.0.1:5199`). It mocks provider callbacks and application requests; it never solves real challenges, creates accounts or sends OTPs/messages. See [Cloudflare's widget documentation](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/) and [server validation documentation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
