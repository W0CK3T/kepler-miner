# Google Sheets Feedback Setup (Free & Private)

Your game's feedback box is already wired up for Google Sheets via Google Apps Script. No API keys, passwords, or Sheet IDs are ever placed in the public game code.

## 1. Create a private Google Sheet
1. Go to https://sheets.google.com and create a **Blank spreadsheet** (e.g. `Kepler Miner Feedback`).
2. Leave **Share** set to **Restricted (Only you can access)** — this is your private admin view for reviewing every submission.
3. *(Optional)* Open **File → Settings → Time zone** and pick your local time zone so the `Date` and `Time` columns match your clock.

## 2. Add the Apps Script handler
1. In your Sheet, click **Extensions → Apps Script**.
2. Delete the default `myFunction` code and paste the entire contents of [`google-apps-script/Code.gs`](./google-apps-script/Code.gs).
3. Click the **Save** icon (or `Ctrl+S` / `Cmd+S`).

## 3. Deploy as a Web App
1. Click **Deploy → New deployment**.
2. Next to *Select type*, click the gear icon → **Web app**.
3. Configure:
   - **Description**: `Kepler Miner Feedback`
   - **Execute as**: **Me**
   - **Who has access**: **Anyone** *(allows players to POST feedback; `doGet()` returns no rows and your Sheet stays strictly private)*
4. Click **Deploy** → **Authorize access** → pick your Google account → if warned *"Google hasn't verified this app"*, click **Advanced → Go to ... (unsafe) → Allow**.
5. Copy the **Web app URL** (ends with `/exec`).

## 4. Connect the URL to the game
Paste the `/exec` URL into `FEEDBACK_ENDPOINT` inside `index.html`, bump `APP_VERSION` / `version.json`, commit, and push to `main`. GitHub Pages deploys automatically.

> **Tip:** If you ever edit `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version → Deploy** so the `/exec` URL stays the same.
