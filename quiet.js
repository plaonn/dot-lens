(() => {
  // Dot restyles the whole page on every insertion while one of its rules is live (about 80ms each).
  // Turn it off only while nothing on the page can match it; put it back as soon as something can.
  const KEY = "__dotLensQuiet";
  if (globalThis[KEY] || location.origin !== "https://chatgpt.com") return;
  const model=globalThis.dotLensModel;
  if(!model)return;
  globalThis[KEY]=true;
  const found=[], seen=new WeakSet(); let enabled=false, sheetCount=-1, job=0;
  function scan(){
    job=0;sheetCount=document.styleSheets.length;
    const walk=owner=>{
      for(const rule of owner.cssRules){
        if(rule.selectorText?.includes(':has(')){
          const name=model.costlyRule(rule.selectorText,rule.style?.cssText);
          if(name)found.push({rule,selector:rule.selectorText,users:document.getElementsByClassName(name),off:false});
        }
        if(rule.cssRules?.length)walk(rule);
      }
    };
    for(const sheet of document.styleSheets){
      if(seen.has(sheet))continue;
      try{walk(sheet);seen.add(sheet);}catch{} // Unreadable or still loading.
    }
    sync();
  }
  function sync(){
    const active=enabled&&/^\/dots\/[^/]+/.test(location.pathname);
    for(const q of found){
      const off=active&&q.users.length===0;
      if(off!==q.off){q.rule.selectorText=off?'.dl-rule-off':q.selector;q.off=off;}
    }
  }
  const queueScan=()=>{if(!job)job=requestIdleCallback(scan,{timeout:500});};
  const sheetLoaded=e=>{if(e.target?.tagName==='LINK')queueScan();};
  const changes=new MutationObserver(()=>{sync();if(document.styleSheets.length!==sheetCount)queueScan();});
  function setEnabled(on){
    if(on===enabled)return;enabled=on;
    if(on){
      document.addEventListener('load',sheetLoaded,true);
      changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
      scan();
    }else{
      document.removeEventListener('load',sheetLoaded,true);changes.disconnect();
      cancelIdleCallback(job);job=0;sync();
    }
  }
  chrome.storage.onChanged.addListener((changed,area)=>{
    if(area==='local'&&changed.easeStutter)setEnabled(changed.easeStutter.newValue!==false);
  });
  chrome.storage.local.get({easeStutter:true}).then(({easeStutter})=>setEnabled(easeStutter!==false));
})();
