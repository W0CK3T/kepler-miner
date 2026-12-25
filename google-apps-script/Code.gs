/**
 * Kepler System: Colony Miner — Private Feedback Collector (Google Apps Script)
 *
 * Security & privacy design:
 * - NO private credentials, tokens, or Sheet IDs stored in public game code.
 * - Uses SpreadsheetApp.getActiveSpreadsheet(), bound directly to your PRIVATE Sheet.
 * - Accepts POST submissions only; NO doGet() data endpoint exists, so nobody can read feedback publicly.
 * - Prevents duplicate submissions, basic spam/bots (honeypot + flood cap), and formula injection.
 *
 * Deploy steps:
 *   Extensions -> Apps Script -> Paste this file -> Save
 *   Deploy -> New deployment -> Web app
 *     Execute as: Me
 *     Who has access: Anyone
 *   Copy the Web app "/exec" URL into FEEDBACK_ENDPOINT in index.html.
 */

const SHEET_NAME = "Feedback";
const HEADERS = [
  "Date",
  "Time",
  "ISO Timestamp",
  "Username",
  "Feedback",
  "Game Version",
  "Planet",
  "Stage",
  "Submission ID"
];

const MAX_MESSAGE_LEN = 500;
const MIN_MESSAGE_LEN = 3;
const MAX_USERNAME_LEN = 40;
const MAX_SUBMISSIONS_PER_MINUTE = 25;
const DEDUP_CONTENT_SECONDS = 600;   // 10 minutes
const DEDUP_ID_SECONDS = 21600;      // 6 hours (CacheService maximum)

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(10000)) {
      return jsonResponse({ ok: false, error: "Server busy. Please try again in a moment." });
    }

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : "";
    if (!rawBody || rawBody.length > 4000) {
      return jsonResponse({ ok: false, error: "Invalid request payload." });
    }

    let data;
    try {
      data = JSON.parse(rawBody);
    } catch (err) {
      return jsonResponse({ ok: false, error: "Malformed JSON payload." });
    }

    // Honeypot check: real players never fill the hidden "website" field.
    if (data.website && String(data.website).trim() !== "") {
      return jsonResponse({ ok: true });
    }

    const message = String(data.message || "").trim().replace(/\s+/g, " ");
    if (message.length < MIN_MESSAGE_LEN) {
      return jsonResponse({ ok: false, error: "Please write at least 3 characters." });
    }
    if (message.length > MAX_MESSAGE_LEN) {
      return jsonResponse({ ok: false, error: "Feedback must be 500 characters or fewer." });
    }

    const rawName = String(data.name || "").trim().replace(/\s+/g, " ");
    const username = rawName ? rawName.slice(0, MAX_USERNAME_LEN) : "Anonymous";
    const version = String(data.version || "").trim().slice(0, 20);
    const planet = String(data.planet || "").trim().slice(0, 30);
    const stage = String(data.stage || "").trim().slice(0, 20);
    const submissionId = String(data.submissionId || "").trim().slice(0, 64);

    // Basic spam / flood rate limit (per-minute bucket across all users)
    const cache = CacheService.getScriptCache();
    const minuteBucket = Math.floor(Date.now() / 60000);
    const rateKey = "rate_" + minuteBucket;
    const currentCount = parseInt(cache.get(rateKey) || "0", 10);
    if (currentCount >= MAX_SUBMISSIONS_PER_MINUTE) {
      return jsonResponse({ ok: false, error: "Too many submissions right now. Please try again shortly." });
    }

    // Duplicate prevention #1: exact submissionId
    if (submissionId) {
      const idKey = "sid_" + hashText(submissionId);
      if (cache.get(idKey)) {
        return jsonResponse({ ok: true, duplicate: true });
      }
      cache.put(idKey, "1", DEDUP_ID_SECONDS);
    }

    // Duplicate prevention #2: same normalized username + feedback text within 10 min
    const contentKey = "dup_" + hashText(username.toLowerCase() + "|" + message.toLowerCase());
    if (cache.get(contentKey)) {
      return jsonResponse({ ok: false, duplicate: true, error: "That feedback was already submitted recently." });
    }
    cache.put(contentKey, "1", DEDUP_CONTENT_SECONDS);
    cache.put(rateKey, String(currentCount + 1), 120);

    // Get or initialize the private Feedback sheet
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    // Server-side date & time using the spreadsheet's configured timezone
    const now = new Date();
    const tz = ss.getSpreadsheetTimeZone() || "UTC";
    const dateStr = Utilities.formatDate(now, tz, "yyyy-MM-dd");
    const timeStr = Utilities.formatDate(now, tz, "HH:mm:ss");
    const isoStr = now.toISOString();

    sheet.appendRow([
      dateStr,
      timeStr,
      isoStr,
      sanitizeCell(username),
      sanitizeCell(message),
      sanitizeCell(version),
      sanitizeCell(planet),
      sanitizeCell(stage),
      sanitizeCell(submissionId)
    ]);

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: "Could not save feedback right now." });
  } finally {
    lock.releaseLock();
  }
}

// Intentionally does NOT expose any feedback rows or sheet data.
function doGet() {
  return jsonResponse({ ok: true, status: "Feedback collector active." });
}

// Prevent Google Sheets formula injection (cells starting with =, +, -, @, tab, or CR)
function sanitizeCell(value) {
  const s = String(value || "");
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

function hashText(text) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return digest
    .map((b) => ("0" + (b & 0xff).toString(16)).slice(-2))
    .join("")
    .slice(0, 32);
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
