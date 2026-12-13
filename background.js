chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !/^https:\/\/chatgpt\.com\/dots\/[^/?#]+/.test(tab.url ?? "")) return;
  try {
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:["model.js","content.js"]});
  } catch (e) { console.warn("Dot Lens did not activate:", e.message); }
});
