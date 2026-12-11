import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  scrapePageTextInPage,
  pickBestScrapeResult,
  canPullFromTabUrl,
  pullSourceLabel,
} from "../src/extension/page-scrape.js";
import { runInNewContext } from "node:vm";
import { pullTextFromActiveTab } from "../src/extension/pull-from-tab.js";

test("injected scraper is self-contained and reports original length and truncation", () => {
  const selected = "x".repeat(13001);
  const captured = runInNewContext(`(${scrapePageTextInPage.toString()})()`, { window: { getSelection: () => ({ toString: () => selected }) } });
  assert.equal(captured.text.length, 12000);
  assert.equal(captured.totalLength, 13001);
  assert.equal(captured.truncated, true);
  assert.equal(captured.source, "selection");
  const picked = pickBestScrapeResult([{ result: captured }]);
  assert.equal(picked.truncated, true);
  assert.equal(picked.totalLength, 13001);
});

test("pickBestScrapeResult prefers selection over body", () => {
  const picked = pickBestScrapeResult([
    { result: { text: "long body ".repeat(50), source: "body" } },
    { result: { text: "ΔT", source: "selection" } },
  ]);
  assert.equal(picked?.source, "selection");
  assert.equal(picked?.text, "ΔT");
});

test("pickBestScrapeResult prefers focused over body", () => {
  const picked = pickBestScrapeResult([
    { result: { text: "page body", source: "body" } },
    { result: { text: "10 mL HCl", source: "focused" } },
  ]);
  assert.equal(picked?.source, "focused");
});

test("canPullFromTabUrl blocks chrome:// and file://", () => {
  assert.equal(canPullFromTabUrl("chrome://extensions/").ok, false);
  assert.equal(canPullFromTabUrl("chrome-extension://abc/src/extension-welcome.html").ok, false);
  assert.equal(canPullFromTabUrl("file:///C:/x.html").ok, false);
  assert.equal(canPullFromTabUrl("https://canvas.instructure.com/courses/1").ok, true);
});

test("pullSourceLabel is human-readable", () => {
  assert.equal(pullSourceLabel("selection"), "selection");
  assert.equal(pullSourceLabel("focused"), "editor field");
});

test("capture uses only a selected substring unless page text was explicitly requested", () => {
  const window = { getSelection: () => null }; window.top = window;
  const box = { tagName: "TEXTAREA", value: "Private draft. Select this.", selectionStart: 15, selectionEnd: 27 };
  const document = { activeElement: box, body: { innerText: "Visible page text." } };
  const scrape = mode => runInNewContext(`(${scrapePageTextInPage.toString()})(${JSON.stringify(mode)})`, { window, document });
  assert.equal(scrape("selection").text, "Select this.");
  box.selectionEnd = box.selectionStart;
  assert.equal(scrape("selection"), null);
  assert.equal(scrape("body").text, "Visible page text.");
});

test("tab capture uses the active webpage across sites without a toolbar click", async () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  const tabs = [
    { id: 1, url: "https://example.edu/course", title: "Course" },
    { id: 2, url: "http://example.org/reading", title: "Reading" },
  ];
  let active = tabs[0];
  const chrome = {
    tabs: { query: async () => {
      const { protocol } = new URL(active.url);
      return [manifest.host_permissions.includes(`${protocol}//*/*`) ? active : { id: active.id }];
    } },
    scripting: { executeScript: async ({ target }) => {
      assert.equal(target.tabId, active.id);
      assert.equal(target.allFrames, false);
      return [{ result: { text: `Selected from ${active.title}`, source: "selection" } }];
    } },
  };

  for (const tab of tabs) {
    active = tab;
    const capture = await pullTextFromActiveTab(chrome);
    assert.equal(capture.text, `Selected from ${tab.title}`, capture.error);
    assert.equal(capture.tabUrl, tab.url);
  }
});

test("same-origin editor capture works even when Chrome blocks all-frame injection", async () => {
  const editor = {
    activeElement: { tagName: "TEXTAREA", value: "Before. ΔT. After.", selectionStart: 8, selectionEnd: 11 },
  };
  const document = { activeElement: { tagName: "IFRAME", contentDocument: editor } };
  const tab = { id: 1, url: "https://example.edu/course" };
  const chrome = {
    tabs: { query: async () => [tab] },
    scripting: { executeScript: async ({ func, args, target }) => {
      if (target.allFrames) throw new Error("Cannot access a frame");
      return [{ result: runInNewContext(`(${func.toString()})(${JSON.stringify(args[0])})`, { window: {}, document }) }];
    } },
  };

  const captured = await pullTextFromActiveTab(chrome);
  assert.equal(captured.text, "ΔT.");
  assert.equal(captured.source, "selection");

  document.activeElement.contentDocument = null;
  assert.equal((await pullTextFromActiveTab(chrome)).needsEditorAccess, true);

  const executeScript = chrome.scripting.executeScript;
  chrome.scripting.executeScript = async options => options.target.allFrames
    ? [{ result: { blockedEditor: true } }, { result: { text: "Cross-origin highlight", source: "selection" } }]
    : executeScript(options);
  assert.equal((await pullTextFromActiveTab(chrome)).text, "Cross-origin highlight");
  chrome.scripting.executeScript = executeScript;

  tab.url = "https://docs.google.com/document/d/example/edit";
  const blocked = await pullTextFromActiveTab(chrome);
  assert.match(blocked.error, /Copy the highlight/);
  assert.equal(blocked.needsEditorAccess, undefined);
});

test("Google Docs can retain a native highlight in its input frame when focus leaves it", () => {
  let selection = "10 mL HCl";
  const editor = { defaultView: { getSelection: () => ({ toString: () => selection }) } };
  const window = { location: { hostname: "docs.google.com" }, getSelection: () => null };
  const document = {
    activeElement: { tagName: "BODY" },
    querySelector: selector => selector === "iframe.docs-texteventtarget-iframe" ? { contentDocument: editor } : null,
  };
  const scrape = () => runInNewContext(`(${scrapePageTextInPage.toString()})()`, { window, document });
  assert.equal(scrape().text, "10 mL HCl");
  selection = "";
  assert.equal(scrape(), null);
});

test("capture refuses the active restricted tab and discards results after a tab switch", async () => {
  let active = { id: 1, url: "chrome://extensions/" }, calls = 0;
  const chrome = {
    tabs: { query: async options => {
      assert.deepEqual(options, { active: true, currentWindow: true });
      return [active];
    } },
    scripting: { executeScript: async options => {
      calls++;
      assert.equal(options.target.tabId, 2);
      active = { id: 3, url: "https://example.edu/other" };
      return [{ result: { text: "Original selection", source: "selection" } }];
    } },
  };
  assert.equal((await pullTextFromActiveTab(chrome)).ok, false);
  assert.equal(calls, 0);
  active = { id: 2, url: "https://example.edu/course" };
  assert.match((await pullTextFromActiveTab(chrome)).error, /active tab changed/);
});
