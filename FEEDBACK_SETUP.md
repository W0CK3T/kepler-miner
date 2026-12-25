# Feedback Collection Setup (Google Forms)

The in-game `💬` feedback bubble is connected directly to your **Game feedback** Google Form:

- **Form response endpoint:** configured in `FEEDBACK_ENDPOINT` inside `index.html`
- **Field mappings:**
  - `username` → `entry.627531128` (optional — defaults to `Anonymous`)
  - `Feedback` → `entry.1919643476` (includes `[vX.X.X · Planet Stage X]` context)
- **Timestamp (date & time):** recorded automatically by Google Forms on every submission.

## Viewing Submissions Privately
1. Open your Google Form in edit mode (from https://forms.google.com).
2. Click the **Responses** tab to view all submissions privately under your Google account.
3. Optional: click **Link to Sheets** in the Responses tab to automatically mirror every submission into a private Google Sheet.

## Privacy & Anti-Spam
- No private credentials, API keys, or Sheet IDs are exposed in the game's public code.
- Keeps the hidden honeypot field, 3–500 character validation, 30-second cooldown, and 10-minute duplicate submission guard.
- Uses `mode: "no-cors"` with `application/x-www-form-urlencoded` so submissions work seamlessly for anyone playing on GitHub Pages.
- *(The older `google-apps-script/Code.gs` file is kept for reference only and is no longer required.)*
