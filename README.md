# Booth No. 1

Hosts sign in once and create a booth. Guests open the invite link and just take photos, with no account. Every strip joins that booth's wall beside the others. Hosts get a private page with their booths and every strip they've taken.

Files: `index.html`, `app.js`, `firebase-config.js`, `firestore.rules`, `README.md`

## 1. Firebase setup (free tier is plenty)
1. https://console.firebase.google.com > Add project (Analytics off).
2. **Build > Authentication > Get started > Sign-in method**: enable **Google** and **Anonymous**.
   (Anonymous is how guests join without signing in.)
3. **Authentication > Settings > Authorized domains > Add domain**: `YOUR-USERNAME.github.io`
4. **Build > Firestore Database > Create database** (production mode).
5. **Firestore > Rules**: paste all of `firestore.rules` > **Publish**.
6. **Project settings > General > Your apps > Web (`</>`)**: register an app and copy the config.

## 2. Add your config
Paste the values into `firebase-config.js`. These keys are public by design. The rules are what protect the data.

## 2b. Set your admin
The admin is a Google account that sees and controls everything. Set the same email (lowercase) in **two** places:
1. `firebase-config.js` > `ADMIN_EMAILS` (shows the Admin panel).
2. `firestore.rules` > `isAdmin()` > replace `PUT_ADMIN_EMAIL@gmail.com`, then Publish the rules.
Sign in with that Google account on the site and an **admin · every booth** panel appears: every booth, who hosts it (name and email), open/closed status, a Peek at its latest strips, plus Open, Close/Reopen and Delete. Inside any booth the admin can also remove individual strips.
Hosts have to sign in once after this update before their name and email show next to their booths.
Only the rules protect this: someone editing `ADMIN_EMAILS` in their browser sees an empty panel and nothing else, because the server refuses their reads. The admin can read every booth and strip, and can read hosts' saved-strip copies. Keep that account secure (turn on 2-step verification).

## 3. Host on GitHub Pages
1. Create a public repo, upload all files to the root.
2. Settings > Pages > Deploy from branch > `main` / root > Save.
3. Live at `https://YOUR-USERNAME.github.io/REPO/` in about a minute.

## How it works
- Open the site, **Sign in to host**, name a booth, **Create booth**, then **Copy invite link** and send it.
- Guests who open the link join the wall automatically. If the host is signed in on the page, their strips are saved to their private page.
- The host can close or reopen a booth, remove any strip (hover, then ×), or delete the booth. Closed booths accept no new strips.

## Security model (what actually protects things)
GitHub Pages is static, so there are no server routes: `/admin` is simply a 404 and nothing exists there. Hiding pages never counts as security anyway. All protection is in `firestore.rules`, enforced by Google's servers:
- **Booth list is private.** Listing booths requires `owner == your uid`. Nobody can list or browse other people's booths.
- **A booth is reachable only by its random 20-character ID** (in the invite link). There is no way to enumerate IDs.
- **Only signed-in Google hosts can create booths.** Guests (anonymous) can only add strips.
- **Only the owner** can edit, close or delete a booth or remove its strips. Strips can never be edited by anyone.
- **Saved strips (`users/{uid}/strips`)** can be read or deleted only by that exact user, and written only by that user.
- Strips are size-capped and shape-checked. All other paths are denied.
- The page never inserts user text as HTML (names and titles use `textContent`), only renders images that start with `data:image/jpeg;base64,`, and ships a Content-Security-Policy that only allows Google/Firebase scripts and connections.

## Known limits
- Anyone with an invite link can post strips (that is the point). A malicious guest could spam one booth. The host can close it or delete strips. For stronger protection, enable **Firebase App Check** (reCAPTCHA).
- The CSP is a `<meta>` tag. If sign-in popups misbehave after a Firebase update, check the browser console for blocked URLs and add them to `index.html`.
- The camera needs https (GitHub Pages is). Test locally with `python3 -m http.server`.
