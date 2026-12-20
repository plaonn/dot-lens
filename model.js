(() => {
  const rules = [
    ['attention', /^(?:답변 필요|내 답변 필요|사용자 응답 필요|확인 필요|조치 필요|주의 필요|Needs attention|Action required|Needs input)$/i],
    ['tracking', /^(?:추적 중|진행 중|작업 중|대기 중|Tracking|In progress|Working|Waiting)$/i],
    ['complete', /^(?:완료|Complete|Completed|Done)$/i]
  ];
  const order=["attention","other","tracking","complete"];
  // Statuses this version does not know stay visible in their own group.
  const stateOf=label=>rules.find(([,re])=>re.test(label.trim()))?.[0]??'other';
  const groups=cards=>order.map(state=>[state,cards.filter(c=>c.state===state)]).filter(([,list])=>list.length);
  // `pane` is the chat area, which Dot already narrows while the Activity panel is open.
  // The top 52px hold Dot's own header buttons.
  function dock(pane, viewport, ratio=.39) {
    const gap=8,head=52,right=Math.min(viewport,pane.right)-4;
    const available=right-pane.left,min=300,max=Math.min(792,Math.floor(available-500-gap));
    if(max<min||pane.height<460||viewport<960)return null;
    const width=Math.min(max,Math.max(min,Math.round(available*ratio))),x=right-width;
    return {width,x,top:pane.top+head,height:pane.height-head-6,min,max,available,right,
      shrink:Math.max(0,Math.round(pane.right-x+gap))};
  }
  // With a centered transform origin, match both edges of the old message list.
  function reflow(before,after){
    if(!before.width||!after.width)return null;
    const dx=before.left-after.left+(before.width-after.width)/2;
    if(Math.abs(dx)<.5&&Math.abs(before.width-after.width)<.5)return null;
    return 'translateX('+dx+'px) scaleX('+before.width/after.width+')';
  }
  const dayText=/^(?:오늘|어제|그저께|[월화수목금토일]요일|이번 주|지난주|이번 달|지난달|Today|Yesterday|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|This week|Last week|This month|Last month|Earlier|(?:[0-9]+년 )?(?:[0-9]+월 )?[0-9]+일|[A-Z][a-z]{2,8} [0-9]{1,2}(?:, [0-9]{4})?)$/i;
  const isDay=text=>dayText.test(text.trim());
  const isActivityLabel=label=>/^(?:활동(?: 내역| 목록)?|Activity(?: history| list| feed)?)$/i.test((label||'').trim());
  // Dot ships one :has() layout rule that makes every DOM insertion restyle the page.
  // Match its shape, not its hashed class names. Returns the class that must exist for it to apply.
  function costlyRule(selector, declarations) {
    const m=/^\.[\w-]+:not\(:hover, :focus-within\) \.([\w-]+):has\(> \.[\w-]+\) > :first-child$/.exec(selector||'');
    return m&&/^grid-column-end:\s*-1;?$/.test((declarations||'').trim())?m[1]:null;
  }
  // Only mirror emoji, never status prose. Main and reply may report the same work.
  function typingLabel(statuses){
    if(!statuses.length)return '';
    const icons=new Set();
    for(const status of statuses){
      const icon=status.match(/\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*/u);
      if(icon)icons.add(icon[0]);
    }
    return [...icons].slice(0,2).join('')+'…';
  }
  // Scroll positions can be fractional even though scrollHeight is rounded.
  function followTail(before,after){
    // Dot animates the list gap after the row itself has finished growing.
    return before.end-before.top<=2 && after.top>=before.top-2 &&
      after.end>before.end && after.end-after.top>2;
  }
  globalThis.dotLensModel={followTail,typingLabel,stateOf,groups,dock,reflow,isDay,isActivityLabel,costlyRule};
})();
