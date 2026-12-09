// Local-only API bridge. Service credentials never enter browser code.
import { readFile } from "node:fs/promises";
import { AI_TEXT_LIMIT } from "../src/core/ai-dictionary.js";
import { analyzeDictionaryText as requestCreateAi, parseCreateAiConfig } from "../supabase/functions/_shared/createai.mjs";
import { localRequestAllowed, sameLocalOrigin } from "./local-request.mjs";
import { loadExampleCorpus, selectExampleContext } from "./ai-example-context.mjs";

const configPath = new URL("../createai/config.local.json", import.meta.url);
async function loadConfig() {
  let config;
  try { config = JSON.parse(await readFile(configPath, "utf8")); }
  catch { throw new Error("CreateAI configuration is unavailable. Set up createai/config.local.json and restart the local server."); }
  return parseCreateAiConfig(config);
}

export async function analyzeDictionaryText(text, { configLoader = loadConfig, exampleLoader = loadExampleCorpus, ...options } = {}) {
  if (typeof text !== "string" || !text.trim() || text.length > AI_TEXT_LIMIT) {
    throw new Error(`Enter a passage or document of 1?${AI_TEXT_LIMIT.toLocaleString("en-US")} characters. Nothing has been shortened or sent.`);
  }
  const config = await configLoader();
  const references = selectExampleContext(await exampleLoader(), text);
  return requestCreateAi(text, { ...options, config, references });
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

// Exact loopback Host + Origin prevents other websites using the local token.
export function localAiRequestAllowed(req, port) {
  return sameLocalOrigin(req, port);
}

export function createAiHandler(port, { analyze = analyzeDictionaryText, configLoader = loadConfig } = {}) {
  let busy = false;
  return async function handleAi(req, res, path) {
    if (!path.startsWith("/api/createai/")) return false;
    if (!await localRequestAllowed(req, port)) { json(res, 403, { error: "Open HearSay locally or authorize this extension ID in createai/config.local.json." }); return true; }
    if (req.method === "POST" && path === "/api/createai/status") {
      try { await configLoader(); json(res, 200, { available: true }); }
      catch { json(res, 200, { available: false }); }
      return true;
    }
    if (req.method !== "POST" || path !== "/api/createai/analyze") { json(res, 404, { error: "Unknown AI operation." }); return true; }
    if (!(req.headers["content-type"] || "").startsWith("application/json")) { json(res, 415, { error: "Expected JSON." }); return true; }
    if (busy) { json(res, 429, { error: "An analysis is already running. Please wait for it to finish." }); return true; }
    busy = true;
    try {
      const chunks = []; let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 4 * 1024 * 1024) { json(res, 413, { error: "Text and dictionary context exceed the local 4 MB request limit. Nothing was sent to ASU; reduce the input." }); return true; }
        chunks.push(chunk);
      }
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { json(res, 400, { error: "Invalid request JSON." }); return true; }
      if (typeof body?.text !== "string" || !body.text.trim() || body.text.length > AI_TEXT_LIMIT) {
        json(res, 400, { error: `Enter a passage of 1–${AI_TEXT_LIMIT} characters.` }); return true;
      }
      json(res, 200, await analyze(body.text, { existingRows: body.existingRows, suggestAlternatives: body.suggestAlternatives === true }));
    } catch (error) { json(res, 502, { error: error.message }); }
    finally { busy = false; }
    return true;
  };
}
