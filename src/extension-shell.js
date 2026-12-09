// Website and extension share one workspace and a single live review queue.
import { mountHearSayWorkspace } from "./workspace.js";
import { mountExtensionUpdateNotice } from "./extension/update-notice.js";

export async function mountExtensionShell(root) {
  const workspace = await mountHearSayWorkspace(root, { context: "extension", base: ".." });
  const stopChecking = mountExtensionUpdateNotice(root.querySelector(".hs-workspace-title")?.parentElement);
  return { ...workspace, destroy() { stopChecking(); workspace.destroy(); } };
}
