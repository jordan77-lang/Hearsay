import {
  scrapePageTextInPage,
  pickBestScrapeResult,
  canPullFromTabUrl,
  pullSourceLabel,
  SITE_ACCESS_MESSAGE,
} from "./page-scrape.js";
import { resolvePullTargetTab } from "./resolve-pull-tab.js";

export { pullSourceLabel };

/**
 * Pull text from the active tab in the side panel's window.
 * @param {typeof chrome} chromeApi
 * @returns {Promise<{ ok: true, text: string, source: string, tabUrl?: string } | { ok: false, error: string }>}
 */
export async function pullTextFromActiveTab(chromeApi = chrome, mode = "selection") {
  const tab = await resolvePullTargetTab(chromeApi);
  if (!tab?.id) {
    return {
      ok: false,
      error:
        "No active webpage found. Open the page you want to read, highlight text, and try again.",
    };
  }

  const urlCheck = canPullFromTabUrl(tab.url);
  if (!urlCheck.ok) return { ok: false, error: urlCheck.reason, needsSiteAccess: !tab.url };

  try {
    const inject = allFrames => chromeApi.scripting.executeScript({
      target: { tabId: tab.id, allFrames }, func: scrapePageTextInPage, args: [mode],
    });
    const [mainFrame] = await inject(false);
    let picked = pickBestScrapeResult([mainFrame]);
    if (mode === "selection" && !picked && mainFrame?.result?.blockedEditor) {
      // A focused cross-origin editor needs its own injection. Chrome can still
      // reject the request for frames it restricts.
      const frames = await inject(true).catch(() => []);
      picked = pickBestScrapeResult(frames);
    }
    const active = await resolvePullTargetTab(chromeApi);
    if (active?.id !== tab.id || active.url !== tab.url) return { ok: false, error: "The active tab changed. Return to the source page and try again." };
    if (!picked?.text) {
      if (mode === "body") return { ok: false, error: "No page text was readable. Try selecting or pasting text." };
      const sourceUrl = new URL(tab.url);
      if (sourceUrl.hostname === "docs.google.com" && sourceUrl.pathname.startsWith("/document/")) {
        return { ok: false, error: "Google Docs didn’t expose this highlight as selectable text. Copy the highlight and paste it into Review content." };
      }
      if (mainFrame?.result?.blockedEditor) {
        return { ok: false, needsEditorAccess: true, error: "Chrome blocked the embedded editor. Use Embedded editor access or paste the selection." };
      }
      return { ok: false, error: "No readable selection. Highlight text on the source page and try again." };
    }
    return {
      ok: true,
      text: picked.text,
      source: picked.source,
      tabUrl: tab.url,
      tabTitle: tab.title ?? "",
      truncated: picked.truncated,
      totalLength: picked.totalLength,
    };
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (/cannot access|not have permission|extensions gallery/i.test(msg)) {
      return { ok: false, error: SITE_ACCESS_MESSAGE, needsSiteAccess: true };
    }
    if (/No tab with id|Receiving end does not exist/i.test(msg)) {
      return { ok: false, error: "That tab closed or changed. Refocus your course page and try again." };
    }
    return { ok: false, error: `Pull failed: ${msg}` };
  }
}
