export async function requestExtensionSiteAccess(address, chromeApi = globalThis.chrome) {
  let site;
  try { site = new URL(address); }
  catch { throw new Error("Enter the site's full web address."); }
  if (!["https:", "http:"].includes(site.protocol) || site.username || site.password || site.hostname.includes("*")) {
    throw new Error("Enter the web address of one site without a wildcard or credentials.");
  }
  const granted = await chromeApi.permissions.request({ origins: [`${site.protocol}//${site.hostname}/*`] });
  if (!granted) throw new Error("Chrome site access was declined. You can still paste content into HearSay.");
}
