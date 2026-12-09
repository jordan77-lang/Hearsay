/** Read only the tab active in the window that owns the side panel. */
export async function resolvePullTargetTab(chromeApi = chrome) {
  const [active] = await chromeApi.tabs.query({ active: true, currentWindow: true });
  return active?.id == null ? null : active;
}
