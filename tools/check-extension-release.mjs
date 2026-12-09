import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { EXTENSION_ZIP, extensionFiles } from "./extension-release.mjs";

try {
  const root = process.cwd(), files = extensionFiles(root);
  const archive = await JSZip.loadAsync(readFileSync(EXTENSION_ZIP));
  const packageVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
  const manifestVersion = JSON.parse(readFileSync("manifest.json", "utf8")).version;
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  if ([packageVersion, lock.version, lock.packages?.[""]?.version].some(version => version !== manifestVersion)) {
    throw new Error("The Chrome manifest, package.json, and package-lock.json must use the same release version.");
  }
  if (process.argv[2] && process.argv[2] !== `v${manifestVersion}`) throw new Error(`Release tag must be v${manifestVersion}.`);
  const differs = (name, packed, source) => /\.(?:html|js|mjs|css|json|txt|bat|command|map)$/i.test(name) || /\/LICENSE(?:_[A-Z]+)?$/.test(name)
    ? packed.toString("utf8").replace(/\r\n/g, "\n") !== source.toString("utf8").replace(/\r\n/g, "\n")
    : !packed.equals(source);
  const stale = [];
  for (const [name, source] of files) {
    const entry = archive.file(name);
    if (!entry || differs(name, await entry.async("nodebuffer"), readFileSync(source))) stale.push(name);
  }
  for (const entry of Object.values(archive.files)) {
    if (!entry.dir && !files.has(entry.name)) stale.push(`${entry.name} (extra)`);
  }
  if (stale.length) throw new Error(`Extension ZIP differs from the source: ${stale.slice(0, 10).join(", ")}${stale.length > 10 ? "…" : ""}.`);
  console.log(`HearSay Chrome extension v${manifestVersion} matches the source.`);
} catch (error) {
  console.error(error.message);
  console.error("Run npm run pack:extension and commit the updated download/hearsay-chrome-extension.zip with the source.");
  process.exitCode = 1;
}
