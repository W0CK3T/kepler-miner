# Google Sheets Feedback Setup (Auto-Created & Private)

You do **not** need to create a Google Sheet manually. The Apps Script automatically creates a private spreadsheet named **`Game Feedback`** owned by your Google account and saves its ID in **Script Properties** so every future submission reuses the exact same sheet.

## Update & Redeploy Steps
1. Open your existing Google Apps Script project at https://script.google.com.
2. Replace the entire code with [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) and click **Save** (`Ctrl+S` / `Cmd+S`).
3. To create the sheet immediately and get its URL:
   - In the function dropdown at the top, select **`setupFeedbackSheet`**.
   - Click **Run** and approve the Google Sheets permission prompt if asked.
   - Check the **Execution log** below — it prints:
     `Game Feedback Spreadsheet URL: https://docs.google.com/spreadsheets/d/...`
   - You can also open it anytime from https://sheets.google.com or https://drive.google.com (it is named **Game Feedback** and stays **Restricted — only you can access**).
4. **Update your existing deployment** (keeps the exact same `/exec` URL already wired into the game!):
   - Click **Deploy → Manage deployments**.
   - Click the **Edit** pencil icon on your Web app deployment.
   - Change **Version** to **New version**.
   - Confirm **Execute as: Me** and **Who has access: Anyone**.
   - Click **Deploy**.

> **Note:** `doGet()` and `doPost()` never return your spreadsheet ID, URL, or rows — so players can submit feedback from the public GitHub Pages game while your `"Game Feedback"` sheet stays completely private.
