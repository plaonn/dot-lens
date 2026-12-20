(() => {
  const KEY = "__dotLensLocal";
  if (globalThis[KEY]) return;
  if (location.origin !== "https://chatgpt.com" || !/^\/dots\/[^/]+/.test(location.pathname)) return;
  const model=globalThis.dotLensModel;
  if(!model)return;
  const css=document.createElement("style");
  css.textContent = [
    '.dl-ui{font:inherit;color:inherit} .dl-ui button{font:inherit;color:inherit}',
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
    '.dl-native-tail{order:2147483647!important}',
    '.dl-native-grouped{gap:0!important;display:flex!important;flex-direction:column!important;overflow:auto!important;min-height:0!important}',
    '.dl-unwrap{display:contents!important}',
    '.dl-date-heading{display:none!important}',
    '.dl-native-card{order:var(--dl-rank)!important;flex-shrink:0!important}',
    '.dl-mini{margin:8px 12px 0;padding:8px;border:1px solid #8885;border-radius:9px;color:inherit}',
    '.dl-mini button{width:100%;text-align:left;cursor:pointer;padding:4px 2px;border-top:1px solid #8884}',
    '.dl-mini h3{font-size:13px;margin:0 0 5px;font-weight:650}',
    '.dl-inline{margin:0 12px 8px;padding:5px 8px 7px;border-inline-start:2px solid #8885;font-size:12px;order:var(--dl-step-rank,0)}',
    '.dl-inline h4{margin:0 0 3px;font-weight:650;color:inherit}',
    '.dl-inline button{display:block;width:100%;text-align:left;padding:3px 0;cursor:pointer;color:inherit}',
    '.dl-current-native{box-shadow:inset 2px 0 #a88afa!important}',
    '.dl-tabs{flex-wrap:wrap}',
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
  let selected=null, detailMini=null, detailArea=null, lastDetail='', follow=false, following=null, pendingJump=null, collector=null, inlineAnchors=new Map(), badges=new Set(), marks=new Set(), detailCache=new Map();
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
      el.classList.remove('dl-native-grouped','dl-unwrap','dl-date-heading','dl-native-card','dl-native-tail','dl-current-native');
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
  function clearInline(){for(const node of inlineAnchors.values())node.remove();inlineAnchors.clear();}
  function freeActivity(){
    cleanupTray();clearInline();clearAdvanced();tabs?.remove();region?.classList.remove('dl-activity-region');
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
    cleanupTray();clearInline();clearAdvanced();clearDetail();mode=next;schedule();
  }
  function ensureTabs(r,anchor){
    if(r===region&&tabs?.isConnected)return;
    freeActivity();region=r;region.classList.add('dl-activity-region');
    owner=anchor;if(!owner)return;
    tabs=document.createElement('div');tabs.className='dl-ui dl-tabs';tabs.setAttribute('aria-label','Dot Lens 보기');
    tabs.append(button('원본+',()=>setMode('advanced')),button('작업판',()=>setMode('digest')),
      button('상태순',()=>{sorted=!sorted;clearAdvanced();schedule();}),
      button('스레드 따라가기',()=>{follow=!follow;following=null;schedule();}),
      button('최근 단계 펼치기',()=>collectRecent()));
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
    const current=followMatch(rows);
    if(current){touch(current.b,'dl-current-native');if(following!==current.b){following=current.b;requestAnimationFrame(()=>{if(current.b.isConnected)current.b.scrollIntoView({block:'nearest'});});}}
    else following=null;
    if(!sorted||!host||rows.length<2)return;
    // CSS changes only: do not move or clone native React cards.
    const flat=new Set(), headings=new Set(), tails=new Set();
    const isDate=x=>x.childElementCount<2&&model.isDay(textOnly(x));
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
        else if(el.textContent.trim()){if(isVisible(el))return;} // Unrecognized native structure: keep original ordering.
        else tails.add(el); // Keep the empty load-more sentinel below every card.
      }
    touch(host,'dl-native-grouped');
    for(const el of flat)touch(el,'dl-unwrap');
    for(const el of headings)touch(el,'dl-date-heading');
    for(const el of tails)touch(el,'dl-native-tail');
    let index=0;
    const grouped=model.groups(rows).flatMap(([,xs])=>xs);
    const ordered=current?[current,...grouped.filter(x=>x!==current)]:grouped;
    for(const x of ordered){touch(x.b,'dl-native-card');x.b.style.setProperty('--dl-rank',String(index++*2));}
  }
  const keyNames=['data-thread-id','data-thread-root-id','data-reply-root-id','data-message-id','data-source-message-id'];
  const keySelector=keyNames.map(x=>'['+x+']').join(',');
  function keys(container){
    const out=new Set();if(!container)return out;
    for(const el of [container,...container.querySelectorAll(keySelector)])
      for(const k of keyNames){const v=el.getAttribute(k);if(v&&v.length>7)out.add(v);}
    return out;
  }
  function followMatch(rows){
    if(!follow)return null;
    const reply=document.querySelector('.reply-chain-host-open>.reply-chain-panel');
    const ids=keys(reply);
    if(reply)for(const k of keyNames){const v=reply.parentElement?.getAttribute(k);if(v&&v.length>7)ids.add(v);}
    if(!ids.size)return null;
    const matched=rows.filter(x=>[...keys(x.b)].some(id=>ids.has(id)));
    return matched.length===1?matched[0]:null;
  }
  function renderDigest(r,rows,host){
    renderAdvanced(r,rows,host);
    const candidates=new Set(rows.map(x=>x.b));
    for(const [key,node] of inlineAnchors)if(!key.isConnected||!candidates.has(key)){node.remove();inlineAnchors.delete(key);}
    const counts=new Map();
    for(const x of rows)counts.set(x.title,(counts.get(x.title)||0)+1);
    for(const x of rows){
      const cached=counts.get(x.title)===1?detailCache.get(x.title):null;
      let p=inlineAnchors.get(x.b);
      if(!p){
        p=document.createElement('section');p.className='dl-ui dl-inline';x.b.after(p);inlineAnchors.set(x.b,p);
      }
      const rank=x.b.style.getPropertyValue('--dl-rank');
      if(rank)p.style.setProperty('--dl-step-rank',String(Number(rank)+1));
      else p.style.removeProperty('--dl-step-rank');
      const sig=JSON.stringify([x.title,cached]);
      if(p.dataset.dlSig===sig)continue;p.dataset.dlSig=sig;
      p.replaceChildren();
      if(!cached?.length){
        const b=document.createElement('button');b.type='button';b.textContent='최근 진행 단계 펼치기';
        b.onclick=()=>collectRecent([x]);p.append(b);continue;
      }
      const h=document.createElement('h4');h.textContent='최근 진행';p.append(h);
      for(const title of cached){
        const b=document.createElement('button');b.type='button';b.textContent=title;
        b.onclick=()=>{pendingJump={topic:x.title,title,until:performance.now()+2400};x.b.click();};p.append(b);
      }
    }
  }
  async function waitFor(probe, limit=1100) {
    const end=performance.now()+limit;
    while(performance.now()<end){
      const v=probe();if(v)return v;
      await new Promise(r=>setTimeout(r,60));
    }
    return null;
  }
  const nativeFilter=()=>document.querySelector('button[aria-label="활동 필터링"],button[aria-label="Filter activity"]');
  const listRegions=()=>[...document.querySelectorAll('[role=region][aria-label]')].filter(r=>model.isActivityLabel(r.getAttribute('aria-label')));
  // The filter used to live inside the list region; it now sits in the page header and is absent on narrow windows.
  function nativeList(){
    const f=nativeFilter(), own=f?.closest('[role=region]');
    if(own)return isVisible(own)?{region:own,anchor:f.parentElement?.parentElement,filter:f}:null;
    const r=listRegions().find(isVisible);
    return r?{region:r,anchor:[...r.children].find(x=>!local(x)),filter:null}:null;
  }
  async function collectRecent(one){
    if(collector||mode!=='digest')return;
    const token={cancelled:false};collector=token;
    const requested=one?.map(x=>x.title)??[...rowRegistry.values()].filter(t=>!detailCache.has(t)).slice(0,3);
    // A user gesture reads only a few visible native cards; any manual click cancels the sequence.
    const cancel=e=>{if(e.isTrusted)token.cancelled=true;};
    document.addEventListener('pointerdown',cancel,true);
    try{
      for(const title of requested){
        if(token.cancelled||mode!=='digest')break;
        const candidates=[...rowRegistry].filter(([b,t])=>t===title&&b.isConnected);
        if(candidates.length!==1)break;
        candidates[0][0].click();
        // The heading renders before its steps, so wait for the steps themselves.
        await waitFor(()=>token.cancelled||selected===title&&detailCache.has(title),5000);
        if(token.cancelled||mode!=='digest'||nativeList())break;
        const area=detailArea;
        if(!area)break;
        const panels=[area,area.parentElement,area.parentElement?.parentElement,document].filter(Boolean);
        let back=null;
        for(const root of panels){
          const matches=[...root.querySelectorAll('button[aria-label],button[title]')].filter(b=>
            isVisible(b)&&/^(?:뒤로(?: 가기)?|Back|Go back|활동(?: 목록)?으로 돌아가기|활동 목록|Back to activity)$/i.test(b.getAttribute('aria-label')||b.getAttribute('title')||''));
          if(matches.length===1){back=matches[0];break;}
          if(matches.length>1)break;
        }
        if(!back||token.cancelled)break;
        back.click();
        await waitFor(()=>token.cancelled||nativeList()&&rowRegistry.size);
      }
    }finally{document.removeEventListener('pointerdown',cancel,true);collector=null;schedule();}
  }
  function progressHeading(){
    // Compare text before visibility: the latter forces layout.
    const match=x=>x.childElementCount<=1&&x.textContent.length<40&&/^(진행 상황|Progress)$/i.test(x.textContent.trim())&&!local(x)&&isVisible(x);
    for(const tags of ['h2,h3,h4,[role=heading]','p,span,div'])
      for(const r of document.querySelectorAll('[role=region]')){
        const hit=[...r.querySelectorAll(tags)].find(match);if(hit)return hit;
      }
    return null;
  }
  // Steps are either labelled buttons or an empty button laid over its list item.
  function stepTitle(x){
    const li=x.closest('li');
    const text=x.innerText?.trim()||x.getAttribute('aria-label')?.trim()||(li?.querySelector('[role=heading]')??li)?.innerText||'';
    return text.trim().split(/\r?\n/)[0];
  }
  function displayDetail(){
    const h=progressHeading();
    const area=h?.closest('[role=region]');
    if(!h||!area){detailArea=null;clearDetail();return;}
    detailArea=area;
    const buttons=[...area.querySelectorAll('button,[role=button]')].filter(x=>
      !local(x)&&isVisible(x)&&(h.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING));
    const listed=buttons.filter(x=>x.closest('li')), options=listed.length?listed:buttons;
    const steps=options.map(x=>({x,title:stepTitle(x)}))
      .filter(x=>x.title&&!/^(이전 업데이트 보기|작업이 시작되었습니다|Show earlier updates|Task started)$/i.test(x.title)).slice(-4).reverse();
    if(steps.length===0){clearDetail();return;}
    if(pendingJump&&performance.now()>pendingJump.until)pendingJump=null;
    if(pendingJump&&pendingJump.topic===selected){
      const target=options.filter(x=>stepTitle(x)===pendingJump.title);
      pendingJump=null;if(target.length===1){target[0].click();return;}
    }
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
    const list=nativeList(), r=list?.region, f=list?.filter;
    if(!list?.anchor){freeActivity();rowRegistry.clear();displayDetail();return;}
    detailArea=null;clearDetail();ensureTabs(r,list.anchor);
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
      if(i===2){const label=sorted?'상태순':'최근순';if(t.textContent!==label)t.textContent=label;}
      if(i===3)t.setAttribute('aria-pressed',String(follow));
      if(i===4){t.hidden=mode!=='digest';t.removeAttribute('aria-pressed');}
    }
    if(rows.length===0){cleanupTray();clearAdvanced();return;}
    const host=[...r.children].find(x=>!local(x)&&rows.every(y=>x.contains(y.b))&&!(f&&x.contains(f)));
    if(mode==='advanced'){clearInline();renderAdvanced(r,rows,host);}
    else renderDigest(r,rows,host);
  }
  let grip=null, fit=null, ratio=.39, dragPointer=null;
  function clearDock() {
    priorThread?.classList.remove('dl-shrink');priorThread?.style.removeProperty('--dl-shrink');
    if(priorReply){priorReply.classList.remove('dl-dock');for(const k of ['--dl-x','--dl-y','--dl-w','--dl-h'])priorReply.style.removeProperty(k);}
    priorThread=priorReply=null;fit=null;grip?.remove();grip=null;dragPointer=null;
  }
  function adjustSplit(w){
    if(!fit)return;ratio=Math.max(fit.min,Math.min(fit.max,w))/fit.available;schedule();
  }
  function isolateGrip(e){
    const direct=grip&&e.composedPath().includes(grip),dragging=dragPointer!==null&&(e.pointerId===dragPointer||!('pointerId' in e));
    if(!direct&&!dragging)return;
    if(e.type==='pointerdown'&&e.button!==0)return;
    // Run before the page's document-level click-away handlers.
    e.stopImmediatePropagation();
    if(e.cancelable)e.preventDefault();
    if(e.type==='pointerdown'&&fit){
      dragPointer=e.pointerId;
      try{grip.setPointerCapture(e.pointerId);}catch{}
      grip.focus({preventScroll:true});grip.classList.add('dl-dragging');
    }else if(e.type==='pointermove'&&dragging&&fit){adjustSplit(fit.right-e.clientX+6);}
    else if(['pointerup','pointercancel','lostpointercapture'].includes(e.type)&&dragging){
      dragPointer=null;grip?.classList.remove('dl-dragging');
    }else if(e.type==='dblclick'){ratio=.39;schedule();}
  }
  const gripEvents=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','mousedown','mouseup','click','dblclick'];
  for(const name of gripEvents)window.addEventListener(name,isolateGrip,{capture:true,passive:false});
  function gripFor(pane){
    if(grip?.parentElement===pane)return grip;
    grip?.remove();grip=document.createElement('div');grip.className='dl-ui dl-grip';
    grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');
    grip.setAttribute('aria-label','메인 대화와 스레드 창 너비 조절');
    grip.addEventListener('keydown',e=>{
      if(!fit)return;const options={ArrowLeft:fit.width+24,ArrowRight:fit.width-24,Home:fit.min,End:fit.max};
      if(!(e.key in options))return;e.preventDefault();adjustSplit(options[e.key]);
    });
    pane.append(grip);return grip;
  }
  const outerPanel=el=>{let out=el;while(out?.parentElement?.closest('[role=region]'))out=out.parentElement.closest('[role=region]');return out;};
  function replyDock(){
    const thread=document.querySelector('main.thread-pane'), reply=thread?.querySelector('.reply-chain-host-open > .reply-chain-panel');
    const pane=thread?.parentElement, host=reply?.parentElement;
    if(!reply||!thread||!host||!pane?.classList.contains('workspace')||innerWidth<960){clearDock();return;}
    if(thread!==priorThread||reply!==priorReply)clearDock();
    const boundary=pane.getBoundingClientRect();
    const panel=outerPanel(region??detailArea);
    const ar=panel?.isConnected?panel.getBoundingClientRect():null;
    const target=model.dock(boundary,ar?.width>0?ar:null,innerWidth,ratio);
    if(!target){clearDock();return;}
    priorThread=thread;priorReply=reply;
    thread.classList.add('dl-shrink');thread.style.setProperty('--dl-shrink',target.shrink+'px');
    const h=host.getBoundingClientRect();
    const vars={'--dl-x':target.x-h.x,'--dl-y':target.top-h.y,'--dl-w':target.width,'--dl-h':target.height};
    for(const [name,value] of Object.entries(vars))reply.style.setProperty(name,Math.round(value)+'px');
    reply.classList.add('dl-dock');fit=target;
    const handle=gripFor(reply);handle.style.left='0px';
    handle.style.top='0px';handle.style.height=Math.round(target.height)+'px';
    handle.setAttribute('aria-valuemin',String(target.min));handle.setAttribute('aria-valuemax',String(target.max));
    handle.setAttribute('aria-valuenow',String(target.width));
  }
  // Dot restyles the whole page on every insertion while this rule is live (about 80ms each).
  // Turn it off only while nothing on the page can match it; put it back as soon as something can.
  const quiet=[], seenSheets=new WeakSet(); let sheetCount=-1, scanJob=0;
  function scanSheets(){
    scanJob=0;sheetCount=document.styleSheets.length;
    const walk=owner=>{
      for(const rule of owner.cssRules){
        if(rule.selectorText?.includes(':has(')){
          const name=model.costlyRule(rule.selectorText,rule.style?.cssText);
          if(name)quiet.push({rule,selector:rule.selectorText,users:document.getElementsByClassName(name),off:false});
        }
        if(rule.cssRules?.length)walk(rule);
      }
    };
    for(const sheet of document.styleSheets){
      if(seenSheets.has(sheet)||sheet===css.sheet)continue;
      try{walk(sheet);seenSheets.add(sheet);}catch{} // Unreadable or still loading.
    }
    syncQuiet();
  }
  function syncQuiet(){
    for(const q of quiet){
      const off=q.users.length===0;
      if(off!==q.off){q.rule.selectorText=off?'.dl-rule-off':q.selector;q.off=off;}
    }
  }
  function restoreQuiet(){for(const q of quiet)if(q.off)q.rule.selectorText=q.selector;quiet.length=0;}
  const queueScan=()=>{if(!scanJob)scanJob=requestIdleCallback(scanSheets,{timeout:500});};
  const sheetLoaded=e=>{if(e.target?.tagName==='LINK')queueScan();};
  document.addEventListener('load',sheetLoaded,true);

  const tick=()=>{frame=0;if(!/^\/dots\/[^/]+/.test(location.pathname)){globalThis[KEY]?.stop();return;}activity();replyDock();watchSizes();};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  // Panels can resize or be hidden without a relevant DOM change.
  const sizes=new ResizeObserver(schedule); let watched=new Set();
  function watchSizes(){
    const next=new Set([document.querySelector('main.thread-pane')?.parentElement,nativeFilter()?.closest('[role=region]'),...listRegions(),outerPanel(detailArea)].filter(Boolean));
    for(const el of watched)if(!next.has(el))sizes.unobserve(el);
    for(const el of next)if(!watched.has(el))sizes.observe(el);
    watched=next;
  }
  // Chat messages stream outside these panels, so most page changes need no work at all.
  const PARTS='[role=region],main.thread-pane,.reply-chain-host-open,.reply-chain-panel', OPEN='reply-chain-host-open';
  const holdsPart=n=>n.nodeType===1&&(n.matches(PARTS)||n.querySelector(PARTS)!==null);
  const own=n=>n.nodeType===1&&n.classList.contains('dl-ui');
  function relevant(r){
    const t=r.target.nodeType===1?r.target:r.target.parentElement;
    if(!t||local(t))return false;
    if(r.type==='attributes')return r.attributeName==='class'?t.classList.contains(OPEN)!==(r.oldValue||'').split(/\s+/).includes(OPEN):follow;
    const nodes=[...r.addedNodes,...r.removedNodes];
    if(nodes.length&&nodes.every(own))return false;
    if(t.closest(follow?'[role=region],.reply-chain-panel':'[role=region]'))return true;
    return nodes.some(holdsPart);
  }
  const changes=new MutationObserver(records=>{
    syncQuiet();if(document.styleSheets.length!==sheetCount)queueScan();
    if(!frame&&records.some(relevant))schedule();
  });
  changes.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:[...keyNames,'class']});
  window.addEventListener('resize',schedule);
  globalThis[KEY]={stop(){if(collector)collector.cancelled=true;changes.disconnect();sizes.disconnect();cancelIdleCallback(scanJob);document.removeEventListener('load',sheetLoaded,true);restoreQuiet();window.removeEventListener('resize',schedule);cancelAnimationFrame(frame);document.removeEventListener('click',recordNative,true);for(const name of gripEvents)window.removeEventListener(name,isolateGrip,true);freeActivity();clearDetail();clearDock();css.remove();delete globalThis[KEY];}};
  scanSheets();schedule(); // Quiet the rule first so the first render is cheap too.
})();
