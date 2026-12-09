# FRZ IT Solutions — Website + Central Control (v23)

## 1. GitHub Pages: upload these files (from this zip)
- `index.html`, `privacy.html`, `app.js`, `maint.js` (new), `styles.css`
- `assets/` folder (logo, favicon, flag, images)
- `apps-script/Code.gs` (only so the Code editor in Central Sync can load it)
- `README.md` is optional.
Repository → Add file → Upload files → Commit. Settings → Pages → Branch `main` / root. After upload press Ctrl+F5 once.

## 2. Apps Script (NOT GitHub): paste `apps-script/Code.gs` into every project
Central/Main project and the Backup project (the Backup still runs the old FRZ-ADMIN-v9 code — that is why it shows "old Code.gs").
1. Replace all code with Code.gs → Save.
2. Run `setupFrz` once (Allow). This creates the hidden `Auth` tab and copies the old password into the sheet.
3. Deploy → Manage deployments → ✏ Edit → Version: **New version** → Execute as **Me**, Access **Anyone** → Deploy.
All projects must use the same spreadsheet. The Backup project needs edit access to that sheet.

## 3. What is new in v23
- **One password everywhere**: username, password hash and sessions live in the sheet (hidden `Auth` tab). Change the password on one browser and every browser/device is signed out and must use the new one (Central, Main and Backup all agree).
- **Live status**: every status (Central / Main / Backup / Google Sheet / sync) refreshes every 10 s while Central Control is open. Green = OK, amber = pending or old code, red = failed. Each URL line shows ping time, HTTP status, version, admin and sheet state. Every tab shows a sync pill (Connected / Pending sync / Failed / Offline).
- **Editable Main and Backup URL** fields with their own live status. Saving pushes them to the sheet so all devices switch.
- **Profile** auto-saves and auto-syncs (name, email, phone) with a live status. The Change photo option is removed. Username and password sit in the Administrator Login card.
- **Maintenance tool** (Central Control → 🛠️ Maintenance): when ON, a red scrolling "LIVE · MAINTENANCE" ticker appears at the top of every page (home and privacy) within ~30 s. It is a small script (`maint.js`), light on every page.
- Footer: © 2021-2027, slightly larger text. Layout tuned for phones, tablets and desktops (full-screen admin on phones, scrollable tabs, no iOS zoom on inputs).

## v23 changes
- Central Control opens as a small Administrator Login; sign in with **username or email**.
- Every save shows the live line `🌐 Central sync: ✓ connected / ◔ pending / ✕ failed`.
- Central URL, Main URL, Backup URL and the spreadsheet link are read-only until you press **✏ Edit** and enter the admin password (10 minutes).
- Server tests show the HTTP code (e.g. `HTTP 200 OK`), time and version.
- Central Sync → **📧 Forgot password · Test mail**: sends a test mail through Central / Main / Backup and shows which URL sent it and which mail received it. **Needs Code.gs v23 deployed (New version) in every Apps Script project.**
- **Test live deployment**: paste the Web App URL or Deployment ID, then test.
- Profile avatar no longer shows letters. Privacy Notice updated, smaller title.

## v23.1 — what to publish on GitHub (repository root)
Upload: `index.html`, `privacy.html`, `app.js`, `maint.js`, `code-gs.js`, `styles.css`, `.nojekyll`, the `assets/` folder and the `apps-script/` folder (only `Code.gs` inside). `README.md` is optional.
`.nojekyll` is a hidden empty file: if your file picker hides it, use Add file → Create new file, type `.nojekyll`, commit. Then Settings → Pages → Branch `main` / root, wait ~1 minute, Ctrl+F5.
Apps Script (NOT GitHub): open Central Sync → the code box already shows the latest Code.gs (v23) → 📋 Copy code → paste into every Apps Script project → Deploy → New version → click **🧪 Test code on all URLs**.

## v23.5
- Services are now managed in Central Control → 🧩 Services (edit, add, reorder, remove, favicon upload) and synced through the sheet's new **Services** tab. **Paste the new Code.gs into every Apps Script project and deploy a New version.**
- Status lines show live phases: connecting / pending / uploading / connected / failed, per tab.
- Contact tile: LANDPHONE 09678800809, larger tiles, smaller text. CEO title: Chief Executive Officer(CEO).
