import { readdirSync } from "node:fs";
import { join } from "node:path";
import { FAVICON_FILES, isReleasePath } from "./release-scope.mjs";

export const EXTENSION_ZIP = "download/hearsay-chrome-extension.zip";
const EXTENSION_SHORTCUTS = ["INSTALL.bat", "INSTALL-Mac.command", "INSTALL.txt"];

export function extensionFiles(root) {
  const files = new Map();
  function collect(path) {
    if (!isReleasePath(path)) return;
    for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
      const child = `${path}/${entry.name}`;
      if (entry.isDirectory()) collect(child);
      else if (entry.isFile() && isReleasePath(child)) files.set(child, child);
    }
  }
  files.set("manifest.json", "manifest.json");
  for (const icon of FAVICON_FILES) files.set(icon, icon);
  collect("src");
  for (const name of EXTENSION_SHORTCUTS) files.set(name, `extension/${name}`);
  return files;
}
