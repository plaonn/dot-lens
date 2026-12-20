(() => {
  const KEY = "__dotLensLocal";
  if (globalThis[KEY]) return;
  const onDot=()=>location.origin==="https://chatgpt.com"&&/^\/dots\/[^/]+/.test(location.pathname);
  const model=globalThis.dotLensModel;
  const t=key=>chrome.i18n.getMessage(key);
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
    'main.thread-pane[data-dl-shrink]{--orbit-messages-content-x:0!important;align-self:stretch!important;justify-self:start!important;height:100%!important;min-height:0!important;width:calc(100% - var(--dl-shrink))!important;max-width:calc(100% - var(--dl-shrink))!important;overflow:visible!important}',
    'main.thread-pane[data-dl-shrink] .conversation-footer{--orbit-messages-content-x:0!important;min-height:64px} main.thread-pane[data-dl-shrink] .reply-chain-host-open{min-height:64px}',
    // Preserve the original live region but remove its footprint, including Dot's negative margin.
    '@media(min-width:960px){main.thread-pane .message-list>.typing-indicator{height:0!important;min-height:0!important;margin:0!important;padding:0!important;overflow:clip!important;transition:none!important}}',
    '[data-dl-title]{width:fit-content!important;min-width:0!important}',
    '.dl-typing{--dl-fill:#ede9fe;--dl-edge:#ad9ae8;position:relative;isolation:isolate;display:inline-flex;flex:none;align-items:center;gap:3px;pointer-events:none;font-size:15px;line-height:20px;height:20px;margin-inline-start:5px;padding:0 9px;color:#55369c;white-space:nowrap;transform-origin:left center}',
    '.dark .dl-typing{--dl-fill:#392c59;--dl-edge:#9678d3;color:#e0d2ff}',
    '.dl-typing::before,.dl-typing::after{content:"";position:absolute;background:var(--dl-fill);border:1px solid var(--dl-edge);z-index:-1}',
    '.dl-typing::before{inset:-3px 0;border-radius:16px}',
    '.dl-typing::after{width:7px;height:7px;left:-2px;top:6px;transform:rotate(45deg);border-top:0;border-right:0}',
    'body>.dl-typing{position:fixed;top:26px;left:50%;transform:translate(-50%,-50%);z-index:45;transform-origin:center;margin:0}',
    'body>.dl-typing:not(.dl-float)::after{display:none}',
    'body>.dl-typing.dl-float{top:var(--dl-top);left:var(--dl-left);transform:translateY(-50%);transform-origin:left center;filter:drop-shadow(0 2px 4px #26135721)}',
    '.dl-typing>i{display:block;width:4px;height:4px;border-radius:50%;background:currentColor}',
    '@media(prefers-reduced-motion:no-preference){.dl-typing>i{animation:dl-pulse 1.2s ease-in-out infinite}.dl-typing>i:nth-of-type(2){animation-delay:.15s}.dl-typing>i:nth-of-type(3){animation-delay:.3s}}',
    '@keyframes dl-pulse{0%,60%,100%{opacity:.4;transform:none}30%{opacity:1;transform:translateY(-3px)}}',
    '.dl-compose{position:absolute;inset:auto 0 12px;display:flex;justify-content:center;pointer-events:none;z-index:41}',
    '.dl-preview{position:fixed;z-index:42;pointer-events:auto;display:flex;flex-direction:column;align-items:center;overflow:hidden}',
    '.dl-preview .reply-chain-sheet{flex:none;height:calc(100% - var(--dl-inset))!important;margin-bottom:var(--dl-inset)!important;opacity:1!important;min-height:0;width:100%!important;max-width:none!important;transform:none!important;animation:none!important;pointer-events:none!important}',
    '.dl-preview .reply-chain-transcript{height:calc(100% - var(--dl-tail))!important;flex:none!important}',
    // The preview ends 6px above the workspace bottom. Align both 48px buttons 12px from it.
    '.dl-preview>button{position:static;z-index:1;flex:none;margin-top:-54px}',
    '.dl-compose button,.dl-preview>button{width:min(calc(100% - 40px),768px);height:48px;padding:0;background:transparent;color:white;font-size:14px;pointer-events:auto;display:grid;place-items:center}',
    '.dl-compose button span,.dl-preview>button span{background:#503aa7;border-radius:24px;display:grid;place-items:center;width:100%;height:100%;pointer-events:none}',
    '.dl-compose button:hover span,.dl-preview>button:hover span{background:#39297b}',
    '@media(prefers-reduced-motion:no-preference){.dl-compose button span,.dl-preview>button span{animation:dl-open .18s ease-out}@keyframes dl-open{from{clip-path:inset(0 12% round 24px)}to{clip-path:inset(0 round 24px)}}}',
    '.dl-preview>button::after{content:"";position:absolute;inset:0}',
    '.dl-destination{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:#503aa7;color:white;border-radius:12px;font-size:12px;padding:3px 10px;white-space:nowrap;pointer-events:none}',
    '.dl-compose button:disabled{visibility:hidden}',
    // Dot makes the reply panel ignore the pointer; the handle inside it must opt back in.
    '.dl-grip{position:absolute;z-index:35;width:14px;pointer-events:auto;display:grid;place-items:center;cursor:col-resize;touch-action:none;user-select:none;-webkit-user-select:none;outline:none}',
    '.dl-grip::after{content:"";width:5px;height:52px;border-radius:3px;background:#8889;transition:height .12s,background .12s}',
    '.dl-grip:hover::after,.dl-grip:focus-visible::after,.dl-grip.dl-dragging::after{height:84px;background:#a88afa}',
    'main.thread-pane .reply-chain-panel[data-dl-dock]{position:absolute!important;left:var(--dl-x)!important;right:auto!important;top:var(--dl-y)!important;bottom:auto!important;transform:none!important;translate:none!important;margin:0!important;width:var(--dl-w)!important;max-width:none!important;height:var(--dl-h)!important;max-height:var(--dl-h)!important;min-height:0!important;z-index:40!important}',
    // Dot sizes the sheet from the whole chat area, so it must be tied to the docked panel.
    'main.thread-pane .reply-chain-panel[data-dl-dock] .reply-chain-sheet{width:100%!important;max-width:none!important}',
  ].join("\n");
  document.documentElement.append(css);
  let frame=0;
  const local=el=>el?.closest?.('.dl-ui');
  const isVisible=x=>x.getClientRects().length>0;
  const textOf=x=>x.textContent.trim();

  const typing=document.createElement('span');
  typing.className='dl-ui dl-typing';typing.setAttribute('aria-hidden','true');
  const typingIcon=document.createElement('span');
  typing.append(typingIcon,document.createElement('i'),document.createElement('i'),document.createElement('i'));
  const sidebar='button[data-sidebar-destination][aria-current="page"]';
  const typingRow='.message-list > .typing-indicator';
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let titleSlot=null,bubbleMotion=null,hiding=false,anchor=null;
  function moveBubble(e){
    if(!anchor||!typing.isConnected)return;
    if(e.target===document||e.target.contains?.(anchor))schedule();
  }
  document.addEventListener('scroll',moveBubble,true);
  function removeTyping(){
    bubbleMotion?.cancel();bubbleMotion=null;hiding=false;
    anchor=null;typing.remove();titleSlot?.removeAttribute('data-dl-title');titleSlot=null;
  }
  function hideTyping(){
    if(!typing.isConnected||reduced()){removeTyping();return;}
    if(hiding)return;
    hiding=true;
    bubbleMotion?.cancel();
    bubbleMotion=typing.animate([{scale:'1',opacity:1},{scale:'.35',opacity:0}],{duration:150,easing:'ease-in'});
    bubbleMotion.onfinish=e=>{if(hiding&&e.target===bubbleMotion)removeTyping();};
  }
  function showTyping(){
    if(innerWidth<960){removeTyping();return;}
    const active=[...document.querySelectorAll('main.thread-pane '+typingRow+'[data-visible="true"]')]
      .filter(el=>!local(el)&&el.dataset.replacing!=='true'&&isVisible(el));
    const text=model.typingLabel(active.map(el=>el.querySelector('.working-indicator-icon')?.textContent||el.textContent));
    if(!text){hideTyping();return;}
    anchor=[...document.querySelectorAll(sidebar)].find(el=>{
      const rect=el.getBoundingClientRect();
      return rect.width>0&&rect.right>0&&rect.top>=0&&rect.bottom<=innerHeight;
    });
    const row=anchor?.offsetWidth>=180?anchor:null;
    const floating=!!anchor&&!row;
    typing.classList.toggle('dl-float',floating);
    if(floating){
      const rect=anchor.getBoundingClientRect();
      typing.style.setProperty('--dl-left',Math.round(rect.right+10)+'px');
      typing.style.setProperty('--dl-top',Math.round(rect.top+rect.height/2)+'px');
    }
    const parent=row?.querySelector(':scope > .flex.flex-1')||row||document.body;
    const title=row&&parent!==row?parent.children[1]:null;
    if(title!==titleSlot){
      titleSlot?.removeAttribute('data-dl-title');
      titleSlot=title&&title!==typing?title:null;
      titleSlot?.setAttribute('data-dl-title','');
    }
    label(typingIcon,text.slice(0,-1)); // The three dots render the ellipsis.

    if(typing.parentElement===parent&&!hiding)return;
    hiding=false;bubbleMotion?.cancel();
    if(typing.parentElement!==parent)parent.append(typing);
    if(!reduced())bubbleMotion=typing.animate([
      {scale:'.35',opacity:0},{scale:'1.08',opacity:1,offset:.7},{scale:'1',opacity:1}
    ],{duration:250,easing:'ease-out'});
  }

  // Keep independent scroll history for the main chat and the live reply.
  // Resizing the list catches both appended rows and later growth while streaming.
  const tails=new Map();
  function trackTail(list){
    const scroller=list.parentElement;
    let before=null;
    function sample(fromScroll=false){
      let row=list.lastElementChild;
      while(row&&!row.matches('.message-row[data-message-id]'))row=row.previousElementSibling;
      if(!row){before=null;return;}
      const next={row,url:location.href,
        top:scroller.scrollTop,end:scroller.scrollHeight-scroller.clientHeight};
      if(before&&before.url===next.url&&before.row.parentElement===list&&
         dragPointer===null&&model.followTail(before,next)){
        // Scroll events run before Dot's resize handlers. Wait for the final
        // layout in this frame so their scroll restoration cannot undo ours.
        if(fromScroll)return;
        scroller.scrollTop=next.end;
        next.top=scroller.scrollTop;
      }
      before=next;
    }
    const observer=new ResizeObserver(()=>sample());
    const onScroll=()=>sample(true);
    observer.observe(list);observer.observe(scroller);
    scroller.addEventListener('scroll',onScroll,{passive:true});
    sample();
    return ()=>{observer.disconnect();scroller.removeEventListener('scroll',onScroll);};
  }
  function watchTails(){
    const lists=[...document.querySelectorAll('main.thread-pane .messages-scroll > .message-list')]
      .filter(list=>!local(list));
    for(const [list,stop] of tails)if(!lists.includes(list)){stop();tails.delete(list);}
    for(const list of lists)if(!tails.has(list))tails.set(list,trackTail(list));
  }

  // Activity list: one list grouped by status, or Dot's original.
  const names={attention:t('groupAttention'),other:t('groupOther'),tracking:t('groupTracking'),complete:t('groupComplete')};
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
      if(!more){more=button('dl-more',()=>{loadFrom=count;});label(more.firstChild,t('loadMore'));}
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
    label(bar.firstChild,grouped?t('showOriginal'):t('showGrouped'));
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
  let compose=null, preview=null, motion=null;
  const openButton='button.reply-chain-count[data-action="open-reply-chain"]';
  const closeButton='button[aria-label="답글 닫기"],button[aria-label="Close replies"],button[aria-label="Close thread"]';
  const rootId=panel=>panel.querySelector('.reply-chain-transcript .message-row[data-message-id]')?.dataset.messageId;
  // Activity reuses the panel and rewrites its className. Keep layout markers
  // independent of Dot's classes and return through the selected activity step.
  const stepSelector='button[data-activity-chat-trigger][aria-current="step"]';
  function source(thread,id,step){
    if(step)return step.isConnected&&step.matches(stepSelector)?step:null;
    if(!id)return null;
    return thread.querySelector('.messages-scroll:not(.reply-chain-transcript) .message-row[data-message-id="'+CSS.escape(id)+'"] '+openButton);
  }
  function dropPreview(){
    if(!preview)return;
    clearTimeout(preview.timer);
    preview.box.remove();preview.badge.remove();preview=null;
  }
  function switchTarget(thread,panel){
    const id=rootId(panel),close=panel.querySelector(closeButton);
    const activity=panel.hasAttribute('data-activity-topic-chat');
    const step=activity?document.querySelector(stepSelector):null;
    const opener=activity&&!step?null:source(thread,id,step);
    const sheet=panel.querySelector('.reply-chain-sheet');
    const transcript=sheet?.querySelector('.reply-chain-transcript');
    return {id,close,step,opener,sheet,transcript,canReturn:!!(opener&&transcript)};
  }
  function updateSwitch(thread,panel){
    const target=switchTarget(thread,panel),control=compose.firstChild;
    control.disabled=!target.close||target.close.disabled;
    control.toggleAttribute('data-dl-close-only',!target.canReturn);
    label(control.firstChild,target.canReturn?t('writeHere'):t('closeAndWriteMain'));
    return target;
  }
  function writeMain(closeOnlyAtPress){
    const panel=priorReply,thread=priorThread;
    if(!panel?.isConnected||!dockOn||preview)return;
    // Never silently turn a preview click into a close-only action.
    const warned=compose.firstChild.hasAttribute('data-dl-close-only');
    const {id,close,step,opener,sheet,transcript,canReturn}=updateSwitch(thread,panel);
    if(!close||close.disabled)return;
    if(!canReturn){if(warned&&closeOnlyAtPress!==false)close.click();return;}
    const box=button('dl-preview',()=>{
      if(preview?.box!==box||preview.url!==location.href)return;
      const opener=source(thread,id,step);
      if(opener&&!thread.querySelector('.reply-chain-host-open'))opener.click();
    });
    const caption=document.createElement('span');
    caption.textContent=t('writeReplyHere');box.firstChild.append(caption);
    // The native sheet overlaps the composer. Preserve both heights independently.
    box.style.setProperty('--dl-tail',sheet.clientHeight-transcript.offsetHeight+'px');
    box.style.setProperty('--dl-inset',Math.max(0,panel.offsetHeight-sheet.offsetHeight)+'px');
    box.firstChild.title=t('reopenHint');
    const copy=sheet.cloneNode(true);
    copy.inert=true;copy.setAttribute('aria-hidden','true');
    for(const el of copy.querySelectorAll('iframe,script,video,audio,object,embed,.composer-wrap,.typing-indicator,.dl-ui'))el.remove();
    for(const el of [copy,...copy.querySelectorAll('[id],[data-message-id],[data-action],[autofocus]')]){
      for(const key of ['id','data-message-id','data-action','autofocus'])el.removeAttribute(key);
    }
    box.prepend(copy);
    const badge=document.createElement('div');
    badge.className='dl-ui dl-destination';badge.textContent=t('writingInMain');
    preview={box,badge,id,step,opener,url:location.href,closing:panel,scroll:transcript.scrollTop};
    // Abandon the snapshot if Dot ignores the close request.
    preview.timer=setTimeout(()=>{if(preview?.closing===panel){dropPreview();schedule();}},1200);
    close.click();
  }
  // Measure the new width once, then animate only the visual change.
  let switchMotion=null;
  function easeWidth(el,oldWidth){
    if(!el||!oldWidth||reduced())return;
    const width=el.offsetWidth;
    if(!width||Math.abs(width-oldWidth)<1)return;
    switchMotion?.cancel();
    switchMotion=el.animate([{scale:oldWidth/width+' 1'},{scale:'1 1'}],{duration:180,easing:'ease-out'});
  }
  function showPreview(thread,target){
    const {box,badge,scroll}=preview;
    const oldWidth=box.isConnected&&box.offsetWidth;
    Object.assign(box.style,{left:target.x+'px',top:target.top+'px',width:target.width+'px',height:target.height+'px'});
    easeWidth(box,oldWidth);
    if(!box.isConnected){
      thread.append(box);
      thread.querySelector('.conversation-footer .composer-wrap .ProseMirror')?.focus({preventScroll:true});
      box.querySelector('.reply-chain-transcript').scrollTop=scroll;
    }
    const footer=thread.querySelector('.conversation-footer');
    if(footer&&badge.parentElement!==footer)footer.append(badge);
  }
  function shrink(thread,target){
    const width=target?target.shrink+'px':'';
    if(thread.style.getPropertyValue('--dl-shrink')===width)return;
    motion?.cancel();motion=null;
    const list=!reduced()
      &&thread.querySelector('.messages-scroll:not(.reply-chain-transcript) .message-list');
    const before=list&&list.getBoundingClientRect();
    thread.toggleAttribute('data-dl-shrink',!!target);thread.style.setProperty('--dl-shrink',width);
    if(!before?.width)return;
    const after=list.getBoundingClientRect();
    const transform=model.reflow(before,after);
    if(transform){
      motion=list.animate([{transform},{transform:'none'}],
        {duration:180,easing:'cubic-bezier(.2,.75,.3,1)'});
    }
  }
  let panelMotion=null;
  function animatePanel(panel,closing){
    if(reduced()||preview)return;
    panelMotion?.cancel();
    panelMotion=panel.animate([
      {scale:'.96 .99',opacity:0,transformOrigin:'right center'},
      {scale:'1',opacity:1,transformOrigin:'right center'}
    ],{duration:closing?140:220,direction:closing?'reverse':'normal',easing:'ease-out'});
  }
  function releasePanel(){
    panelMotion?.cancel();panelMotion=null;
    if(priorReply){priorReply.removeAttribute('data-dl-dock');for(const k of ['--dl-x','--dl-y','--dl-w','--dl-h'])priorReply.style.removeProperty(k);}
    priorReply=null;fit=null;grip?.remove();grip=null;dragPointer=null;compose?.remove();compose=null;
  }
  function clearDock(animate=false) {
    dropPreview();releasePanel();motion?.cancel();motion=null;switchMotion?.cancel();switchMotion=null;
    if(animate&&priorThread)shrink(priorThread,null);
    else{
      priorThread?.removeAttribute('data-dl-shrink');priorThread?.style.removeProperty('--dl-shrink');
    }
    priorThread=null;
  }
  function adjustSplit(w){
    if(!fit)return;ratio=Math.max(fit.min,Math.min(fit.max,w))/fit.available;schedule();
  }
  let closeOnlyAtPress=false;
  function isolateGrip(e){
    if(priorReply&&e.type==='click'&&e.target.closest?.(closeButton)&&priorReply.contains(e.target))
      animatePanel(priorReply,true);
    // Suppress only the outside press. Dot still receives the original reply click.
    if(priorReply&&e.button===0&&(e.type==='pointerdown'||e.type==='mousedown')){
      const action=e.target.closest?.('button[data-action="reply"],'+openButton);
      const row=action?.closest('.message-row[data-message-id]');
      if(row&&priorThread.contains(row)&&!row.closest('.reply-chain-panel,.dl-ui')&&
         priorReply.querySelector('.reply-chain-transcript .message-row[data-message-id="'+CSS.escape(row.dataset.messageId)+'"]')){
        e.stopImmediatePropagation();e.preventDefault();return;
      }
    }
    // The header avatar opens the profile/summary; keep the thread open for it too.
    if(priorReply&&e.button===0&&(e.type==='pointerdown'||e.type==='mousedown')&&
       /프로필 (열기|닫기)$|^(Open|Close) .*profile$/i.test(e.target.closest?.('button[aria-label]')?.getAttribute('aria-label')||'')&&
       !e.target.closest('.reply-chain-panel,.dl-ui')){
      e.stopImmediatePropagation();return;
    }
    // Dot dismisses the thread on an outside press, before the button's click.
    if(compose&&e.composedPath().includes(compose.firstChild)){
      e.stopImmediatePropagation();
      if(e.type==='pointerdown')closeOnlyAtPress=compose.firstChild.hasAttribute('data-dl-close-only');
      if(e.type==='pointerdown'||e.type==='mousedown')e.preventDefault();
      if(e.type==='click'&&e.button===0&&!compose.firstChild.disabled){writeMain(e.detail===0||closeOnlyAtPress);schedule();}
      return;
    }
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
    grip.setAttribute('aria-label',t('gripLabel'));
    grip.title=t('gripHint');
    grip.addEventListener('keydown',e=>{
      if(!fit)return;const options={ArrowLeft:fit.width+24,ArrowRight:fit.width-24,Home:fit.min,End:fit.max};
      if(!(e.key in options))return;e.preventDefault();adjustSplit(options[e.key]);saveRatio();
    });
    pane.append(grip);return grip;
  }
  function replyDock(){
    const thread=document.querySelector('main.thread-pane'), reply=thread?.querySelector('.reply-chain-host-open > .reply-chain-panel');
    const pane=thread?.parentElement, host=reply?.parentElement;
    if(!reply&&!preview){if(priorThread)clearDock(thread===priorThread&&dockOn);return;}
    const target=dockOn&&pane?.classList.contains('workspace')&&model.dock(pane.getBoundingClientRect(),innerWidth,ratio);
    if(!target||thread!==priorThread){clearDock();if(!target)return;}
    if(preview){
      preview.opener=source(thread,preview.id,preview.step);
      if(preview.url!==location.href||!preview.opener)dropPreview();
      else if(!reply){
        preview.closing=null;
        releasePanel();
        shrink(thread,target);showPreview(thread,target);return;
      // Dot can empty the transcript before it removes the open class.
      }else if(reply!==preview.closing||(rootId(reply)&&rootId(reply)!==preview.id))dropPreview();
    }
    if(!reply){clearDock();return;}
    if(priorReply&&reply!==priorReply)clearDock();
    const opening=!priorThread;
    priorThread=thread;priorReply=reply;
    // Rewrap only on release. Keep the launch button inside the host for click-away handling.
    if(dragPointer===null){
      const oldWidth=compose?.firstChild.offsetWidth;
      shrink(thread,target);
      if(!compose){
        compose=button('dl-compose',writeMain);
        compose.firstChild.append(document.createElement('span'));
      }
      if(compose.parentElement!==host)host.append(compose);
      easeWidth(compose.firstChild,oldWidth);
      updateSwitch(thread,reply);
    }
    const h=host.getBoundingClientRect();
    const vars={'--dl-x':target.x-h.x,'--dl-y':target.top-h.y,'--dl-w':target.width,'--dl-h':target.height};
    for(const [name,value] of Object.entries(vars))reply.style.setProperty(name,Math.round(value)+'px');
    reply.setAttribute('data-dl-dock','');fit=target;
    if(opening)animatePanel(reply,false);
    const handle=gripFor(reply);handle.style.left='-11px';
    handle.style.top='0px';handle.style.height=Math.round(target.height)+'px';
    handle.setAttribute('aria-valuemin',String(target.min));handle.setAttribute('aria-valuemax',String(target.max));
    handle.setAttribute('aria-valuenow',String(target.width));
  }

  const tick=()=>{frame=0;if(!onDot()){globalThis[KEY]?.stop();return;}replyDock();if(dragPointer!==null)return;showTyping();activity();watchSizes();watchTails();};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  // Panels can resize or be hidden without a relevant DOM change.
  const sizes=new ResizeObserver(schedule); let watched=new Set();
  function watchSizes(){
    const next=new Set([document.querySelector('main.thread-pane')?.parentElement,priorReply?.parentElement,...listRegions(),...document.querySelectorAll(sidebar)].filter(Boolean));
    for(const el of watched)if(!next.has(el))sizes.unobserve(el);
    for(const el of next)if(!watched.has(el))sizes.observe(el);
    watched=next;
  }
  // Chat messages stream outside these panels, so most page changes need no work at all.
  const PARTS='[role=region],main.thread-pane,.message-list,.reply-chain-host-open,.reply-chain-panel,.typing-indicator,[data-sidebar-destination]', OPEN='reply-chain-host-open';
  const holdsPart=n=>n.nodeType===1&&(n.matches(PARTS)||n.querySelector(PARTS)!==null);
  const own=n=>n.nodeType===1&&n.classList.contains('dl-ui');
  const switchParts=[openButton,closeButton,'.reply-chain-transcript','.message-row[data-message-id]',stepSelector].join(',');
  function relevant(r){
    const t=r.target.nodeType===1?r.target:r.target.parentElement;
    if(!t||local(t))return false;
    if(r.type==='childList'&&t.closest(sidebar)&&!typing.isConnected)return true;
    if(r.attributeName==='disabled'||r.attributeName==='aria-label')return !!compose&&t.matches('button')&&priorReply.contains(t);
    if(r.attributeName==='data-activity-topic-chat')return t===priorReply;
    if(r.attributeName==='aria-current')return t.matches('[data-activity-chat-trigger],[data-sidebar-destination]');
    if(r.attributeName==='data-visible'||r.attributeName==='data-replacing')return t.matches('.typing-indicator');
    if(r.type!=='attributes'&&t.closest('.typing-indicator'))return true;
    if(r.attributeName==='class'&&t===priorReply&&r.oldValue!==t.className)return true;
    if(preview&&(preview.url!==location.href||!preview.opener.isConnected||
      r.attributeName==='data-message-id'&&t.contains(preview.opener)))return true;
    if(compose){
      if(r.attributeName==='data-message-id')return true;
      if(r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>
        n.nodeType===1&&(n.matches(switchParts)||n.querySelector(switchParts))))return true;
    }
    if(r.type==='attributes')return t.classList.contains(OPEN)!==(r.oldValue||'').split(/\s+/).includes(OPEN);
    const nodes=[...r.addedNodes,...r.removedNodes];
    if(nodes.length&&nodes.every(own))return false;
    return t.closest('[role=region]')!==null||nodes.some(holdsPart);
  }
  const changes=new MutationObserver(records=>{if(!frame&&records.some(relevant))schedule();});
  changes.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','data-message-id','aria-current','data-visible','data-replacing','disabled','aria-label','data-activity-topic-chat']});
  window.navigation?.addEventListener('currententrychange',schedule);
  window.addEventListener('resize',schedule);
  globalThis[KEY]={stop(){
    chrome.storage.onChanged.removeListener(onSettings);
    changes.disconnect();sizes.disconnect();cancelAnimationFrame(frame);
    window.navigation?.removeEventListener('currententrychange',schedule);
    window.removeEventListener('resize',schedule);
    document.removeEventListener('scroll',moveBubble,true);
    for(const name of gripEvents)window.removeEventListener(name,isolateGrip,true);
    for(const stop of tails.values())stop();
    tails.clear();removeTyping();freeActivity();clearDock();css.remove();delete globalThis[KEY];
  }};
  chrome.storage.onChanged.addListener(onSettings);
  chrome.storage.local.get({dockReply:true,replyRatio:RATIO}).then(v=>{
    dockOn=v.dockReply!==false;if(v.replyRatio>0&&v.replyRatio<1)ratio=v.replyRatio;schedule();
  });
  schedule();
})();
