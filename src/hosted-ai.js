import { teamAccessToken } from "./supabase/team-auth.js";
import { TEAM_SUPABASE } from "./supabase/team-config.js";

export async function requestHostedAi(operation, { signal, body } = {}) {
  const { url, anonKey } = TEAM_SUPABASE;
  const token = await teamAccessToken(url, anonKey);
  if (!token) {
    return Response.json({ error: "Use Team sign-in in Settings to get AI suggestions." }, { status: 401 });
  }
  return fetch(`${url}/functions/v1/hearsay-ai/${operation}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body,
    signal,
  });
}
