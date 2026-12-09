import { PUBLISHED_ORIGIN } from "../site-config.js";

const downloads = `${PUBLISHED_ORIGIN}/Hearsay/download/`;
const releaseUrl = `${downloads}extension-release.json`;
const zipUrl = `${downloads}hearsay-chrome-extension.zip`;

function versionParts(version) {
  if (typeof version !== "string" || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/.test(version)) return null;
  const parts = version.split(".").map(Number);
  return parts.every(part => part <= 65535) ? parts : null;
}

export function isNewerExtensionVersion(latest, installed) {
  const next = versionParts(latest), current = versionParts(installed);
  if (!next || !current) return false;
  for (let index = 0; index < 4; index++) {
    const difference = (next[index] ?? 0) - (current[index] ?? 0);
    if (difference) return difference > 0;
  }
  return false;
}

export function mountExtensionUpdateNotice(host, { runtime = globalThis.chrome?.runtime, fetchImpl = fetch } = {}) {
  const installed = runtime?.getManifest?.()?.version;
  if (!host || !versionParts(installed)) return () => {};

  const controller = new AbortController();
  const notice = host.ownerDocument.createElement("div");
  notice.className = "hs-extension-update";
  const announcement = host.ownerDocument.createElement("span");
  announcement.className = "hs-visually-hidden";
  announcement.setAttribute("role", "status");
  host.after(announcement);
  const deadline = setTimeout(() => controller.abort(), 5_000);

  async function check() {
    try {
      const response = await fetchImpl(releaseUrl, {
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
      });
      if (!response.ok) return;
      const release = await response.json();
      if (controller.signal.aborted || !isNewerExtensionVersion(release?.version, installed)) return;

      const label = host.ownerDocument.createElement("p");
      label.textContent = `HearSay ${release.version} is available. You have ${installed}.`;
      const download = host.ownerDocument.createElement("a");
      download.className = "ss-btn";
      download.href = zipUrl;
      download.target = "_blank";
      download.rel = "noopener";
      download.textContent = "Download update";
      const instructions = host.ownerDocument.createElement("p");
      instructions.className = "ss-sub";
      instructions.textContent = "Extract into the same folder, then select Reload on chrome://extensions to keep your drafts.";
      notice.append(label, download, instructions);
      host.after(notice);
      announcement.textContent = label.textContent;
    } catch {
      // Updating is optional. Offline or unavailable metadata leaves the workspace usable.
    } finally {
      clearTimeout(deadline);
    }
  }
  void check();
  return () => { clearTimeout(deadline); controller.abort(); notice.remove(); announcement.remove(); };
}
