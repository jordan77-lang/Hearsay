import test from "node:test";
import assert from "node:assert/strict";
import { createHostedAiHandler } from "../supabase/functions/hearsay-ai/handler.mjs";
import { CreateAiTimeoutError } from "../supabase/functions/_shared/createai.mjs";
import { PUBLISHED_ORIGIN } from "../src/site-config.js";
import { TEAM_EMAIL, TEAM_SUPABASE } from "../src/supabase/team-config.js";
import { signInTeam, signOutTeam } from "../src/supabase/team-auth.js";
import { mountHearSayWorkspace } from "../src/workspace.js";
import { setupDom, flush } from "./helpers/review-dom.mjs";

const source = "Measure 5 mL.";
const suggestion = { term: "mL", spoken: "milliliters", evidence: source, reason: "Unit abbreviation.", action: "dictionary" };
const env = {
  SUPABASE_URL: "https://project.example",
  SUPABASE_ANON_KEY: "public-fixture",
  CREATEAI_SERVICE_TOKEN: "asu-fixture",
  CREATEAI_BASE_URL: "https://api-main.aiml.asu.edu/v1",
};
const team = { email: TEAM_EMAIL, email_confirmed_at: "2026-01-01T00:00:00Z" };

function request(operation, { token, body, method = "POST", origin = PUBLISHED_ORIGIN } = {}) {
  const headers = { Origin: origin };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return new Request(`${env.SUPABASE_URL}/functions/v1/hearsay-ai/${operation}`, { method, headers, body });
}

test("hosted AI allows published-site preflights and rejects unauthenticated and non-team analysis", async () => {
  const handle = createHostedAiHandler({
    readEnv: name => env[name],
    fetchImpl: async (url, { headers }) => {
      assert.equal(url, `${env.SUPABASE_URL}/auth/v1/user`);
      assert.equal(headers.apikey, env.SUPABASE_ANON_KEY);
      if (headers.Authorization === "Bearer invalid") return new Response(null, { status: 401 });
      return Response.json({ ...team, email: "other@example.org" });
    },
    analyze: () => assert.fail("Denied requests must never reach ASU"),
  });
  const preflight = await handle(request("status", { method: "OPTIONS" }));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), PUBLISHED_ORIGIN);
  const extensionOrigin = "chrome-extension://abcdefghijklmnopabcdefghijklmnop";
  const extensionPreflight = await handle(request("status", { method: "OPTIONS", origin: extensionOrigin }));
  assert.equal(extensionPreflight.status, 204);
  assert.equal(extensionPreflight.headers.get("Access-Control-Allow-Origin"), extensionOrigin);
  assert.equal((await handle(request("analyze", { origin: extensionOrigin }))).status, 401);
  assert.equal((await handle(request("status", { method: "OPTIONS", origin: "https://other.example" }))).status, 403);
  for (const [token, status] of [[undefined, 401], ["invalid", 401], ["other-author", 403]]) {
    const response = await handle(request("analyze", { token, body: JSON.stringify({ text: source }) }));
    assert.equal(response.status, status);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), PUBLISHED_ORIGIN);
  }
});

test("hosted analysis forwards class context and has a deadline before the gateway timeout", async () => {
  let scans = 0;
  const handle = createHostedAiHandler({
    readEnv: name => env[name],
    fetchImpl: async () => Response.json(team),
    analyze: async (text, options) => {
      assert.equal(text, source);
      assert.equal(options.config.token, env.CREATEAI_SERVICE_TOKEN);
      assert.deepEqual(options.existingRows, [{ text: "mL", substitution: "milliliters" }]);
      assert.ok(options.timeoutMs < 150_000);
      if (scans++) throw new CreateAiTimeoutError();
      return { suggestions: [suggestion] };
    },
  });
  const status = await handle(request("status", { token: "team-jwt" }));
  assert.deepEqual(await status.json(), { available: true });
  assert.equal(scans, 0);
  for (const [body, statusCode] of [["?", 400], ["null", 400], ["x".repeat(4 * 1024 * 1024 + 1), 413]]) {
    assert.equal((await handle(request("analyze", { token: "team-jwt", body }))).status, statusCode);
  }
  const body = JSON.stringify({ text: source, existingRows: [{ text: "mL", substitution: "milliliters" }] });
  const result = await handle(request("analyze", { token: "team-jwt", body }));
  assert.deepEqual(await result.json(), { suggestions: [suggestion] });
  const timedOut = await handle(request("analyze", { token: "team-jwt", body }));
  assert.equal(timedOut.status, 504);
  assert.match((await timedOut.json()).error, /full text and previous review are kept/);
});

test("published workspace enables AI after Team sign-in and keeps the draft after a timeout", async () => {
  const { root, rows } = setupDom({ connected: true, signedIn: false });
  globalThis.location.origin = PUBLISHED_ORIGIN;
  const backend = globalThis.fetch;
  let scans = 0;
  globalThis.fetch = async (url, options) => {
    if (url.startsWith(`${TEAM_SUPABASE.url}/auth/v1/token`)) {
      return Response.json({ access_token: "team-jwt", refresh_token: "refresh", user: team });
    }
    if (url.startsWith(`${TEAM_SUPABASE.url}/functions/v1/hearsay-ai/`)) {
      assert.equal(options.headers.Authorization, "Bearer team-jwt");
      if (url.endsWith("/status")) return Response.json({ available: true });
      assert.equal(JSON.parse(options.body).text, source);
      if (scans++) return new Response("Gateway timeout", { status: 504 });
      return Response.json({ suggestions: [suggestion] });
    }
    assert.ok(!url.startsWith("/api/createai/"), "Published AI should only call Supabase");
    return backend(url, options);
  };
  const workspace = await mountHearSayWorkspace(root, { initialView: "review" });
  const $ = selector => root.querySelector(selector);
  try {
    await flush();
    assert.match($("#hs-ai-helper-status").textContent, /Team sign-in/);
    assert.equal($("#hs-ai-analyze").disabled, true);
    await signInTeam(TEAM_SUPABASE, "fixture-password");
    await flush();
    assert.equal($("#hs-ai-analyze").disabled, false);
    $("#hs-ai-source").value = source;
    $("#hs-ai-source").dispatchEvent(new Event("input", { bubbles: true }));
    $("#hs-ai-analyze").click();
    await flush();
    assert.ok($("[data-action=approve]"));
    $("#hs-ai-analyze").click();
    await flush();
    assert.match($("#hs-ai-status").textContent, /timed out.*previous review/);
    assert.ok($("[data-action=approve]"));
    assert.equal($("#hs-ai-source").value, source);
    assert.deepEqual(rows.get("chem113"), []);
    signOutTeam();
    await flush();
    assert.equal($("#hs-ai-analyze").disabled, true);
  } finally {
    workspace.destroy();
    signOutTeam();
  }
});
