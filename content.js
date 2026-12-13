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
    '.dl-tabs{display:flex;gap:5px;align-items:center;margin-inline-start:auto;margin-inline-end:4px;z-index:3}',
    '.dl-toggle[aria-pressed="true"]{border-color:#a88afa;color:inherit;background:#a88afa2b}',
    '.dl-badge-holder{display:inline-block;font-size:11px;line-height:1.2;margin:3px 0 0;pointer-events:none}',
    '.dl-native-grouped{display:flex!important;flex-direction:column!important;overflow:auto!important;min-height:0!important}',
    '.dl-unwrap{display:contents!important}',
    '.dl-date-heading{display:none!important}',
    '.dl-native-card{order:var(--dl-rank)!important;flex-shrink:0!important}',
    '.dl-mini{margin:8px 12px 0;padding:8px;border:1px solid #8885;border-radius:9px;color:inherit}',
    '.dl-mini button{width:100%;text-align:left;cursor:pointer;padding:4px 2px;border-top:1px solid #8884}',
    '.dl-mini h3{font-size:13px;margin:0 0 5px;font-weight:650}',
    'main.thread-pane.dl-shrink{--orbit-messages-content-x:0!important;align-self:stretch!important;justify-self:start!important;height:100%!important;min-height:0!important;width:calc(100% - var(--dl-shrink))!important;max-width:calc(100% - var(--dl-shrink))!important;overflow:visible!important}',
    'main.thread-pane.dl-shrink .conversation-footer{--orbit-messages-content-x:0!important}',
    '.dl-grip{position:absolute;z-index:35;width:12px;cursor:col-resize;touch-action:none;user-select:none;-webkit-user-select:none}',
    '.dl-grip::after{content:"";position:absolute;top:0;bottom:0;left:5px;width:2px;border-radius:2px;background:#8884}',
    '.dl-grip:hover::after,.dl-grip:focus-visible::after,.dl-grip.dl-dragging::after{background:#a88afa}',
    'main.thread-pane .reply-chain-panel.dl-dock{position:absolute!important;left:var(--dl-x)!important;right:auto!important;top:var(--dl-y)!important;bottom:auto!important;transform:none!important;translate:none!important;margin:0!important;width:var(--dl-w)!important;max-width:none!important;height:var(--dl-h)!important;max-height:var(--dl-h)!important;min-height:0!important;z-index:40!important}',
  ].join("\n");
  document.documentElement.append(css);
  let tray=null,tabs=null,owner=null,chips=null,original=null,region=null,lastSig=null;
  let mode='advanced', sorted=true, expanded=false, priorThread=null, priorReply=null, frame=0;
  let selected=null, detailMini=null, detailArea=null, lastDetail='', badges=new Set(), marks=new Set(), detailCache=new Map();
  const names={attention:"내 답변 필요",tracking:"진행·추적 중",complete:"완료"};
  const local=(el)=>el?.closest?.('.dl-ui');
  const titleTags='h2,h3,h4,[role=heading]';
  const isVisible=(x)=>x.getClientRects().length>0;
  const textOnly=(x)=>{const clone=x.cloneNode(true);for(const n of clone.querySelectorAll('.dl-ui'))n.remove();return clone.textContent.trim();};
  function releaseNative(){
    if(original?.hasAttribute('data-dl-inert')) { original.removeAttribute('inert');original.removeAttribute('data-dl-inert'); }
    original=null;
  }
  function clearSorted(){
    for(const el of marks){
      el.classList.remove('dl-native-grouped','dl-unwrap','dl-date-heading','dl-native-card');
      el.style.removeProperty('--dl-rank');
    }
    marks.clear();
  }
  function clearAdvanced(){
    clearSorted();for(const x of badges)x.remove();
    badges.clear();
  }
  function cleanupTray(){tray?.remove();tray=null;chips=null;lastSig=null;releaseNative();}
  function clearDetail(){detailMini?.remove();detailMini=null;lastDetail='';}
  function freeActivity(){
    cleanupTray();clearAdvanced();tabs?.remove();region?.classList.remove('dl-activity-region');
    owner=tabs=region=null;
  }
  function badge(text,state,extra=''){
    const el=document.createElement('span');el.className='dl-ui dl-chip dl-'+state+' '+extra;
    el.textContent=text;return el;
  }
  function button(text, fn){
    const el=document.createElement('button');el.type='button';el.className='dl-toggle';
    el.textContent=text;el.addEventListener('click',fn);return el;
  }
  function setMode(next){
    if(next===mode)return;
    cleanupTray();clearAdvanced();clearDetail();mode=next;schedule();
  }
  function ensureTabs(r,f){
    if(r===region&&tabs?.isConnected)return;
    freeActivity();region=r;region.classList.add('dl-activity-region');
    owner=f.parentElement?.parentElement;if(!owner)return;
    tabs=document.createElement('div');tabs.className='dl-ui dl-tabs';tabs.setAttribute('aria-label','Dot Lens 보기');
    tabs.append(button('원본+',()=>setMode('advanced')),button('작업판',()=>setMode('digest')),
      button('상태순',()=>{sorted=!sorted;clearAdvanced();schedule();}));
    owner.before(tabs);
  }
  function touch(el, cls){marks.add(el);el.classList.add(cls);}
  function renderAdvanced(r, rows, host){
    cleanupTray();clearSorted();
    const allowed=new Set(rows.map(x=>x.b));
    for(const n of badges)if(!n.isConnected||!allowed.has(n.closest('button'))){n.remove();badges.delete(n);}
    for(const row of rows){
      let chip=row.b.querySelector('.dl-badge-holder');
      if(!chip){chip=badge(row.label,row.state,'dl-badge-holder');row.b.append(chip);badges.add(chip);}
      else if(chip.textContent!==row.label){chip.className='dl-ui dl-chip dl-'+row.state+' dl-badge-holder';chip.textContent=row.label;}
    }
    if(!sorted||!host||rows.length<2)return;
    // CSS changes only: do not move or clone native React cards.
    const flat=new Set(), headings=new Set();
    const isDate=x=>x.childElementCount<2&&/^(?:오늘|어제|이번 주|지난주|이번 달|Today|Yesterday|This week|Last week|Earlier|(?:[0-9]+월 )?[0-9]+일|[A-Z][a-z]{2} [0-9]{1,2})$/i.test(textOnly(x));
    for(const {b} of rows){
      for(let x=b.parentElement;x&&x!==host;x=x.parentElement){
        if(!['DIV','SECTION','LI','UL','OL'].includes(x.tagName)||x.matches('[role=dialog],[role=menu]'))return;
        flat.add(x);
      }
    }
    const wrappers=[host,...flat];
    for(const wrap of wrappers) for(const el of wrap.children)
      if(!flat.has(el)&&!allowed.has(el)&&!local(el)){
        if (isDate(el)||el.matches(titleTags)&&!el.querySelector('button'))headings.add(el);
        else if(el.getClientRects().length&&el.textContent.trim())return; // Unrecognized native structure: keep original ordering.
      }
    touch(host,'dl-native-grouped');
    for(const el of flat)touch(el,'dl-unwrap');
    for(const el of headings)touch(el,'dl-date-heading');
    let index=0;
    for(const [,xs] of model.groups(rows))for(const x of xs){touch(x.b,'dl-native-card');x.b.style.setProperty('--dl-rank',String(index++));}
  }
  function renderDigest(r,rows,host){
    if(!host){cleanupTray();return;}
    if(original!==host){releaseNative();original=host;}
    if(!host.hasAttribute('inert')){host.setAttribute('data-dl-inert','');host.setAttribute('inert','');}
    const nextChips=new Map();
    for(const [state,entries] of model.groups(rows)) for(const [i,item] of entries.entries())nextChips.set(state+':'+i,item.b);
    chips=nextChips;
    const sig=JSON.stringify([rows.map(({title,state,label})=>[title,state,label]),selected,detailCache.get(selected)]);
    if(tray&&sig===lastSig)return;
    if(!tray){
      tray=document.createElement('section');tray.className='dl-ui dl-tray';tray.setAttribute('aria-label','활동 · 작업판');
      tray.addEventListener('click',evt=>{
        const b=evt.target.closest('button[data-dl-key]'), n=b&&chips?.get(b.dataset.dlKey);
        if(!n?.isConnected)return;cleanupTray();n.click();schedule();
      });
      r.append(tray);
    }
    lastSig=sig;
    const ui=document.createDocumentFragment();
    const recent=selected&&detailCache.get(selected);
    if(recent?.length){
      const focus=document.createElement('section');focus.className='dl-mini';
      const h=document.createElement('h3');h.textContent='최근 본 작업 · '+selected;focus.append(h);
      for(const step of recent){const li=document.createElement('div');li.textContent=step;focus.append(li);}
      ui.append(focus);
    }
    for(const [state,entries] of model.groups(rows)){
      if(!entries.length)continue;
      const g=document.createElement(state==='complete'?'details':'section'),h=document.createElement(state==='complete'?'summary':'h3');
      h.textContent=names[state]+' '+entries.length;
      if(state==='complete'){g.open=expanded;g.addEventListener('toggle',()=>{expanded=g.open;});}
      g.append(h);
      for(const [i,item] of entries.entries()){
        const b=document.createElement('button');b.type='button';b.dataset.dlKey=state+':'+i;
        const t=document.createElement('span');t.textContent=item.title;
        b.append(badge(item.label,state),t);g.append(b);
      }
      ui.append(g);
    }
    tray.replaceChildren(ui);
  }
  function displayDetail(){
    const h=[...document.querySelectorAll(titleTags+', [role=region] p, [role=region] span, [role=region] div')]
      .find(x=>!local(x)&&x.childElementCount<=1&&isVisible(x)&&/^(진행 상황|Progress)$/i.test(x.textContent.trim())&&x.closest('[role=region]'));
    const area=h?.closest('[role=region]');
    if(!h||!area){detailArea=null;clearDetail();return;}
    detailArea=area;
    const options=[...area.querySelectorAll('button,[role=button]')].filter(x=>
      !local(x)&&isVisible(x)&&(h.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING));
    const steps=options.map(x=>({x,title:(x.innerText||x.getAttribute('aria-label')||'').trim().split(/\r?\n/)[0]}))
      .filter(x=>x.title&&!/^(이전 업데이트 보기|작업이 시작되었습니다|Show earlier updates|Task started)$/i.test(x.title)).slice(-4).reverse();
    if(steps.length===0){clearDetail();return;}
    if(selected){
      detailCache.set(selected,steps.map(t=>t.title));
      if(detailCache.size>8)detailCache.delete(detailCache.keys().next().value);
    }
    if(mode!=='digest'){clearDetail();return;}
    const sig=JSON.stringify(steps.map(x=>x.title));
    if(detailMini?.isConnected&&sig===lastDetail){
      [...detailMini.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>steps[i]?.x.click());return;
    }
    clearDetail();lastDetail=sig;
    detailMini=document.createElement('section');detailMini.className='dl-ui dl-mini';detailMini.setAttribute('aria-label','최근 진행');
    const title=document.createElement('h3');title.textContent='최근 진행';detailMini.append(title);
    for(const step of steps){
      const b=document.createElement('button');b.type='button';b.textContent=step.title;b.onclick=()=>step.x.click();detailMini.append(b);
    }
    h.before(detailMini);
  }
  let rowRegistry=new Map();
  const recordNative=(ev)=>{
    const b=ev.target.closest?.('button');
    if(rowRegistry.has(b))selected=rowRegistry.get(b);
  };
  document.addEventListener('click',recordNative,true);
  function activity() {
    const f=document.querySelector('button[aria-label="활동 필터링"],button[aria-label="Filter activity"]');
    const r=f?.closest('[role=region]');
    if(!f||!r||!isVisible(r)){freeActivity();rowRegistry.clear();displayDetail();return;}
    detailArea=null;clearDetail();ensureTabs(r,f);
    const rows=[];
    for(const b of r.querySelectorAll('button')){
      if(local(b))continue;
      const data=model.row(b.innerText||"");
      if(data)rows.push({...data,b});
    }
    rowRegistry=new Map(rows.map(x=>[x.b,x.title]));
    if(!tabs)return;
    for(const [i,t] of [...tabs.children].entries()){
      const pressed=String(i===0?mode==='advanced':i===1?mode==='digest':sorted);
      if(t.getAttribute('aria-pressed')!==pressed)t.setAttribute('aria-pressed',pressed);
      if(i===2){const label=sorted?'상태순':'최근순';if(t.textContent!==label)t.textContent=label;t.hidden=mode!=='advanced';}
    }
    if(rows.length===0){cleanupTray();clearAdvanced();return;}
    const host=[...r.children].find(x=>x!==owner&&!local(x)&&rows.every(y=>x.contains(y.b))&&!x.contains(f));
    if(mode==='advanced')renderAdvanced(r,rows,host);
    else{clearAdvanced();renderDigest(r,rows,host);}
  }
  let grip=null, fit=null, ratio=.39, dragPointer=null;
  function clearDock() {
    priorThread?.classList.remove('dl-shrink');priorThread?.style.removeProperty('--dl-shrink');
    if(priorReply){priorReply.classList.remove('dl-dock');for(const k of ['--dl-x','--dl-y','--dl-w','--dl-h'])priorReply.style.removeProperty(k);}
    priorThread=priorReply=null;fit=null;grip?.remove();grip=null;dragPointer=null;
  }
  function gripFor(pane){
    if(grip?.parentElement===pane)return grip;
    grip?.remove();grip=document.createElement('div');grip.className='dl-ui dl-grip';
    grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');
    grip.setAttribute('aria-label','메인 대화와 스레드 창 너비 조절');
    const adjust=(w)=>{if(!fit)return;ratio=Math.max(fit.min,Math.min(fit.max,w))/fit.available;schedule();};
    grip.addEventListener('pointerdown',e=>{
      if(e.button!==0||!fit)return;e.preventDefault();dragPointer=e.pointerId;
      grip.setPointerCapture(e.pointerId);grip.classList.add('dl-dragging');
    });
    grip.addEventListener('pointermove',e=>{if(dragPointer===e.pointerId&&fit)adjust(fit.right-e.clientX-4);});
    const release=e=>{if(e.pointerId!==dragPointer)return;dragPointer=null;grip?.classList.remove('dl-dragging');};
    for(const name of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(name,release);
    grip.addEventListener('dblclick',()=>{ratio=.39;schedule();});
    grip.addEventListener('keydown',e=>{
      if(!fit)return;const options={ArrowLeft:fit.width+24,ArrowRight:fit.width-24,Home:fit.min,End:fit.max};
      if(!(e.key in options))return;e.preventDefault();adjust(options[e.key]);
    });
    pane.append(grip);return grip;
  }
  function replyDock(){
    const thread=document.querySelector('main.thread-pane'), reply=thread?.querySelector('.reply-chain-host-open > .reply-chain-panel');
    const pane=thread?.parentElement, host=reply?.parentElement;
    if(!reply||!thread||!host||!pane?.classList.contains('workspace')||innerWidth<960){clearDock();return;}
    if(thread!==priorThread||reply!==priorReply)clearDock();
    const boundary=pane.getBoundingClientRect();
    const panel=document.querySelector('button[aria-label="활동 필터링"],button[aria-label="Filter activity"]')?.closest('[role=region]')??detailArea;
    const ar=panel?.isConnected?panel.getBoundingClientRect():null;
    const target=model.dock(boundary,ar?.width>0?ar:null,innerWidth,ratio);
    if(!target){clearDock();return;}
    priorThread=thread;priorReply=reply;
    thread.classList.add('dl-shrink');thread.style.setProperty('--dl-shrink',target.shrink+'px');
    const h=host.getBoundingClientRect();
    const vars={'--dl-x':target.x-h.x,'--dl-y':target.top-h.y,'--dl-w':target.width,'--dl-h':target.height};
    for(const [name,value] of Object.entries(vars))reply.style.setProperty(name,Math.round(value)+'px');
    reply.classList.add('dl-dock');fit=target;
    const handle=gripFor(pane);handle.style.left=Math.round(target.x-boundary.x-10)+'px';
    handle.style.top=Math.round(target.top-boundary.y)+'px';handle.style.height=Math.round(target.height)+'px';
    handle.setAttribute('aria-valuemin',String(target.min));handle.setAttribute('aria-valuemax',String(target.max));
    handle.setAttribute('aria-valuenow',String(target.width));
  }
  const tick=()=>{frame=0;if(!/^\/dots\/[^/]+/.test(location.pathname)){globalThis[KEY]?.stop();return;}activity();replyDock();};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  const changes=new MutationObserver(records=>{if(records.some(r=>!local(r.target.nodeType===1?r.target:r.target.parentElement)))schedule();});
  changes.observe(document.body,{childList:true,characterData:true,subtree:true});
  window.addEventListener('resize',schedule);
  globalThis[KEY]={stop(){changes.disconnect();window.removeEventListener('resize',schedule);cancelAnimationFrame(frame);document.removeEventListener('click',recordNative,true);freeActivity();clearDetail();clearDock();css.remove();delete globalThis[KEY];}};
  schedule();
})();
