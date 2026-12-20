(() => {
  const KEY = "__dotLensLocal";
  if (globalThis[KEY]) return;
  const onDot=()=>location.origin==="https://chatgpt.com"&&/^\/dots\/[^/]+/.test(location.pathname);
  const model=globalThis.dotLensModel;
  if(!model||!onDot())return;
  const icon=body=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>')+'")';
  const ring='<circle cx="9" cy="9" r="7"/>';
  const css=document.createElement("style");
  css.textContent = [
    '.dl-ui{font:inherit;color:inherit} .dl-ui button{font:inherit;color:inherit;cursor:pointer}',
    '.dl-ui button:focus-visible{outline:2px solid #a88afa;outline-offset:2px}',
    '.dl-bar{display:flex;justify-content:flex-end;padding:4px 20px 0}',
    '.dl-bar button{font-size:12px;opacity:.65;padding:2px 0} .dl-bar button:hover{opacity:1;text-decoration:underline}',
    // Dot's own cards are restyled in place. Attributes survive React class updates.
    '[data-dl-host]{display:flex!important;flex-direction:column!important;gap:0!important;padding-top:4px!important}',
    '[data-dl-flat]{display:contents!important}',
    '[data-dl-host] [data-dl-rank],[data-dl-host]>[data-dl-rank]{order:var(--dl-rank)!important;flex-shrink:0!important}',
    '[data-dl-hide]{display:none!important}',
    'li[data-dl-state]{margin:0!important;border:0!important}',
    'li[data-dl-state]>button{padding-block:7px!important;gap:10px!important;align-items:flex-start!important}',
    'li[data-dl-state]>button>:not(:last-child){display:none!important}',
    'li[data-dl-state]>button::before{content:"";flex:none;width:18px;height:18px;margin-top:1px;background:var(--dl-color);-webkit-mask:var(--dl-icon) center/contain no-repeat;mask:var(--dl-icon) center/contain no-repeat}',
    '[data-dl-state=attention]{--dl-color:#d7962a;--dl-icon:'+icon(ring+'<path d="M9 5.2v4.6M9 12.6v.1"/>')+'}',
    '[data-dl-state=other]{--dl-color:currentColor;--dl-icon:'+icon(ring+'<path d="M6 9h6"/>')+'}',
    '[data-dl-state=tracking]{--dl-color:#4a8bf0;--dl-icon:'+icon(ring+'<path d="M9 5.2V9l2.6 1.6"/>')+'}',
    '[data-dl-state=complete]{--dl-color:#3f9d6c;--dl-icon:'+icon(ring+'<path d="m6 9.2 2.1 2.1L12.2 7"/>')+'}',
    'li[data-dl-state=complete]>button>:last-child{opacity:.72}',
    '[data-dl-day]::after{content:attr(data-dl-day);margin-inline-start:auto;padding-inline-start:8px;flex:none;font-size:12px;opacity:.55}',
    '[data-dl-note]{display:block!important;font-size:0!important;line-height:0!important}',
    '[data-dl-note]::after{content:attr(data-dl-note);display:block;font-size:13px;line-height:18px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.dl-group{margin:10px 0 2px} .dl-group button{display:flex;align-items:center;gap:6px;padding:4px 0;font-size:13px;font-weight:600}',
    '.dl-group span{font-weight:400;opacity:.6}',
    '.dl-group button::after{content:"";width:5px;height:5px;margin:0 3px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(-45deg)}',
    '.dl-group button[aria-expanded=true]::after{transform:translateY(-1px) rotate(45deg)}',
    '.dl-more{margin:12px 0 4px} .dl-more button{font-size:12px;opacity:.65} .dl-more button:hover{opacity:1;text-decoration:underline}',
    'main.thread-pane.dl-shrink{--orbit-messages-content-x:0!important;align-self:stretch!important;justify-self:start!important;height:100%!important;min-height:0!important;width:calc(100% - var(--dl-shrink))!important;max-width:calc(100% - var(--dl-shrink))!important;overflow:visible!important}',
    'main.thread-pane.dl-shrink .conversation-footer{--orbit-messages-content-x:0!important}',
    // Dot makes the reply panel ignore the pointer; the handle inside it must opt back in.
    '.dl-grip{position:absolute;z-index:35;width:14px;pointer-events:auto;display:grid;place-items:center;cursor:col-resize;touch-action:none;user-select:none;-webkit-user-select:none;outline:none}',
    '.dl-grip::after{content:"";width:5px;height:52px;border-radius:3px;background:#8889;transition:height .12s,background .12s}',
    '.dl-grip:hover::after,.dl-grip:focus-visible::after,.dl-grip.dl-dragging::after{height:84px;background:#a88afa}',
    'main.thread-pane .reply-chain-panel.dl-dock{position:absolute!important;left:var(--dl-x)!important;right:auto!important;top:var(--dl-y)!important;bottom:auto!important;transform:none!important;translate:none!important;margin:0!important;width:var(--dl-w)!important;max-width:none!important;height:var(--dl-h)!important;max-height:var(--dl-h)!important;min-height:0!important;z-index:40!important}',
    // Dot sizes the sheet from the whole chat area, so it must be tied to the docked panel.
    'main.thread-pane .reply-chain-panel.dl-dock .reply-chain-sheet{width:100%!important;max-width:none!important}',
  ].join("\n");
  document.documentElement.append(css);
  let frame=0;
  const local=el=>el?.closest?.('.dl-ui');
  const isVisible=x=>x.getClientRects().length>0;
  const textOf=x=>x.textContent.trim();

  // Activity list: one list grouped by status, or Dot's original.
  const names={attention:'내 답변 필요',other:'그 밖의 상태',tracking:'진행 중',complete:'완료'};
  let grouped=true, bar=null, more=null, count=0, loadFrom=-1, marked=new Map();
  const folded=new Set(['complete']), heads=new Map();
  function button(className,fn){
    const el=document.createElement('div'),b=document.createElement('button');
    el.className='dl-ui '+className;b.type='button';b.addEventListener('click',()=>{fn();schedule();});
    el.append(b);return el;
  }
  const label=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  // Write only what changed since the last pass, and take back what is no longer wanted.
  function mark(next){
    for(const [el,old] of marked)for(const k in old)if(next.get(el)?.[k]===undefined)
      k==='--dl-rank'?el.style.removeProperty(k):el.removeAttribute(k);
    for(const [el,now] of next)for(const k in now)if(marked.get(el)?.[k]!==now[k])
      k==='--dl-rank'?el.style.setProperty(k,now[k]):el.setAttribute(k,now[k]);
    marked=next;
  }
  function clearList(){
    mark(new Map());for(const el of heads.values())el.remove();heads.clear();more?.remove();more=null;loadFrom=-1;
  }
  function freeActivity(){clearList();bar?.remove();bar=null;}
  // A card is LI > BUTTON > [avatar][text], where text is [title row][status span + description].
  function card(li){
    const b=li.firstElementChild;
    if(li.childElementCount!==1||b.tagName!=='BUTTON')return null;
    const [head,body,...rest]=b.lastElementChild?.children??[], status=body?.firstElementChild;
    if(!status||rest.length)return null;
    const title=textOf(head),tag=textOf(status);
    if(!title||!tag||!textOf(body).startsWith(tag))return null;
    const state=model.stateOf(tag),note=textOf(body).slice(tag.length).replace(/^\s*[·•]\s*/u,'');
    return {li,head,body,state,note:tag===names[state]?note:[tag,note].filter(Boolean).join(' · ')};
  }
  function renderList(region){
    const items=[...region.querySelectorAll('li')].filter(x=>!local(x));
    const cards=[],days=[],strays=[];let day='';
    for(const li of items){
      const c=card(li),text=c?'':textOf(li);
      if(c)cards.push({...c,day});
      else if(model.isDay(text)&&!li.querySelector('button')){day=text;days.push(li);}
      else strays.push(li);
    }
    const host=cards.length&&[...region.children].find(x=>!local(x)&&x.contains(cards[0].li));
    if(!host||!cards.every(c=>host.contains(c.li))){clearList();return false;}
    const next=new Map(),set=(el,attrs)=>next.set(el,{...next.get(el),...attrs});
    const place=(el,rank)=>set(el,{'data-dl-rank':'','--dl-rank':String(rank)});
    set(host,{'data-dl-host':''});
    for(const el of days)set(el,{'data-dl-hide':''});
    for(const el of strays)place(el,0); // Anything unrecognized stays visible, on top.
    const tails=[];
    const walk=parent=>{for(const el of parent.children){
      if(local(el)||el.tagName==='LI')continue;
      if(el.querySelector('li')){set(el,{'data-dl-flat':''});walk(el);}
      else{place(el,1e6);if(!textOf(el))tails.push(el);}
    }};
    walk(host);
    let rank=1;const groups=model.groups(cards);
    for(const [state,list] of groups){
      let el=heads.get(state);
      if(!el){
        el=button('dl-group',()=>{folded.has(state)?folded.delete(state):folded.add(state);});
        el.setAttribute('role','heading');el.setAttribute('aria-level','3');
        el.firstChild.append(names[state],document.createElement('span'));heads.set(state,el);
      }
      if(el.parentElement!==host)host.append(el);
      const shut=folded.has(state);
      label(el.querySelector('span'),'· '+list.length);el.firstChild.setAttribute('aria-expanded',String(!shut));
      place(el,rank++);
      for(const c of list){
        place(c.li,rank++);set(c.li,{'data-dl-state':state,...(shut&&{'data-dl-hide':''})});
        if(c.day)set(c.head,{'data-dl-day':c.day});
        if(c.note)set(c.body,{'data-dl-note':c.note});
      }
    }
    for(const [state,el] of heads)if(!groups.some(([s])=>s===state)){el.remove();heads.delete(state);}
    // Folding shortens the list, which would make Dot load page after page. Load on request instead.
    count=cards.length;if(loadFrom!==count)loadFrom=-1;
    const hold=tails.length>0&&folded.has(groups.at(-1)[0])&&loadFrom<0;
    if(hold){
      for(const el of tails)set(el,{'data-dl-hide':''});
      if(!more){more=button('dl-more',()=>{loadFrom=count;});label(more.firstChild,'이전 활동 더 불러오기');}
      if(more.parentElement!==host)host.append(more);
      place(more,1e6);
    }else{more?.remove();more=null;}
    mark(next);return true;
  }
  const listRegions=()=>[...document.querySelectorAll('[role=region][aria-label]')].filter(r=>model.isActivityLabel(r.getAttribute('aria-label')));
  function activity(){
    const region=listRegions().find(isVisible);
    if(!region){freeActivity();return;}
    if(grouped){if(!renderList(region)){bar?.remove();bar=null;return;}}
    else clearList();
    if(!bar)bar=button('dl-bar',()=>{grouped=!grouped;});
    if(bar.parentElement!==region)region.prepend(bar);
    label(bar.firstChild,grouped?'Dot 원본 보기':'상태별로 보기');
  }

  // Reply thread: dock it beside the chat instead of over it.
  let priorThread=null, priorReply=null;
  const RATIO=.39;
  let grip=null, fit=null, ratio=RATIO, dragPointer=null, dragOffset=0, dockOn=false;
  // Settings arrive asynchronously; the dock waits for them so it never flashes when turned off.
  const onSettings=(changed,area)=>{
    if(area==='local'&&changed.dockReply){dockOn=changed.dockReply.newValue!==false;schedule();}
  };
  const saveRatio=()=>{try{chrome.storage.local.set({replyRatio:ratio});}catch{}}; // Fails harmlessly after an extension reload.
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
      dragPointer=e.pointerId;dragOffset=e.clientX-(fit.right-fit.width);
      try{grip.setPointerCapture(e.pointerId);}catch{}
      grip.focus({preventScroll:true});grip.classList.add('dl-dragging');
    }else if(e.type==='pointermove'&&dragging&&fit){adjustSplit(fit.right-e.clientX+dragOffset);}
    else if(['pointerup','pointercancel','lostpointercapture'].includes(e.type)&&dragging){
      dragPointer=null;grip?.classList.remove('dl-dragging');saveRatio();schedule();
    }else if(e.type==='dblclick'){ratio=RATIO;saveRatio();schedule();}
  }
  const gripEvents=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','mousedown','mouseup','click','dblclick'];
  for(const name of gripEvents)window.addEventListener(name,isolateGrip,{capture:true,passive:false});
  function gripFor(pane){
    if(grip?.parentElement===pane)return grip;
    grip?.remove();grip=document.createElement('div');grip.className='dl-ui dl-grip';
    grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');
    grip.setAttribute('aria-label','메인 대화와 답장창 너비 조절');
    grip.title='드래그해서 너비 조절, 더블클릭하면 기본 너비';
    grip.addEventListener('keydown',e=>{
      if(!fit)return;const options={ArrowLeft:fit.width+24,ArrowRight:fit.width-24,Home:fit.min,End:fit.max};
      if(!(e.key in options))return;e.preventDefault();adjustSplit(options[e.key]);saveRatio();
    });
    pane.append(grip);return grip;
  }
  function replyDock(){
    const thread=document.querySelector('main.thread-pane'), reply=thread?.querySelector('.reply-chain-host-open > .reply-chain-panel');
    const pane=thread?.parentElement, host=reply?.parentElement;
    if(!dockOn||!reply||!pane?.classList.contains('workspace')){clearDock();return;}
    if(thread!==priorThread||reply!==priorReply)clearDock();
    const target=model.dock(pane.getBoundingClientRect(),innerWidth,ratio);
    if(!target){clearDock();return;}
    priorThread=thread;priorReply=reply;
    // Rewrapping the whole chat takes far longer than a frame, so while dragging only the panel follows.
    if(dragPointer===null){thread.classList.add('dl-shrink');thread.style.setProperty('--dl-shrink',target.shrink+'px');}
    const h=host.getBoundingClientRect();
    const vars={'--dl-x':target.x-h.x,'--dl-y':target.top-h.y,'--dl-w':target.width,'--dl-h':target.height};
    for(const [name,value] of Object.entries(vars))reply.style.setProperty(name,Math.round(value)+'px');
    reply.classList.add('dl-dock');fit=target;
    const handle=gripFor(reply);handle.style.left='-11px';
    handle.style.top='0px';handle.style.height=Math.round(target.height)+'px';
    handle.setAttribute('aria-valuemin',String(target.min));handle.setAttribute('aria-valuemax',String(target.max));
    handle.setAttribute('aria-valuenow',String(target.width));
  }

  const tick=()=>{frame=0;if(!onDot()){globalThis[KEY]?.stop();return;}replyDock();if(dragPointer!==null)return;activity();watchSizes();};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  // Panels can resize or be hidden without a relevant DOM change.
  const sizes=new ResizeObserver(schedule); let watched=new Set();
  function watchSizes(){
    const next=new Set([document.querySelector('main.thread-pane')?.parentElement,...listRegions()].filter(Boolean));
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
    if(r.type==='attributes')return t.classList.contains(OPEN)!==(r.oldValue||'').split(/\s+/).includes(OPEN);
    const nodes=[...r.addedNodes,...r.removedNodes];
    if(nodes.length&&nodes.every(own))return false;
    return t.closest('[role=region]')!==null||nodes.some(holdsPart);
  }
  const changes=new MutationObserver(records=>{if(!frame&&records.some(relevant))schedule();});
  changes.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class']});
  window.addEventListener('resize',schedule);
  globalThis[KEY]={stop(){chrome.storage.onChanged.removeListener(onSettings);changes.disconnect();sizes.disconnect();window.removeEventListener('resize',schedule);cancelAnimationFrame(frame);for(const name of gripEvents)window.removeEventListener(name,isolateGrip,true);freeActivity();clearDock();css.remove();delete globalThis[KEY];}};
  chrome.storage.onChanged.addListener(onSettings);
  chrome.storage.local.get({dockReply:true,replyRatio:RATIO}).then(v=>{
    dockOn=v.dockReply!==false;if(v.replyRatio>0&&v.replyRatio<1)ratio=v.replyRatio;schedule();
  });
  schedule();
})();
