// Assemble static files for GitHub Pages into _site/
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { FAVICON_FILES, isReleasePath } from "./release-scope.mjs";
import { EXTENSION_ZIP } from "./extension-release.mjs";

const ROOT = process.cwd();
const OUT = join(ROOT, "_site");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

for (const script of ["build-vendor.mjs", "pack-extension.mjs", "build-user-guide.mjs"]) {
  execFileSync(process.execPath, [join(ROOT, "tools", script)], { stdio: "inherit", cwd: ROOT });
}

const publicPaths = [
  "index.html", ...FAVICON_FILES, "playground", "mathsay", "dictionary", "lab", "workspace", "src",
  EXTENSION_ZIP, "docs/HearSay-Author-User-Guide.pdf", "docs/chatgpt-dictionary-project",
];
for (const item of publicPaths) {
  if (!isReleasePath(item)) continue;
  cpSync(join(ROOT, item), join(OUT, item), {
    recursive: true,
    filter: (source) => isReleasePath(relative(ROOT, source)),
  });
}

const extensionZip = join(OUT, EXTENSION_ZIP);
if (!existsSync(extensionZip)) {
  console.error("Missing extension zip after build:", extensionZip);
  process.exit(1);
}
console.log(`Extension zip ready for Pages: ${extensionZip} (${statSync(extensionZip).size} bytes)`);
const { version } = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
writeFileSync(join(OUT, "download", "extension-release.json"), JSON.stringify({ version }) + "\n");

// Optional Supabase config for read-only auto-load (anon key only — safe to publish with RLS).
const url = process.env.HEARSAY_SUPABASE_URL?.trim();
const anonKey = process.env.HEARSAY_SUPABASE_ANON_KEY?.trim();
if (url && anonKey) {
  mkdirSync(join(OUT, "supabase"), { recursive: true });
  writeFileSync(
    join(OUT, "supabase", "config.public.json"),
    JSON.stringify({ url, anonKey, courseId: process.env.HEARSAY_COURSE_ID ?? "chem113" }, null, 2),
  );
  console.log("Wrote supabase/config.public.json from environment variables.");
}

writeFileSync(join(OUT, ".nojekyll"), "");
console.log(`GitHub Pages site ready: ${OUT}`);
