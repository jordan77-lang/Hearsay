// Page text extraction for chrome.scripting.executeScript (must stay self-contained in
// scrapePageTextInPage — no imports inside that function).

/**
 * Runs inside the target page frame. Whole-page capture is explicit and top-frame only.
 */
export function scrapePageTextInPage(mode = "selection") {
  function capture(text, source, limit) {
    const end = /[\uD800-\uDBFF]/.test(text[limit - 1] || "") && text.length > limit ? limit - 1 : limit;
    return { text: text.slice(0, end), source, truncated: text.length > limit, totalLength: text.length };
  }
  if (mode === "body") {
    const body = window === window.top ? document.body?.innerText?.trim?.() : "";
    return body ? capture(body, "body", 6000) : null;
  }
  const el = typeof document === "undefined" ? null : document.activeElement;
  if (el?.tagName === "TEXTAREA" || el?.tagName === "INPUT") {
    if (el.type === "password" || !Number.isInteger(el.selectionStart) || el.selectionEnd <= el.selectionStart) return null;
    const selected = el.value.slice(el.selectionStart, el.selectionEnd).trim();
    return selected ? capture(selected, "selection", 12000) : null;
  }
  const sel = window.getSelection?.()?.toString?.()?.trim?.();
  if (sel && sel.length > 0) {
    return capture(sel, "selection", 12000);
  }
  return null;
}

const SOURCE_PRIORITY = { selection: 0, focused: 1, body: 2 };

/**
 * @param {Array<{ result?: { text?: string, source?: string } | null }>} injectionResults
 * @returns {{ text: string, source: string } | null}
 */
export function pickBestScrapeResult(injectionResults) {
  const hits = (injectionResults ?? [])
    .map((r) => r?.result)
    .filter((r) => r && typeof r.text === "string" && r.text.trim().length > 0);

  if (!hits.length) return null;

  hits.sort((a, b) => {
    const pa = SOURCE_PRIORITY[a.source] ?? 9;
    const pb = SOURCE_PRIORITY[b.source] ?? 9;
    if (pa !== pb) return pa - pb;
    return b.text.length - a.text.length;
  });

  const best = hits[0];
  return { text: best.text, source: best.source, truncated: Boolean(best.truncated), totalLength: best.totalLength ?? best.text.length };
}

/** @param {string | undefined} tabUrl */
export function canPullFromTabUrl(tabUrl) {
  if (!tabUrl) return { ok: false, reason: "Open the course tab and click the HearSay toolbar icon to grant access. You can also paste the text." };
  const lower = tabUrl.toLowerCase();
  if (
    lower.startsWith("chrome://") ||
    lower.startsWith("chrome-extension://") ||
    lower.startsWith("edge://") ||
    lower.startsWith("https://chrome.google.com/webstore") ||
    lower.startsWith("https://chromewebstore.google.com/")
  ) {
    return { ok: false, reason: "Chrome and extension pages cannot be read. Open the course page you want to read first." };
  }
  if (lower.startsWith("file://")) {
    return { ok: false, reason: "Local files are blocked. Paste text manually, or host content on https://." };
  }
  if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
    return { ok: false, reason: "This page type is not supported. Open your course or LMS page in the browser." };
  }
  return { ok: true, reason: "" };
}

export function pullSourceLabel(source) {
  if (source === "paste") return "pasted text";
  if (source === "selection") return "selection";
  if (source === "focused") return "editor field";
  if (source === "body") return "page text";
  return "page";
}
