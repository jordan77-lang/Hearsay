import { createHostedAiHandler } from "./handler.mjs";

Deno.serve(createHostedAiHandler({ readEnv: (name: string) => Deno.env.get(name) }));
