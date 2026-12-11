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
