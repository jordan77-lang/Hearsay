// Shared release boundary for the website and downloadable extension.
// Paused tools remain in the checkout, including their tests and shared helpers.
import { SHOW_CANVAS_TRANSLATE, SHOW_MATHSAY } from "../src/site-config.js";

export const FAVICON_FILES = ["icon16.png", "icon32.png", "icon48.png", "icon128.png"];

const excludedPaths = [
  ...(!SHOW_MATHSAY ? ["mathsay", "src/mathsay.js", "src/core/mathsay-export.js"] : []),
  ...(!SHOW_CANVAS_TRANSLATE ? ["playground"] : []),
  // Legacy Lab and Dictionary Builder implementations used by local tests.
  "src/ui.js",
  "src/screen-reader-lab.js",
  "src/review-workspace.js",
  "src/supabase/dictionary-ui.js",
  "src/supabase/dictionary-viewer.js",
];

/** Accept a path relative to the project root (Windows or POSIX separators). */
export function isReleasePath(relativePath) {
  const normalized = relativePath.replace(/\\/g, "/");
  return !excludedPaths.some(path => normalized === path || normalized.startsWith(path + "/"));
}
