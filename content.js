(() => {
  const KEY = "__dotLensLocal";
  if (globalThis[KEY]) { globalThis[KEY].stop(); return; }
  if (location.origin !== "https://chatgpt.com" || !/^\/dots\/[^/]+/.test(location.pathname)) return;
  const model=globalThis.dotLensModel;
  if(!model)return;
  const css=document.createElement("style");
  css.textContent = [
    '.dl-ui{font:inherit;color:var(--text-primary,#eee)} .dl-ui button{font:inherit}',
    '.dl-toggle{font-size:12px!important;white-space:nowrap;border:1px solid #777;border-radius:7px;padding:4px 7px;cursor:pointer}',
    '.dl-tray{position:absolute;inset:59px 0 0;z-index:4;overflow:auto;padding:8px 14px 16px;background:var(--bg-elevated-secondary,var(--surface-elevated-secondary,#262626));color:var(--text-primary,#eee)}',
    '.dl-tray h3,.dl-tray summary{margin:9px 0 5px;padding:5px 3px;font-size:13px;font-weight:700}',
    '.dl-tray button{display:flex;align-items:center;gap:7px;width:100%;padding:8px 4px;border-bottom:1px solid #8884;text-align:left;cursor:pointer;color:inherit}',
    '.dl-tray button:focus-visible,.dl-toggle:focus-visible{outline:2px solid #a88afa;outline-offset:2px}',
    '.dl-chip{font-size:11px;white-space:nowrap;border-radius:4px;padding:2px 4px;border:1px solid currentColor}',
    '.dl-attention{color:var(--yellow-500,#d7aa36)} .dl-tracking{color:var(--blue-500,#5794ef)} .dl-complete{color:var(--green-500,#4eaa78)}',
    '.dl-activity-region{position:relative!important}',
    'main.thread-pane.dl-shrink{align-self:start;width:calc(100% - var(--dl-shrink))!important;max-width:calc(100% - var(--dl-shrink))!important;overflow:visible!important}',
    'main.thread-pane .reply-chain-panel.dl-dock{position:absolute!important;left:var(--dl-x)!important;right:auto!important;top:var(--dl-y)!important;bottom:auto!important;transform:none!important;translate:none!important;margin:0!important;width:var(--dl-w)!important;max-width:none!important;height:var(--dl-h)!important;max-height:var(--dl-h)!important;min-height:0!important;z-index:40!important}',
  ].join("\n");
  document.documentElement.append(css);
  let tray=null,toggle=null,owner=null,chips=null,original=null,region=null,lastSig=null;
  let sortOn=true, expanded=false, priorThread=null, priorReply=null, frame=0;
  const names={attention:"내 답변 필요",tracking:"진행·추적 중",complete:"완료"};
  const local=(el)=>el?.closest?.('.dl-ui');
  function releaseNative(){
    if(original?.hasAttribute('data-dl-inert')) { original.removeAttribute('inert');original.removeAttribute('data-dl-inert'); }
    original=null;
  }
  function freeTray() {
    releaseNative();region?.classList.remove('dl-activity-region');
    tray?.remove(); toggle?.remove();
    owner=tray=toggle=chips=original=region=null; lastSig=null;
  }
  function activity() {
    const f=document.querySelector('button[aria-label="활동 필터링"],button[aria-label="Filter activity"]');
    const r=f?.closest('[role=region]');
    if(!f||!r||!r.getClientRects().length){freeTray();return;}
    if(r!==region){
      freeTray();region=r;region.classList.add('dl-activity-region');owner=f.parentElement?.parentElement;
      if(!owner)return;
      toggle=document.createElement('button');toggle.type='button';toggle.className='dl-ui dl-toggle';
      toggle.addEventListener('click',()=>{sortOn=!sortOn;lastSig=null;schedule();});
      owner.append(toggle);
    }
    const updateToggle=(on)=>{
      const label=on?'기본 목록':'상태순';
      if(toggle.textContent!==label)toggle.textContent=label;
      if(toggle.getAttribute('aria-pressed')!==String(on)) toggle.setAttribute('aria-pressed',String(on));
    };
    if(!sortOn){
      tray?.remove();tray=null;chips=null;releaseNative();lastSig=null;
      updateToggle(false);return;
    }
    const rows=[];
    const candidates=r.querySelectorAll('button');
    for(const b of candidates){
      if(local(b))continue;
      const data=model.row(b.innerText || b.textContent || "");
      if(data)rows.push({...data,b});
    }
    // Tabs can swap from the list to a detail view after a navigation.
    if(rows.length===0){tray?.remove();tray=null;chips=null;releaseNative();lastSig=null;updateToggle(false);return;}
    // Only hide a native sibling that contains all classified rows. Preserve React nodes and all native detail links.
    const host=[...r.children].find(x=>x!==owner&&!local(x)&&rows.every(y=>x.contains(y.b))&&!x.contains(f));
    if(!host){tray?.remove();tray=null;releaseNative();lastSig=null;updateToggle(false);return;}
    if(original!==host){releaseNative();original=host;lastSig=null;}
    if(!host.hasAttribute('inert')){host.setAttribute('data-dl-inert','');host.setAttribute('inert','');}
    const sig=JSON.stringify(rows.map(({title,state,label})=>[title,state,label]));
    updateToggle(true);
    const nextChips=new Map();
    for(const [state,entries] of model.groups(rows)) for(const [i,item] of entries.entries()) nextChips.set(state+':'+i,item.b);
    chips=nextChips;
    if(tray&&sig===lastSig)return;
    lastSig=sig;
    if(!tray){
      tray=document.createElement('section');tray.className='dl-ui dl-tray';tray.setAttribute('aria-label','활동 · 상태순');
      tray.addEventListener('click',evt=>{
        const button=evt.target.closest('button[data-dl-key]');if(!button)return;
        const current=chips?.get(button.dataset.dlKey);
        if(!current?.isConnected)return;
        tray?.remove();tray=null;chips=null;lastSig=null; releaseNative();
        current.click();schedule();
      });
      r.append(tray);
    }
    const ui=document.createDocumentFragment();
    for(const [state, entries] of model.groups(rows)){
      if(!entries.length)continue;
      const g=document.createElement(state==='complete'?'details':'section');
      const h=document.createElement(state==='complete'?'summary':'h3');
      h.textContent=names[state]+' '+entries.length;
      if(state==='complete'){g.open=expanded;g.addEventListener('toggle',()=>{expanded=g.open;});}
      g.append(h);
      for(const [i,item] of entries.entries()){
        const b=document.createElement('button');b.type='button';
        b.dataset.dlKey=state+':'+i;
        const badge=document.createElement('span');badge.className='dl-chip dl-'+state;badge.textContent=item.label;
        const title=document.createElement('span');title.textContent=item.title;
        b.append(badge,title);g.append(b);
      }
      ui.append(g);
    }
    tray.replaceChildren(ui);
  }
  function clearDock() {
    priorThread?.classList.remove('dl-shrink');priorThread?.style.removeProperty('--dl-shrink');
    if(priorReply){priorReply.classList.remove('dl-dock');for(const k of ['--dl-x','--dl-y','--dl-w','--dl-h'])priorReply.style.removeProperty(k);}
    priorThread=priorReply=null;
  }
  function replyDock(){
    const thread=document.querySelector('main.thread-pane'), reply=thread?.querySelector('.reply-chain-host-open > .reply-chain-panel');
    const pane=thread?.parentElement, host=reply?.parentElement;
    if(!reply||!thread||!host||!pane?.classList.contains('workspace')||innerWidth<1060){clearDock();return;}
    if(thread!==priorThread||reply!==priorReply)clearDock();
    const boundary=pane.getBoundingClientRect();
    const ar=document.querySelector('button[aria-label="활동 필터링"],button[aria-label="Filter activity"]')?.closest('[role=region]')?.getBoundingClientRect();
    const target=model.dock(boundary,ar?.width>0?ar:null,innerWidth);
    if(!target){clearDock();return;}
    priorThread=thread;priorReply=reply;
    thread.classList.add('dl-shrink');thread.style.setProperty('--dl-shrink',target.shrink+'px');
    const h=host.getBoundingClientRect();
    const vars={'--dl-x':target.x-h.x,'--dl-y':target.top-h.y,'--dl-w':target.width,'--dl-h':target.height};
    for(const [name,value] of Object.entries(vars))reply.style.setProperty(name,Math.round(value)+'px');
    reply.classList.add('dl-dock');
  }
  const tick=()=>{frame=0;if(!/^\/dots\/[^/]+/.test(location.pathname)){globalThis[KEY]?.stop();return;}activity();replyDock();};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  const changes=new MutationObserver(records=>{if(records.some(r=>!local(r.target.nodeType===1?r.target:r.target.parentElement)))schedule();});
  changes.observe(document.body,{childList:true,characterData:true,subtree:true});
  window.addEventListener('resize',schedule);
  globalThis[KEY]={stop(){changes.disconnect();window.removeEventListener('resize',schedule);cancelAnimationFrame(frame);freeTray();clearDock();css.remove();delete globalThis[KEY];}};
  schedule();
})();
