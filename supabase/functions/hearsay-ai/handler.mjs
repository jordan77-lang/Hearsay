import { PUBLISHED_ORIGIN } from "../../../src/site-config.js";
import { TEAM_EMAIL } from "../../../src/supabase/team-config.js";
import { AI_TEXT_LIMIT } from "../../../src/core/ai-dictionary.js";
import { analyzeDictionaryText, CreateAiTimeoutError, parseCreateAiConfig } from "../_shared/createai.mjs";

const MAX_BODY_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 125_000;
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
};
const extensionOrigin = /^chrome-extension:\/\/[a-p]{32}$/;

async function readBody(request) {
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  if (reader) {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  }
  return JSON.parse(text);
}

export function createHostedAiHandler({ readEnv, fetchImpl = fetch, analyze = analyzeDictionaryText }) {
  return async function handle(request) {
    const origin = request.headers.get("Origin");
    if (origin && origin !== PUBLISHED_ORIGIN && !extensionOrigin.test(origin)) {
      return new Response(null, { status: 403, headers: { Vary: "Origin" } });
    }
    // Unpacked installs may have different IDs. Team JWT validation, rather than
    // the browser Origin header, authorizes every operation that uses ASU.
    const cors = { ...corsHeaders, "Access-Control-Allow-Origin": origin || PUBLISHED_ORIGIN };
    const json = (body, status = 200) => Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json({ error: "Use POST for AI requests." }, 405);
    const path = new URL(request.url).pathname;
    const operation = path.split("/").at(-1);
    if (operation !== "status" && operation !== "analyze") return json({ error: "Unknown AI operation." }, 404);

    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Use Team sign-in to get AI suggestions." }, 401);

    let account;
    try {
      const auth = await fetchImpl(`${readEnv("SUPABASE_URL")}/auth/v1/user`, {
        headers: { Authorization: authorization, apikey: readEnv("SUPABASE_ANON_KEY") },
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (auth.status === 401 || auth.status === 403) return json({ error: "Sign in to the team again to get AI suggestions." }, 401);
      if (!auth.ok) return json({ error: "Team sign-in could not be checked. Try again." }, 503);
      account = await auth.json();
    } catch {
      return json({ error: "Team sign-in could not be checked. Try again." }, 503);
    }
    if (account?.email !== TEAM_EMAIL || !account.email_confirmed_at) {
      return json({ error: "AI suggestions are available to the HearSay team account." }, 403);
    }

    let config;
    try {
      config = parseCreateAiConfig({
        serviceToken: readEnv("CREATEAI_SERVICE_TOKEN"),
        baseUrl: readEnv("CREATEAI_BASE_URL"),
        model: readEnv("CREATEAI_MODEL"),
      });
    } catch {
      if (operation === "status") return json({ available: false });
      return json({ error: "Hosted AI is awaiting configuration." }, 503);
    }
    if (operation === "status") return json({ available: true });
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ error: "Expected JSON." }, 415);

    let body;
    try { body = await readBody(request); }
    catch { return json({ error: "Invalid request JSON." }, 400); }
    if (body === undefined) return json({ error: "Text and dictionary context exceed the 4 MB request limit. Select a shorter passage." }, 413);
    const { text, existingRows, suggestAlternatives } = body ?? {};
    if (typeof text !== "string" || !text.trim() || text.length > AI_TEXT_LIMIT) {
      return json({ error: `Enter a passage of 1–${AI_TEXT_LIMIT.toLocaleString("en-US")} characters.` }, 400);
    }
    try {
      const result = await analyze(text, { config, fetchImpl, existingRows, suggestAlternatives, timeoutMs: TIMEOUT_MS });
      return json(result);
    } catch (error) {
      return json({ error: error.message }, error instanceof CreateAiTimeoutError ? 504 : 502);
    }
  };
}
