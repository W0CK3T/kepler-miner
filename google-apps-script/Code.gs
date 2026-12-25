/**
 * Kepler System: Colony Miner — Private Feedback Collector (Google Apps Script)
 *
 * Security & privacy design:
 * - Standalone script: NO manual Google Sheet creation required.
 * - Automatically creates a PRIVATE Google Spreadsheet named "Game Feedback"
 *   under your Google account if one doesn't already exist.
 * - Stores its ID in Script Properties so ALL future submissions reuse the exact
 *   same spreadsheet instead of creating duplicates.
 * - Accepts POST submissions only; doGet() returns NO sheet URL, ID, or rows.
 * - Prevents duplicate submissions, basic spam/bots (honeypot + flood cap),
 *   and spreadsheet formula injection.
 *
 * Quick setup:
 *   1. Paste this file into your Apps Script project and Save.
 *   2. Run `setupFeedbackSheet` once (optional) to create the sheet immediately
 *      and print its private URL in the Execution log.
 *   3. Deploy -> Manage deployments -> Edit -> Version: New version -> Deploy
 *      (Execute as: Me | Who has access: Anyone).
 */

const SPREADSHEET_TITLE = "Game Feedback";
const SHEET_NAME = "Feedback";
const SHEET_ID_PROP = "FEEDBACK_SHEET_ID";
const SHEET_URL_PROP = "FEEDBACK_SHEET_URL";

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

/**
 * Run this once from the Apps Script editor to create (or find) your private
 * "Game Feedback" spreadsheet and print its URL in the Execution log.
 */
function setupFeedbackSheet() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getOrCreateSpreadsheet();
    ensureFeedbackSheet(ss);
    const url = ss.getUrl();
    Logger.log("Game Feedback Spreadsheet URL: " + url);
    console.log("Game Feedback Spreadsheet URL: " + url);
    return url;
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(SHEET_ID_PROP);

  if (savedId) {
    try {
      const existing = SpreadsheetApp.openById(savedId);
      if (existing) {
        return existing;
      }
    } catch (err) {
      // Saved sheet was deleted or is no longer accessible; fall through to recreate.
    }
  }

  // Creates a new PRIVATE spreadsheet owned by your Google account (Restricted by default).
  const ss = SpreadsheetApp.create(SPREADSHEET_TITLE);
  const firstSheet = ss.getSheets()[0];
  if (firstSheet) {
    firstSheet.setName(SHEET_NAME);
  }
  ensureFeedbackSheet(ss);

  props.setProperty(SHEET_ID_PROP, ss.getId());
  props.setProperty(SHEET_URL_PROP, ss.getUrl());
  return ss;
}

function ensureFeedbackSheet(ss) {
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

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
    const idKey = submissionId ? "sid_" + hashText(submissionId) : "";
    if (idKey && cache.get(idKey)) {
      return jsonResponse({ ok: true, duplicate: true });
    }

    // Duplicate prevention #2: same normalized username + feedback text within 10 min
    const contentKey = "dup_" + hashText(username.toLowerCase() + "|" + message.toLowerCase());
    if (cache.get(contentKey)) {
      return jsonResponse({ ok: false, duplicate: true, error: "That feedback was already submitted recently." });
    }

    // Automatically find or create your private "Game Feedback" spreadsheet
    const ss = getOrCreateSpreadsheet();
    const sheet = ensureFeedbackSheet(ss);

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

    // Record dedup & rate-limit keys only after the row is safely written
    if (idKey) {
      cache.put(idKey, "1", DEDUP_ID_SECONDS);
    }
    cache.put(contentKey, "1", DEDUP_CONTENT_SECONDS);
    cache.put(rateKey, String(currentCount + 1), 120);

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: "Could not save feedback right now." });
  } finally {
    lock.releaseLock();
  }
}

// Intentionally does NOT expose the spreadsheet URL, ID, or any feedback rows.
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
