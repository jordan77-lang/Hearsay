import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { isNewerExtensionVersion, mountExtensionUpdateNotice } from "../src/extension/update-notice.js";

const manifest = version => ({ getManifest: () => ({ version }) });
const flush = () => new Promise(resolve => setImmediate(resolve));

test("extension versions are compared numerically and malformed versions are ignored", () => {
  assert.equal(isNewerExtensionVersion("0.10.0", "0.2.0"), true);
  assert.equal(isNewerExtensionVersion("0.2", "0.2.0"), false);
  assert.equal(isNewerExtensionVersion("0.1.9", "0.2.0"), false);
  assert.equal(isNewerExtensionVersion("0.2.0.1", "0.2.0"), true);
  assert.equal(isNewerExtensionVersion("0.2.0-beta", "0.2.0"), false);
  assert.equal(isNewerExtensionVersion("0.70000.0", "0.2.0"), false);
});

test("the side panel links to the trusted ZIP when a newer version is available", async () => {
  const { document } = parseHTML("<main><header>HearSay</header></main>");
  const stop = mountExtensionUpdateNotice(document.querySelector("header"), {
    runtime: manifest("0.2.0"),
    fetchImpl: async (url, options) => {
      assert.equal(url, "https://jordan77-lang.github.io/Hearsay/download/extension-release.json");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      return Response.json({ version: "0.3.0", url: "https://another.example/file.zip" });
    },
  });
  await flush();
  assert.match(document.querySelector(".hs-extension-update").textContent, /0\.3\.0 is available.*0\.2\.0/);
  assert.equal(document.querySelector("a").href, "https://jordan77-lang.github.io/Hearsay/download/hearsay-chrome-extension.zip");
  stop();
  assert.equal(document.querySelector(".hs-extension-update"), null);
});

test("the notice stays hidden if the extension is current, offline or closed", async () => {
  for (const fetchImpl of [
    async () => Response.json({ version: "0.2.0" }),
    async () => { throw new Error("Offline"); },
    async () => new Response("Not found", { status: 404 }),
  ]) {
    const { document } = parseHTML("<main><header>HearSay</header></main>");
    const stop = mountExtensionUpdateNotice(document.querySelector("header"), { runtime: manifest("0.2.0"), fetchImpl });
    await flush();
    assert.equal(document.querySelector(".hs-extension-update"), null);
    stop();
  }
  const { document } = parseHTML("<main><header>HearSay</header></main>");
  let complete;
  const stop = mountExtensionUpdateNotice(document.querySelector("header"), {
    runtime: manifest("0.2.0"),
    fetchImpl: () => new Promise(resolve => { complete = resolve; }),
  });
  stop();
  complete(Response.json({ version: "0.3.0" }));
  await flush();
  assert.equal(document.querySelector(".hs-extension-update"), null);
});
