(() => {
  const rules = [
    ['attention', /^(?:답변 필요|내 답변 필요|사용자 응답 필요|확인 필요|조치 필요|주의 필요|Needs attention|Action required|Needs input)$/i],
    ['tracking', /^(?:추적 중|진행 중|작업 중|대기 중|Tracking|In progress|Working|Waiting)$/i],
    ['complete', /^(?:완료|Complete|Completed|Done)$/i]
  ];
  function row(text) {
    const ls = text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(ls.length < 2) return null;
    const badge = ls[1].split(/[·•]/u,1)[0].trim();
    const status = rules.find(([, re])=>re.test(badge));
    return status ? {title:ls[0], state:status[0], label:badge} : null;
  }
  function groups(rows) {
    return ["attention","tracking","complete"].map(state=>[state,rows.filter(r=>r.state===state)]);
  }
  function dock(thread, activity, viewport, ratio=.39) {
    const gap=8,right=Math.min(viewport-4,activity&&activity.left>thread.left?activity.left-4:Infinity);
    const available=right-thread.left,min=300,max=Math.min(650,Math.floor(available-500-gap));
    if(max<min||thread.height<460||viewport<960)return null;
    const width=Math.min(max,Math.max(min,Math.round(available*ratio))),x=right-width;
    return {width,x,top:thread.top+6,height:thread.height-12,min,max,available,right,
      shrink:Math.max(0,Math.round(thread.right-x+gap))};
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
  globalThis.dotLensModel={row,groups,dock,isDay,isActivityLabel,costlyRule};
})();
