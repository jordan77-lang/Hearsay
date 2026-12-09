import {
  scrapePageTextInPage,
  pickBestScrapeResult,
  canPullFromTabUrl,
  pullSourceLabel,
} from "./page-scrape.js";
import { resolvePullTargetTab } from "./resolve-pull-tab.js";

export { pullSourceLabel };

/**
 * Pull text from the best target tab in the focused window (all frames).
 * @param {typeof chrome} chromeApi
 * @returns {Promise<{ ok: true, text: string, source: string, tabUrl?: string } | { ok: false, error: string }>}
 */
export async function pullTextFromActiveTab(chromeApi = chrome, mode = "selection") {
  const tab = await resolvePullTargetTab(chromeApi);
  if (!tab?.id) {
    return {
      ok: false,
      error:
        "No course page found. Click the tab with your course content first, select text or focus an editor, then Pull again.",
    };
  }

  const urlCheck = canPullFromTabUrl(tab.url);
  if (!urlCheck.ok) return { ok: false, error: urlCheck.reason };

  try {
    const inject = allFrames => chromeApi.scripting.executeScript({
      target: { tabId: tab.id, allFrames }, func: scrapePageTextInPage, args: [mode],
    });
    // Some pages include frames Chrome does not grant. The main frame can still be used.
    const results = mode === "body" ? await inject(false) : await inject(true).catch(() => inject(false));
    const active = await resolvePullTargetTab(chromeApi);
    if (active?.id !== tab.id || active.url !== tab.url) return { ok: false, error: "The active tab changed. Return to the course page and try again." };
    const picked = pickBestScrapeResult(results);
    if (!picked?.text) {
      return {
        ok: false,
        error:
          mode === "body" ? "No page text was readable. Try selecting or pasting text."
            : "No readable selection. Select text and try again. For an embedded editor, allow its site or paste the selection.",
      };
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
    if (/cannot access|Cannot access|not have permission|extensions gallery/i.test(msg)) {
      return {
        ok: false,
        error:
          "Chrome blocked this tab. Click the HearSay toolbar icon on the course tab, then try again. You can also paste the text.",
      };
    }
    if (/No tab with id|Receiving end does not exist/i.test(msg)) {
      return { ok: false, error: "That tab closed or changed. Refocus your course page and try again." };
    }
    return { ok: false, error: `Pull failed: ${msg}` };
  }
}
