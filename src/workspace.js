import { mountDictionaryEditor } from "./dictionary-editor.js";

export async function mountHearSayWorkspace(root, { context = "web", base = "..", initialView } = {}) {
  const sample = context === "web" && new URLSearchParams(globalThis.location?.search).get("sample") === "1";
  if (sample && globalThis.location?.href && globalThis.history?.replaceState) {
    const url = new URL(globalThis.location.href);
    url.searchParams.delete("sample");
    globalThis.history.replaceState(null, "", url);
  }
  let view = initialView;
  if (!view) {
    const hash = globalThis.location?.hash?.slice(1);
    if (["review", "dictionary"].includes(hash)) view = hash;
    try { view ||= localStorage.getItem("hearsay-workspace-view") || (context === "extension" && localStorage.getItem("hearsay-ext-view") === "dictionary" ? "dictionary" : "review"); } catch { view ||= "review"; }
  }
  return mountDictionaryEditor(root, { context, base, workspace: true, initialView: sample ? "review" : view, sample });
}
