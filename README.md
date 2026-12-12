# Portfolio on GitHub Pages + Firebase (phone-friendly, flat files)

Files: index.html, style.css, app.js (public site) | project.html, project.css, project.js (one page per project: project.html?id=...) | admin.html, admin.css, admin.js (dashboard) |
fb.js, firebase-config.js (Firebase) | firestore.rules | README.md

## A. Firebase (console.firebase.google.com) - use a NEW project, e.g. "portfolio"
Firestore rules apply to the whole project database, so do not reuse a project that has another app.
1. Add project (free Spark plan).
2. Build > Firestore Database > Create database > production mode > pick a location.
3. Build > Authentication > Get started > Sign-in method > enable Email/Password.
4. Authentication > Users > Add user: your email + a strong password (12+ chars). Copy the **User UID**.
5. Project settings (gear) > Your apps > Web (</>) > register app > copy the firebaseConfig values.

## B. Edit two files (GitHub's pencil icon works on phone)
1. firebase-config.js: paste your config values.
2. firestore.rules: replace PASTE_YOUR_ADMIN_UID_HERE with your UID. Then copy the whole file into Firestore > Rules > Publish.

## C. GitHub
1. New repository "portfolio" (public).
2. Add file > Upload files > select all the files (not a zip) > Commit.
3. Settings > Pages > Deploy from a branch > main / (root) > Save.
4. Site: https://YOURNAME.github.io/portfolio/   Admin: .../admin.html

## D. First use
Log in at admin.html with the email/password from A4. Fill Profile, Categories, then Projects, Skills, etc.
- Images chosen in the dashboard are shrunk automatically and stored inside the database.
- PDFs (CV, certificates): upload the file to the GitHub repo (Add file > Upload files) and paste its name/URL, e.g. cv.pdf.
- Preview the design without Firebase: open index.html with ?demo=1 (must be served over http/https, not file://).
- If sign-in says "unauthorized domain": Authentication > Settings > Authorized domains > add YOURNAME.github.io.

## E. Project pages
Every project card opens its own page: project.html?id=PROJECT_ID (share button on the page copies that link). Old #project-ID links still work and redirect.
Fill the project's Overview, Problem, Objectives, Main functionality, Screenshots, Live demo and GitHub fields in Admin > Projects; empty sections are hidden automatically.

## F. Telegram alerts for new messages (free)
The bot token is secret, so a tiny Cloudflare Worker (telegram-worker.js) holds it. This file is NOT uploaded to GitHub Pages; it goes into Cloudflare.
1. Telegram > @BotFather > /newbot > copy the token. Open your new bot and press Start / send it any message.
2. Open https://api.telegram.org/bot<TOKEN>/getUpdates in a browser and copy the number after "chat":{"id":.
3. dash.cloudflare.com (free account) > Workers & Pages > Create > Hello World > Deploy > Edit code > paste telegram-worker.js > Deploy.
4. Worker > Settings > Variables and Secrets: BOT_TOKEN (secret), CHAT_ID (secret), ALLOWED_ORIGIN = https://rawikee040-hub.github.io (no trailing slash, no path).
5. Copy the Worker URL into firebase-config.js as telegramUrl, commit. Send yourself a test message from the contact form.
The message is always saved in the dashboard first; Telegram is an extra alert. Allowed: 3 alerts per visitor IP per 10 minutes.

## G. Visitor statistics (Admin > Overview)
Shows total visits, visits per day (last 14 days) and your 5 most viewed projects. CV downloads were already counted.
IMPORTANT: copy the new firestore.rules into Firebase > Firestore > Rules > Publish (keep your admin UID in it), otherwise counting is silently blocked.
Counts are anonymous (no cookies, no personal data), once per browser session, and your own browser is skipped after you log in to admin.html. They are indicative, not exact: a determined visitor could inflate them.
New files: stats.js (upload with the others).

## H. Ethiopic font and theme
- Amharic text uses Google's Noto Sans Ethiopic on every page (home, project pages, resume, admin), so it looks the same on every phone. The font file is only downloaded when Ethiopic letters are shown. Needs internet; offline it falls back to the phone's own font.
- Theme: first visit follows the phone's light/dark setting; the moon/sun button remembers your choice, and the browser bar colour follows the theme.

## I. Service packages and "Request a quote"
Admin > Services: besides Title and Description there are now Package price, Included items (one per line), Delivery time and Technologies. Example packages: "School website", "Small shop app", "Clinic appointment system".
Each service card gets a Request a quote button that opens a short form (name, email, business type, budget, deadline, details). Requests arrive in Admin > Messages with the subject "Quote request: <service>" and trigger your Telegram/email alert, like normal messages. They share the contact form's spam limits (1 per minute, 3 per hour).

## J. Testimonials with photo and link
Admin > Testimonials: add the person's photo (round, auto-resized), a link to the original feedback (LinkedIn post, Telegram, website, a letter as PDF in your GitHub repo) and optional Oromo/Amharic versions of the quote. Without a photo the card shows the person's initials; without a link no link is shown.
Only add testimonials people really gave you, and ask permission before using their name and photo.

## K. Gallery (photos and short videos)
Admin > Gallery.
- Many photos at once: "Add many photos at once", select photos, Upload. They are shrunk and published immediately. Open an item later to add a title or caption.
- A video: "+ Add item", Type = video, paste the link. YouTube links (also Shorts) play inside the site; best choice is an *Unlisted* YouTube video. A video file uploaded to your GitHub repo (e.g. videos/demo.mp4, keep it short and under about 25 MB so the phone upload works) also plays; any other link (Facebook, TikTok, Telegram) opens in a new tab. Optionally add a cover picture.
- Photos stored by the dashboard live in the database (free plan: 50,000 reads a day, each visitor loads every gallery item once). For 40+ photos or heavy promotion, put the photos in your GitHub repo (gallery/ folder) and give the file name in "photo file in your GitHub repo" instead: faster and no database reads.
- IMPORTANT: publish the new firestore.rules (it adds the gallery collection), otherwise visitors see no gallery.
- Share the direct link https://YOURNAME.github.io/ayana_dufera/#gallery when promoting.

Gallery default: visitors first see ONE item (the first by Display order, then newest). "Show more (N)" reveals 12, then 12 more each press. Give the item you want to show first a small Display order (e.g. 0) and the others bigger numbers.

## L. Free tools page (tools.html)
Ethiopian <-> Gregorian date converter, GPA/CGPA calculator and VAT calculator, in English, Afaan Oromoo and Amharic. Linked from the main menu ("Tools") and added to sitemap.xml. Everything runs in the visitor's browser; nothing is stored or sent.
Share https://YOURNAME.github.io/ayana_dufera/tools.html directly (Telegram channels, school groups): each tool is also a good way for people to find your site on Google.
New files: tools.html, tools.js, tools.css.

## M. Live demos with demo login
Admin > Projects > (project) has two new fields:
- Demo logins: one per line as  Role | username | password  (example: Admin | admin@demo | Demo#123). Each project page then shows a "Try the live demo" box with a Copy button for every username and password, plus your Live demo button.
- Demo note: one line, e.g. "Data resets every night."
Project cards with a live demo get a "Live demo" tag.
SAFETY: these fields are PUBLIC (everyone can read a published project). Create separate demo accounts with fake data and the lowest permissions on your demo copy, never your real admin password, and reset the demo data regularly. Do not point a demo at your real school or military data.

## N. Easy sharing
"Share this site" (home page), "Share" (project pages and tools page) opens a panel with: the phone's own Share, WhatsApp, Telegram, Facebook, LinkedIn, X, Email, Copy link and a QR code you can download as PNG for posters, flyers and business cards. The QR code is made inside the browser with the bundled qr-lib.js (MIT license); no outside service is used.
New files: share.js, qr-lib.js.

## O. Intro video, My Journey, Currently Learning, Awards
- Intro video: Admin > Profile > "Intro video link" (30-60 sec). YouTube Unlisted link works best; a video file in your repo (videos/intro.mp4, under ~25 MB) also works. It shows as a cover picture with a play button at the top of About Me and only loads when tapped (saves data). Optional cover picture field.
- My Journey: Admin > Journey. One milestone per row: When (2019), Emoji, Title, Story. Set Order 1, 2, 3 ... (oldest first).
- Currently Learning: Admin > Learning. Topic, optional progress %, note and link.
- Awards: Admin > Awards. Title, giver, year, optional photo of the award and link.
Each section (and its menu link) hides itself while it has no items.
IMPORTANT: publish the new firestore.rules (adds journey, learning, awards).

## P. Shareable project/article pages, sitemap and RSS (automatic)
Problem solved: project and article links used to show the same generic picture in WhatsApp/Telegram and were invisible to Google. Now every published project and article also gets its own real page (p/project-ID.html, p/post-ID.html) with its own title, text and picture, plus an up-to-date sitemap.xml and an RSS feed (feed.xml).
New files: scripts/build-pages.mjs, .github/workflows/build-pages.yml (the generated p/ folder, sitemap.xml and feed.xml are created by it).
One-time setup:
1. GitHub repo > Settings > Actions > General > Workflow permissions > "Read and write permissions" > Save.
2. Add the two new files. On a phone use Add file > Create new file and type the full name (e.g. .github/workflows/build-pages.yml), then paste the content.
3. Actions tab > "Build share pages" > Run workflow. It also runs by itself every day. After you publish a new project or article, press Run workflow again if you want its page and preview right away (takes about a minute; the site then updates by itself).
- If your site address is not https://rawikee040-hub.github.io/ayana_dufera, change SITE in scripts/build-pages.mjs (or set SITE_URL).
- Share buttons use the new page automatically once it exists; before that they fall back to the normal link. Drafts never get a page.
- Pictures stored in the database are saved as small files in p/img/ (link previews cannot read pictures stored inside the database).

## Q. More free tools (tools.html)
Four new tools on the Tools page, in English, Afaan Oromoo and Amharic, with quick-jump buttons at the top:
- Income tax and pension calculator: monthly PAYE (rates in force since July 2025, Proclamation 1395/2025: 0% up to 2,000 birr, then 15/20/25/30%, and 35% above 14,000), your 7% pension, the employer's 11% and take-home pay. If the law changes, edit the PAYE table (one line, search "const PAYE" in tools.js) and the pension rates (0.07 and 0.11) in taxTool().
- Birr in words: for cheques and invoices, in English, Amharic and Afaan Oromoo, with a Copy button. Please have a native speaker read the Amharic and Afaan Oromoo wording once and tell me about anything that should change.
- QR code maker: link/text, phone number, WhatsApp chat (0911223344 becomes wa.me/251911223344) or Wi-Fi, downloadable as PNG. Works offline, nothing is sent anywhere. Amharic text works too.
- Ethiopian public holidays for any year 1900-2100, with Ethiopian and Gregorian dates. Fixed holidays and Easter/Good Friday are calculated exactly. Eid al-Fitr, Eid al-Adha and Mawlid are calculated from the Islamic calendar and marked with a sign because the real date depends on the moon sighting and can differ by a day or two.
Changed files: tools.js, tools.css, tools.html, sw.js. No new files, no Firebase changes.

## R. When Ethiopian income tax changes
The tax calculator never changes by itself (wrong tax numbers shown as fact would harm visitors). Instead:
1. Every Monday the "Watch Ethiopian income tax law" workflow (.github/workflows/watch-tax-law.yml, script scripts/watch-tax-law.mjs) checks a few public pages. If one mentions an income tax proclamation not yet in the KNOWN list, GitHub opens an issue "Ethiopian income tax: possible new proclamation" and emails you. You can also run it by hand in the Actions tab. It needs Settings > Actions > General > Workflow permissions > Read and write (same as section P).
2. You check the new law, then open Admin > Settings and fill the "Tools page" fields, no code and no upload needed:
   - brackets, one per line, "up to amount | rate %", last line "above | rate %". Example for today's law:
     2000 | 0
     4000 | 15
     7000 | 20
     10000 | 25
     14000 | 30
     above | 35
   - employee pension % and employer pension % (empty = 7 and 11)
   - "valid from" text, shown to visitors (e.g. since July 2025, Proclamation 1395/2025)
   If the brackets are typed wrongly (not increasing, missing last "above" line) the page ignores them and uses the built-in rates, so a typo cannot break the calculator. Empty brackets = built-in rates.
3. Add the new proclamation number to KNOWN in scripts/watch-tax-law.mjs so the reminder stops.
The page shows visitors which rates it used, so they can see how current it is.
Changed: admin.js, tools.js, tools.css. New: scripts/watch-tax-law.mjs, .github/workflows/watch-tax-law.yml. No change to firestore.rules (the settings document is already public to read and admin-only to write).

## S. Backup and restore (Admin > Account)
- "Download backup (.json)" saves everything you wrote and uploaded to one file: profile, settings, categories, skills, projects, education, certificates, experience, services, testimonials, blog, social links, gallery, journey, learning, awards and messages (photos stored in the database are inside the file). The older backup button missed gallery, journey, learning and awards; this one includes them. Dates are saved exactly.
- "Restore from a backup file..." reads such a file, shows what is inside, and asks before doing anything. It first downloads a safety copy of your CURRENT data (portfolio-before-restore-DATE.json), then writes the backup. Items with the same ID are replaced by the backup version; nothing is ever deleted, so newer items you added after the backup stay. Old-format backup files (made before this update) can be restored too.
- Visitor counters (Overview statistics) are not saved; they are not content.
- The Overview page reminds you when your last backup from this device is older than 30 days. Keep the file somewhere other than the phone (Telegram "Saved messages", Google Drive).
- Restore uses your admin login, so it also needs the same firestore.rules that you already published (no change to the rules).
- New file: backup.js (upload it with the others). Changed: admin.js, admin.css.

## Learn page (learn.html)
A page where visitors learn from you. You write everything yourself in Admin > Learn (nothing is copied from other sites). Three types:
- **guide**: an article. Blank line = new paragraph, `## ` = heading, `- ` = bullet points, `1. ` = numbered list, `> ` = tip box, a line with only three backticks (```) starts and ends a code box. Web addresses become links.
- **path**: a list of steps to follow. One per line: `Step name | link` (the link is optional).
- **download**: a free file. Upload the file (e.g. cv-template.pdf) to the GitHub repo and type its name in "file".
Set Status = published to show it. Oromo and Amharic versions are optional fields on each lesson. The short introduction at the top is in Admin > Settings. The "Join my community" button appears automatically if you have a Telegram or WhatsApp link in Social Links.
After adding this, publish the new firestore.rules (it adds the `lessons` collection). The daily "Build share pages" run also creates a real page for each guide so Google and WhatsApp previews can find it.

Pictures in lessons: put a line like `![What the picture shows](first-page.png)` on its own where you want the picture (upload first-page.png to the GitHub repo, or use a full https address). The text in the brackets is shown under the picture. Each lesson can also have a cover image (upload box in Admin > Learn).
