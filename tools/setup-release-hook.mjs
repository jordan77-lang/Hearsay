import { chmodSync } from "node:fs";
import { execFileSync } from "node:child_process";

let existing = "";
try {
  existing = execFileSync("git", ["config", "--get", "core.hooksPath"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
} catch (error) {
  if (error.status !== 1) throw error;
}
if (existing && existing !== ".githooks") {
  throw new Error("An existing Git hooks path is configured. Add tools/check-extension-release.mjs to your pre-push hook.");
}
chmodSync(".githooks/pre-push", 0o755);
execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"], { stdio: "inherit" });
console.log("Enabled the HearSay pre-push release check for this checkout.");
