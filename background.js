chrome.action.onClicked.addListener(async (tab) => {
 if (!tab.id || !/^https:\/\/chatgpt\.com\/dots\/[^/?#]+/.test(tab.url ?? "")) return;
 try{
  const [{result}] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   const existing=globalThis.__dotLensLocal;
   if(!existing)return "start";
   existing.stop();return "stop";
  }});
  if(result==="start")await chrome.scripting.executeScript({target:{tabId:tab.id},files:["model.js","quiet.js","content.js"]});
 }catch(e){console.warn("Dot Lens did not activate:",e.message);}
});
