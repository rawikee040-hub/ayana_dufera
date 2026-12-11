# Portfolio on GitHub Pages + Firebase (phone-friendly, 10 flat files)

Files: index.html, style.css, app.js (public site) | admin.html, admin.css, admin.js (dashboard) |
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
2. Add file > Upload files > select all 10 files (not a zip) > Commit.
3. Settings > Pages > Deploy from a branch > main / (root) > Save.
4. Site: https://YOURNAME.github.io/portfolio/   Admin: .../admin.html

## D. First use
Log in at admin.html with the email/password from A4. Fill Profile, Categories, then Projects, Skills, etc.
- Images chosen in the dashboard are shrunk automatically and stored inside the database.
- PDFs (CV, certificates): upload the file to the GitHub repo (Add file > Upload files) and paste its name/URL, e.g. cv.pdf.
- Preview the design without Firebase: open index.html with ?demo=1 (must be served over http/https, not file://).
- If sign-in says "unauthorized domain": Authentication > Settings > Authorized domains > add YOURNAME.github.io.
