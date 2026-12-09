// Build download/hearsay-chrome-extension.zip and dist/hearsay-chrome-extension/ for Load unpacked.

import JSZip from "jszip";
import { EXTENSION_ZIP, extensionFiles } from "./extension-release.mjs";
import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "dist");
const DOWNLOAD_DIR = join(ROOT, "download");
const UNPACKED = join(OUT_DIR, "hearsay-chrome-extension");
const ZIP = join(ROOT, EXTENSION_ZIP);

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(DOWNLOAD_DIR, { recursive: true });
rmSync(UNPACKED, { recursive: true, force: true });
mkdirSync(UNPACKED, { recursive: true });

const zip = new JSZip();
for (const [name, source] of extensionFiles(ROOT)) {
  const from = join(ROOT, source), unpacked = join(UNPACKED, name);
  mkdirSync(dirname(unpacked), { recursive: true });
  cpSync(from, unpacked);
  zip.file(name, readFileSync(from));
}
const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
writeFileSync(ZIP, buffer);

console.log(`\nUnpacked extension: ${UNPACKED}`);
console.log(`Zip: ${ZIP} (${buffer.length} bytes)`);
console.log("Chrome: extract the zip → chrome://extensions → Developer mode → Load unpacked → select the extracted folder.");
console.log("(Do not load the .zip directly.)");
