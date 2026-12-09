// Welcome tab (classic script — chrome.* APIs available on extension pages).

(function () {
  function closeWelcomeTab() {
    chrome.tabs.getCurrent((tab) => {
      if (tab?.id) {
        chrome.tabs.remove(tab.id);
      } else {
        window.close();
      }
    });
  }

  document.getElementById("hs-ext-close")?.addEventListener("click", closeWelcomeTab);
})();
